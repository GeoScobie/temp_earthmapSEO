import { useMemo, useState } from 'react';
import { ArrowUpRight, Compass, Globe, Pause, Play, RotateCcw } from 'lucide-react';
import { QUICK_REGIONS, WORLD_FOCUS, resolveEarthMapUrl } from '../data/geoCoords';
import type { LeaderboardRow, MapFocusTarget } from '../types/alerts';
import { formatCompact, formatNumber } from '../utils/formatters';
import { CountryFlag } from './CountryFlag';

interface SatelliteMapStageProps {
  focus: MapFocusTarget;
  onSelectFocus: (target: MapFocusTarget) => void;
  countryStatsLookup: Map<string, LeaderboardRow>;
  onNavigatePath: (path: string) => void;
}

const LOOP_HOURS = [3, 6, 12, 24] as const;

const REGION_FLAG_MAP: Record<string, string> = {
  au: 'Australia',
  jp: 'Japan',
  us: 'United States',
  cn: 'China',
};

export function SatelliteMapStage({
  focus,
  onSelectFocus,
  countryStatsLookup,
  onNavigatePath,
}: SatelliteMapStageProps) {
  const [hours, setHours] = useState<(typeof LOOP_HOURS)[number]>(6);
  const [looping, setLooping] = useState(true);
  const [iframeLoaded, setIframeLoaded] = useState(false);

  const iframeUrl = useMemo(() => {
    const params = new URLSearchParams();
    params.set('embed', '1');
    if (focus.mode === 'center' && focus.lon !== undefined && focus.lat !== undefined) {
      params.set('center', `${focus.lon},${focus.lat}`);
      params.set('zoom', String(focus.zoom ?? 5));
    } else {
      params.set('fit', 'world');
      params.set('minZoom', '2');
      params.set('maxZoom', '7');
    }
    params.set('loop', looping ? '1' : '0');
    params.set('hours', String(hours));
    return `https://earthmap.live/?${params.toString()}`;
  }, [focus, hours, looping]);

  const matchedCountryRow = useMemo(() => {
    const direct = countryStatsLookup.get(focus.label.toLowerCase());
    if (direct) return direct;
    if (focus.subtitle) {
      for (const [key, row] of countryStatsLookup.entries()) {
        if (focus.subtitle.toLowerCase().includes(key)) return row;
      }
    }
    return undefined;
  }, [focus, countryStatsLookup]);

  const isCustomFocus = !QUICK_REGIONS.some((r) => r.id === focus.id);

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
          {/* Quick Regional Focus Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0">
            {QUICK_REGIONS.map((region) => {
              const active = focus.id === region.id;
              const flagCountry = REGION_FLAG_MAP[region.id];
              return (
                <button
                  key={region.id}
                  type="button"
                  onClick={() => {
                    setIframeLoaded(false);
                    onSelectFocus(region);
                  }}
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
                  <span>{focus.label}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIframeLoaded(false);
                    onSelectFocus(WORLD_FOCUS);
                  }}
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
                  onClick={() => {
                    setIframeLoaded(false);
                    setHours(h);
                  }}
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
              onClick={() => {
                setIframeLoaded(false);
                setLooping((prev) => !prev);
              }}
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

        {/* Main Satellite Map Viewport */}
        <div className="relative w-full h-[460px] sm:h-[520px] lg:h-[580px] bg-[#07101E]">
          {!iframeLoaded && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#07101E] text-slate-300">
              <Globe className="h-7 w-7 text-sky-400 animate-spin" style={{ animationDuration: '4s' }} aria-hidden="true" />
              <p className="text-xs font-mono text-slate-400">
                Loading live geostationary satellite viewport · {focus.label}
              </p>
            </div>
          )}
          <iframe
            key={iframeUrl}
            src={iframeUrl}
            title={`Live satellite map of ${focus.label}`}
            loading="eager"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            onLoad={() => setIframeLoaded(true)}
            className="absolute inset-0 h-full w-full border-0"
          />
        </div>

        {/* Bottom Contextual Telemetry Readout Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0A101B] px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600 dark:text-slate-300">
            <span className="font-semibold text-slate-900 dark:text-white">
              {focus.label}
            </span>
            {focus.subtitle && (
              <>
                <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
                  ·
                </span>
                <span>{focus.subtitle}</span>
              </>
            )}
            {focus.mode === 'center' && focus.lat !== undefined && focus.lon !== undefined && (
              <>
                <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
                  ·
                </span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {focus.lat.toFixed(2)}°, {focus.lon.toFixed(2)}° · Z{focus.zoom ?? 5}
                </span>
              </>
            )}
            {matchedCountryRow && (
              <>
                <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
                  ·
                </span>
                <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                  {formatNumber(matchedCountryRow.alerts)} alerts ({matchedCountryRow.extremeSevere} extreme/severe) ·{' '}
                  {formatCompact(matchedCountryRow.exposedPopulation)} exposed
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <a
              href="https://earthmap.live/satellites/loops/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Satellite loops</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <a
              href="https://earthmap.live/floods/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Global floods</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            {focus.href && focus.href.startsWith('/weather/') ? (
              <button
                type="button"
                onClick={() => onNavigatePath(focus.href!)}
                className="inline-flex items-center gap-1 font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open {focus.label} alerts</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : (
              <a
                href={focus.href && focus.href !== '/' ? resolveEarthMapUrl(focus.href) : 'https://earthmap.live/'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
              >
                <span>Open full-screen EarthMap</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
