import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Crosshair,
  Globe,
  Layers,
  Moon,
  Orbit,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Sun,
} from 'lucide-react';
import type { SatelliteDiskItem, SatellitesPageData } from '../types/alerts';

interface SatellitesViewProps {
  data: SatellitesPageData;
  isLoading: boolean;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onRefresh: () => void;
  onNavigatePath: (path: string | null) => void;
}

const HERO_IMAGE_PATH = '/src/assets/images/orbital_earth_atmosphere_1796688093197.jpg';
const LOOP_HOURS = [2, 4, 6, 12] as const;
const SAT_TOUR_DWELL_MS = 10000;
const SAT_INFOBOX_TUCK_MS = 5200;
const SAT_TICK_MS = 50;

type SatLayerMode = 'sat' | 'sat,alerts' | 'floods,sat';

function buildSatEmbedUrl(
  disk: SatelliteDiskItem | null,
  layerMode: SatLayerMode,
  hours: number,
  looping: boolean
): string {
  const params = new URLSearchParams();
  params.set('embed', '1');
  if (disk) {
    params.set('center', `${disk.centerLon},${disk.centerLat}`);
    params.set('zoom', String(disk.zoom));
  } else {
    params.set('fit', 'world');
    params.set('minZoom', '2');
    params.set('maxZoom', '7');
  }
  if (layerMode === 'sat') {
    params.set('layers', 'sat');
  } else if (layerMode === 'floods,sat') {
    params.set('layers', 'floods,sat');
  }
  params.set('loop', looping ? '1' : '0');
  params.set('hours', String(hours));
  return `https://earthmap.live/?${params.toString()}`;
}

export function SatellitesView({
  data,
  isLoading,
  theme,
  onToggleTheme,
  onRefresh,
  onNavigatePath,
}: SatellitesViewProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [layerMode, setLayerMode] = useState<SatLayerMode>('sat');
  const [hours, setHours] = useState<(typeof LOOP_HOURS)[number]>(4);
  const [looping, setLooping] = useState(true);

  const disks = data.satellites;

  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const [isTourMode, setIsTourMode] = useState(() => disks.length > 0);
  const [isTourPlaying, setIsTourPlaying] = useState(() => !prefersReducedMotion && disks.length > 1);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [showGlobalAll, setShowGlobalAll] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(true);
  const [isCardHovered, setIsCardHovered] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const manualToggleStopRef = useRef<number | null>(null);

  const safeIdx = disks.length > 0 ? selectedIdx % disks.length : 0;
  const activeDisk = !showGlobalAll && disks.length > 0 ? disks[safeIdx] : null;
  const nextDisk =
    !showGlobalAll && isTourMode && disks.length > 1 ? disks[(safeIdx + 1) % disks.length] : null;

  const currentUrl = useMemo(
    () => buildSatEmbedUrl(activeDisk, layerMode, hours, looping),
    [activeDisk, layerMode, hours, looping]
  );

  const preloadUrl = useMemo(
    () => (nextDisk ? buildSatEmbedUrl(nextDisk, layerMode, hours, looping) : null),
    [nextDisk, layerMode, hours, looping]
  );

  // Double-buffered iframe slots for smooth 4-disk orbital panning
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const [slotUrls, setSlotUrls] = useState<[string, string | null]>(() => [currentUrl, preloadUrl]);
  const [slotLoaded, setSlotLoaded] = useState<[boolean, boolean]>([false, false]);

  const activeSlotRef = useRef<0 | 1>(activeSlot);
  const slotUrlsRef = useRef<[string, string | null]>(slotUrls);
  activeSlotRef.current = activeSlot;
  slotUrlsRef.current = slotUrls;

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

    if (curUrls[standbySlot] === currentUrl) {
      setActiveSlot(standbySlot);
      return;
    }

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

  const stepDisk = useCallback(
    (delta: number) => {
      if (disks.length === 0) return;
      manualToggleStopRef.current = null;
      setShowGlobalAll(false);
      setIsTourMode(true);
      setSelectedIdx((prev) => (prev + delta + disks.length) % disks.length);
      setSummaryOpen(true);
      setElapsedMs(0);
    },
    [disks.length]
  );

  const focusDiskByIndex = (idx: number, pauseAuto = true) => {
    manualToggleStopRef.current = null;
    setShowGlobalAll(false);
    setSelectedIdx(idx);
    setIsTourMode(!pauseAuto);
    setIsTourPlaying(!pauseAuto);
    setSummaryOpen(true);
    setElapsedMs(0);
    const mapEl = document.getElementById('sat-map');
    if (mapEl) mapEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleToggleTour = () => {
    if (!isTourMode || showGlobalAll) {
      manualToggleStopRef.current = null;
      setShowGlobalAll(false);
      setIsTourMode(true);
      setIsTourPlaying(true);
      setSummaryOpen(true);
      setElapsedMs(0);
      return;
    }
    setIsTourPlaying((prev) => !prev);
  };

  // 10-second 4-disk orbital tour with cycling expand → tuck → pan → re-expand infobox
  useEffect(() => {
    if (
      showGlobalAll ||
      !isTourMode ||
      !isTourPlaying ||
      disks.length < 2 ||
      isCardHovered ||
      !activeIframeLoaded
    ) {
      return;
    }

    const interval = window.setInterval(() => {
      setElapsedMs((prev) => {
        const next = prev + SAT_TICK_MS;
        if (next >= SAT_TOUR_DWELL_MS) {
          manualToggleStopRef.current = null;
          setSelectedIdx((idx) => (idx + 1) % disks.length);
          setSummaryOpen(true);
          return 0;
        }
        return next;
      });
    }, SAT_TICK_MS);

    return () => window.clearInterval(interval);
  }, [showGlobalAll, isTourMode, isTourPlaying, disks.length, isCardHovered, activeIframeLoaded]);

  useEffect(() => {
    if (showGlobalAll || !isTourMode || !isTourPlaying || isCardHovered) return;
    if (manualToggleStopRef.current === safeIdx) return;
    if (elapsedMs >= SAT_INFOBOX_TUCK_MS && summaryOpen) {
      setSummaryOpen(false);
    } else if (elapsedMs < SAT_INFOBOX_TUCK_MS && !summaryOpen) {
      setSummaryOpen(true);
    }
  }, [elapsedMs, showGlobalAll, isTourMode, isTourPlaying, isCardHovered, safeIdx, summaryOpen]);

  const freshestDisk = useMemo(() => {
    if (disks.length === 0) return null;
    return [...disks].sort((a, b) => b.lastSceneIso.localeCompare(a.lastSceneIso))[0];
  }, [disks]);

  const progressPct = Math.min(100, (elapsedMs / SAT_TOUR_DWELL_MS) * 100);

  return (
    <article>
      {/* Orbital Hero Header */}
      <section className="relative overflow-hidden border-b border-slate-200 dark:border-slate-800/80 bg-[#070E1A]">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {!imgFailed ? (
            <img
              src={HERO_IMAGE_PATH}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover object-center opacity-50"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-[#070B12] via-[#0B1E38] to-[#070B12]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-[#070B12]/88 via-[#070E1A]/75 to-[#070B12]/96" />
        </div>

        <div className="relative mx-auto max-w-[1360px] px-4 pt-7 pb-0 sm:px-6 lg:px-8 lg:pt-10">
          {/* Breadcrumbs + Utility Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 text-xs text-slate-300">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigatePath(null)}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Global Alerts</span>
              </button>

              <nav aria-label="Breadcrumb" className="flex items-center gap-1.5">
                <span className="text-sky-300">EarthMap Live</span>
                <span aria-hidden="true" className="text-slate-600">
                  /
                </span>
                <span className="text-slate-200 font-medium">Geostationary Satellites</span>
              </nav>

              {freshestDisk && (
                <>
                  <span aria-hidden="true" className="hidden sm:inline text-slate-600">
                    ·
                  </span>
                  <span className="hidden sm:inline font-mono tabular-nums text-slate-400">
                    Latest scene {freshestDisk.lastSceneLabel} ({freshestDisk.ageLabel})
                  </span>
                </>
              )}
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

          {/* Headline & Cross-Hub Actions */}
          <div className="max-w-4xl pb-7 lg:pb-9">
            <div className="flex items-center gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/30">
                <Orbit className="h-6 w-6" aria-hidden="true" />
              </span>
              <h1
                className="font-lexend text-2xl font-bold tracking-tight text-white sm:text-4xl lg:text-[2.6rem] lg:leading-[1.12]"
                style={{ textWrap: 'balance' }}
              >
                {data.title}
              </h1>
            </div>

            <p className="mt-3 text-base leading-relaxed text-slate-300 sm:text-lg max-w-3xl">
              {data.lede}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
              <a
                href="https://earthmap.live/satellite-loop/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-sky-300 hover:text-sky-200 hover:underline transition-colors"
              >
                <span>Open full-screen 4-disk loop</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => onNavigatePath('/floods/')}
                className="inline-flex items-center gap-1 font-medium text-slate-300 hover:text-white hover:underline transition-colors cursor-pointer"
              >
                <span>Flood Tracker</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigatePath(null)}
                className="inline-flex items-center gap-1 font-medium text-slate-300 hover:text-white hover:underline transition-colors cursor-pointer"
              >
                <span>Global Weather Alerts</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Compact 4-Column Orbital Executive Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-white/12 divide-y lg:divide-y-0 sm:divide-x divide-white/10">
            <div className="py-5 sm:pr-6">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400 font-lexend">
                <Orbit className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                <span>Geostationary disks</span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                  {disks.length}
                </span>
                <span className="text-xs text-slate-400">synchronized ring</span>
              </div>
            </div>

            <div className="py-5 sm:px-6">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400 font-lexend">
                <Radio className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>Full-disk cadence</span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                  ~10m
                </span>
                <span className="text-xs text-slate-400">6 scenes / hr</span>
              </div>
            </div>

            <div className="py-5 sm:px-6">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400 font-lexend">
                <Clock className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                <span>Rolling archive</span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                  4h
                </span>
                <span className="text-xs text-slate-400">multi-disk loop</span>
              </div>
            </div>

            <div className="py-5 sm:pl-6">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400 font-lexend">
                <Globe className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>Freshest downlink</span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="font-mono text-2xl sm:text-3xl font-semibold text-sky-300 tabular-nums">
                  {freshestDisk?.ageLabel || 'Live'}
                </span>
                {freshestDisk && (
                  <span className="text-xs text-slate-400 truncate">{freshestDisk.name}</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Unified Interactive 4-Disk Satellite Loop Viewport */}
      <section id="sat-map" className="mx-auto max-w-[1360px] px-4 pt-8 pb-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522]">
          {/* Control Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-4 py-3">
            {/* Orbital Disk Selector + Tour Toggle */}
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0">
              {disks.length > 0 && (
                <button
                  type="button"
                  onClick={handleToggleTour}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isTourMode && !showGlobalAll
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                  }`}
                >
                  {isTourMode && isTourPlaying && !showGlobalAll ? (
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>4-Disk Tour</span>
                  {isTourMode && !showGlobalAll && (
                    <span className="font-mono text-[11px] opacity-85 tabular-nums">
                      #{safeIdx + 1}/{disks.length}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowGlobalAll(true);
                  setIsTourMode(false);
                  setIsTourPlaying(false);
                  setElapsedMs(0);
                }}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showGlobalAll
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                }`}
              >
                All 4 Disks
              </button>

              {disks.map((disk, idx) => {
                const active = !showGlobalAll && !isTourMode && safeIdx === idx;
                return (
                  <button
                    key={disk.id}
                    type="button"
                    onClick={() => focusDiskByIndex(idx, true)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <span>{disk.name}</span>
                    <span className="font-mono text-[10px] opacity-70">{disk.longitudeLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Overlay Layers + Time Loop Controls */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-sky-500 hidden sm:block" aria-hidden="true" />
                <div
                  role="group"
                  aria-label="Satellite overlay layers"
                  className="flex items-center rounded-md border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#090F1A] p-0.5"
                >
                  {(
                    [
                      ['sat', 'Imagery'],
                      ['sat,alerts', '+ Alerts'],
                      ['floods,sat', '+ Floods'],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setLayerMode(mode)}
                      className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                        layerMode === mode
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                role="group"
                aria-label="Loop window"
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

          {/* Double-Buffered Satellite Viewport + Cycling Disk Infobox */}
          <div className="relative w-full h-[460px] sm:h-[520px] lg:h-[580px] bg-[#07101E] overflow-hidden">
            {!activeIframeLoaded && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#07101E] text-slate-300">
                <Globe
                  className="h-7 w-7 text-sky-400 animate-spin"
                  style={{ animationDuration: '4s' }}
                  aria-hidden="true"
                />
                <p className="text-xs font-mono text-slate-400">
                  Loading geostationary full-disk loop · {activeDisk ? activeDisk.name : 'All 4 Disks'}
                </p>
              </div>
            )}

            {([0, 1] as const).map((slotIdx) => {
              const url = slotUrls[slotIdx];
              if (!url) return null;
              const isActive = activeSlot === slotIdx;
              return (
                <iframe
                  key={`sat-slot-${slotIdx}-${url}`}
                  src={url}
                  title={`Live geostationary satellite loop — ${activeDisk ? activeDisk.name : 'All 4 Disks'}`}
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

            {/* Cycling Top-Left Spacecraft Disk Infobox */}
            {activeDisk && (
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
                    key={activeDisk.id}
                    initial={{ opacity: 0, y: -12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden rounded-xl border border-white/15 bg-[#080E1A]/92 text-white shadow-2xl backdrop-blur-md"
                  >
                    <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono text-xs font-semibold text-sky-400 tabular-nums shrink-0">
                          {activeDisk.longitudeLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            manualToggleStopRef.current = safeIdx;
                            setSummaryOpen((prev) => !prev);
                          }}
                          className="truncate font-lexend text-sm font-bold tracking-tight text-white hover:text-sky-300 transition-colors text-left cursor-pointer"
                        >
                          {activeDisk.name}
                        </button>
                        {!summaryOpen && (
                          <span className="hidden xs:inline font-mono text-[11px] text-slate-300 shrink-0">
                            · {activeDisk.ageLabel}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => stepDisk(-1)}
                          aria-label="Previous satellite disk"
                          className="rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleTour}
                          aria-label={isTourMode && isTourPlaying ? 'Pause 4-disk tour' : 'Play 4-disk tour'}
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
                          onClick={() => stepDisk(1)}
                          aria-label="Next satellite disk"
                          className="rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                        >
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            manualToggleStopRef.current = safeIdx;
                            setSummaryOpen((prev) => !prev);
                          }}
                          aria-expanded={summaryOpen}
                          aria-label={summaryOpen ? 'Collapse disk info' : 'Expand disk info'}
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

                    <AnimatePresence initial={false}>
                      {summaryOpen && (
                        <motion.div
                          key="sat-summary-body"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden border-t border-white/10"
                        >
                          <div className="px-3.5 py-3 space-y-2.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-sky-300">
                                {activeDisk.spacecraft} · {activeDisk.operator}
                              </span>
                              <span className="font-mono text-[11px] text-emerald-300 tabular-nums">
                                {activeDisk.ageLabel}
                              </span>
                            </div>

                            <p className="leading-relaxed text-slate-200">{activeDisk.regions.join(' · ')}</p>

                            <div className="flex items-center justify-between gap-2 border-y border-white/10 py-2 text-[11px] text-slate-300">
                              <span>{activeDisk.imageryMode}</span>
                              <span className="font-mono tabular-nums text-slate-400">
                                {activeDisk.lastSceneLabel}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-3">
                              {nextDisk ? (
                                <button
                                  type="button"
                                  onClick={() => stepDisk(1)}
                                  className="text-[11px] text-slate-400 hover:text-slate-200 transition-colors truncate cursor-pointer"
                                >
                                  {isCardHovered ? 'Paused · Next:' : 'Next disk:'}{' '}
                                  <span className="font-medium text-slate-200">{nextDisk.name}</span>
                                </button>
                              ) : (
                                <span className="text-[11px] text-slate-400">{activeDisk.cadenceLabel}</span>
                              )}

                              <a
                                href="https://earthmap.live/satellite-loop/"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-sky-300 hover:text-sky-200 hover:underline whitespace-nowrap shrink-0"
                              >
                                <span>Full loop</span>
                                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </a>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {isTourMode && disks.length > 1 && (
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

          {/* Single Non-Duplicating Footer Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0A101B] px-4 py-2.5 text-xs">
            <span className="text-slate-600 dark:text-slate-400">
              Synchronized geostationary mosaic · GOES-18, GOES-19, Meteosat &amp; GK2A
            </span>
            <a
              href="https://earthmap.live/satellite-loop/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Open full-screen satellite loop</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      {/* Geostationary Orbital Ring Band (180° W -> 0° -> 180° E) */}
      {disks.length > 0 && (
        <section className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-lexend text-base font-bold tracking-tight text-slate-900 dark:text-white">
                Geostationary orbital ring (35,786 km altitude)
              </h2>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                Click any orbital slot to center live loop
              </span>
            </div>

            <div className="mt-5 relative pt-2 pb-7">
              {/* Longitude Track */}
              <div className="h-1 w-full rounded-full bg-slate-200 dark:bg-slate-800" />
              <div className="mt-2 flex justify-between font-mono text-[10px] text-slate-400">
                <span>180° W</span>
                <span>90° W</span>
                <span>0° Prime</span>
                <span>90° E</span>
                <span>180° E</span>
              </div>

              {/* Plotted Spacecraft Nodes */}
              {disks.map((disk, idx) => {
                const pct = ((disk.longitudeDeg + 180) / 360) * 100;
                const isSelected = !showGlobalAll && safeIdx === idx;
                return (
                  <button
                    key={disk.id}
                    type="button"
                    onClick={() => focusDiskByIndex(idx, true)}
                    style={{ left: `${pct}%` }}
                    className="group absolute top-0 -translate-x-1/2 flex flex-col items-center cursor-pointer"
                  >
                    <span
                      className={`h-4 w-4 rounded-full border-2 transition-transform group-hover:scale-125 ${
                        isSelected
                          ? 'bg-sky-500 border-white dark:border-[#0E1522] ring-2 ring-sky-500/40'
                          : 'bg-slate-400 dark:bg-slate-500 border-white dark:border-[#0E1522] group-hover:bg-sky-400'
                      }`}
                    />
                    <span
                      className={`mt-5 font-lexend text-[11px] font-semibold whitespace-nowrap ${
                        isSelected
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-slate-700 dark:text-slate-300 group-hover:text-sky-500'
                      }`}
                    >
                      {disk.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Re-Organized 4-Spacecraft Orbital Catalog Grid */}
      <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70">
        <div>
          <h2 className="font-lexend text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Active full-disk spacecraft
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Live scene timestamps, orbital longitudes, imagery modes, and regional coverage across EarthMap&apos;s four geostationary feeds.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {disks.map((disk, idx) => {
            const isSelected = !showGlobalAll && safeIdx === idx;
            return (
              <article
                key={disk.id}
                className={`flex flex-col justify-between rounded-xl border p-5 transition-colors ${
                  isSelected
                    ? 'border-sky-500/70 bg-white dark:bg-[#101929]'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono font-semibold text-sky-600 dark:text-sky-400">
                          {disk.longitudeLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{disk.spacecraft}</span>
                        <span aria-hidden="true">·</span>
                        <span>{disk.operator}</span>
                      </div>
                      <h3 className="mt-1 font-lexend text-lg font-bold text-slate-900 dark:text-white">
                        {disk.name}
                      </h3>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{disk.ageLabel}</span>
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {disk.lastSceneLabel}
                      </div>
                    </div>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {disk.description}
                  </p>
                </div>

                <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    {disk.imageryMode} · {disk.cadenceLabel}
                  </span>

                  <button
                    type="button"
                    onClick={() => focusDiskByIndex(idx, true)}
                    className="inline-flex items-center gap-1.5 font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Center live loop</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* How the Loop Updates */}
      {data.howItUpdatesBody && (
        <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="font-lexend text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                {data.howItUpdatesTitle}
              </h2>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Real-time full-disk synchronization across NOAA, EUMETSAT, and KMA downlinks.
              </p>
            </div>
            <div className="lg:col-span-8">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {data.howItUpdatesBody}
              </p>
            </div>
          </div>
        </section>
      )}
    </article>
  );
}
