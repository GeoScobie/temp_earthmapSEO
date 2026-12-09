import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Globe,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  QUICK_REGIONS,
  WORLD_FOCUS,
  getCountryOverviewZoom,
  lookupCoords,
  resolveEarthMapUrl,
} from '../data/geoCoords';
import type { LeaderboardRow, MapFocusTarget } from '../types/alerts';
import { formatCompact, formatNumber, getHazardStyle } from '../utils/formatters';
import { CountryFlag } from './CountryFlag';

interface SatelliteMapStageProps {
  focus: MapFocusTarget;
  onSelectFocus: (target: MapFocusTarget) => void;
  countryStatsLookup: Map<string, LeaderboardRow>;
  leaderboardRows: LeaderboardRow[];
  manualFocusNonce: number;
  onNavigatePath: (path: string) => void;
}

interface TourStop {
  row: LeaderboardRow;
  target: MapFocusTarget;
}

const LOOP_HOURS = [3, 6, 12, 24] as const;
const TOUR_DWELL_MS = 10000;
const INFOBOX_TUCK_MS = 5200;
const TICK_MS = 50;

const REGION_FLAG_MAP: Record<string, string> = {
  au: 'Australia',
  jp: 'Japan',
  us: 'United States',
  cn: 'China',
};

function buildEmbedUrl(target: MapFocusTarget, hours: number, looping: boolean): string {
  const params = new URLSearchParams();
  params.set('embed', '1');
  if (target.mode === 'center' && target.lon !== undefined && target.lat !== undefined) {
    params.set('center', `${target.lon},${target.lat}`);
    params.set('zoom', String(target.zoom ?? 5));
  } else {
    params.set('fit', 'world');
    params.set('minZoom', '2');
    params.set('maxZoom', '7');
  }
  params.set('loop', looping ? '1' : '0');
  params.set('hours', String(hours));
  return `https://earthmap.live/?${params.toString()}`;
}

function extractHazardSlug(href: string): string {
  const parts = href.replace(/^\/|\/$/g, '').split('/');
  return parts[parts.length - 1] || 'other';
}

export function SatelliteMapStage({
  focus,
  onSelectFocus,
  countryStatsLookup,
  leaderboardRows,
  manualFocusNonce,
  onNavigatePath,
}: SatelliteMapStageProps) {
  const [hours, setHours] = useState<(typeof LOOP_HOURS)[number]>(6);
  const [looping, setLooping] = useState(true);

  const tourStops = useMemo<TourStop[]>(() => {
    const out: TourStop[] = [];
    for (const row of leaderboardRows) {
      const coords = lookupCoords(row.country);
      if (!coords) continue;
      out.push({
        row,
        target: {
          id: `tour-${row.country.toLowerCase()}`,
          label: row.country,
          subtitle: `${row.topHazard} · #${row.rank} globally`,
          mode: 'center',
          lon: coords.lon,
          lat: coords.lat,
          zoom: getCountryOverviewZoom(coords.zoom),
          href: row.countryHref,
        },
      });
    }
    return out;
  }, [leaderboardRows]);

  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  // Start in Leaderboard Tour mode at #1 country, auto-panning every 10 seconds
  const [isTourMode, setIsTourMode] = useState(() => tourStops.length > 0);
  const [isTourPlaying, setIsTourPlaying] = useState(() => !prefersReducedMotion && tourStops.length > 1);
  const [tourIndex, setTourIndex] = useState(0);
  const [summaryOpen, setSummaryOpen] = useState(true);
  const [isCardHovered, setIsCardHovered] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const manualToggleStopRef = useRef<number | null>(null);

  // Sync out of tour mode if user clicked a country/city/subregion elsewhere on the page
  const lastNonceRef = useRef(manualFocusNonce);
  useEffect(() => {
    if (manualFocusNonce !== lastNonceRef.current) {
      lastNonceRef.current = manualFocusNonce;
      setIsTourMode(false);
      setIsTourPlaying(false);
      setElapsedMs(0);
      setSummaryOpen(true);
    }
  }, [manualFocusNonce]);

  // Ensure tourIndex stays within bounds when live data updates
  const safeTourIndex = tourStops.length > 0 ? tourIndex % tourStops.length : 0;
  const activeTourStop = isTourMode && tourStops.length > 0 ? tourStops[safeTourIndex] : null;
  const nextTourStop =
    isTourMode && tourStops.length > 1 ? tourStops[(safeTourIndex + 1) % tourStops.length] : null;

  const activeFocus: MapFocusTarget = activeTourStop ? activeTourStop.target : focus;

  const currentUrl = useMemo(
    () => buildEmbedUrl(activeFocus, hours, looping),
    [activeFocus, hours, looping]
  );

  const preloadUrl = useMemo(
    () => (nextTourStop ? buildEmbedUrl(nextTourStop.target, hours, looping) : null),
    [nextTourStop, hours, looping]
  );

  // Double-buffered iframe slots so panning down the leaderboard crossfades seamlessly without spinner flashes
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const [slotUrls, setSlotUrls] = useState<[string, string | null]>(() => [currentUrl, preloadUrl]);
  const [slotLoaded, setSlotLoaded] = useState<[boolean, boolean]>([false, false]);

  const activeSlotRef = useRef<0 | 1>(activeSlot);
  const slotUrlsRef = useRef<[string, string | null]>(slotUrls);
  activeSlotRef.current = activeSlot;
  slotUrlsRef.current = slotUrls;

  // Synchronize currentUrl & preloadUrl into the two iframe slots cleanly
  useEffect(() => {
    const curSlot = activeSlotRef.current;
    const standbySlot: 0 | 1 = curSlot === 0 ? 1 : 0;
    const curUrls = slotUrlsRef.current;

    if (curUrls[curSlot] === currentUrl) {
      if (preloadUrl && curUrls[standbySlot] !== preloadUrl) {
        const nextUrls: [string, string | null] = [...curUrls] as [string, string | null];
        nextUrls[standbySlot] = preloadUrl;
        setSlotUrls(nextUrls);
        setSlotLoaded((loaded) => {
          const next: [boolean, boolean] = [...loaded] as [boolean, boolean];
          next[standbySlot] = false;
          return next;
        });
      }
      return;
    }

    // Standby slot already preloaded currentUrl -> instant smooth crossfade!
    if (curUrls[standbySlot] === currentUrl) {
      setActiveSlot(standbySlot);
      return;
    }

    // Load currentUrl into standby slot and swap cleanly when switching manually
    const nextUrls: [string, string | null] = [...curUrls] as [string, string | null];
    nextUrls[standbySlot] = currentUrl;
    setSlotUrls(nextUrls);
    setSlotLoaded((loaded) => {
      const next: [boolean, boolean] = [...loaded] as [boolean, boolean];
      next[standbySlot] = false;
      return next;
    });
    setActiveSlot(standbySlot);
  }, [currentUrl, preloadUrl]);

  // After a slot swap settles (~750ms), warm the now-inactive slot with the upcoming stop
  useEffect(() => {
    if (!preloadUrl) return;
    const standbySlot: 0 | 1 = activeSlot === 0 ? 1 : 0;
    if (slotUrls[standbySlot] === preloadUrl) return;
    if (slotUrls[activeSlot] !== currentUrl) return;

    const timer = window.setTimeout(() => {
      setSlotUrls((prev) => {
        if (prev[standbySlot] === preloadUrl) return prev;
        const next: [string, string | null] = [...prev] as [string, string | null];
        next[standbySlot] = preloadUrl;
        return next;
      });
      setSlotLoaded((prev) => {
        const next: [boolean, boolean] = [...prev] as [boolean, boolean];
        next[standbySlot] = false;
        return next;
      });
    }, 750);

    return () => window.clearTimeout(timer);
  }, [activeSlot, currentUrl, preloadUrl, slotUrls]);

  const activeIframeLoaded = slotLoaded[activeSlot];

  const stepTour = useCallback(
    (delta: number) => {
      if (tourStops.length === 0) return;
      manualToggleStopRef.current = null;
      setIsTourMode(true);
      setTourIndex((prev) => (prev + delta + tourStops.length) % tourStops.length);
      setSummaryOpen(true);
      setElapsedMs(0);
    },
    [tourStops.length]
  );

  // 10-second auto-advance timer: infobox expands on arrival, tucks after ~5.2s for clear map viewing, then expands back in for the next stop
  useEffect(() => {
    if (!isTourMode || !isTourPlaying || tourStops.length < 2 || isCardHovered || !activeIframeLoaded) {
      return;
    }

    const interval = window.setInterval(() => {
      setElapsedMs((prev) => {
        const next = prev + TICK_MS;
        if (next >= TOUR_DWELL_MS) {
          manualToggleStopRef.current = null;
          setTourIndex((idx) => (idx + 1) % tourStops.length);
          setSummaryOpen(true);
          return 0;
        }
        return next;
      });
    }, TICK_MS);

    return () => window.clearInterval(interval);
  }, [isTourMode, isTourPlaying, tourStops.length, isCardHovered, activeIframeLoaded]);

  // Auto-tuck infobox mid-dwell and re-expand on new stop (unless user manually toggled on this stop)
  useEffect(() => {
    if (!isTourMode || !isTourPlaying || isCardHovered) return;
    if (manualToggleStopRef.current === safeTourIndex) return;
    if (elapsedMs >= INFOBOX_TUCK_MS && summaryOpen) {
      setSummaryOpen(false);
    } else if (elapsedMs < INFOBOX_TUCK_MS && !summaryOpen) {
      setSummaryOpen(true);
    }
  }, [elapsedMs, isTourMode, isTourPlaying, isCardHovered, safeTourIndex, summaryOpen]);

  const matchedCountryRow = useMemo(() => {
    if (activeTourStop) return activeTourStop.row;
    const direct = countryStatsLookup.get(activeFocus.label.toLowerCase());
    if (direct) return direct;
    if (activeFocus.subtitle) {
      for (const [key, row] of countryStatsLookup.entries()) {
        if (activeFocus.subtitle.toLowerCase().includes(key)) return row;
      }
    }
    return undefined;
  }, [activeTourStop, activeFocus, countryStatsLookup]);

  const isCustomFocus = !isTourMode && !QUICK_REGIONS.some((r) => r.id === activeFocus.id);

  const handleSelectQuickRegion = (region: MapFocusTarget) => {
    setIsTourMode(false);
    setIsTourPlaying(false);
    setElapsedMs(0);
    onSelectFocus(region);
  };

  const handleStartOrToggleTour = () => {
    if (!isTourMode) {
      setIsTourMode(true);
      setIsTourPlaying(true);
      setSummaryOpen(true);
      setElapsedMs(0);
      return;
    }
    setIsTourPlaying((prev) => !prev);
  };

  const progressPct = Math.min(100, (elapsedMs / TOUR_DWELL_MS) * 100);
  const hazardSlug = matchedCountryRow ? extractHazardSlug(matchedCountryRow.topHazardHref) : 'other';
  const hazardStyle = getHazardStyle(hazardSlug);
  const HazardIcon = hazardStyle.icon;

  return (
    <section
      id="map"
      aria-label="Live satellite weather alert map"
      className="mx-auto max-w-[1360px] px-4 pt-8 pb-6 sm:px-6 lg:px-8"
    >
      {/* Unified Map Command Frame */}
      <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522]">
        {/* Top Interactive Control Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-4 py-3">
          {/* Quick Regional Focus Tabs + Leaderboard Tour Toggle */}
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0">
            {tourStops.length > 0 && (
              <button
                type="button"
                onClick={handleStartOrToggleTour}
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
                <span>Top Countries Tour</span>
                {isTourMode && (
                  <span className="font-mono text-[11px] opacity-85 tabular-nums">
                    #{safeTourIndex + 1}/{tourStops.length}
                  </span>
                )}
              </button>
            )}

            {QUICK_REGIONS.map((region) => {
              const active = !isTourMode && activeFocus.id === region.id;
              const flagCountry = REGION_FLAG_MAP[region.id];
              return (
                <button
                  key={region.id}
                  type="button"
                  onClick={() => handleSelectQuickRegion(region)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {flagCountry && <CountryFlag country={flagCountry} className="w-4 h-3" />}
                  <span>{region.label}</span>
                </button>
              );
            })}

            {isCustomFocus && (
              <div className="ml-1 flex items-center gap-1.5 pl-2 border-l border-slate-200 dark:border-slate-700">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-sky-600/15 px-2.5 py-1.5 text-xs font-medium text-sky-700 dark:text-sky-300 whitespace-nowrap shrink-0">
                  <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{activeFocus.label}</span>
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectQuickRegion(WORLD_FOCUS)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>
            )}
          </div>

          {/* Satellite Time Loop & Playback Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Satellite imagery time window"
              className="flex items-center rounded-md border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#090F1A] p-0.5"
            >
              {LOOP_HOURS.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHours(h)}
                  className={`px-2 py-1 font-mono text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

        {/* Main Satellite Map Viewport with Double-Buffered Crossfade + Summary Dropdown */}
        <div className="relative w-full h-[470px] sm:h-[540px] lg:h-[600px] bg-[#07101E] overflow-hidden">
          {!activeIframeLoaded && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#07101E] text-slate-300">
              <Globe
                className="h-7 w-7 text-sky-400 animate-spin"
                style={{ animationDuration: '4s' }}
                aria-hidden="true"
              />
              <p className="text-xs font-mono text-slate-400">
                Loading live geostationary satellite viewport · {activeFocus.label}
              </p>
            </div>
          )}

          {/* Double-buffered map frames for seamless panning transitions down the leaderboard */}
          {([0, 1] as const).map((slotIdx) => {
            const url = slotUrls[slotIdx];
            if (!url) return null;
            const isActive = activeSlot === slotIdx;
            return (
              <iframe
                key={`slot-${slotIdx}-${url}`}
                src={url}
                title={`Live satellite map of ${isActive ? activeFocus.label : 'upcoming region'}`}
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

          {/* Animated Top-Left Leaderboard Country Summary Dropdown */}
          {matchedCountryRow && (
            <div
              onMouseEnter={() => {
                setIsCardHovered(true);
                setSummaryOpen(true);
              }}
              onMouseLeave={() => setIsCardHovered(false)}
              className="absolute top-3.5 left-3.5 right-3.5 sm:right-auto sm:w-[376px] z-20"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${matchedCountryRow.country}-${matchedCountryRow.rank}`}
                  initial={{ opacity: 0, y: -12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden rounded-xl border border-white/15 bg-[#080E1A]/92 text-white shadow-2xl backdrop-blur-md"
                >
                  {/* Dropdown Header Strip */}
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-xs font-semibold text-sky-400 tabular-nums shrink-0">
                        #{matchedCountryRow.rank}
                      </span>
                      <CountryFlag
                        country={matchedCountryRow.country}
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
                        {matchedCountryRow.country}
                      </button>
                      {!summaryOpen && (
                        <span className="hidden xs:inline font-mono text-[11px] text-slate-300 tabular-nums shrink-0">
                          · {formatNumber(matchedCountryRow.alerts)} alerts
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      {tourStops.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() => stepTour(-1)}
                            aria-label="Previous country on leaderboard"
                            title="Previous country"
                            className="rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={handleStartOrToggleTour}
                            aria-label={isTourMode && isTourPlaying ? 'Pause leaderboard tour' : 'Play leaderboard tour'}
                            title={isTourMode && isTourPlaying ? 'Pause auto-pan' : 'Resume auto-pan'}
                            className="rounded-md p-1 text-sky-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                          >
                            {isTourMode && isTourPlaying ? (
                              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Play className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => stepTour(1)}
                            aria-label="Next country on leaderboard"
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
                        aria-label={summaryOpen ? 'Collapse country summary' : 'Expand country summary'}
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

                  {/* Collapsible Summary Dropdown Content */}
                  <AnimatePresence initial={false}>
                    {summaryOpen && (
                      <motion.div
                        key="summary-body"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden border-t border-white/10"
                      >
                        <div className="px-3.5 py-3 space-y-3">
                          {/* Primary Hazard Summary Line */}
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 min-w-0 text-slate-200">
                              <HazardIcon className="h-3.5 w-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                              <span className="truncate font-medium">{matchedCountryRow.topHazard}</span>
                            </div>
                            {matchedCountryRow.extremeSevere > 0 ? (
                              <span className="font-mono text-[11px] font-semibold text-amber-300 tabular-nums shrink-0">
                                ▲ {matchedCountryRow.extremeSevere} extreme/severe
                              </span>
                            ) : (
                              <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                                {matchedCountryRow.warnings} warn · {matchedCountryRow.activeEvents} ev
                              </span>
                            )}
                          </div>

                          {/* 3-Column Quantitative Snapshot */}
                          <div className="grid grid-cols-3 divide-x divide-white/10 border-y border-white/10 py-2">
                            <div className="pr-2.5">
                              <div className="text-[10px] text-slate-400">Active alerts</div>
                              <div className="mt-0.5 font-mono text-base font-semibold text-white tabular-nums">
                                {formatNumber(matchedCountryRow.alerts)}
                              </div>
                            </div>
                            <div className="px-2.5">
                              <div className="text-[10px] text-slate-400">Exposed pop.</div>
                              <div className="mt-0.5 font-mono text-base font-semibold text-white tabular-nums">
                                {formatCompact(matchedCountryRow.exposedPopulation)}
                              </div>
                            </div>
                            <div className="pl-2.5">
                              <div className="text-[10px] text-slate-400">Places in zone</div>
                              <div className="mt-0.5 font-mono text-base font-semibold text-white tabular-nums">
                                {formatNumber(matchedCountryRow.placesInZone)}
                              </div>
                            </div>
                          </div>

                          {/* Footer Row: Next Stop Preview + Deep Dive CTA */}
                          <div className="flex items-center justify-between gap-3 text-xs">
                            {isTourMode && nextTourStop ? (
                              <button
                                type="button"
                                onClick={() => stepTour(1)}
                                className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-slate-200 transition-colors truncate cursor-pointer"
                              >
                                <span>{isCardHovered ? 'Paused · Next:' : 'Next:'}</span>
                                <CountryFlag country={nextTourStop.row.country} className="w-3.5 h-2.5" />
                                <span className="truncate font-medium text-slate-200">
                                  #{nextTourStop.row.rank} {nextTourStop.row.country}
                                </span>
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400 tabular-nums">
                                Ranked #{matchedCountryRow.rank} globally
                              </span>
                            )}

                            {matchedCountryRow.countryHref && (
                              <button
                                type="button"
                                onClick={() => onNavigatePath(matchedCountryRow.countryHref)}
                                className="inline-flex items-center gap-1 font-semibold text-sky-300 hover:text-sky-200 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <span>Inspect</span>
                                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* 10-Second Auto-Pan Progress Hairline */}
                  {isTourMode && tourStops.length > 1 && (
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

        {/* Bottom Map Footer Bar (Single, Non-Duplicating Metadata Line) */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0A101B] px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-slate-600 dark:text-slate-400">
            {matchedCountryRow ? (
              <>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Geostationary satellite loop
                </span>
                {activeFocus.mode === 'center' && activeFocus.lat !== undefined && activeFocus.lon !== undefined && (
                  <>
                    <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {activeFocus.lat.toFixed(2)}°, {activeFocus.lon.toFixed(2)}° · Z{activeFocus.zoom ?? 3}
                    </span>
                  </>
                )}
              </>
            ) : (
              <>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {activeFocus.label}
                </span>
                {activeFocus.subtitle && (
                  <>
                    <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
                      ·
                    </span>
                    <span>{activeFocus.subtitle}</span>
                  </>
                )}
                {activeFocus.mode === 'center' && activeFocus.lat !== undefined && activeFocus.lon !== undefined && (
                  <>
                    <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {activeFocus.lat.toFixed(2)}°, {activeFocus.lon.toFixed(2)}° · Z{activeFocus.zoom ?? 4}
                    </span>
                  </>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => onNavigatePath('/satellites/loops/')}
              className="hidden sm:inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Satellite loops</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigatePath('/floods/')}
              className="hidden md:inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Global floods</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <a
              href={
                activeFocus.href && activeFocus.href !== '/'
                  ? resolveEarthMapUrl(activeFocus.href)
                  : 'https://earthmap.live/'
              }
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Open full-screen EarthMap</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
