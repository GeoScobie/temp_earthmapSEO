import { useMemo, useState } from 'react';
import { ArrowUpRight, Crosshair, Search, X } from 'lucide-react';
import { lookupCoords, resolveEarthMapUrl } from '../data/geoCoords';
import type { Leaderboard, LeaderboardRow, MapFocusTarget } from '../types/alerts';
import { formatCompact, formatNumber } from '../utils/formatters';
import { CountryFlag } from './CountryFlag';

interface CountryLeaderboardsSectionProps {
  boards: Leaderboard[];
  onFocusLocation: (target: MapFocusTarget) => void;
  onNavigatePath: (path: string) => void;
}

const SHORT_TAB_LABELS: Record<string, string> = {
  'Most active alerts': 'Most alerts',
  'Most extreme & severe alerts': 'Extreme & severe',
  'Largest exposed population': 'Exposed population',
  'Most cities inside alert zones': 'Cities in zones',
  'Most named places in bulletins': 'Named in bulletins',
};

export function CountryLeaderboardsSection({
  boards,
  onFocusLocation,
  onNavigatePath,
}: CountryLeaderboardsSectionProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [query, setQuery] = useState('');

  const activeBoard = boards[activeIndex] || boards[0];

  const filteredRows = useMemo(() => {
    if (!activeBoard) return [];
    const q = query.trim().toLowerCase();
    if (!q) return activeBoard.rows;
    return activeBoard.rows.filter(
      (r) =>
        r.country.toLowerCase().includes(q) || r.topHazard.toLowerCase().includes(q)
    );
  }, [activeBoard, query]);

  const maxPrimaryMetric = useMemo(() => {
    if (!activeBoard || activeBoard.rows.length === 0) return 1;
    return Math.max(...activeBoard.rows.map((r) => r.metricValue), 1);
  }, [activeBoard]);

  const handleFocusCountry = (row: LeaderboardRow) => {
    const coords = lookupCoords(row.country);
    if (!coords) return;
    onFocusLocation({
      id: `country-${row.country.toLowerCase()}`,
      label: row.country,
      subtitle: `${row.alerts} active alerts · Top hazard: ${row.topHazard}`,
      mode: 'center',
      lon: coords.lon,
      lat: coords.lat,
      zoom: coords.zoom,
      href: row.countryHref,
    });
  };

  const isNamedBoard = activeBoard?.title.toLowerCase().includes('named');

  return (
    <section
      id="rankings"
      className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Country leaderboards
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Five live rankings of countries with active weather warnings and hazard events.
          </p>
        </div>

        {/* Live Search Input */}
        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search country or hazard..."
            aria-label="Filter country leaderboard"
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] py-2 pl-9 pr-8 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Unified Tabbed Leaderboard Frame */}
      <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522]">
        {/* 5 Leaderboard Tabs */}
        <div
          role="tablist"
          aria-label="Leaderboard ranking criteria"
          className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0A101B] px-3 py-2.5"
        >
          {boards.map((board, idx) => {
            const active = idx === activeIndex;
            const label = SHORT_TAB_LABELS[board.title] || board.title;
            return (
              <button
                key={board.title}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveIndex(idx)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Deduplicated High-Density Data Table */}
        <div className="overflow-x-auto">
          {filteredRows.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No countries match “{query}” in {activeBoard?.title}.
              </p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-2 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                Reset search filter
              </button>
            </div>
          ) : (
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 pl-5 pr-2 w-12">#</th>
                  <th className="py-3 px-3">Country</th>
                  <th className="py-3 px-3 text-right">Alerts</th>
                  <th className="py-3 px-3 text-right">Warnings / Events</th>
                  <th className="py-3 px-3 text-right">Extreme + Severe</th>
                  <th className="py-3 px-3 text-right">
                    {isNamedBoard ? 'Named places' : 'Places in zones'}
                  </th>
                  <th className="py-3 px-3 text-right">Exposed population</th>
                  <th className="py-3 px-3">Top hazard</th>
                  <th className="py-3 pl-3 pr-5 text-right">Map</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filteredRows.map((row) => {
                  const pct = Math.max((row.metricValue / maxPrimaryMetric) * 100, 4);
                  const canFocus = Boolean(lookupCoords(row.country));
                  return (
                    <tr
                      key={`${activeBoard.title}-${row.country}`}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/35 transition-colors"
                    >
                      <td className="py-3 pl-5 pr-2 font-mono text-xs text-slate-400 tabular-nums">
                        {row.rank}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center gap-2.5">
                            <CountryFlag country={row.country} className="w-5 h-3.5" />
                            {row.countryHref ? (
                              <button
                                type="button"
                                onClick={() => onNavigatePath(row.countryHref)}
                                className="font-semibold text-slate-900 dark:text-white hover:text-sky-600 dark:hover:text-sky-400 transition-colors text-left cursor-pointer"
                              >
                                {row.country}
                              </button>
                            ) : (
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {row.country}
                              </span>
                            )}
                          </div>
                          <div className="h-1 w-28 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              style={{ width: `${pct}%` }}
                              className="h-full bg-sky-500/80"
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                        {formatNumber(row.alerts)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                        {formatNumber(row.warnings)} / {formatNumber(row.activeEvents)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        <span
                          className={
                            row.extremeSevere > 0
                              ? 'font-semibold text-rose-600 dark:text-rose-400'
                              : 'text-slate-400 dark:text-slate-600'
                          }
                        >
                          {formatNumber(row.extremeSevere)}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                        {formatNumber(isNamedBoard ? row.metricValue : row.placesInZone)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
                        <span title={formatNumber(row.exposedPopulation)}>
                          {formatCompact(row.exposedPopulation)}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {row.topHazardHref ? (
                          <button
                            type="button"
                            onClick={() => onNavigatePath(row.topHazardHref)}
                            className="hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                          >
                            {row.topHazard}
                          </button>
                        ) : (
                          row.topHazard
                        )}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {canFocus && (
                            <button
                              type="button"
                              onClick={() => handleFocusCountry(row)}
                              title={`Center satellite map on ${row.country}`}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700/80 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                            >
                              <Crosshair className="h-3 w-3" aria-hidden="true" />
                              <span>Focus</span>
                            </button>
                          )}
                          {row.countryHref && (
                            <button
                              type="button"
                              onClick={() => onNavigatePath(row.countryHref)}
                              aria-label={`Deep dive into ${row.country} alerts`}
                              title={`Open ${row.country} deep dive`}
                              className="text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                            >
                              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  );
}
