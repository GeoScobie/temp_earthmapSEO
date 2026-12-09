import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Globe,
  Layers,
  Moon,
  Pause,
  Play,
  RefreshCw,
  Search,
  Sun,
  TrendingUp,
  Users,
  Waves,
  X,
} from 'lucide-react';
import { getCountryOverviewZoom, lookupCoords } from '../data/geoCoords';
import type { FloodCountryCard, FloodPageData, FloodSeveritySegment } from '../types/alerts';
import { CountryFlag, getCountryIso } from './CountryFlag';

interface FloodsViewProps {
  data: FloodPageData;
  isLoading: boolean;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onRefresh: () => void;
  onNavigatePath: (path: string | null) => void;
}

interface FloodTourStop {
  country: FloodCountryCard;
  lon: number;
  lat: number;
  zoom: number;
}

const HERO_IMAGE_PATH = '/src/assets/images/orbital_earth_atmosphere_1796688093197.jpg';
const LOOP_HOURS = [3, 6, 12, 24] as const;
const FLOOD_TOUR_DWELL_MS = 10000;
const FLOOD_INFOBOX_TUCK_MS = 5200;
const FLOOD_TICK_MS = 50;

type MapLayerMode = 'floods,sat' | 'floods' | 'sat';

interface ParsedFloodMetrics {
  forecasts: number | null;
  new24h: number | null;
  veryLikely: number | null;
  popLabel: string | null;
  popValue: number;
  places: number | null;
}

function parseFloodCountryMetrics(statsText: string, barLabel?: string): ParsedFloodMetrics {
  const forecastsM = statsText.match(/(\d+)\s+forecasts?/i);
  const newM = statsText.match(/(\d+)\s+new\s+in\s+24\s*h/i);
  const vlM = statsText.match(/(\d+)\s+very\s+likely/i);
  const popM = statsText.match(/[≈~]\s*([\d.]+)\s*([kmb])?/i);
  const placesM = barLabel?.match(/(\d[\d,]*)\s+places/i);

  let popValue = 0;
  let popLabel: string | null = null;
  if (popM) {
    const base = parseFloat(popM[1]) || 0;
    const unit = (popM[2] || '').toLowerCase();
    const mult = unit === 'b' ? 1e9 : unit === 'm' ? 1e6 : unit === 'k' ? 1e3 : 1;
    popValue = base * mult;
    popLabel = `${popM[1]}${unit ? unit.toUpperCase() : ''}`;
  }

  return {
    forecasts: forecastsM ? parseInt(forecastsM[1], 10) : null,
    new24h: newM ? parseInt(newM[1], 10) : null,
    veryLikely: vlM ? parseInt(vlM[1], 10) : null,
    popLabel,
    popValue,
    places: placesM ? parseInt(placesM[1].replace(/,/g, ''), 10) : null,
  };
}

function formatTotalPop(total: number): string {
  if (total >= 1e6) {
    const m = total / 1e6;
    return `~${m >= 10 ? m.toFixed(1) : m.toFixed(2)}M`;
  }
  if (total >= 1e3) {
    return `~${Math.round(total / 1e3)}K`;
  }
  return `~${Math.round(total)}`;
}

function buildFloodStopUrl(
  stop: FloodTourStop,
  layerMode: MapLayerMode,
  hours: number,
  looping: boolean
): string {
  const params = new URLSearchParams();
  params.set('embed', '1');
  params.set('center', `${stop.lon},${stop.lat}`);
  params.set('zoom', String(stop.zoom));
  params.set('layers', layerMode);
  params.set('loop', looping ? '1' : '0');
  params.set('hours', String(hours));
  return `https://earthmap.live/?${params.toString()}`;
}

function getFloodTierMeta(tier: string) {
  const k = tier.toLowerCase();
  if (k.includes('high') || k.includes('very likely') || k.includes('red')) {
    return {
      text: 'text-rose-600 dark:text-rose-400',
      glyph: '▲',
      bar: 'bg-rose-600',
    };
  }
  if (k.includes('elevated') || k.includes('orange') || k.includes('yellow')) {
    return {
      text: 'text-amber-600 dark:text-amber-400',
      glyph: '◆',
      bar: 'bg-amber-500',
    };
  }
  if (k.includes('ended')) {
    return {
      text: 'text-slate-500 dark:text-slate-400',
      glyph: '○',
      bar: 'bg-slate-400',
    };
  }
  return {
    text: 'text-sky-600 dark:text-sky-400',
    glyph: '●',
    bar: 'bg-sky-500',
  };
}

function getSegmentColor(kind: FloodSeveritySegment['kind']) {
  switch (kind) {
    case 'red':
      return 'bg-rose-600';
    case 'orange':
      return 'bg-orange-500';
    case 'yellow':
      return 'bg-amber-400';
    default:
      return 'bg-sky-500';
  }
}

export function FloodsView({
  data,
  isLoading,
  theme,
  onToggleTheme,
  onRefresh,
  onNavigatePath,
}: FloodsViewProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [layerMode, setLayerMode] = useState<MapLayerMode>('floods,sat');
  const [hours, setHours] = useState<(typeof LOOP_HOURS)[number]>(6);
  const [looping, setLooping] = useState(true);

  const [tierFilter, setTierFilter] = useState<'all' | 'High' | 'Elevated' | 'Likely'>('all');
  const [countryQuery, setCountryQuery] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const [showAllCities, setShowAllCities] = useState(false);

  // Build ranked country tour stops on the Global Floods hub
  const floodTourStops = useMemo<FloodTourStop[]>(() => {
    if (data.pageType !== 'hub' || data.countries.length === 0) return [];
    const out: FloodTourStop[] = [];
    for (const c of data.countries) {
      const coords = lookupCoords(c.country);
      if (!coords) continue;
      out.push({
        country: c,
        lon: coords.lon,
        lat: coords.lat,
        zoom: getCountryOverviewZoom(coords.zoom),
      });
    }
    return out;
  }, [data.pageType, data.countries]);

  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const [isTourMode, setIsTourMode] = useState(() => floodTourStops.length > 0);
  const [isTourPlaying, setIsTourPlaying] = useState(
    () => !prefersReducedMotion && floodTourStops.length > 1
  );
  const [tourIndex, setTourIndex] = useState(0);
  const [summaryOpen, setSummaryOpen] = useState(true);
  const [isCardHovered, setIsCardHovered] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const manualToggleStopRef = useRef<number | null>(null);

  const safeTourIndex = floodTourStops.length > 0 ? tourIndex % floodTourStops.length : 0;
  const activeStop = isTourMode && floodTourStops.length > 0 ? floodTourStops[safeTourIndex] : null;
  const nextStop =
    isTourMode && floodTourStops.length > 1
      ? floodTourStops[(safeTourIndex + 1) % floodTourStops.length]
      : null;

  const baseMapUrl = useMemo(() => {
    try {
      const url = new URL(data.mapIframeSrc);
      url.searchParams.set('layers', layerMode);
      url.searchParams.set('hours', String(hours));
      url.searchParams.set('loop', looping ? '1' : '0');
      return url.toString();
    } catch {
      return `https://earthmap.live/?embed=1&fit=world&layers=${encodeURIComponent(layerMode)}&minZoom=2&maxZoom=7&loop=${looping ? 1 : 0}&hours=${hours}`;
    }
  }, [data.mapIframeSrc, layerMode, hours, looping]);

  const currentMapUrl = useMemo(
    () => (activeStop ? buildFloodStopUrl(activeStop, layerMode, hours, looping) : baseMapUrl),
    [activeStop, layerMode, hours, looping, baseMapUrl]
  );

  const preloadMapUrl = useMemo(
    () => (nextStop ? buildFloodStopUrl(nextStop, layerMode, hours, looping) : null),
    [nextStop, layerMode, hours, looping]
  );

  // Double-buffered iframe slots for smooth panning down the Floods leaderboard
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const [slotUrls, setSlotUrls] = useState<[string, string | null]>(() => [
    currentMapUrl,
    preloadMapUrl,
  ]);
  const [slotLoaded, setSlotLoaded] = useState<[boolean, boolean]>([false, false]);

  const activeSlotRef = useRef<0 | 1>(activeSlot);
  const slotUrlsRef = useRef<[string, string | null]>(slotUrls);
  activeSlotRef.current = activeSlot;
  slotUrlsRef.current = slotUrls;

  useEffect(() => {
    const curSlot = activeSlotRef.current;
    const standbySlot: 0 | 1 = curSlot === 0 ? 1 : 0;
    const curUrls = slotUrlsRef.current;

    if (curUrls[curSlot] === currentMapUrl) {
      if (preloadMapUrl && curUrls[standbySlot] !== preloadMapUrl) {
        const nextUrls: [string, string | null] = [...curUrls] as [string, string | null];
        nextUrls[standbySlot] = preloadMapUrl;
        setSlotUrls(nextUrls);
        setSlotLoaded((loaded) => {
          const next: [boolean, boolean] = [...loaded] as [boolean, boolean];
          next[standbySlot] = false;
          return next;
        });
      }
      return;
    }

    if (curUrls[standbySlot] === currentMapUrl) {
      setActiveSlot(standbySlot);
      return;
    }

    const nextUrls: [string, string | null] = [...curUrls] as [string, string | null];
    nextUrls[standbySlot] = currentMapUrl;
    setSlotUrls(nextUrls);
    setSlotLoaded((loaded) => {
      const next: [boolean, boolean] = [...loaded] as [boolean, boolean];
      next[standbySlot] = false;
      return next;
    });
    setActiveSlot(standbySlot);
  }, [currentMapUrl, preloadMapUrl]);

  useEffect(() => {
    if (!preloadMapUrl) return;
    const standbySlot: 0 | 1 = activeSlot === 0 ? 1 : 0;
    if (slotUrls[standbySlot] === preloadMapUrl) return;
    if (slotUrls[activeSlot] !== currentMapUrl) return;

    const timer = window.setTimeout(() => {
      setSlotUrls((prev) => {
        if (prev[standbySlot] === preloadMapUrl) return prev;
        const next: [string, string | null] = [...prev] as [string, string | null];
        next[standbySlot] = preloadMapUrl;
        return next;
      });
      setSlotLoaded((prev) => {
        const next: [boolean, boolean] = [...prev] as [boolean, boolean];
        next[standbySlot] = false;
        return next;
      });
    }, 750);

    return () => window.clearTimeout(timer);
  }, [activeSlot, currentMapUrl, preloadMapUrl, slotUrls]);

  const activeIframeLoaded = slotLoaded[activeSlot];

  const stepTour = useCallback(
    (delta: number) => {
      if (floodTourStops.length === 0) return;
      manualToggleStopRef.current = null;
      setIsTourMode(true);
      setTourIndex((prev) => (prev + delta + floodTourStops.length) % floodTourStops.length);
      setSummaryOpen(true);
      setElapsedMs(0);
    },
    [floodTourStops.length]
  );

  // 10-second auto-advance timer with infobox expand → tuck → pan → re-expand cycle
  useEffect(() => {
    if (
      !isTourMode ||
      !isTourPlaying ||
      floodTourStops.length < 2 ||
      isCardHovered ||
      !activeIframeLoaded
    ) {
      return;
    }

    const interval = window.setInterval(() => {
      setElapsedMs((prev) => {
        const next = prev + FLOOD_TICK_MS;
        if (next >= FLOOD_TOUR_DWELL_MS) {
          manualToggleStopRef.current = null;
          setTourIndex((idx) => (idx + 1) % floodTourStops.length);
          setSummaryOpen(true);
          return 0;
        }
        return next;
      });
    }, FLOOD_TICK_MS);

    return () => window.clearInterval(interval);
  }, [isTourMode, isTourPlaying, floodTourStops.length, isCardHovered, activeIframeLoaded]);

  useEffect(() => {
    if (!isTourMode || !isTourPlaying || isCardHovered) return;
    if (manualToggleStopRef.current === safeTourIndex) return;
    if (elapsedMs >= FLOOD_INFOBOX_TUCK_MS && summaryOpen) {
      setSummaryOpen(false);
    } else if (elapsedMs < FLOOD_INFOBOX_TUCK_MS && !summaryOpen) {
      setSummaryOpen(true);
    }
  }, [elapsedMs, isTourMode, isTourPlaying, isCardHovered, safeTourIndex, summaryOpen]);

  const handleToggleTour = () => {
    if (!isTourMode) {
      manualToggleStopRef.current = null;
      setIsTourMode(true);
      setIsTourPlaying(true);
      setSummaryOpen(true);
      setElapsedMs(0);
      return;
    }
    setIsTourPlaying((prev) => !prev);
  };

  const progressPct = Math.min(100, (elapsedMs / FLOOD_TOUR_DWELL_MS) * 100);

  const filteredCountries = useMemo(() => {
    const q = countryQuery.trim().toLowerCase();
    return data.countries.filter((c) => {
      if (tierFilter !== 'all' && c.tier !== tierFilter) return false;
      if (!q) return true;
      return (
        c.country.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.subLinks.some((s) => s.label.toLowerCase().includes(q))
      );
    });
  }, [data.countries, tierFilter, countryQuery]);

  const filteredCities = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    if (!q) return data.cities;
    return data.cities.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q)
    );
  }, [data.cities, cityQuery]);

  const displayedCities = showAllCities ? filteredCities : filteredCities.slice(0, 15);

  const weatherCountryPath = useMemo(() => {
    if (!data.countryName) return null;
    const iso = getCountryIso(data.countryName);
    if (!iso || iso === 'REGION') return null;
    return `/weather/${iso.toLowerCase()}/`;
  }, [data.countryName]);

  const floodHubSummary = useMemo(() => {
    if (data.pageType !== 'hub') return null;
    const findStat = (needle: string) =>
      data.stats.find((s) => s.label.toLowerCase().includes(needle));
    const activeForecasts = findStat('active forecast')?.value ?? String(data.events.length);
    const new24h = findStat('new in 24')?.num ?? 0;
    const veryLikely = findStat('very likely')?.num ?? 0;
    const countriesCount = findStat('countr')?.value ?? String(data.countries.length);
    const officialWarnPlaces = findStat('official warning')?.num ?? 0;

    let totalPop = 0;
    let totalPlaces = 0;
    for (const c of data.countries) {
      const m = parseFloodCountryMetrics(c.statsText, c.barLabel);
      totalPop += m.popValue;
      if (m.places) totalPlaces += m.places;
    }

    return {
      activeForecasts,
      new24h,
      veryLikely,
      countriesCount,
      officialWarnPlaces,
      totalPopLabel: totalPop > 0 ? formatTotalPop(totalPop) : null,
      totalPlaces,
      topCountry: data.countries[0]?.country,
    };
  }, [data.pageType, data.stats, data.countries, data.events.length]);

  const effectiveStats = useMemo(() => {
    if (data.stats.length > 0) return data.stats.slice(0, 4);
    const out: Array<{ value: string; label: string; hot?: boolean }> = [];
    if (data.events.length > 0) {
      out.push({ value: String(data.events.length), label: 'Active forecast areas' });
    }
    if (data.states.length > 0) {
      out.push({ value: String(data.states.length), label: 'States & regions' });
    }
    if (data.cities.length > 0) {
      out.push({ value: String(data.cities.length), label: 'Cities in forecast areas' });
    }
    if (data.placesInfographicPop) {
      out.push({ value: data.placesInfographicPop, label: 'Est. population in area', hot: true });
    }
    if (data.ended.length > 0 && out.length < 4) {
      out.push({ value: String(data.ended.length), label: 'Ended in last 24h' });
    }
    return out.slice(0, 4);
  }, [data.stats, data.events.length, data.states.length, data.cities.length, data.placesInfographicPop, data.ended.length]);

  const handleLink = (href?: string) => {
    if (!href) return;
    if (href.startsWith('/floods/') || href.startsWith('/weather/')) {
      onNavigatePath(href);
    }
  };

  return (
    <article>
      {/* Orbital Floods Hero */}
      <section className="relative overflow-hidden border-b border-slate-200 dark:border-slate-800/80 bg-[#081322]">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {!imgFailed ? (
            <img
              src={HERO_IMAGE_PATH}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover object-center opacity-45"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-[#070D18] via-[#0B223C] to-[#070B12]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-[#070B12]/90 via-[#081629]/78 to-[#070B12]/96" />
        </div>

        <div className="relative mx-auto max-w-[1360px] px-4 pt-7 pb-0 sm:px-6 lg:px-8 lg:pt-10">
          {/* Breadcrumbs + Utility Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 text-xs text-slate-300">
            <div className="flex flex-wrap items-center gap-2">
              {data.pageType !== 'hub' ? (
                <button
                  type="button"
                  onClick={() => onNavigatePath('/floods/')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Global Floods</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigatePath(null)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Global Weather Alerts</span>
                </button>
              )}

              <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5">
                {data.crumbs.length > 0 ? (
                  data.crumbs.map((crumb, idx) => {
                    const isLast = idx === data.crumbs.length - 1;
                    return (
                      <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1.5">
                        {idx > 0 && (
                          <span aria-hidden="true" className="text-slate-600">
                            /
                          </span>
                        )}
                        {!isLast && crumb.href ? (
                          <button
                            type="button"
                            onClick={() => handleLink(crumb.href)}
                            className="text-sky-300 hover:text-sky-200 transition-colors cursor-pointer"
                          >
                            {crumb.label}
                          </button>
                        ) : (
                          <span className="text-slate-200 font-medium">{crumb.label}</span>
                        )}
                      </span>
                    );
                  })
                ) : (
                  <>
                    <span className="text-sky-300">EarthMap Live</span>
                    <span aria-hidden="true" className="text-slate-600">/</span>
                    <span className="text-slate-200 font-medium">Live Flood Forecasts</span>
                  </>
                )}
              </nav>

              <span aria-hidden="true" className="hidden sm:inline text-slate-600">
                ·
              </span>
              <span className="hidden sm:inline font-mono tabular-nums text-slate-400">
                Updated {data.feedLabel}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRefresh}
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-white/10 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{isLoading ? 'Syncing' : 'Refresh'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                    <span>Daylight</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                    <span>Obsidian</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Title + Flag + Status Metadata */}
          <div className="max-w-4xl pb-7 lg:pb-9">
            {data.statusChips.length > 0 && (
              <div className="mb-2.5 flex flex-wrap items-center gap-2 text-xs font-medium">
                {data.statusChips.map((chip, idx) => {
                  const tm = getFloodTierMeta(chip);
                  return (
                    <span key={chip} className="inline-flex items-center gap-1.5">
                      {idx > 0 && <span className="text-slate-600" aria-hidden="true">·</span>}
                      <span className={tm.text}>
                        {tm.glyph} {chip}
                      </span>
                    </span>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-4">
              {data.countryName ? (
                <CountryFlag
                  country={data.countryName}
                  className="w-11 h-7 sm:w-12 sm:h-8 rounded-[4px] ring-1 ring-white/25"
                />
              ) : (
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/30">
                  <Waves className="h-6 w-6" aria-hidden="true" />
                </span>
              )}
              <h1
                className="font-display text-2xl font-bold tracking-tight text-white sm:text-4xl lg:text-[2.5rem] lg:leading-[1.14]"
                style={{ textWrap: 'balance' }}
              >
                {data.title}
              </h1>
            </div>

            {(data.lede || data.locationLine) && (
              <p className="mt-3 text-base leading-relaxed text-slate-300 sm:text-lg max-w-3xl">
                {data.lede || data.locationLine}
              </p>
            )}

            {/* Cross-Hub Navigation Links */}
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
              {weatherCountryPath && (
                <button
                  type="button"
                  onClick={() => onNavigatePath(weatherCountryPath)}
                  className="inline-flex items-center gap-1 font-medium text-sky-300 hover:text-sky-200 hover:underline transition-colors cursor-pointer"
                >
                  <span>View all {data.countryName} weather alerts</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigatePath('/weather/alerts/flood/')}
                className="inline-flex items-center gap-1 font-medium text-sky-300 hover:text-sky-200 hover:underline transition-colors cursor-pointer"
              >
                <span>Global flood &amp; heavy rain warnings</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigatePath('/satellites/loops/')}
                className="inline-flex items-center gap-1 font-medium text-slate-300 hover:text-white hover:underline transition-colors cursor-pointer"
              >
                <span>Satellite loops</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* 4-Column Executive KPI Strip (Combined Forecasts + New-in-24h Icon & Population Stat on Hub) */}
          {floodHubSummary ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-white/12 divide-y lg:divide-y-0 sm:divide-x divide-white/10">
              <div className="py-5 sm:pr-6">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400 font-lexend">
                  <Waves className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                  <span>Active forecasts</span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <span className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-white tabular-nums">
                    {floodHubSummary.activeForecasts}
                  </span>
                  {floodHubSummary.new24h > 0 && (
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-sky-300 tabular-nums">
                      <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>+{floodHubSummary.new24h} in 24h</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="py-5 sm:px-6">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400 font-lexend">
                  <AlertTriangle className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                  <span>High-confidence risk</span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <span
                    className={`font-mono text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums ${
                      floodHubSummary.veryLikely > 0 ? 'text-rose-400' : 'text-white'
                    }`}
                  >
                    {floodHubSummary.veryLikely}
                  </span>
                  <span className="text-xs text-slate-400 tabular-nums">
                    very likely · {floodHubSummary.officialWarnPlaces} warned
                  </span>
                </div>
              </div>

              <div className="py-5 sm:px-6">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400 font-lexend">
                  <Globe className="h-3.5 w-3.5 text-teal-400" aria-hidden="true" />
                  <span>Countries tracked</span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                  <span className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-white tabular-nums">
                    {floodHubSummary.countriesCount}
                  </span>
                  {floodHubSummary.topCountry && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                      <CountryFlag country={floodHubSummary.topCountry} className="w-4 h-2.5" />
                      <span>Led by {floodHubSummary.topCountry}</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="py-5 sm:pl-6">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400 font-lexend">
                  <Users className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  <span>People in forecast areas</span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <span className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-white tabular-nums">
                    {floodHubSummary.totalPopLabel || `${data.cities.length}+`}
                  </span>
                  {floodHubSummary.totalPlaces > 0 && (
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      {floodHubSummary.totalPlaces.toLocaleString()} places
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : effectiveStats.length > 0 ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-white/12 divide-y lg:divide-y-0 sm:divide-x divide-white/10">
              {effectiveStats.map((stat, idx) => (
                <div
                  key={`${stat.label}-${idx}`}
                  className={`py-5 ${idx === 0 ? 'sm:pr-6' : idx === effectiveStats.length - 1 ? 'sm:pl-6' : 'sm:px-6'}`}
                >
                  <div className="text-xs font-medium text-slate-400 font-lexend capitalize">
                    {stat.label}
                  </div>
                  <div
                    className={`mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums ${
                      stat.hot ? 'text-rose-400' : 'text-white'
                    }`}
                  >
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {/* Interactive Floods + Satellite Map Viewport */}
      <section className="mx-auto max-w-[1360px] px-4 pt-8 pb-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-4 py-3">
            {/* Tour Toggle + Layer Switcher */}
            <div className="flex flex-wrap items-center gap-2">
              {floodTourStops.length > 0 && (
                <div className="flex items-center gap-1 pr-2 border-r border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={handleToggleTour}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isTourMode
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    {isTourMode && isTourPlaying ? (
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Top Floods Tour</span>
                    {isTourMode && (
                      <span className="font-mono text-[11px] opacity-85 tabular-nums">
                        #{safeTourIndex + 1}/{floodTourStops.length}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsTourMode(false);
                      setIsTourPlaying(false);
                      setElapsedMs(0);
                    }}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      !isTourMode
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    Global View
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-sky-500 shrink-0" aria-hidden="true" />
                <div
                  role="group"
                  aria-label="Map overlay layers"
                  className="flex items-center gap-0.5 rounded-md border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#090F1A] p-0.5"
                >
                  {(
                    [
                      ['floods,sat', 'Floods + Satellite'],
                      ['floods', 'Floods Only'],
                      ['sat', 'Satellite Only'],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setLayerMode(mode)}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        layerMode === mode
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Time Loop Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <div
                role="group"
                aria-label="Satellite time window"
                className="flex items-center rounded-md border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#090F1A] p-0.5"
              >
                {LOOP_HOURS.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHours(h)}
                    className={`px-2 py-1 font-mono text-[11px] font-medium rounded transition-colors cursor-pointer ${
                      hours === h
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {h}h
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setLooping((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#090F1A] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {looping ? (
                  <>
                    <Pause className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
                    <span>Looping</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span>Static</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="relative w-full h-[460px] sm:h-[520px] lg:h-[580px] bg-[#07101E] overflow-hidden">
            {!activeIframeLoaded && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#07101E] text-slate-300">
                <Globe
                  className="h-7 w-7 text-sky-400 animate-spin"
                  style={{ animationDuration: '4s' }}
                  aria-hidden="true"
                />
                <p className="text-xs font-mono text-slate-400">
                  Loading live flood forecast polygons · {activeStop ? activeStop.country.country : data.title}
                </p>
              </div>
            )}

            {/* Double-buffered map frames for smooth crossfade panning down the Floods leaderboard */}
            {([0, 1] as const).map((slotIdx) => {
              const url = slotUrls[slotIdx];
              if (!url) return null;
              const isActive = activeSlot === slotIdx;
              return (
                <iframe
                  key={`flood-slot-${slotIdx}-${url}`}
                  src={url}
                  title={`Live flood forecast map for ${
                    isActive && activeStop ? activeStop.country.country : data.title
                  }`}
                  loading="eager"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                  onLoad={() =>
                    setSlotLoaded((prev) => {
                      if (prev[slotIdx]) return prev;
                      const next: [boolean, boolean] = [...prev] as [boolean, boolean];
                      next[slotIdx] = true;
                      return next;
                    })
                  }
                  aria-hidden={!isActive}
                  tabIndex={isActive ? 0 : -1}
                  className={`absolute inset-0 h-full w-full border-0 transition-all duration-700 ease-out ${
                    isActive
                      ? 'z-[2] opacity-100 scale-100 pointer-events-auto'
                      : 'z-[1] opacity-0 scale-[1.03] pointer-events-none'
                  }`}
                />
              );
            })}

            {/* Cycling Top-Left Flood Severity Leaderboard Infobox */}
            {activeStop && (
              <div
                onMouseEnter={() => {
                  setIsCardHovered(true);
                  setSummaryOpen(true);
                }}
                onMouseLeave={() => setIsCardHovered(false)}
                className="absolute top-3.5 left-3.5 right-3.5 sm:right-auto sm:w-[392px] z-20"
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${activeStop.country.country}-${activeStop.country.rank}`}
                    initial={{ opacity: 0, y: -12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden rounded-xl border border-white/15 bg-[#080E1A]/92 text-white shadow-2xl backdrop-blur-md"
                  >
                    {/* Infobox Header Strip */}
                    <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono text-xs font-semibold text-sky-400 tabular-nums shrink-0">
                          #{activeStop.country.rank}
                        </span>
                        <CountryFlag
                          country={activeStop.country.country}
                          className="w-5 h-3.5 rounded-[2px] ring-1 ring-white/20"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            manualToggleStopRef.current = safeTourIndex;
                            setSummaryOpen((prev) => !prev);
                          }}
                          className="truncate font-display text-sm font-bold tracking-tight text-white hover:text-sky-300 transition-colors text-left cursor-pointer"
                        >
                          {activeStop.country.country}
                        </button>
                        {!summaryOpen && (
                          <span
                            className={`hidden xs:inline font-mono text-[11px] font-medium shrink-0 ${
                              getFloodTierMeta(activeStop.country.tier).text
                            }`}
                          >
                            · {getFloodTierMeta(activeStop.country.tier).glyph} {activeStop.country.tier}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        {floodTourStops.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={() => stepTour(-1)}
                              aria-label="Previous flood country"
                              title="Previous country"
                              className="rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                            >
                              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={handleToggleTour}
                              aria-label={isTourPlaying ? 'Pause flood tour' : 'Play flood tour'}
                              title={isTourPlaying ? 'Pause auto-pan' : 'Resume auto-pan'}
                              className="rounded-md p-1 text-sky-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                            >
                              {isTourPlaying ? (
                                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => stepTour(1)}
                              aria-label="Next flood country"
                              title="Next country"
                              className="rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                            >
                              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            manualToggleStopRef.current = safeTourIndex;
                            setSummaryOpen((prev) => !prev);
                          }}
                          aria-expanded={summaryOpen}
                          aria-label={summaryOpen ? 'Collapse flood summary' : 'Expand flood summary'}
                          className="ml-0.5 rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                        >
                          {summaryOpen ? (
                            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Collapsible Flood Summary Body */}
                    <AnimatePresence initial={false}>
                      {summaryOpen && (
                        <motion.div
                          key="flood-summary-body"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden border-t border-white/10"
                        >
                          <div className="px-3.5 py-3 space-y-2.5">
                            {/* Flood Severity Tier + Stats Summary */}
                            <div className="flex items-start justify-between gap-2 text-xs">
                              <span
                                className={`inline-flex items-center gap-1.5 font-semibold shrink-0 ${
                                  getFloodTierMeta(activeStop.country.tier).text
                                }`}
                              >
                                <span aria-hidden="true">
                                  {getFloodTierMeta(activeStop.country.tier).glyph}
                                </span>
                                <span>{activeStop.country.tier} risk</span>
                              </span>
                              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                                {activeStop.lat.toFixed(1)}°, {activeStop.lon.toFixed(1)}°
                              </span>
                            </div>

                            {(() => {
                              const m = parseFloodCountryMetrics(
                                activeStop.country.statsText,
                                activeStop.country.barLabel
                              );
                              if (m.forecasts === null && !m.popLabel) {
                                return (
                                  <p className="text-xs leading-relaxed text-slate-200 tabular-nums">
                                    {activeStop.country.statsText}
                                  </p>
                                );
                              }
                              return (
                                <div className="grid grid-cols-3 divide-x divide-white/10 border-y border-white/10 py-2">
                                  <div className="pr-2">
                                    <div className="text-[10px] text-slate-400">Forecasts</div>
                                    <div className="mt-0.5 flex items-baseline gap-1.5 font-mono text-sm font-semibold text-white tabular-nums">
                                      <span>{m.forecasts ?? 0}</span>
                                      {m.new24h ? (
                                        <span className="inline-flex items-center gap-0.5 text-[10px] text-sky-300">
                                          <TrendingUp className="h-2.5 w-2.5" aria-hidden="true" />
                                          +{m.new24h}
                                        </span>
                                      ) : null}
                                    </div>
                                  </div>
                                  <div className="px-2">
                                    <div className="text-[10px] text-slate-400">Est. pop.</div>
                                    <div className="mt-0.5 font-mono text-sm font-semibold text-white tabular-nums">
                                      {m.popLabel ? `~${m.popLabel}` : '—'}
                                    </div>
                                  </div>
                                  <div className="pl-2">
                                    <div className="text-[10px] text-slate-400">Places</div>
                                    <div className="mt-0.5 font-mono text-sm font-semibold text-white tabular-nums">
                                      {m.places !== null ? m.places.toLocaleString() : '—'}
                                    </div>
                                  </div>
                                </div>
                              );
                            })()}

                            {/* Multi-tier Severity Composition Bar */}
                            {activeStop.country.segments.length > 0 && (
                              <div
                                aria-label={activeStop.country.barLabel}
                                title={activeStop.country.barLabel}
                                className="flex h-1.5 w-full overflow-hidden rounded-full bg-white/10"
                              >
                                {activeStop.country.segments.map((seg, sIdx) => (
                                  <span
                                    key={`${seg.kind}-${sIdx}`}
                                    style={{ flexGrow: seg.weight }}
                                    className={`${getSegmentColor(seg.kind)} border-r border-[#080E1A] last:border-r-0`}
                                  />
                                ))}
                              </div>
                            )}

                            {/* Top Affected States / Cities Links */}
                            {activeStop.country.subLinks.length > 0 && (
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-400 pt-0.5">
                                <span>{activeStop.country.subLinksLabel || 'Areas:'}</span>
                                {activeStop.country.subLinks.slice(0, 3).map((sub, idx) => (
                                  <span key={sub.href} className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleLink(sub.href)}
                                      className="font-medium text-sky-300 hover:text-sky-200 hover:underline cursor-pointer"
                                    >
                                      {sub.label}
                                    </button>
                                    {idx < Math.min(activeStop.country.subLinks.length, 3) - 1 && (
                                      <span aria-hidden="true" className="text-slate-600">
                                        ·
                                      </span>
                                    )}
                                  </span>
                                ))}
                              </div>
                            )}

                            {/* Footer: Next Stop Preview + Inspect Country CTA */}
                            <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-2.5 text-xs">
                              {nextStop ? (
                                <button
                                  type="button"
                                  onClick={() => stepTour(1)}
                                  className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-slate-200 transition-colors truncate cursor-pointer"
                                >
                                  <span>{isCardHovered ? 'Paused · Next:' : 'Next:'}</span>
                                  <CountryFlag country={nextStop.country.country} className="w-3.5 h-2.5" />
                                  <span className="truncate font-medium text-slate-200">
                                    #{nextStop.country.rank} {nextStop.country.country}
                                  </span>
                                </button>
                              ) : (
                                <span className="text-[11px] text-slate-400">
                                  Ranked #{activeStop.country.rank} by flood severity
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={() => handleLink(activeStop.country.href)}
                                className="inline-flex items-center gap-1 font-semibold text-sky-300 hover:text-sky-200 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <span>Inspect</span>
                                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* 10-Second Auto-Pan Progress Hairline */}
                    {floodTourStops.length > 1 && (
                      <div className="h-[2px] w-full bg-white/10">
                        <div
                          className="h-full bg-sky-400 transition-[width] duration-75 ease-linear"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0A101B] px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-rose-600" aria-hidden="true" />
                <span>Red / Very likely</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-orange-500" aria-hidden="true" />
                <span>Orange warning</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-amber-400" aria-hidden="true" />
                <span>Yellow warning</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-sky-500" aria-hidden="true" />
                <span>Likely forecast area</span>
              </span>
            </div>

            <a
              href={`https://earthmap.live${data.path}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Open on EarthMap.live</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      {/* Event Places Exposure Summary (on Event Pages) */}
      {data.placesSummary && (
        <section className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-3xl">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Towns &amp; cities in this flood area
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {data.placesSummary}
              </p>
              {data.placesInfographicTowns && (
                <p className="mt-1.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                  {data.placesInfographicTowns}
                </p>
              )}
            </div>
            {data.placesInfographicPop && (
              <div className="shrink-0 sm:text-right border-t sm:border-t-0 sm:border-l border-slate-200 dark:border-slate-800 pt-3 sm:pt-0 sm:pl-6">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Population in area
                </div>
                <div className="font-mono text-3xl font-semibold text-amber-600 dark:text-amber-300 tabular-nums">
                  {data.placesInfographicPop}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Countries Ranked by Flood Severity (Global Floods Hub) */}
      {data.countries.length > 0 && (
        <section className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Countries ranked by flood severity
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Ranked by verified warning &amp; forecast tier first, then exposed population and affected areas.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-full sm:w-56">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={countryQuery}
                  onChange={(e) => setCountryQuery(e.target.value)}
                  placeholder="Filter country or state..."
                  aria-label="Filter flood countries"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] py-1.5 pl-8 pr-7 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                />
                {countryQuery && (
                  <button
                    type="button"
                    onClick={() => setCountryQuery('')}
                    aria-label="Clear filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div
                role="group"
                aria-label="Filter by flood severity tier"
                className="flex items-center gap-0.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#0E1522] p-1"
              >
                {(['all', 'High', 'Elevated', 'Likely'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setTierFilter(tier)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      tierFilter === tier
                        ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
                    }`}
                  >
                    {tier === 'all' ? 'All tiers' : tier}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
            {filteredCountries.map((item) => {
              const tierMeta = getFloodTierMeta(item.tier);
              const totalWeight = item.segments.reduce((s, seg) => s + seg.weight, 0) || 1;
              const metrics = parseFloodCountryMetrics(item.statsText, item.barLabel);
              return (
                <article
                  key={`${item.rank}-${item.href}`}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] p-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums shrink-0 w-5">
                          #{item.rank}
                        </span>
                        <CountryFlag country={item.country} className="w-5 h-3.5" />
                        <h3 className="font-lexend text-sm font-semibold text-slate-900 dark:text-white truncate">
                          <button
                            type="button"
                            onClick={() => handleLink(item.href)}
                            className="text-left hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                          >
                            {item.country}
                          </button>
                        </h3>
                      </div>

                      <span className={`text-xs font-semibold whitespace-nowrap shrink-0 ${tierMeta.text}`}>
                        {tierMeta.glyph} {item.tier}
                      </span>
                    </div>

                    {/* Compact Icon-Annotated Telemetry Row */}
                    {metrics.forecasts !== null || metrics.popLabel ? (
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {metrics.forecasts !== null && (
                          <span
                            title="Active flood forecasts"
                            className="inline-flex items-center gap-1"
                          >
                            <Waves className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
                            <strong className="font-semibold text-slate-900 dark:text-white">
                              {metrics.forecasts}
                            </strong>
                            <span className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                              {metrics.forecasts === 1 ? 'forecast' : 'forecasts'}
                            </span>
                          </span>
                        )}
                        {metrics.new24h !== null && metrics.new24h > 0 && (
                          <span
                            title="New in last 24 hours"
                            className="inline-flex items-center gap-0.5 text-sky-600 dark:text-sky-400 font-semibold"
                          >
                            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>+{metrics.new24h}</span>
                            <span className="font-sans font-normal text-[11px] opacity-80">24h</span>
                          </span>
                        )}
                        {metrics.veryLikely !== null && metrics.veryLikely > 0 && (
                          <span
                            title="Very likely flood areas"
                            className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-semibold"
                          >
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                            <span>{metrics.veryLikely} high</span>
                          </span>
                        )}
                        {metrics.popLabel && (
                          <span
                            title="Estimated population in forecast areas"
                            className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200 ml-auto"
                          >
                            <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                            <span>~{metrics.popLabel}</span>
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                        {item.statsText}
                      </p>
                    )}

                    {item.segments.length > 0 && (
                      <div className="mt-3" title={item.barLabel}>
                        <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          {item.segments.map((seg, sIdx) => (
                            <div
                              key={`${seg.kind}-${sIdx}`}
                              style={{ width: `${(seg.weight / totalWeight) * 100}%` }}
                              className={`${getSegmentColor(seg.kind)} h-full border-r border-white dark:border-[#0E1522] last:border-r-0`}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 min-w-0">
                      {item.subLinks.length > 0 ? (
                        <>
                          <span>{item.subLinksLabel || 'Areas'}:</span>
                          {item.subLinks.slice(0, 3).map((sub, idx) => (
                            <span key={`${sub.href}-${idx}`} className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleLink(sub.href)}
                                className="font-medium text-slate-800 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                              >
                                {sub.label}
                              </button>
                              {idx < Math.min(item.subLinks.length, 3) - 1 && (
                                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                                  ·
                                </span>
                              )}
                            </span>
                          ))}
                        </>
                      ) : (
                        <span>{item.barLabel || 'View active forecast polygons'}</span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleLink(item.href)}
                      aria-label={`Open ${item.country} flood forecasts`}
                      className="text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors shrink-0 cursor-pointer"
                    >
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* States & Regions Cards (Country Flood Pages) */}
      {data.states.length > 0 && (
        <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Flood forecasts by state &amp; region
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Select a state or province to track active and recently ended flood areas.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.states.map((st) => {
              const tm = getFloodTierMeta(st.tier);
              const totalWeight = st.segments.reduce((s, seg) => s + seg.weight, 0) || 1;
              return (
                <button
                  key={st.href}
                  type="button"
                  onClick={() => handleLink(st.href)}
                  className="group flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] p-5 text-left hover:border-sky-500/60 transition-colors cursor-pointer"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                        {st.name}
                      </h3>
                      <span className={`text-xs font-semibold shrink-0 ${tm.text}`}>
                        {tm.glyph} {st.tier}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {st.meta}
                    </p>
                  </div>
                  {st.segments.length > 0 && (
                    <div className="mt-4 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      {st.segments.map((seg, i) => (
                        <div
                          key={`${seg.kind}-${i}`}
                          style={{ width: `${(seg.weight / totalWeight) * 100}%` }}
                          className={`${getSegmentColor(seg.kind)} h-full`}
                        />
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Ranked Forecast Areas (Country / State Flood Pages) */}
      {data.events.length > 0 && (
        <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Forecast areas, ranked
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Highest likelihood and warned flood basins first. Click any forecast area to zoom in.
          </p>

          <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522]">
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {data.events.map((ev) => {
                const tm = getFloodTierMeta(ev.tier);
                return (
                  <li
                    key={`${ev.rank}-${ev.href}`}
                    className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50 dark:hover:bg-slate-800/35 transition-colors"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums pt-1 w-5 shrink-0">
                        {ev.rank}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <button
                            type="button"
                            onClick={() => handleLink(ev.href)}
                            className="font-display text-base font-semibold text-slate-900 dark:text-white hover:text-sky-600 dark:hover:text-sky-400 transition-colors text-left cursor-pointer"
                          >
                            {ev.title}
                          </button>
                          <span className={`text-xs font-semibold ${tm.text}`}>
                            {tm.glyph} {ev.chips.join(' · ') || ev.tier}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                          {ev.meta}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleLink(ev.href)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
                    >
                      <span>Inspect area</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      {/* Official Warnings in Flood Areas */}
      {data.warningGroups.length > 0 && (
        <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Towns &amp; cities with official warnings
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Populated places inside active flood forecast polygons that also carry a verified agency warning.
          </p>

          <div className="mt-5 space-y-4">
            {data.warningGroups.map((group) => (
              <div
                key={group.country}
                className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522]"
              >
                <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0A101B] px-5 py-3.5">
                  <div className="flex items-center gap-2.5">
                    <CountryFlag country={group.country} className="w-5 h-3.5" />
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      {group.country}
                    </h3>
                  </div>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {group.placesCountLabel}
                  </span>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {group.alerts.map((al, idx) => {
                    const color =
                      al.level === 'red'
                        ? 'text-rose-600 dark:text-rose-400'
                        : al.level === 'yellow'
                          ? 'text-amber-600 dark:text-amber-300'
                          : 'text-orange-600 dark:text-orange-400';
                    return (
                      <div key={`${al.title}-${idx}`} className="p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <AlertTriangle className={`h-4 w-4 shrink-0 ${color}`} aria-hidden="true" />
                            {al.href ? (
                              <a
                                href={al.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`font-display text-sm font-semibold hover:underline ${color}`}
                              >
                                {al.title}
                              </a>
                            ) : (
                              <span className={`font-display text-sm font-semibold ${color}`}>
                                {al.title}
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {al.issuer}
                          </span>
                        </div>

                        {al.places.length > 0 && (
                          <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                            {al.places.map((pl) => (
                              <button
                                key={`${pl.name}-${pl.href}`}
                                type="button"
                                onClick={() => handleLink(pl.href)}
                                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0A101B] px-3 py-2 text-left text-xs hover:border-sky-500/60 transition-colors cursor-pointer"
                              >
                                <span className="font-medium text-slate-900 dark:text-white truncate">
                                  {pl.name}
                                </span>
                                {pl.popLabel && (
                                  <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                                    {pl.popLabel}
                                  </span>
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Cities Most at Risk */}
      {data.cities.length > 0 && (
        <section className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {data.citiesTitle || 'Cities most at risk'}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Towns and metropolitan centers inside active flood forecast polygons, ranked by risk and population.
              </p>
            </div>

            <div className="relative w-full sm:w-60">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder="Search city or region..."
                aria-label="Filter cities at risk"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] py-1.5 pl-8 pr-7 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
              />
              {cityQuery && (
                <button
                  type="button"
                  onClick={() => setCityQuery('')}
                  aria-label="Clear city search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 pl-5 pr-2 w-12">#</th>
                    <th className="py-3 px-3">City / Town</th>
                    <th className="py-3 px-3">Region</th>
                    <th className="py-3 px-3">Flood likelihood</th>
                    <th className="py-3 px-3 text-right">Population</th>
                    <th className="py-3 pl-3 pr-5 text-right">Forecast</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {displayedCities.map((city) => {
                    const tm = getFloodTierMeta(city.tierLabel);
                    return (
                      <tr
                        key={`${city.rank}-${city.name}-${city.href}`}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/35 transition-colors"
                      >
                        <td className="py-3 pl-5 pr-2 font-mono text-xs text-slate-400 tabular-nums">
                          {city.rank}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            {city.country && <CountryFlag country={city.country} className="w-5 h-3.5" />}
                            <button
                              type="button"
                              onClick={() => handleLink(city.href)}
                              className="font-semibold text-slate-900 dark:text-white hover:text-sky-600 dark:hover:text-sky-400 transition-colors text-left cursor-pointer"
                            >
                              {city.name}
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-400">
                          {city.region || city.country}
                        </td>
                        <td className="py-3 px-3 text-xs font-semibold whitespace-nowrap">
                          <span className={tm.text}>
                            {tm.glyph} {city.tierLabel}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="inline-flex items-center gap-2.5">
                            <div className="hidden sm:block h-1.5 w-20 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                              <div
                                style={{ width: `${Math.max(city.populationPct, 6)}%` }}
                                className={`h-full ${tm.bar}`}
                              />
                            </div>
                            <span className="font-mono text-xs font-medium text-slate-800 dark:text-slate-200 tabular-nums w-14 text-right">
                              {city.populationLabel || '–'}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right">
                          <button
                            type="button"
                            onClick={() => handleLink(city.href)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap cursor-pointer"
                          >
                            <span>View</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {filteredCities.length > 15 && (
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => setShowAllCities((prev) => !prev)}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-sky-500 transition-colors cursor-pointer"
              >
                {showAllCities
                  ? 'Show top 15 cities'
                  : `Show all ${filteredCities.length} cities at risk`}
              </button>
            </div>
          )}
        </section>
      )}

      {/* Nearby / Related Floods & Recently Ended */}
      {(data.nearby.length > 0 || data.ended.length > 0) && (
        <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {data.nearby.length > 0 && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] p-5">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Nearby &amp; related flood forecasts
                </h2>
                <ul className="mt-3.5 divide-y divide-slate-100 dark:divide-slate-800/70">
                  {data.nearby.map((item) => {
                    const tm = getFloodTierMeta(item.status);
                    return (
                      <li key={item.href} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                        <button
                          type="button"
                          onClick={() => handleLink(item.href)}
                          className="text-left font-medium text-slate-900 dark:text-white hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                        >
                          {item.label}
                        </button>
                        <span className={`text-xs font-semibold whitespace-nowrap shrink-0 ${tm.text}`}>
                          {tm.glyph} {item.status}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {data.ended.length > 0 && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] p-5">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Recently ended (last 24 hours)
                </h2>
                <ul className="mt-3.5 divide-y divide-slate-100 dark:divide-slate-800/70">
                  {data.ended.map((item) => (
                    <li key={item.href} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <button
                        type="button"
                        onClick={() => handleLink(item.href)}
                        className="text-left text-slate-700 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                      >
                        {item.label}
                      </button>
                      <span className="text-xs font-medium text-slate-400 shrink-0">
                        {item.status}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Other Countries with Flood Forecasts */}
      {data.otherCountries.length > 0 && (
        <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Other countries with active flood forecasts
          </h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {data.otherCountries.map((oc) => (
              <button
                key={oc.href}
                type="button"
                onClick={() => handleLink(oc.href)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-sky-500/70 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
              >
                <CountryFlag country={oc.country} className="w-4.5 h-3" />
                <span>{oc.country}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* How We Rank Floods Methodology */}
      {data.tierDefs.length > 0 && (
        <section
          id="flood-methodology"
          className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70"
        >
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                How we rank floods
              </h2>
              {data.tierIntro && (
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {data.tierIntro}
                </p>
              )}
            </div>
            <div className="lg:col-span-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {data.tierDefs.map((def) => {
                const tm = getFloodTierMeta(def.tier);
                return (
                  <div
                    key={def.tier}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] p-4"
                  >
                    <div className={`font-display text-sm font-bold ${tm.text}`}>
                      {tm.glyph} {def.tier}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {def.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </article>
  );
}
