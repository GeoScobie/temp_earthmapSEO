import { useEffect } from 'react';
import type {
  FloodPageData,
  GlobalAlertsData,
  SatellitesPageData,
  WeatherDeepDiveData,
} from '../types/alerts';
import { formatCompact, formatNumber } from '../utils/formatters';

interface SeoMetadataProps {
  activePath: string | null;
  globalData: GlobalAlertsData;
  deepDiveData: WeatherDeepDiveData | null;
  floodData: FloodPageData | null;
  satellitesData: SatellitesPageData | null;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertJsonLd(payload: Record<string, unknown>) {
  let el = document.getElementById('earthmap-jsonld') as HTMLScriptElement | null;
  if (!el) {
    el = document.createElement('script');
    el.id = 'earthmap-jsonld';
    el.type = 'application/ld+json';
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(payload);
}

function formatUtcDate(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  const valid = Number.isNaN(date.getTime()) ? new Date() : date;
  return valid.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function SeoMetadata({
  activePath,
  globalData,
  deepDiveData,
  floodData,
  satellitesData,
}: SeoMetadataProps) {
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const origin = window.location.origin;
    const canonicalPath = activePath ? `${window.location.pathname}?page=${encodeURIComponent(activePath)}` : window.location.pathname;
    const canonicalUrl = `${origin}${canonicalPath}`;
    const todayUtc = formatUtcDate(globalData.feedIso);

    let title = `EarthMap Live — Global Weather Alerts (${todayUtc})`;
    let description =
      'Track daily global weather alert rankings, severe storm warnings, wildfires, and live flood forecasts on geostationary satellite maps.';
    const graph: Array<Record<string, unknown>> = [
      {
        '@type': 'WebApplication',
        name: 'EarthMap Live — Global Weather Alerts & Flood Tracker',
        url: origin,
        applicationCategory: 'WeatherApplication',
        operatingSystem: 'All',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
    ];

    // 0. Satellites routes (/satellites/loops/)
    if (activePath?.startsWith('/satellites/') && satellitesData) {
      title = `Live Geostationary Satellite Loops (${todayUtc}) — EarthMap Live`;
      description = (
        satellitesData.lede ||
        'Live geostationary satellite loops across GOES-West, GOES-East, Meteosat, and GK2A with near-real-time cloud imagery and global weather overlays.'
      ).slice(0, 160);

      const latestIso =
        satellitesData.satellites.find((s) => Boolean(s.lastSceneIso))?.lastSceneIso ||
        new Date().toISOString();

      graph.push({
        '@type': 'Dataset',
        name: `Live Geostationary Full-Disk Satellite Imagery — ${todayUtc}`,
        description,
        url: canonicalUrl,
        dateModified: latestIso,
        spatialCoverage: 'Global (360° Geostationary Ring)',
      });

      if (satellitesData.satellites.length > 0) {
        graph.push({
          '@type': 'ItemList',
          name: `Active Geostationary Weather Satellites (${todayUtc})`,
          description: 'Four geostationary full-disk satellites providing continuous 360-degree Earth cloud imagery.',
          numberOfItems: satellitesData.satellites.length,
          itemListOrder: 'https://schema.org/ItemListOrderAscending',
          itemListElement: satellitesData.satellites.map((sat, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: `${sat.name} (${sat.spacecraft})`,
            url: `https://earthmap.live/satellites/loops/#${sat.id}`,
            description: `${sat.operator} · ${sat.longitudeLabel} · ${sat.regions.join(', ')} · Latest scene ${sat.ageLabel}`,
          })),
        });
      }

      graph.push({
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'EarthMap', item: 'https://earthmap.live/' },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Geostationary Satellite Loops',
            item: 'https://earthmap.live/satellites/loops/',
          },
        ],
      });
    } else if (activePath?.startsWith('/floods/') && floodData) {
      // 1. Floods routes (/floods/, /floods/{country}/, /floods/{country}/{event}/)
      title =
        floodData.pageType === 'hub'
          ? `Live Flood Forecasts & Daily Rankings (${todayUtc}) — EarthMap`
          : `${floodData.title} — EarthMap Live`;
      description = (
        floodData.lede ||
        floodData.placesSummary ||
        `Live river flood forecasts, official flood warnings, and satellite maps for ${floodData.countryName || 'worldwide basins'}.`
      ).slice(0, 160);

      graph.push({
        '@type': 'Dataset',
        name:
          floodData.pageType === 'hub'
            ? `Daily Global Flood Severity Rankings — ${todayUtc}`
            : floodData.title,
        description,
        url: canonicalUrl,
        dateModified: new Date().toISOString(),
        spatialCoverage: floodData.countryName || 'Global',
      });

      if (floodData.countries.length > 0) {
        graph.push({
          '@type': 'ItemList',
          name: `Daily Global Flood Severity Ranking Tour (${todayUtc})`,
          description: 'Countries ranked daily by verified flood warning tier, active forecasts, and exposed population.',
          numberOfItems: floodData.countries.length,
          itemListOrder: 'https://schema.org/ItemListOrderAscending',
          itemListElement: floodData.countries.slice(0, 15).map((c) => ({
            '@type': 'ListItem',
            position: c.rank,
            name: c.country,
            url: `https://earthmap.live${c.href}`,
            description: `${c.tier} flood risk — ${c.statsText}`,
          })),
        });
      }

      if (floodData.crumbs.length > 0) {
        graph.push({
          '@type': 'BreadcrumbList',
          itemListElement: floodData.crumbs.map((cr, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: cr.label,
            item: cr.href ? `https://earthmap.live${cr.href}` : canonicalUrl,
          })),
        });
      }
    } else if (activePath && deepDiveData) {
      // 2. Weather deep-dive routes (/weather/au/, /weather/alerts/wildfire/, etc.)
      title = `${deepDiveData.title} (${todayUtc}) — EarthMap Live`;
      description = (
        deepDiveData.lede ||
        `Live official weather warnings, severity breakdown, and geostationary satellite loop for ${deepDiveData.countryName || deepDiveData.title}.`
      ).slice(0, 160);

      graph.push({
        '@type': 'Dataset',
        name: deepDiveData.title,
        description,
        url: canonicalUrl,
        dateModified: deepDiveData.feedIso || new Date().toISOString(),
        spatialCoverage: deepDiveData.countryName || 'Global',
      });

      if (deepDiveData.crumbs.length > 0) {
        graph.push({
          '@type': 'BreadcrumbList',
          itemListElement: deepDiveData.crumbs.map((cr, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: cr.label,
            item: cr.href ? `https://earthmap.live${cr.href}` : canonicalUrl,
          })),
        });
      }

      if (deepDiveData.faqs.length > 0) {
        graph.push({
          '@type': 'FAQPage',
          mainEntity: deepDiveData.faqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: { '@type': 'Answer', text: f.answer },
          })),
        });
      }
    } else {
      // 3. Global Weather Alerts Hub + Daily Alert Ranking Tour ItemList
      const topBoard = globalData.boards[0]?.rows ?? [];
      const totalAlerts = globalData.stats[0]?.value || '';
      const leaderSummary = topBoard
        .slice(0, 3)
        .map((r) => `#${r.rank} ${r.country} (${formatNumber(r.alerts)})`)
        .join(', ');

      title = `Global Weather Alerts & Daily Ranking Tour (${todayUtc}) — EarthMap`;
      description = (
        totalAlerts && leaderSummary
          ? `${totalAlerts} active global weather alerts led by ${leaderSummary}. Explore the daily country alert ranking tour on live satellite maps.`
          : globalData.lede || description
      ).slice(0, 160);

      graph.push({
        '@type': 'Dataset',
        name: `Global Weather Alerts Feed — ${todayUtc}`,
        description,
        url: canonicalUrl,
        dateModified: globalData.feedIso || new Date().toISOString(),
        spatialCoverage: 'Global',
      });

      if (topBoard.length > 0) {
        graph.push({
          '@type': 'ItemList',
          name: `Daily Global Weather Alert Ranking Tour (${todayUtc})`,
          description:
            'Daily automated leaderboard ranking countries by active weather warnings, extreme/severe alerts, and exposed population.',
          numberOfItems: topBoard.length,
          itemListOrder: 'https://schema.org/ItemListOrderAscending',
          itemListElement: topBoard.slice(0, 15).map((r) => ({
            '@type': 'ListItem',
            position: r.rank,
            name: r.country,
            url: `https://earthmap.live${r.countryHref}`,
            description: `${formatNumber(r.alerts)} active alerts (${r.extremeSevere} extreme/severe), ~${formatCompact(r.exposedPopulation)} exposed, lead hazard: ${r.topHazard}`,
          })),
        });
      }

      if (globalData.faqs.length > 0) {
        graph.push({
          '@type': 'FAQPage',
          mainEntity: globalData.faqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: { '@type': 'Answer', text: f.answer },
          })),
        });
      }
    }

    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertCanonical(canonicalUrl);
    upsertJsonLd({ '@context': 'https://schema.org', '@graph': graph });
  }, [activePath, globalData, deepDiveData, floodData, satellitesData]);

  return null;
}
