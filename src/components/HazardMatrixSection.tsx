import { useMemo, useState } from 'react';
import { ArrowUpRight, Crosshair } from 'lucide-react';
import { lookupCoords, resolveEarthMapUrl } from '../data/geoCoords';
import type { HazardItem, MapFocusTarget } from '../types/alerts';
import { formatCompact, formatNumber, getHazardStyle } from '../utils/formatters';
import { CountryFlag } from './CountryFlag';

interface HazardMatrixSectionProps {
  hazards: HazardItem[];
  onFocusLocation: (target: MapFocusTarget) => void;
  onNavigatePath: (path: string) => void;
}

type FilterMode = 'active' | 'all' | 'warnings' | 'events';
type SortMode = 'alerts' | 'population' | 'countries';

export function HazardMatrixSection({
  hazards,
  onFocusLocation,
  onNavigatePath,
}: HazardMatrixSectionProps) {
  const [filterMode, setFilterMode] = useState<FilterMode>('active');
  const [sortMode, setSortMode] = useState<SortMode>('alerts');

  const activeCount = useMemo(() => hazards.filter((h) => h.alerts > 0).length, [hazards]);
  const zeroHazards = useMemo(() => hazards.filter((h) => h.alerts === 0), [hazards]);

  const filteredHazards = useMemo(() => {
    const base = hazards.filter((h) => {
      if (filterMode === 'active') return h.alerts > 0;
      if (filterMode === 'warnings') return h.warnings > 0;
      if (filterMode === 'events') return h.activeEvents > 0;
      return true;
    });

    return [...base].sort((a, b) => {
      if (sortMode === 'population') return b.exposedPopulation - a.exposedPopulation;
      if (sortMode === 'countries') return b.countries - a.countries;
      return b.alerts - a.alerts;
    });
  }, [hazards, filterMode, sortMode]);

  const totalAlerts = useMemo(
    () => hazards.reduce((sum, h) => sum + h.alerts, 0),
    [hazards]
  );

  const topShareHazards = useMemo(
    () => [...hazards].filter((h) => h.alerts > 0).sort((a, b) => b.alerts - a.alerts).slice(0, 7),
    [hazards]
  );

  const handleFocusCountry = (name: string, href: string, hazardName: string) => {
    const coords = lookupCoords(name);
    if (!coords) return;
    onFocusLocation({
      id: `hazard-${name.toLowerCase()}`,
      label: name,
      subtitle: `${hazardName} hotspot`,
      mode: 'center',
      lon: coords.lon,
      lat: coords.lat,
      zoom: coords.zoom,
      href,
    });
  };

  return (
    <section
      id="types"
      className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70"
    >
      {/* Section Header + Interactive Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Alerts by hazard type
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Share of active alerts, official warnings vs. active events, and estimated exposed population.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented Filter */}
          <div
            role="group"
            aria-label="Filter hazard types"
            className="flex items-center gap-0.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#0E1522] p-1"
          >
            {(
              [
                ['active', `Active (${activeCount})`],
                ['all', `All (${hazards.length})`],
                ['warnings', 'Warnings'],
                ['events', 'Active events'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilterMode(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterMode === key
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Sort Selector */}
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <label htmlFor="hazard-sort" className="whitespace-nowrap">
              Sort by
            </label>
            <select
              id="hazard-sort"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 focus-visible:outline-2 focus-visible:outline-sky-500 cursor-pointer"
            >
              <option value="alerts">Most alerts</option>
              <option value="population">Exposed population</option>
              <option value="countries">Countries affected</option>
            </select>
          </div>
        </div>
      </div>

      {/* Global Hazard Composition Strip */}
      {totalAlerts > 0 && (
        <div className="mt-6">
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800/80">
            {topShareHazards.map((h) => {
              const style = getHazardStyle(h.slug);
              return (
                <div
                  key={h.slug}
                  style={{ width: `${Math.max(h.share, 0.8)}%` }}
                  title={`${h.name}: ${h.alerts} alerts (${h.share}%)`}
                  className={`${style.barClass} transition-opacity hover:opacity-85 border-r border-[#F4F7FA] dark:border-[#070B12] last:border-r-0`}
                />
              );
            })}
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
            {topShareHazards.slice(0, 6).map((h) => {
              const style = getHazardStyle(h.slug);
              return (
                <span key={h.slug} className="inline-flex items-center gap-1.5">
                  <span className={`h-2 w-2 rounded-xs ${style.barClass}`} aria-hidden="true" />
                  <span>{style.shortLabel}</span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {h.share}%
                  </span>
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Hazard Cards Bento Grid */}
      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filteredHazards.map((hazard) => {
          const style = getHazardStyle(hazard.slug);
          const Icon = style.icon;
          const isZero = hazard.alerts === 0;
          const warnRatio = hazard.alerts > 0 ? (hazard.warnings / hazard.alerts) * 100 : 0;

          return (
            <article
              key={hazard.slug}
              className={`flex flex-col justify-between rounded-xl border p-5 transition-colors ${
                isZero
                  ? 'border-slate-200/70 dark:border-slate-800/60 bg-slate-50/70 dark:bg-[#0B101A]/60 opacity-75'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div>
                {/* Header Row: Icon + Title + Tabular Count */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${style.iconBg}`}
                    >
                      <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white truncate">
                        <button
                          type="button"
                          onClick={() => onNavigatePath(hazard.href)}
                          className="text-left hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                        >
                          {hazard.name}
                        </button>
                      </h3>
                      {!isZero ? (
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {hazard.share}% of global · {hazard.countries}{' '}
                          {hazard.countries === 1 ? 'country' : 'countries'}
                        </p>
                      ) : (
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          No active alerts right now
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono text-2xl font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums">
                      {formatNumber(hazard.alerts)}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {hazard.alerts === 1 ? 'alert' : 'alerts'}
                    </div>
                  </div>
                </div>

                {/* Split Bar + Unboxed Quantitative Breakdown */}
                {!isZero && (
                  <div className="mt-4">
                    <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        style={{ width: `${warnRatio}%` }}
                        className={style.barClass}
                        title={`${hazard.warnings} official warnings`}
                      />
                      <div
                        style={{ width: `${100 - warnRatio}%` }}
                        className="bg-slate-400/70 dark:bg-slate-500/70"
                        title={`${hazard.activeEvents} active events`}
                      />
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      <span>
                        {formatNumber(hazard.warnings)} warnings · {formatNumber(hazard.activeEvents)} events
                      </span>
                      <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                        ~{formatCompact(hazard.exposedPopulation)} exposed
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer: Top Hotspot Countries with Map Focus Action */}
              {!isZero && hazard.topCountries.length > 0 && (
                <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400 min-w-0">
                    <span className="text-slate-400 dark:text-slate-500">Top:</span>
                    {hazard.topCountries.map((tc, idx) => {
                      const hasCoords = Boolean(lookupCoords(tc.name));
                      const hasDeepDive = Boolean(tc.href && tc.href.startsWith('/weather/'));
                      return (
                        <span key={`${tc.name}-${idx}`} className="inline-flex items-center gap-1">
                          {hasDeepDive ? (
                            <button
                              type="button"
                              onClick={() => onNavigatePath(tc.href)}
                              title={`Deep dive: ${tc.name} ${hazard.name}`}
                              className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                            >
                              <CountryFlag country={tc.name} className="w-4 h-3" />
                              <span>{tc.name}</span>
                              <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                                {tc.count}
                              </span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1.5">
                              <CountryFlag country={tc.name} className="w-4 h-3" />
                              <span>{tc.name}</span>
                              <span className="font-mono text-slate-500 tabular-nums">{tc.count}</span>
                            </span>
                          )}
                          {hasCoords && (
                            <button
                              type="button"
                              onClick={() => handleFocusCountry(tc.name, tc.href, hazard.name)}
                              aria-label={`Focus map on ${tc.name}`}
                              title={`Focus satellite map on ${tc.name}`}
                              className="rounded p-0.5 text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                            >
                              <Crosshair className="h-3 w-3" aria-hidden="true" />
                            </button>
                          )}
                          {idx < hazard.topCountries.length - 1 && (
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 ml-1">
                              ·
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {hazard.slug === 'flood' && (
                      <a
                        href="https://earthmap.live/floods/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap"
                      >
                        Flood hub
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onNavigatePath(hazard.href)}
                      aria-label={`Deep dive into ${hazard.name} alerts`}
                      title={`Open ${hazard.name} deep dive`}
                      className="text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                    >
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Quiet Zero-Alert Notice when Active Filter is On */}
      {filterMode === 'active' && zeroHazards.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Monitored with zero active alerts right now:{' '}
            <strong className="font-medium text-slate-700 dark:text-slate-300">
              {zeroHazards.map((z) => z.name).join(' · ')}
            </strong>
          </span>
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className="text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
          >
            Show all {hazards.length} hazard categories
          </button>
        </div>
      )}
    </section>
  );
}
