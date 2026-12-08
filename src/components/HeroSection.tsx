import { useState } from 'react';
import { Moon, RefreshCw, Sun } from 'lucide-react';
import type { GlobalAlertsData } from '../types/alerts';
import { formatCompact, formatNumber } from '../utils/formatters';

interface HeroSectionProps {
  data: GlobalAlertsData;
  source: 'live' | 'snapshot';
  isRefreshing: boolean;
  onRefresh: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onJumpToSeverity: () => void;
}

const HERO_IMAGE_PATH = '/src/assets/images/orbital_earth_atmosphere_1796688093197.jpg';

export function HeroSection({
  data,
  source,
  isRefreshing,
  onRefresh,
  theme,
  onToggleTheme,
  onJumpToSeverity,
}: HeroSectionProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const findStat = (needle: string) =>
    data.stats.find((s) => s.label.toLowerCase().includes(needle));

  const activeAlerts = findStat('active alerts')?.num ?? 0;
  const officialWarnings = findStat('official warnings')?.num ?? 0;
  const activeEvents = findStat('active events')?.num ?? 0;
  const countries = findStat('countries')?.num ?? 0;
  const subregions = findStat('subregions')?.num ?? 0;
  const placesInAreas = findStat('places in alert')?.num ?? 0;
  const peopleExposed = findStat('exposed')?.num ?? 0;
  const namedPlaces = findStat('named')?.num ?? 0;

  const extremeCount =
    data.severities.find((s) => s.level.toLowerCase() === 'extreme')?.alerts ?? 0;
  const severeCount =
    data.severities.find((s) => s.level.toLowerCase() === 'severe')?.alerts ?? 0;
  const highSeverityTotal = extremeCount + severeCount;

  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-slate-200 dark:border-slate-800/80 bg-[#0B1220]"
    >
      {/* Orbital atmospheric backdrop with measured contrast scrim */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {!imgFailed ? (
          <img
            src={HERO_IMAGE_PATH}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover object-center opacity-55 dark:opacity-50"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-[#070B12] via-[#0F1E3A] to-[#08101E]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#070B12]/90 via-[#070B12]/72 to-[#070B12]/95" />
      </div>

      <div className="relative mx-auto max-w-[1360px] px-4 pt-8 pb-0 sm:px-6 lg:px-8 lg:pt-11">
        {/* Workspace Breadcrumb + Live Feed Utility Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 text-xs text-slate-300">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="https://earthmap.live/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-300 hover:text-sky-200 transition-colors"
            >
              EarthMap Live
            </a>
            <span aria-hidden="true" className="text-slate-500">
              /
            </span>
            <span className="text-slate-200">Global Weather Alerts</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="font-mono tabular-nums text-slate-300">
              Feed {data.feedLabel}
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-slate-600">
              ·
            </span>
            <span className="hidden sm:inline text-slate-400">
              {source === 'live' ? 'Synced live · 5 min cycle' : 'Snapshot · 5 min cycle'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-white/10 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isRefreshing ? 'Refreshing' : 'Refresh feed'}</span>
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

        {/* Display Headline & Concise Global Situation Summary */}
        <div className="max-w-3xl pb-8 lg:pb-10">
          <h1
            className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            Global Weather Alerts &amp; Active Warnings
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-300 sm:text-lg max-w-2xl">
            {data.lede ||
              `${formatNumber(activeAlerts)} active alerts across ${countries} countries and ${subregions} subregions.`}
            {' '}Unified official meteorological warnings, wildfires, floods, storms, and seismic events tracked in real time.
          </p>
        </div>

        {/* Full-Width 4-Column Executive KPI Strip (hairline divided, single elevation) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-white/12 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
          <div className="py-5 sm:pr-6">
            <div className="text-xs font-medium text-slate-400">Active global alerts</div>
            <div className="mt-1.5 flex items-baseline gap-2.5">
              <span className="font-mono text-3xl font-semibold tracking-tight text-white tabular-nums">
                {formatNumber(activeAlerts)}
              </span>
              <span className="text-xs font-mono text-sky-300 tabular-nums">
                100% live
              </span>
            </div>
            <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
              {formatNumber(officialWarnings)} official warnings · {formatNumber(activeEvents)} active events
            </div>
          </div>

          <div className="py-5 sm:px-6">
            <div className="text-xs font-medium text-slate-400">Estimated people exposed</div>
            <div className="mt-1.5 flex items-baseline gap-2.5">
              <span className="font-mono text-3xl font-semibold tracking-tight text-amber-300 tabular-nums">
                {formatCompact(peopleExposed)}
              </span>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                ({formatNumber(peopleExposed)})
              </span>
            </div>
            <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
              {formatNumber(placesInAreas)} populated places in alert areas
            </div>
          </div>

          <button
            type="button"
            onClick={onJumpToSeverity}
            className="group py-5 sm:px-6 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
          >
            <div className="text-xs font-medium text-slate-400 group-hover:text-slate-200 transition-colors">
              Extreme &amp; severe alerts
            </div>
            <div className="mt-1.5 flex items-baseline gap-2.5">
              <span className="font-mono text-3xl font-semibold tracking-tight text-rose-400 tabular-nums">
                {formatNumber(highSeverityTotal)}
              </span>
              <span className="text-xs font-mono text-rose-300/90 tabular-nums">
                {activeAlerts > 0 ? `${((highSeverityTotal / activeAlerts) * 100).toFixed(1)}%` : '0%'}
              </span>
            </div>
            <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
              <span className="text-rose-300 font-medium">{extremeCount} extreme</span>
              {' · '}
              <span className="text-orange-300 font-medium">{severeCount} severe</span>
              {' · View breakdown'}
            </div>
          </button>

          <div className="py-5 sm:pl-6">
            <div className="text-xs font-medium text-slate-400">Geographic coverage</div>
            <div className="mt-1.5 flex items-baseline gap-2.5">
              <span className="font-mono text-3xl font-semibold tracking-tight text-white tabular-nums">
                {formatNumber(countries)}
              </span>
              <span className="text-xs text-slate-400">countries</span>
            </div>
            <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
              {formatNumber(subregions)} subregions · {formatNumber(namedPlaces)} named in bulletins
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
