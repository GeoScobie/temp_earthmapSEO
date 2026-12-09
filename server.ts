import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const UPSTREAM_URL = 'https://staging.earthmap.live/weather/alerts/';
const CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutes

interface CachedPayload {
  data: Record<string, unknown>;
  source: 'live' | 'snapshot';
  fetchedAt: string;
  expiresAt: number;
}

let cache: CachedPayload | null = null;

function decodeHtml(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&ldquo;/g, '“')
    .replace(/&rdquo;/g, '”')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function stripTags(str: string): string {
  return decodeHtml(str.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
}

function parseNum(str: string): number {
  const cleaned = str.replace(/[^0-9.]/g, '');
  if (!cleaned) return 0;
  return cleaned.includes('.') ? parseFloat(cleaned) : parseInt(cleaned, 10);
}

function extractSection(html: string, id: string): string {
  const regex = new RegExp(`<section[^>]*id="${id}"[^>]*>([\\s\\S]*?)<\\/section>`, 'i');
  const match = html.match(regex);
  return match ? match[1] : '';
}

function parseEarthMapHtml(html: string): Record<string, unknown> | null {
  const timeMatch = html.match(/<time[^>]*datetime="([^"]+)"[^>]*>([^<]+)<\/time>/i);
  const ledeMatch = html.match(/<p[^>]*class="lede"[^>]*>([\s\S]*?)<\/p>/i);

  const stats: Array<{ hot: boolean; value: string; num: number; label: string }> = [];
  const statRegex = /<li[^>]*class="stat([^"]*)"[^>]*><b>([^<]+)<\/b><span>([^<]+)<\/span><\/li>/gi;
  let statM: RegExpExecArray | null;
  while ((statM = statRegex.exec(html)) !== null) {
    const val = stripTags(statM[2]);
    stats.push({
      hot: statM[1].includes('hot'),
      value: val,
      num: parseNum(val),
      label: stripTags(statM[3]),
    });
  }

  if (stats.length < 4) return null;

  // Hazards
  const typesHtml = extractSection(html, 'types');
  const hazards: Array<Record<string, unknown>> = [];
  const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi;
  let liM: RegExpExecArray | null;
  while ((liM = liRegex.exec(typesHtml)) !== null) {
    const item = liM[1];
    const h3M = item.match(/<h3[^>]*><a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a><\/h3>/i);
    if (!h3M) continue;
    const href = h3M[1];
    const name = stripTags(h3M[2]);
    const slug = href.replace(/^\/|\/$/g, '').split('/').pop() || name.toLowerCase();

    const metas: string[] = [];
    const metaRegex = /<p[^>]*class="sc-meta"[^>]*>([\s\S]*?)<\/p>/gi;
    let mm: RegExpExecArray | null;
    while ((mm = metaRegex.exec(item)) !== null) {
      metas.push(mm[1]);
    }

    const meta1 = stripTags(metas[0] || '');
    const countM = meta1.match(/^([\d,]+)\s+alerts?/i);
    const shareM = meta1.match(/([\d.]+)%\s+of all/i);
    const warnM = meta1.match(/([\d,]+)\s+warnings?/i);
    const evM = meta1.match(/([\d,]+)\s+active events?/i);
    const ctryM = meta1.match(/([\d,]+)\s+countr/i);
    const popM = meta1.match(/~([\d,]+)\s+people exposed/i);

    const topCountries: Array<{ name: string; href: string; count: number }> = [];
    if (metas[1]) {
      const topRaw = metas[1].replace(/^Top:\s*/i, '');
      for (const part of topRaw.split(',')) {
        const trimmed = part.trim();
        const linkM = trimmed.match(/<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>\s*([\d,]+)/i);
        if (linkM) {
          topCountries.push({
            name: stripTags(linkM[2]),
            href: linkM[1],
            count: parseNum(linkM[3]),
          });
        } else {
          const plain = stripTags(trimmed);
          const pm = plain.match(/^(.+?)\s+([\d,]+)$/);
          if (pm) {
            topCountries.push({
              name: pm[1].trim(),
              href: '',
              count: parseNum(pm[2]),
            });
          }
        }
      }
    }

    hazards.push({
      slug,
      name,
      href,
      alerts: countM ? parseNum(countM[1]) : 0,
      share: shareM ? parseFloat(shareM[1]) : 0,
      warnings: warnM ? parseNum(warnM[1]) : 0,
      activeEvents: evM ? parseNum(evM[1]) : 0,
      countries: ctryM ? parseNum(ctryM[1]) : 0,
      exposedPopulation: popM ? parseNum(popM[1]) : 0,
      topCountries,
    });
  }

  // Severities
  const sevHtml = extractSection(html, 'severity');
  const severities: Array<Record<string, unknown>> = [];
  const sevTbody = sevHtml.match(/<tbody>([\s\S]*?)<\/tbody>/i)?.[1] || '';
  for (const tr of sevTbody.split('</tr>')) {
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
    if (tds.length >= 5) {
      const am = tds[0].match(/<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/i);
      severities.push({
        level: am ? stripTags(am[2]) : stripTags(tds[0]),
        href: am ? am[1] : '',
        alerts: parseNum(stripTags(tds[1])),
        share: parseNum(stripTags(tds[2])),
        exposedPopulation: parseNum(stripTags(tds[3])),
        topTypes: stripTags(tds[4]),
      });
    }
  }

  // Leaderboards (5 boards)
  const rankHtml = extractSection(html, 'rankings');
  const boards: Array<{ title: string; rows: Array<Record<string, unknown>> }> = [];
  const boardRegex = /<details[^>]*><summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi;
  let bM: RegExpExecArray | null;
  while ((bM = boardRegex.exec(rankHtml)) !== null) {
    const title = stripTags(bM[1]);
    const body = bM[2];
    const rows: Array<Record<string, unknown>> = [];
    const tbody = body.match(/<tbody>([\s\S]*?)<\/tbody>/i)?.[1] || '';
    for (const tr of tbody.split('</tr>')) {
      const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
      if (tds.length >= 10) {
        const cm = tds[1].match(/<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/i);
        const hm = tds[9].match(/<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/i);
        rows.push({
          rank: parseNum(stripTags(tds[0])),
          country: cm ? stripTags(cm[2]) : stripTags(tds[1]),
          countryHref: cm ? cm[1] : '',
          metricValue: parseNum(stripTags(tds[2])),
          alerts: parseNum(stripTags(tds[3])),
          warnings: parseNum(stripTags(tds[4])),
          activeEvents: parseNum(stripTags(tds[5])),
          extremeSevere: parseNum(stripTags(tds[6])),
          placesInZone: parseNum(stripTags(tds[7])),
          exposedPopulation: parseNum(stripTags(tds[8])),
          topHazard: hm ? stripTags(hm[2]) : stripTags(tds[9]),
          topHazardHref: hm ? hm[1] : '',
        });
      }
    }
    boards.push({ title, rows });
  }

  // Subregions
  const subHtml = extractSection(html, 'subregions');
  const subTables = [...subHtml.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/gi)].map((m) => m[1]);
  const subregionsByAlerts: Array<Record<string, unknown>> = [];
  if (subTables[0]) {
    const tb = subTables[0].match(/<tbody>([\s\S]*?)<\/tbody>/i)?.[1] || '';
    for (const tr of tb.split('</tr>')) {
      const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
      if (tds.length >= 8) {
        const sm = tds[1].match(/<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/i);
        const cm = tds[2].match(/<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/i);
        subregionsByAlerts.push({
          rank: parseNum(stripTags(tds[0])),
          subregion: sm ? stripTags(sm[2]) : stripTags(tds[1]),
          subregionHref: sm ? sm[1] : '',
          country: cm ? stripTags(cm[2]) : stripTags(tds[2]),
          countryHref: cm ? cm[1] : '',
          alerts: parseNum(stripTags(tds[3])),
          extremeSevere: parseNum(stripTags(tds[5])),
          placesInZone: parseNum(stripTags(tds[6])),
          namedPlaces: parseNum(stripTags(tds[7])),
        });
      }
    }
  }

  const subregionsByPopulation: Array<Record<string, unknown>> = [];
  if (subTables[1]) {
    const tb = subTables[1].match(/<tbody>([\s\S]*?)<\/tbody>/i)?.[1] || '';
    for (const tr of tb.split('</tr>')) {
      const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
      if (tds.length >= 7) {
        const sm = tds[1].match(/<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/i);
        const cm = tds[2].match(/<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/i);
        subregionsByPopulation.push({
          rank: parseNum(stripTags(tds[0])),
          subregion: sm ? stripTags(sm[2]) : stripTags(tds[1]),
          subregionHref: sm ? sm[1] : '',
          country: cm ? stripTags(cm[2]) : stripTags(tds[2]),
          countryHref: cm ? cm[1] : '',
          exposedPopulation: parseNum(stripTags(tds[3])),
          alerts: parseNum(stripTags(tds[4])),
          extremeSevere: parseNum(stripTags(tds[5])),
          placesInZone: parseNum(stripTags(tds[6])),
        });
      }
    }
  }

  // Cities
  const placesHtml = extractSection(html, 'places');
  const placeTables = [...placesHtml.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/gi)].map((m) => m[1]);
  const citiesInside: Array<Record<string, unknown>> = [];
  if (placeTables[0]) {
    const tb = placeTables[0].match(/<tbody>([\s\S]*?)<\/tbody>/i)?.[1] || '';
    for (const tr of tb.split('</tr>')) {
      const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
      if (tds.length >= 4) {
        citiesInside.push({
          rank: parseNum(stripTags(tds[0])),
          place: stripTags(tds[1]),
          type: stripTags(tds[2]),
          population: parseNum(stripTags(tds[3])),
        });
      }
    }
  }

  const citiesNamed: Array<Record<string, unknown>> = [];
  if (placeTables[1]) {
    const tb = placeTables[1].match(/<tbody>([\s\S]*?)<\/tbody>/i)?.[1] || '';
    for (const tr of tb.split('</tr>')) {
      const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
      if (tds.length >= 4) {
        citiesNamed.push({
          rank: parseNum(stripTags(tds[0])),
          place: stripTags(tds[1]),
          match: stripTags(tds[2]),
          population: parseNum(stripTags(tds[3])),
        });
      }
    }
  }

  // Countries directory
  const countriesHtml = extractSection(html, 'countries');
  const countries: Array<{ name: string; href: string; alerts: number }> = [];
  const cLiRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi;
  let cM: RegExpExecArray | null;
  while ((cM = cLiRegex.exec(countriesHtml)) !== null) {
    const inner = cM[1];
    const am = inner.match(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    const txt = am ? stripTags(am[2]) : stripTags(inner);
    const nm = txt.match(/^(.+?)\s+([\d,]+)$/);
    if (nm) {
      countries.push({
        name: nm[1].trim(),
        href: am ? am[1] : '',
        alerts: parseNum(nm[2]),
      });
    }
  }

  // FAQ
  const faqHtml = extractSection(html, 'faq');
  const faqs: Array<{ question: string; answer: string }> = [];
  const dtRegex = /<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi;
  let fM: RegExpExecArray | null;
  while ((fM = dtRegex.exec(faqHtml)) !== null) {
    faqs.push({ question: stripTags(fM[1]), answer: stripTags(fM[2]) });
  }
  if (faqs.length === 0) {
    const sumRegex = /<summary[^>]*>([\s\S]*?)<\/summary>\s*<p[^>]*>([\s\S]*?)<\/p>/gi;
    while ((fM = sumRegex.exec(faqHtml)) !== null) {
      faqs.push({ question: stripTags(fM[1]), answer: stripTags(fM[2]) });
    }
  }

  return {
    feedIso: timeMatch ? timeMatch[1] : new Date().toISOString(),
    feedLabel: timeMatch ? stripTags(timeMatch[2]) : 'Live UTC',
    lede: ledeMatch ? stripTags(ledeMatch[1]) : '',
    stats,
    hazards,
    severities,
    boards,
    subregionsByAlerts,
    subregionsByPopulation,
    citiesInside,
    citiesNamed,
    countries,
    faqs,
  };
}

function loadSnapshot(): Record<string, unknown> {
  const snapshotPath = path.resolve(__dirname, 'src/data/snapshot.json');
  const raw = fs.readFileSync(snapshotPath, 'utf-8');
  return JSON.parse(raw) as Record<string, unknown>;
}

async function fetchAlertsData(forceRefresh: boolean): Promise<CachedPayload> {
  const now = Date.now();
  if (!forceRefresh && cache && cache.expiresAt > now) {
    return cache;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(UPSTREAM_URL, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'EarthMapLive-WebPortal/1.0',
        Accept: 'text/html',
      },
    });
    clearTimeout(timeout);

    if (resp.ok) {
      const html = await resp.text();
      const parsed = parseEarthMapHtml(html);
      if (parsed) {
        cache = {
          data: parsed,
          source: 'live',
          fetchedAt: new Date().toISOString(),
          expiresAt: now + CACHE_TTL_MS,
        };
        return cache;
      }
    }
  } catch (err) {
    console.warn('Upstream EarthMap fetch failed, serving verified snapshot:', err instanceof Error ? err.message : err);
  }

  const fallback = loadSnapshot();
  cache = {
    data: fallback,
    source: 'snapshot',
    fetchedAt: new Date().toISOString(),
    expiresAt: now + 60_000,
  };
  return cache;
}

const DEEP_DIVE_PATH_RE = /^\/weather\/[a-z0-9/_-]+\/?$/i;

interface DeepDiveCacheEntry {
  data: Record<string, unknown>;
  fetchedAt: string;
  expiresAt: number;
}

const deepDiveCache = new Map<string, DeepDiveCacheEntry>();

function inferPageType(cleanPath: string): string {
  const parts = cleanPath.replace(/^\/|\/$/g, '').split('/');
  if (parts[1] === 'alerts') {
    if (parts[2] === 'severity') return 'severity';
    return 'hazard';
  }
  if (parts.length === 2) return 'country';
  const hazardSlugs = new Set([
    'winter-cold',
    'high-wind',
    'flood',
    'severe-storm',
    'tornado',
    'wildfire',
    'extreme-heat',
    'drought',
    'coastal-marine',
    'fog-dust',
    'tropical-cyclone',
    'earthquake',
    'volcano',
    'hazard-alert',
  ]);
  if (parts.length >= 3 && hazardSlugs.has(parts[2])) return 'country-hazard';
  return 'subregion';
}

function parseNavList(html: string): Array<{ label: string; href?: string; count?: number; detail?: string }> {
  const items: Array<{ label: string; href?: string; count?: number; detail?: string }> = [];
  const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi;
  let m: RegExpExecArray | null;
  while ((m = liRegex.exec(html)) !== null) {
    const inner = m[1];
    const countM = inner.match(/<span[^>]*class="n"[^>]*>([\s\S]*?)<\/span>/i);
    const count = countM ? parseNum(stripTags(countM[1])) : undefined;
    const withoutCount = countM ? inner.replace(countM[0], '') : inner;
    const aM = withoutCount.match(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    const rawLabel = stripTags(aM ? aM[2] : withoutCount);
    if (!rawLabel) continue;
    const detailM = rawLabel.match(/^(.+?)\s*\(([^)]+)\)$/);
    items.push({
      label: detailM ? detailM[1].trim() : rawLabel,
      detail: detailM ? detailM[2].trim() : undefined,
      href: aM ? aM[1] : undefined,
      count,
    });
  }
  return items;
}

function parsePlacesTable(tableHtml: string): Array<{ rank: number; place: string; detail: string; population: string }> {
  const rows: Array<{ rank: number; place: string; detail: string; population: string }> = [];
  const tbody = tableHtml.match(/<tbody>([\s\S]*?)<\/tbody>/i)?.[1] || '';
  for (const tr of tbody.split('</tr>')) {
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => stripTags(m[1]));
    if (tds.length >= 4) {
      rows.push({
        rank: parseNum(tds[0]),
        place: tds[1],
        detail: tds[2],
        population: tds[3],
      });
    }
  }
  return rows;
}

function parseDeepDiveHtml(html: string, cleanPath: string): Record<string, unknown> | null {
  const h1M = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (!h1M) return null;

  const title = stripTags(h1M[1]);
  const ledeM = html.match(/<p[^>]*class="lede"[^>]*>([\s\S]*?)<\/p>/i);
  const timeM = html.match(/<time[^>]*datetime="([^"]+)"[^>]*>([^<]+)<\/time>/i);
  const iframeM = html.match(/<iframe[^>]*src="([^"]+)"/i);

  // Breadcrumbs
  const crumbs: Array<{ label: string; href?: string }> = [];
  const crumbsM = html.match(/<nav[^>]*class="crumbs"[^>]*>([\s\S]*?)<\/nav>/i);
  if (crumbsM) {
    const tokenRegex = /<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>|<span[^>]*>([\s\S]*?)<\/span>/gi;
    let tm: RegExpExecArray | null;
    while ((tm = tokenRegex.exec(crumbsM[1])) !== null) {
      if (tm[1]) {
        crumbs.push({ label: stripTags(tm[2]), href: tm[1] });
      } else if (tm[3]) {
        crumbs.push({ label: stripTags(tm[3]) });
      }
    }
  }

  // Stats
  const stats: Array<{ hot: boolean; value: string; num: number; label: string }> = [];
  const statRegex = /<li[^>]*class="stat([^"]*)"[^>]*><b>([^<]+)<\/b><span>([^<]+)<\/span><\/li>/gi;
  let statM: RegExpExecArray | null;
  while ((statM = statRegex.exec(html)) !== null) {
    const val = stripTags(statM[2]);
    stats.push({
      hot: statM[1].includes('hot'),
      value: val,
      num: parseNum(val),
      label: stripTags(statM[3]),
    });
  }

  const pageType = inferPageType(cleanPath);
  let countryName: string | undefined;
  if (pageType === 'country' && crumbs.length >= 3) {
    countryName = crumbs[2].label;
  } else if ((pageType === 'subregion' || pageType === 'country-hazard') && crumbs.length >= 3) {
    countryName = crumbs[2].label;
  }

  // About section
  const aboutHtml = extractSection(html, 'about');
  const aboutLinks = parseNavList(aboutHtml);
  let aboutIntro: string | undefined;
  let externalCta: { label: string; href: string; description: string } | undefined;
  if (aboutHtml) {
    const ctaM = aboutHtml.match(/<p[^>]*class="wx-cta-box"[^>]*>([\s\S]*?)<\/p>/i);
    if (ctaM) {
      const aM = ctaM[1].match(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>([\s\S]*)/i);
      if (aM) {
        externalCta = {
          href: aM[1],
          label: stripTags(aM[2]),
          description: stripTags(aM[3]),
        };
      }
    }
    const firstPM = aboutHtml.match(/<p(?![^>]*wx-cta-box)[^>]*>([\s\S]*?)<\/p>/i);
    if (firstPM) {
      aboutIntro = stripTags(firstPM[1]);
    }
  }

  // Ranks section
  const ranksHtml = extractSection(html, 'ranks');
  const ranksM = ranksHtml.match(/<p[^>]*class="wx-badges"[^>]*>([\s\S]*?)<\/p>/i);
  const ranksText = ranksM ? stripTags(ranksM[1]).replace(/\s*—\s*see the.*$/i, '').trim() : undefined;

  // Most Active section
  const mostActiveHtml = extractSection(html, 'most-active');
  const mostActiveTitle = mostActiveHtml.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1];
  const mostActiveSubtitle = mostActiveHtml.match(/<div[^>]*class="section-head"[^>]*>[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/i)?.[1];
  const mostActive: Array<Record<string, unknown>> = [];
  const topCardRe = /<li[^>]*class="wx-top-card"[^>]*>([\s\S]*?)<\/li>/gi;
  let tcM: RegExpExecArray | null;
  while ((tcM = topCardRe.exec(mostActiveHtml)) !== null) {
    const card = tcM[1];
    const rankM = card.match(/<span[^>]*class="wx-top-rank"[^>]*>([\s\S]*?)<\/span>/i);
    const kindM = card.match(/<p[^>]*class="wx-top-kind"[^>]*>([\s\S]*?)<\/p>/i);
    const nameM = card.match(/<p[^>]*class="wx-top-name"[^>]*><a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a><\/p>/i);
    const metaM = card.match(/<p[^>]*class="wx-top-meta"[^>]*>([\s\S]*?)<\/p>/i);
    if (nameM) {
      mostActive.push({
        rank: rankM ? parseNum(stripTags(rankM[1])) : mostActive.length + 1,
        kind: kindM ? stripTags(kindM[1]) : '',
        name: stripTags(nameM[2]),
        href: nameM[1],
        meta: metaM ? stripTags(metaM[1]) : '',
      });
    }
  }

  // Severity pills
  const sevHtml = extractSection(html, 'severity');
  const severities: Array<{ level: string; href: string; count: number }> = [];
  const sevLiRe = /<li[^>]*class="warn-chip[^"]*"[^>]*><a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>\s*<b>([^<]+)<\/b><\/li>/gi;
  let svM: RegExpExecArray | null;
  while ((svM = sevLiRe.exec(sevHtml)) !== null) {
    severities.push({
      href: svM[1],
      level: stripTags(svM[2]),
      count: parseNum(stripTags(svM[3])),
    });
  }

  // Hazard breakdown (#types)
  const typesHtml = extractSection(html, 'types');
  const hazardBreakdownTitle = typesHtml.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1];
  const hazardBreakdown = parseNavList(typesHtml);

  // Subtypes (#subtypes)
  const subtypesHtml = extractSection(html, 'subtypes');
  const subtypes = parseNavList(subtypesHtml);

  // Top countries (#countries — table or list)
  const countriesHtml = extractSection(html, 'countries');
  const topCountriesTitle = countriesHtml.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1];
  const topCountries: Array<Record<string, unknown>> = [];
  if (countriesHtml.includes('<table')) {
    const tb = countriesHtml.match(/<tbody>([\s\S]*?)<\/tbody>/i)?.[1] || '';
    for (const tr of tb.split('</tr>')) {
      const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
      if (tds.length >= 3) {
        const cm = tds[1].match(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
        topCountries.push({
          rank: parseNum(stripTags(tds[0])),
          country: cm ? stripTags(cm[2]) : stripTags(tds[1]),
          href: cm ? cm[1] : '',
          alerts: parseNum(stripTags(tds[2])),
          warnings: tds[3] !== undefined ? parseNum(stripTags(tds[3])) : undefined,
          activeEvents: tds[4] !== undefined ? parseNum(stripTags(tds[4])) : undefined,
        });
      }
    }
  } else if (countriesHtml) {
    for (const item of parseNavList(countriesHtml)) {
      topCountries.push({
        rank: topCountries.length + 1,
        country: item.label,
        href: item.href || '',
        alerts: item.count ?? 0,
      });
    }
  }

  // Subregions (#subregions or #regions)
  const subHtml = extractSection(html, 'subregions') || extractSection(html, 'regions');
  const subregionsTitle = subHtml.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1];
  const subregions: Array<{ name: string; href: string; alerts: number; meta: string }> = [];
  if (subHtml.includes('state-cards')) {
    const scRe = /<li[^>]*class="sc[^"]*"[^>]*>([\s\S]*?)<\/li>/gi;
    let scM: RegExpExecArray | null;
    while ((scM = scRe.exec(subHtml)) !== null) {
      const aM = scM[1].match(/<h3[^>]*><a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a><\/h3>/i);
      const metaM = scM[1].match(/<p[^>]*class="sc-meta"[^>]*>([\s\S]*?)<\/p>/i);
      if (aM) {
        const metaTxt = metaM ? stripTags(metaM[1]) : '';
        const alertM = metaTxt.match(/^([\d,]+)\s+alerts?/i);
        subregions.push({
          name: stripTags(aM[2]),
          href: aM[1],
          alerts: alertM ? parseNum(alertM[1]) : 0,
          meta: metaTxt,
        });
      }
    }
  } else if (subHtml) {
    for (const item of parseNavList(subHtml)) {
      subregions.push({
        name: item.label,
        href: item.href || '',
        alerts: item.count ?? 0,
        meta: `${item.count ?? 0} active alerts`,
      });
    }
  }

  // Places (#places or #cities)
  const placesHtml = extractSection(html, 'places') || extractSection(html, 'cities');
  let placesInsideSummary: string | undefined;
  let placesNamedSummary: string | undefined;
  let placesInside: Array<{ rank: number; place: string; detail: string; population: string }> = [];
  let placesNamed: Array<{ rank: number; place: string; detail: string; population: string }> = [];
  if (placesHtml) {
    if (placesHtml.includes('wx-two')) {
      const h3s = [...placesHtml.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/gi)].map((m) => stripTags(m[1]));
      placesInsideSummary = h3s[0];
      placesNamedSummary = h3s[1];
      const parts = placesHtml.split(/<h3[^>]*>[\s\S]*?<\/h3>/i);
      if (parts[1] && parts[1].includes('<table')) {
        const t = parts[1].match(/<table[^>]*>([\s\S]*?)<\/table>/i)?.[1];
        if (t) placesInside = parsePlacesTable(t);
      }
      if (parts[2] && parts[2].includes('<table')) {
        const t = parts[2].match(/<table[^>]*>([\s\S]*?)<\/table>/i)?.[1];
        if (t) placesNamed = parsePlacesTable(t);
      }
    } else if (placesHtml.includes('<table')) {
      placesInsideSummary = stripTags(placesHtml.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1] || 'Populated places');
      const t = placesHtml.match(/<table[^>]*>([\s\S]*?)<\/table>/i)?.[1];
      if (t) placesInside = parsePlacesTable(t);
    }
  }

  // Active Bulletins (#alerts)
  const alertsHtml = extractSection(html, 'alerts');
  const bulletinsTitle = alertsHtml.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1];
  const bulletins: Array<Record<string, unknown>> = [];
  const warnRe = /<li[^>]*class="warn-item([^"]*)"[^>]*>([\s\S]*?)<\/li>/gi;
  let wM: RegExpExecArray | null;
  while ((wM = warnRe.exec(alertsHtml)) !== null) {
    const cls = wM[1];
    const body = wM[2];
    const titleM = body.match(/<p[^>]*class="warn-title"[^>]*>([\s\S]*?)<\/p>/i);
    const titleLinkM = titleM?.[1].match(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    const bTitle = titleLinkM ? stripTags(titleLinkM[2]) : stripTags(titleM?.[1] || '');
    const bHref = titleLinkM ? titleLinkM[1] : '';

    const metaM = body.match(/<p[^>]*class="warn-meta"[^>]*>([\s\S]*?)<\/p>/i);
    const metaHtml = metaM ? metaM[1] : '';

    let severity: 'Extreme' | 'Severe' | 'Moderate' | 'Minor' = 'Moderate';
    if (cls.includes('lvl-red')) severity = 'Extreme';
    else if (cls.includes('lvl-orange')) severity = 'Severe';
    else if (cls.includes('lvl-minor')) severity = 'Minor';

    const chipM = metaHtml.match(/<span[^>]*class="em-flood-chip[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
    const kind = chipM && stripTags(chipM[1]).toLowerCase().includes('event') ? 'Active event' : 'Official warning';

    const countryLinkM = metaHtml.match(/<a[^>]*href="(\/weather\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    const times = [...metaHtml.matchAll(/<time[^>]*datetime="([^"]+)"[^>]*>([^<]+)<\/time>/gi)];

    const firstLineHtml = metaHtml.split(/<br\s*\/?>/i)[0] || '';
    const firstLineWithoutChip = chipM ? firstLineHtml.replace(chipM[0], '') : firstLineHtml;
    const segments = stripTags(firstLineWithoutChip)
      .split('·')
      .map((s) => s.trim())
      .filter(Boolean);

    const agency = segments[0] || 'Official agency';
    const eventType = segments[2] || segments[1] || '';
    const area = segments.length >= 5 ? segments.slice(4).join(' · ') : segments[segments.length - 1] || '';

    if (bTitle) {
      bulletins.push({
        title: bTitle,
        href: bHref,
        severity,
        kind,
        agency,
        eventType,
        country: countryLinkM ? stripTags(countryLinkM[2]) : countryName,
        countryHref: countryLinkM ? countryLinkM[1] : undefined,
        area,
        startIso: times[0]?.[1],
        startLabel: times[0] ? stripTags(times[0][2]) : undefined,
        endIso: times[1]?.[1],
        endLabel: times[1] ? stripTags(times[1][2]) : undefined,
        metaRaw: stripTags(firstLineWithoutChip),
      });
    }
  }

  // FAQ
  const faqHtml = extractSection(html, 'faq');
  const faqs: Array<{ question: string; answer: string }> = [];
  const dtRe = /<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi;
  let fM: RegExpExecArray | null;
  while ((fM = dtRe.exec(faqHtml)) !== null) {
    faqs.push({ question: stripTags(fM[1]), answer: stripTags(fM[2]) });
  }

  // Related nav (#hazards or #tiers)
  const relatedHtml = extractSection(html, 'hazards') || extractSection(html, 'tiers');
  const relatedNavTitle = relatedHtml.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1];
  const relatedNav = parseNavList(relatedHtml);

  return {
    path: cleanPath,
    pageType,
    title,
    countryName,
    lede: ledeM ? stripTags(ledeM[1]) : '',
    feedIso: timeM ? timeM[1] : new Date().toISOString(),
    feedLabel: timeM ? stripTags(timeM[2]) : 'Live UTC',
    crumbs,
    stats,
    mapIframeSrc: iframeM ? decodeHtml(iframeM[1]) : 'https://earthmap.live/?embed=1&fit=world&minZoom=2&maxZoom=7&loop=1&hours=6',
    aboutIntro,
    aboutLinks,
    externalCta,
    ranksText,
    mostActiveTitle: mostActiveTitle ? stripTags(mostActiveTitle) : undefined,
    mostActiveSubtitle: mostActiveSubtitle ? stripTags(mostActiveSubtitle) : undefined,
    mostActive,
    severities,
    hazardBreakdownTitle: hazardBreakdownTitle ? stripTags(hazardBreakdownTitle) : undefined,
    hazardBreakdown,
    subtypes,
    topCountriesTitle: topCountriesTitle ? stripTags(topCountriesTitle) : undefined,
    topCountries,
    subregionsTitle: subregionsTitle ? stripTags(subregionsTitle) : undefined,
    subregions,
    placesInsideSummary,
    placesInside,
    placesNamedSummary,
    placesNamed,
    bulletinsTitle: bulletinsTitle ? stripTags(bulletinsTitle) : undefined,
    bulletins,
    faqs,
    relatedNavTitle: relatedNavTitle ? stripTags(relatedNavTitle) : undefined,
    relatedNav,
  };
}

async function fetchDeepDivePage(requestedPath: string, forceRefresh: boolean): Promise<DeepDiveCacheEntry> {
  const normalized = requestedPath.endsWith('/') ? requestedPath : `${requestedPath}/`;
  const now = Date.now();
  const cached = deepDiveCache.get(normalized);
  if (!forceRefresh && cached && cached.expiresAt > now) {
    return cached;
  }

  const upstreamUrl = `https://staging.earthmap.live${normalized}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  const resp = await fetch(upstreamUrl, {
    signal: controller.signal,
    headers: {
      'User-Agent': 'EarthMapLive-WebPortal/1.0',
      Accept: 'text/html',
    },
  });
  clearTimeout(timeout);

  if (!resp.ok) {
    throw new Error(`Upstream returned HTTP ${resp.status}`);
  }

  const html = await resp.text();
  const parsed = parseDeepDiveHtml(html, normalized);
  if (!parsed) {
    throw new Error('Could not parse EarthMap deep-dive page');
  }

  const entry: DeepDiveCacheEntry = {
    data: parsed,
    fetchedAt: new Date().toISOString(),
    expiresAt: now + CACHE_TTL_MS,
  };
  deepDiveCache.set(normalized, entry);
  return entry;
}

const FLOODS_PATH_RE = /^\/floods\/(?:[a-z0-9/_-]+\/?)?$/i;
const floodsCache = new Map<string, DeepDiveCacheEntry>();

function parseSevBarSegments(html: string): { barLabel: string; segments: Array<{ kind: string; weight: number }> } {
  const barM = html.match(/<div[^>]*class="sev-bar"[^>]*aria-label="([^"]*)"[^>]*>([\s\S]*?)<\/div>/i);
  if (!barM) return { barLabel: '', segments: [] };
  const barLabel = decodeHtml(barM[1]);
  const segments: Array<{ kind: string; weight: number }> = [];
  const spanRe = /<span[^>]*class="sev-(red|orange|yellow|forecast)"[^>]*style="[^"]*flex\s*:\s*([\d.]+)[^"]*"[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = spanRe.exec(barM[2])) !== null) {
    segments.push({ kind: m[1], weight: parseFloat(m[2]) || 1 });
  }
  return { barLabel, segments };
}

function parseTierFromHtml(html: string): 'High' | 'Elevated' | 'Likely' | 'Ended' {
  if (html.includes('em-flood-chip--highly') || html.includes('tier-3')) return 'High';
  if (html.includes('em-flood-chip--elevated') || html.includes('tier-2')) return 'Elevated';
  if (html.includes('em-flood-chip--ended')) return 'Ended';
  return 'Likely';
}

function parseFloodsHtml(html: string, cleanPath: string): Record<string, unknown> | null {
  const h1M = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (!h1M) return null;

  const title = stripTags(h1M[1]);
  const ledeM = html.match(/<p[^>]*class="lede"[^>]*>([\s\S]*?)<\/p>/i);
  const locLineM = html.match(/<p[^>]*class="loc-line"[^>]*>([\s\S]*?)<\/p>/i);
  const timeM = html.match(/<time[^>]*datetime="([^"]+)"[^>]*>([^<]+)<\/time>/i);
  const iframeM = html.match(/<iframe[^>]*src="([^"]+)"/i);

  // Breadcrumbs
  const crumbs: Array<{ label: string; href?: string }> = [];
  const crumbsM = html.match(/<nav[^>]*class="crumbs"[^>]*>([\s\S]*?)<\/nav>/i);
  if (crumbsM) {
    const tokenRegex = /<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>|<span[^>]*>([\s\S]*?)<\/span>/gi;
    let tm: RegExpExecArray | null;
    while ((tm = tokenRegex.exec(crumbsM[1])) !== null) {
      if (tm[1]) {
        const href = tm[1].replace(/^https?:\/\/(?:staging\.)?earthmap\.live/i, '');
        crumbs.push({ label: stripTags(tm[2]), href });
      } else if (tm[3]) {
        crumbs.push({ label: stripTags(tm[3]) });
      }
    }
  }

  // Header status chips (on event pages)
  const headerM = html.match(/<header[^>]*>([\s\S]*?)<\/header>/i)?.[1] || '';
  const statusChips = [...headerM.matchAll(/<span[^>]*class="em-flood-chip[^"]*"[^>]*>([\s\S]*?)<\/span>/gi)]
    .map((m) => stripTags(m[1]))
    .filter(Boolean);

  // Header stats
  const stats: Array<{ hot: boolean; value: string; num: number; label: string }> = [];
  const statRegex = /<li[^>]*class="stat([^"]*)"[^>]*><b>([^<]+)<\/b><span>([^<]+)<\/span><\/li>/gi;
  let statM: RegExpExecArray | null;
  while ((statM = statRegex.exec(html)) !== null) {
    const val = stripTags(statM[2]);
    stats.push({
      hot: statM[1].includes('hot') || statM[3].toLowerCase().includes('very likely'),
      value: val,
      num: parseNum(val),
      label: stripTags(statM[3]),
    });
  }

  // Infer page type & country name
  const parts = cleanPath.replace(/^\/|\/$/g, '').split('/');
  let pageType: 'hub' | 'country' | 'region' | 'event' = 'hub';
  if (parts.length === 1) pageType = 'hub';
  else if (parts.length === 2) pageType = 'country';
  else if (locLineM || html.includes('class="event-ident"')) pageType = 'event';
  else pageType = 'region';

  let countryName: string | undefined;
  const headerFlagTitle = headerM.match(/<img[^>]*class="flag"[^>]*title="([^"]+)"/i)?.[1];
  if (headerFlagTitle) {
    countryName = decodeHtml(headerFlagTitle);
  } else if (pageType === 'country') {
    const m = title.match(/in\s+([^,]+)/i);
    countryName = m ? m[1].trim() : parts[1].replace(/-/g, ' ');
  } else if (crumbs.length >= 2) {
    const m = crumbs[1].label.match(/in\s+(.+)$/i);
    countryName = m ? m[1].trim() : crumbs[1].label;
  }

  // 1. Countries ranked by flood severity (#countries on hub)
  const countriesHtml = extractSection(html, 'countries');
  const countries: Array<Record<string, unknown>> = [];
  const ccRe = /<li[^>]*class="cc([^"]*)"[^>]*>([\s\S]*?)<\/li>/gi;
  let ccM: RegExpExecArray | null;
  while ((ccM = ccRe.exec(countriesHtml)) !== null) {
    const cls = ccM[1];
    const body = ccM[2];
    const rankM = body.match(/<span[^>]*class="cc-rank"[^>]*>([\s\S]*?)<\/span>/i);
    const flagTitleM = body.match(/<img[^>]*class="flag"[^>]*title="([^"]+)"/i);
    const linkM = body.match(/<h3[^>]*class="cc-name"[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    const statsM = body.match(/<p[^>]*class="cc-stats"[^>]*>([\s\S]*?)<\/p>/i);
    const { barLabel, segments } = parseSevBarSegments(body);

    const subLinksLabel = body.match(/<div[^>]*class="cc-cities"[^>]*>[\s\S]*?<span[^>]*class="lbl"[^>]*>([\s\S]*?)<\/span>/i)?.[1];
    const subLinks = [...body.matchAll(/<a[^>]*class="city-pill"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)].map(
      (m) => ({ href: m[1], label: stripTags(m[2]) })
    );

    if (linkM) {
      const cTitle = stripTags(linkM[2]);
      const inferredCountry = flagTitleM
        ? decodeHtml(flagTitleM[1])
        : cTitle.replace(/^Flood forecasts in\s+/i, '').trim();
      countries.push({
        rank: rankM ? parseNum(stripTags(rankM[1])) : countries.length + 1,
        title: cTitle,
        country: inferredCountry,
        href: linkM[1],
        tier: parseTierFromHtml(cls + ' ' + body),
        statsText: statsM ? stripTags(statsM[1]) : '',
        barLabel,
        segments,
        subLinksLabel: subLinksLabel ? stripTags(subLinksLabel) : undefined,
        subLinks,
      });
    }
  }

  // 2. States & regions (#states on country pages)
  const statesHtml = extractSection(html, 'states');
  const states: Array<Record<string, unknown>> = [];
  const scRe = /<li[^>]*class="sc([^"]*)"[^>]*>([\s\S]*?)<\/li>/gi;
  let scM: RegExpExecArray | null;
  while ((scM = scRe.exec(statesHtml)) !== null) {
    const cls = scM[1];
    const body = scM[2];
    const linkM = body.match(/<h3[^>]*class="sc-name"[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    const metaM = body.match(/<p[^>]*class="sc-meta"[^>]*>([\s\S]*?)<\/p>/i);
    const { barLabel, segments } = parseSevBarSegments(body);
    if (linkM) {
      const tier = parseTierFromHtml(cls + ' ' + body);
      states.push({
        name: stripTags(linkM[2]),
        href: linkM[1],
        tier: tier === 'Ended' ? 'Likely' : tier,
        meta: metaM ? stripTags(metaM[1]) : '',
        barLabel,
        segments,
      });
    }
  }

  // 3. Forecast areas ranked (#events on country/state pages)
  const eventsHtml = extractSection(html, 'events');
  const events: Array<Record<string, unknown>> = [];
  const evRe = /<li[^>]*class="ev-row([^"]*)"[^>]*>([\s\S]*?)<\/li>/gi;
  let evM: RegExpExecArray | null;
  while ((evM = evRe.exec(eventsHtml)) !== null) {
    const cls = evM[1];
    const body = evM[2];
    const rankM = body.match(/<span[^>]*class="ev-rank"[^>]*>([\s\S]*?)<\/span>/i);
    const linkM = body.match(/<div[^>]*class="ev-title"[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    const metaM = body.match(/<p[^>]*class="ev-meta"[^>]*>([\s\S]*?)<\/p>/i);
    const chips = [...body.matchAll(/<span[^>]*class="em-flood-chip[^"]*"[^>]*>([\s\S]*?)<\/span>/gi)].map((m) =>
      stripTags(m[1])
    );
    if (linkM) {
      events.push({
        rank: rankM ? parseNum(stripTags(rankM[1])) : events.length + 1,
        title: stripTags(linkM[2]),
        href: linkM[1],
        chips,
        tier: parseTierFromHtml(cls + ' ' + body),
        meta: metaM ? stripTags(metaM[1]) : '',
      });
    }
  }

  // 4. Cities most at risk (#cities)
  const citiesHtml = extractSection(html, 'cities');
  const citiesTitle = citiesHtml.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1];
  const cities: Array<Record<string, unknown>> = [];
  const cityRe = /<li[^>]*class="city-row"[^>]*>([\s\S]*?)<\/li>/gi;
  let ctM: RegExpExecArray | null;
  while ((ctM = cityRe.exec(citiesHtml)) !== null) {
    const body = ctM[1];
    const rankM = body.match(/<span[^>]*class="c-rank"[^>]*>([\s\S]*?)<\/span>/i);
    const flagTitle = body.match(/<img[^>]*class="flag"[^>]*title="([^"]+)"/i)?.[1];
    const nameLinkM = body.match(/<span[^>]*class="c-name"[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    const regionM = body.match(/<span[^>]*class="c-region"[^>]*>([\s\S]*?)<\/span>/i);
    const popNumM = body.match(/<span[^>]*class="pop-num"[^>]*>([\s\S]*?)<\/span>/i);
    const popWidthM = body.match(/<span[^>]*class="pop-track"[^>]*><i[^>]*style="[^"]*width\s*:\s*([\d.]+)%/i);
    const chipM = body.match(/<span[^>]*class="em-flood-chip([^"]*)"[^>]*>([\s\S]*?)<\/span>/i);

    let tierKind: 'high' | 'elevated' | 'likely' = 'likely';
    if (chipM?.[1].includes('highly') || body.includes('flood-icon--highly')) tierKind = 'high';
    else if (chipM?.[1].includes('elevated')) tierKind = 'elevated';

    if (nameLinkM) {
      cities.push({
        rank: rankM ? parseNum(stripTags(rankM[1])) : cities.length + 1,
        name: stripTags(nameLinkM[2]),
        href: nameLinkM[1],
        region: regionM ? stripTags(regionM[1]) : '',
        country: flagTitle ? decodeHtml(flagTitle) : countryName || '',
        populationLabel: popNumM ? stripTags(popNumM[1]) : '',
        populationPct: popWidthM ? parseFloat(popWidthM[1]) : 40,
        tierLabel: chipM ? stripTags(chipM[2]) : tierKind === 'high' ? 'Very likely' : 'Likely',
        tierKind,
      });
    }
  }

  // 5. Towns and cities with official warnings (#warnings)
  const warningsHtml = extractSection(html, 'warnings');
  const warningGroups: Array<Record<string, unknown>> = [];
  const warnCountryBlocks = warningsHtml.split(/<div[^>]*class="warn-country"[^>]*>/i).slice(1);
  for (const block of warnCountryBlocks) {
    const h3M = block.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
    const flagTitle = h3M?.[1].match(/title="([^"]+)"/i)?.[1];
    const countM = h3M?.[1].match(/<span[^>]*class="count"[^>]*>([\s\S]*?)<\/span>/i);
    const cName = flagTitle
      ? decodeHtml(flagTitle)
      : stripTags((h3M?.[1] || '').replace(/<span[^>]*class="count"[^>]*>[\s\S]*?<\/span>/i, ''));

    const alerts: Array<Record<string, unknown>> = [];
    const wgRe = /<li[^>]*class="warn-group([^"]*)"[^>]*>([\s\S]*?)<\/li>/gi;
    let wgM: RegExpExecArray | null;
    while ((wgM = wgRe.exec(block)) !== null) {
      const cls = wgM[1];
      const wBody = wgM[2];
      const level = cls.includes('lvl-red') ? 'red' : cls.includes('lvl-yellow') ? 'yellow' : 'orange';
      const headM = wBody.match(/<div[^>]*class="wg-head"[^>]*>([\s\S]*?)<\/div>/i)?.[1] || '';
      const aM = headM.match(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
      const issuerM = headM.match(/<span[^>]*class="wg-issuer"[^>]*>([\s\S]*?)<\/span>/i);
      const rawTitle = stripTags((aM ? aM[2] : headM).replace(/<span[^>]*class="visually-hidden"[^>]*>[\s\S]*?<\/span>/gi, ''));
      const cleanTitle = rawTitle.replace(/^⚠\s*/, '').trim();

      const places = [...wBody.matchAll(/<a[^>]*class="place-chip"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)].map(
        (pm) => {
          const popM = pm[2].match(/<span[^>]*class="pop-num"[^>]*>([\s\S]*?)<\/span>/i);
          const pName = stripTags(pm[2].replace(/<span[^>]*class="pop-meter"[\s\S]*$/i, ''));
          return {
            href: pm[1],
            name: pName,
            popLabel: popM ? stripTags(popM[1]) : undefined,
          };
        }
      );

      alerts.push({
        level,
        title: cleanTitle,
        href: aM ? aM[1] : undefined,
        issuer: issuerM ? stripTags(issuerM[1]) : '',
        places,
      });
    }

    if (cName && alerts.length > 0) {
      warningGroups.push({
        country: cName,
        placesCountLabel: countM ? stripTags(countM[1]) : '',
        alerts,
      });
    }
  }

  // 6. Places summary on event pages (#places)
  const placesHtml = extractSection(html, 'places');
  const placesSummaryM = placesHtml.match(/<p[^>]*class="places-summary"[^>]*>([\s\S]*?)<\/p>/i);
  const piPopM = placesHtml.match(/<span[^>]*class="pi-n"[^>]*>([\s\S]*?)<\/span>/i);
  const piHiddenM = placesHtml.match(/<p[^>]*class="visually-hidden"[^>]*>([\s\S]*?)<\/p>/i);

  // 7. Recently ended (#ended) & Nearby (#nearby)
  const parseNearby = (secHtml: string) => {
    const out: Array<{ label: string; href: string; status: string }> = [];
    const liRe = /<li[^>]*class="nearby-item"[^>]*>([\s\S]*?)<\/li>/gi;
    let m: RegExpExecArray | null;
    while ((m = liRe.exec(secHtml)) !== null) {
      const aM = m[1].match(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
      const chipM = m[1].match(/<span[^>]*class="em-flood-chip[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
      if (aM) {
        out.push({
          href: aM[1],
          label: stripTags(aM[2]),
          status: chipM ? stripTags(chipM[1]) : 'Active',
        });
      }
    }
    return out;
  };
  const ended = parseNearby(extractSection(html, 'ended'));
  const nearby = parseNearby(extractSection(html, 'nearby'));

  // 8. Other countries (#more)
  const moreHtml = extractSection(html, 'more');
  const otherCountries: Array<{ label: string; country: string; href: string }> = [];
  const moreRe = /<li[^>]*><a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a><\/li>/gi;
  let moM: RegExpExecArray | null;
  while ((moM = moreRe.exec(moreHtml)) !== null) {
    const flagTitle = moM[2].match(/title="([^"]+)"/i)?.[1];
    const lbl = stripTags(moM[2]);
    otherCountries.push({
      href: moM[1],
      label: lbl,
      country: flagTitle ? decodeHtml(flagTitle) : lbl.replace(/^Flood forecasts in\s+/i, '').trim(),
    });
  }

  // 9. How we rank floods (#severity)
  const sevHtml = extractSection(html, 'severity');
  const tierIntroM = sevHtml.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
  const tierDefs: Array<{ tier: string; description: string }> = [];
  const tdRe = /<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi;
  let tdM: RegExpExecArray | null;
  while ((tdM = tdRe.exec(sevHtml)) !== null) {
    tierDefs.push({ tier: stripTags(tdM[1]), description: stripTags(tdM[2]) });
  }

  return {
    path: cleanPath,
    pageType,
    title,
    countryName,
    locationLine: locLineM ? stripTags(locLineM[1]) : undefined,
    statusChips,
    lede: ledeM ? stripTags(ledeM[1]) : '',
    feedLabel: timeM ? stripTags(timeM[2]) : 'Live UTC',
    crumbs,
    stats,
    mapIframeSrc: iframeM
      ? decodeHtml(iframeM[1])
      : 'https://earthmap.live/?embed=1&fit=world&layers=floods&minZoom=2&maxZoom=7&loop=1&hours=6',
    countries,
    states,
    events,
    citiesTitle: citiesTitle ? stripTags(citiesTitle) : undefined,
    cities,
    warningGroups,
    placesSummary: placesSummaryM ? stripTags(placesSummaryM[1]) : undefined,
    placesInfographicPop: piPopM ? stripTags(piPopM[1]) : undefined,
    placesInfographicTowns: piHiddenM ? stripTags(piHiddenM[1]) : undefined,
    ended,
    nearby,
    otherCountries,
    tierIntro: tierIntroM ? stripTags(tierIntroM[1]) : undefined,
    tierDefs,
  };
}

async function fetchFloodsPage(requestedPath: string, forceRefresh: boolean): Promise<DeepDiveCacheEntry> {
  const normalized = requestedPath.endsWith('/') ? requestedPath : `${requestedPath}/`;
  const now = Date.now();
  const cached = floodsCache.get(normalized);
  if (!forceRefresh && cached && cached.expiresAt > now) {
    return cached;
  }

  const upstreamUrl = `https://earthmap.live${normalized}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  const resp = await fetch(upstreamUrl, {
    signal: controller.signal,
    headers: {
      'User-Agent': 'EarthMapLive-WebPortal/1.0',
      Accept: 'text/html',
    },
  });
  clearTimeout(timeout);

  if (!resp.ok) {
    throw new Error(`Upstream returned HTTP ${resp.status}`);
  }

  const html = await resp.text();
  const parsed = parseFloodsHtml(html, normalized);
  if (!parsed) {
    throw new Error('Could not parse EarthMap floods page');
  }

  const entry: DeepDiveCacheEntry = {
    data: parsed,
    fetchedAt: new Date().toISOString(),
    expiresAt: now + CACHE_TTL_MS,
  };
  floodsCache.set(normalized, entry);
  return entry;
}

const SATELLITE_SPECS: Record<
  'goes-west' | 'goes-east' | 'meteosat' | 'gk2a',
  {
    name: string;
    spacecraft: string;
    operator: string;
    longitudeLabel: string;
    longitudeDeg: number;
    centerLon: number;
    centerLat: number;
    zoom: number;
    imageryMode: string;
    regions: string[];
  }
> = {
  'goes-west': {
    name: 'GOES-West',
    spacecraft: 'GOES-18',
    operator: 'NOAA',
    longitudeLabel: '137.2° W',
    longitudeDeg: -137.2,
    centerLon: -137.2,
    centerLat: 15,
    zoom: 2.3,
    imageryMode: 'GeoColor daylight · IR night',
    regions: ['Eastern Pacific', 'Hawaii', 'Alaska', 'US West Coast'],
  },
  'goes-east': {
    name: 'GOES-East',
    spacecraft: 'GOES-19',
    operator: 'NOAA',
    longitudeLabel: '75.2° W',
    longitudeDeg: -75.2,
    centerLon: -75.2,
    centerLat: 10,
    zoom: 2.3,
    imageryMode: 'GeoColor daylight · IR night',
    regions: ['The Americas', 'Caribbean', 'Atlantic Basin', 'South America'],
  },
  meteosat: {
    name: 'Meteosat',
    spacecraft: 'Meteosat-12 / MTG',
    operator: 'EUMETSAT',
    longitudeLabel: '0.0° Prime',
    longitudeDeg: 0,
    centerLon: 10,
    centerLat: 20,
    zoom: 2.3,
    imageryMode: 'True-color / Multispectral IR',
    regions: ['Europe', 'Africa', 'Mediterranean', 'Middle East'],
  },
  gk2a: {
    name: 'GK2A',
    spacecraft: 'GEO-KOMPSAT-2A',
    operator: 'KMA',
    longitudeLabel: '128.2° E',
    longitudeDeg: 128.2,
    centerLon: 128.2,
    centerLat: 16,
    zoom: 2.3,
    imageryMode: 'AMI Full-Disk RGB / IR',
    regions: ['Korea', 'Japan', 'Eastern China', 'Western Pacific & Australia limb'],
  },
};

let satellitesCache: DeepDiveCacheEntry | null = null;

function parseSatellitesHtml(html: string): Record<string, unknown> {
  const title = stripTags(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || 'Satellites on EarthMap');
  const lede = stripTags(
    html.match(/<p[^>]*class="loop-lead"[^>]*>([\s\S]*?)<\/p>/i)?.[1] ||
      'Four geostationary disks. A new scene arrives about every 10 minutes, and the map keeps roughly the last four hours.'
  );

  const catalogM = html.match(/<ul[^>]*class="sat-catalog"[^>]*>([\s\S]*?)<\/ul>/i)?.[1] || '';
  const satellites: Array<Record<string, unknown>> = [];
  const liRe = /<li[^>]*>([\s\S]*?)<\/li>/gi;
  let m: RegExpExecArray | null;
  while ((m = liRe.exec(catalogM)) !== null) {
    const body = m[1];
    const name = stripTags(body.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1] || '');
    const timeM = body.match(
      /<time[^>]*data-sat="([^"]+)"[^>]*datetime="([^"]+)"[^>]*>([\s\S]*?)<\/time>/i
    );
    const satKey = (timeM?.[1]?.toLowerCase() ||
      name.toLowerCase().replace(/\s+/g, '-')) as keyof typeof SATELLITE_SPECS;
    const spec = SATELLITE_SPECS[satKey];
    if (!spec) continue;

    const ageM = body.match(/<span[^>]*class="sat-age"[^>]*>([\s\S]*?)<\/span>/i);
    const descM = body.match(/<\/h2>\s*<p(?![^>]*class="meta")[^>]*>([\s\S]*?)<\/p>/i);
    const metaM = body.match(/<p[^>]*class="meta"[^>]*>([\s\S]*?)<\/p>/i);
    const cadence = stripTags(metaM?.[1] || '').split('·')[0]?.trim() || 'About every 10 minutes';

    satellites.push({
      id: satKey,
      ...spec,
      name: name || spec.name,
      description: descM ? stripTags(descM[1]) : '',
      cadenceLabel: cadence,
      lastSceneIso: timeM ? timeM[2] : new Date().toISOString(),
      lastSceneLabel: timeM ? stripTags(timeM[3]) : 'Live UTC',
      ageLabel: ageM ? stripTags(ageM[1]) : 'Live',
    });
  }

  const afterCatalog = html.split(/<\/ul>/i)[1] || '';
  const howTitle = stripTags(afterCatalog.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1] || 'How the loop updates');
  const howBody = stripTags(afterCatalog.match(/<p[^>]*>([\s\S]*?)<\/p>/i)?.[1] || '');

  return {
    path: '/satellites/loops/',
    title,
    lede,
    howItUpdatesTitle: howTitle,
    howItUpdatesBody: howBody,
    satellites,
  };
}

async function fetchSatellitesPage(forceRefresh: boolean): Promise<DeepDiveCacheEntry> {
  const now = Date.now();
  if (!forceRefresh && satellitesCache && satellitesCache.expiresAt > now) {
    return satellitesCache;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  const resp = await fetch('https://earthmap.live/satellites/loops/', {
    signal: controller.signal,
    headers: {
      'User-Agent': 'EarthMapLive-WebPortal/1.0',
      Accept: 'text/html',
    },
  });
  clearTimeout(timeout);

  if (!resp.ok) {
    throw new Error(`Upstream returned HTTP ${resp.status}`);
  }

  const html = await resp.text();
  const parsed = parseSatellitesHtml(html);

  satellitesCache = {
    data: parsed,
    fetchedAt: new Date().toISOString(),
    expiresAt: now + 2 * 60 * 1000,
  };
  return satellitesCache;
}

async function startServer() {
  const app = express();
  const port = 3000;

  app.get('/api/alerts', async (req, res) => {
    const forceRefresh = req.query.refresh === '1';
    try {
      const payload = await fetchAlertsData(forceRefresh);
      res.json({
        data: payload.data,
        source: payload.source,
        fetchedAt: payload.fetchedAt,
      });
    } catch (err) {
      console.error('Failed to serve /api/alerts:', err);
      res.status(500).json({ error: 'Unable to load global weather alerts feed.' });
    }
  });

  app.get('/api/weather-page', async (req, res) => {
    const rawPath = typeof req.query.path === 'string' ? req.query.path.trim() : '';
    const forceRefresh = req.query.refresh === '1';
    if (!DEEP_DIVE_PATH_RE.test(rawPath) || rawPath.includes('..')) {
      res.status(400).json({ error: 'Invalid EarthMap weather page path.' });
      return;
    }

    try {
      const payload = await fetchDeepDivePage(rawPath, forceRefresh);
      res.json({
        data: payload.data,
        fetchedAt: payload.fetchedAt,
      });
    } catch (err) {
      console.error(`Failed to serve /api/weather-page (${rawPath}):`, err);
      res.status(502).json({ error: 'Unable to fetch live EarthMap page right now.' });
    }
  });

  app.get('/api/floods-page', async (req, res) => {
    const rawPath = typeof req.query.path === 'string' ? req.query.path.trim() : '/floods/';
    const forceRefresh = req.query.refresh === '1';
    if (!FLOODS_PATH_RE.test(rawPath) || rawPath.includes('..')) {
      res.status(400).json({ error: 'Invalid EarthMap floods page path.' });
      return;
    }

    try {
      const payload = await fetchFloodsPage(rawPath, forceRefresh);
      res.json({
        data: payload.data,
        fetchedAt: payload.fetchedAt,
      });
    } catch (err) {
      console.error(`Failed to serve /api/floods-page (${rawPath}):`, err);
      res.status(502).json({ error: 'Unable to fetch live EarthMap floods page right now.' });
    }
  });

  app.get('/api/satellites-page', async (req, res) => {
    const forceRefresh = req.query.refresh === '1';
    try {
      const payload = await fetchSatellitesPage(forceRefresh);
      res.json({
        data: payload.data,
        fetchedAt: payload.fetchedAt,
      });
    } catch (err) {
      console.error('Failed to serve /api/satellites-page:', err);
      res.status(502).json({ error: 'Unable to fetch live EarthMap satellites catalog right now.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`EarthMap Live server running on http://0.0.0.0:${port}`);
  });
}

startServer();
