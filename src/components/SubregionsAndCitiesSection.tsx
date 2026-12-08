import { useState } from 'react';
import { Crosshair } from 'lucide-react';
import { lookupCoords, resolveEarthMapUrl } from '../data/geoCoords';
import type {
  CityInsideItem,
  CityNamedItem,
  MapFocusTarget,
  SubregionByAlerts,
  SubregionByPopulation,
} from '../types/alerts';
import { formatCompact, formatNumber } from '../utils/formatters';
import { CountryFlag } from './CountryFlag';

interface SubregionsAndCitiesSectionProps {
  subregionsByAlerts: SubregionByAlerts[];
  subregionsByPopulation: SubregionByPopulation[];
  citiesInside: CityInsideItem[];
  citiesNamed: CityNamedItem[];
  placesInAreasTotal: number;
  namedPlacesTotal: number;
  onFocusLocation: (target: MapFocusTarget) => void;
  onNavigatePath: (path: string) => void;
}

export function SubregionsAndCitiesSection({
  subregionsByAlerts,
  subregionsByPopulation,
  citiesInside,
  citiesNamed,
  placesInAreasTotal,
  namedPlacesTotal,
  onFocusLocation,
  onNavigatePath,
}: SubregionsAndCitiesSectionProps) {
  const [subMode, setSubMode] = useState<'alerts' | 'population'>('alerts');

  const maxSubAlerts = Math.max(...subregionsByAlerts.map((s) => s.alerts), 1);
  const maxSubPop = Math.max(...subregionsByPopulation.map((s) => s.exposedPopulation), 1);
  const maxCityInsidePop = Math.max(...citiesInside.map((c) => c.population), 1);
  const maxCityNamedPop = Math.max(...citiesNamed.map((c) => c.population), 1);

  const focusPlace = (label: string, subtitle: string, fallbackCountry?: string, href?: string) => {
    const coords = lookupCoords(label, fallbackCountry);
    if (!coords) return;
    onFocusLocation({
      id: `place-${label.toLowerCase()}`,
      label,
      subtitle,
      mode: 'center',
      lon: coords.lon,
      lat: coords.lat,
      zoom: coords.zoom,
      href,
    });
  };

  return (
    <>
      {/* Top Affected Subregions */}
      <section
        id="subregions"
        className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Top affected subregions
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              States, provinces, and administrative districts ranked by active alerts or exposed population.
            </p>
          </div>

          <div
            role="group"
            aria-label="Subregion ranking metric"
            className="flex items-center gap-0.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#0E1522] p-1 self-start sm:self-auto"
          >
            <button
              type="button"
              onClick={() => setSubMode('alerts')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subMode === 'alerts'
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
              }`}
            >
              Most alerts
            </button>
            <button
              type="button"
              onClick={() => setSubMode('population')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subMode === 'population'
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
              }`}
            >
              Largest exposed population
            </button>
          </div>
        </div>

        <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522]">
          <div className="overflow-x-auto">
            {subMode === 'alerts' ? (
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 pl-5 pr-2 w-12">#</th>
                    <th className="py-3 px-3">Subregion</th>
                    <th className="py-3 px-3">Country</th>
                    <th className="py-3 px-3 text-right">Active alerts</th>
                    <th className="py-3 px-3 text-right">Extreme + Severe</th>
                    <th className="py-3 px-3 text-right">Places in zones</th>
                    <th className="py-3 px-3 text-right">Named places</th>
                    <th className="py-3 pl-3 pr-5 text-right">Map</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {subregionsByAlerts.map((item) => {
                    const widthPct = Math.max((item.alerts / maxSubAlerts) * 100, 6);
                    const hasCoords = Boolean(lookupCoords(item.subregion, item.country));
                    return (
                      <tr
                        key={`sub-a-${item.rank}-${item.subregion}`}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/35 transition-colors"
                      >
                        <td className="py-3 pl-5 pr-2 font-mono text-xs text-slate-400 tabular-nums">
                          {item.rank}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {item.subregionHref ? (
                              <button
                                type="button"
                                onClick={() => onNavigatePath(item.subregionHref)}
                                className="text-left hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                              >
                                {item.subregion}
                              </button>
                            ) : (
                              item.subregion
                            )}
                          </div>
                          <div className="mt-1 h-1 w-24 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div style={{ width: `${widthPct}%` }} className="h-full bg-sky-500" />
                          </div>
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                          {item.countryHref ? (
                            <button
                              type="button"
                              onClick={() => onNavigatePath(item.countryHref)}
                              className="inline-flex items-center gap-2 whitespace-nowrap hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                            >
                              <CountryFlag country={item.country} className="w-4.5 h-3" />
                              <span>{item.country}</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-2 whitespace-nowrap">
                              <CountryFlag country={item.country} className="w-4.5 h-3" />
                              <span>{item.country}</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                          {formatNumber(item.alerts)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          <span
                            className={
                              item.extremeSevere > 0
                                ? 'font-semibold text-rose-600 dark:text-rose-400'
                                : 'text-slate-400 dark:text-slate-600'
                            }
                          >
                            {formatNumber(item.extremeSevere)}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                          {formatNumber(item.placesInZone)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                          {formatNumber(item.namedPlaces)}
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right">
                          {hasCoords && (
                            <button
                              type="button"
                              onClick={() =>
                                focusPlace(
                                  item.subregion,
                                  `${item.country} · ${item.alerts} active alerts`,
                                  item.country,
                                  item.countryHref
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700/80 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                            >
                              <Crosshair className="h-3 w-3" aria-hidden="true" />
                              <span>Focus</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <table className="w-full min-w-[740px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 pl-5 pr-2 w-12">#</th>
                    <th className="py-3 px-3">Subregion</th>
                    <th className="py-3 px-3">Country</th>
                    <th className="py-3 px-3 text-right">Exposed population</th>
                    <th className="py-3 px-3 text-right">Active alerts</th>
                    <th className="py-3 px-3 text-right">Extreme + Severe</th>
                    <th className="py-3 px-3 text-right">Places in zones</th>
                    <th className="py-3 pl-3 pr-5 text-right">Map</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {subregionsByPopulation.map((item) => {
                    const widthPct = Math.max((item.exposedPopulation / maxSubPop) * 100, 4);
                    const hasCoords = Boolean(lookupCoords(item.subregion, item.country));
                    return (
                      <tr
                        key={`sub-p-${item.rank}-${item.subregion}`}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/35 transition-colors"
                      >
                        <td className="py-3 pl-5 pr-2 font-mono text-xs text-slate-400 tabular-nums">
                          {item.rank}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {item.subregionHref ? (
                              <button
                                type="button"
                                onClick={() => onNavigatePath(item.subregionHref)}
                                className="text-left hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                              >
                                {item.subregion}
                              </button>
                            ) : (
                              item.subregion
                            )}
                          </div>
                          <div className="mt-1 h-1 w-24 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div style={{ width: `${widthPct}%` }} className="h-full bg-amber-500" />
                          </div>
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                          {item.countryHref ? (
                            <button
                              type="button"
                              onClick={() => onNavigatePath(item.countryHref)}
                              className="inline-flex items-center gap-2 whitespace-nowrap hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                            >
                              <CountryFlag country={item.country} className="w-4.5 h-3" />
                              <span>{item.country}</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-2 whitespace-nowrap">
                              <CountryFlag country={item.country} className="w-4.5 h-3" />
                              <span>{item.country}</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                          {formatNumber(item.exposedPopulation)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                          {formatNumber(item.alerts)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          <span
                            className={
                              item.extremeSevere > 0
                                ? 'font-semibold text-rose-600 dark:text-rose-400'
                                : 'text-slate-400 dark:text-slate-600'
                            }
                          >
                            {formatNumber(item.extremeSevere)}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                          {formatNumber(item.placesInZone)}
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right">
                          {hasCoords && (
                            <button
                              type="button"
                              onClick={() =>
                                focusPlace(
                                  item.subregion,
                                  `${item.country} · ${formatCompact(item.exposedPopulation)} exposed`,
                                  item.country,
                                  item.countryHref
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700/80 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                            >
                              <Crosshair className="h-3 w-3" aria-hidden="true" />
                              <span>Focus</span>
                            </button>
                          )}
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

      {/* Largest Cities Under Alert (Side-by-Side Comparison) */}
      <section
        id="places"
        className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70"
      >
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Largest cities under alert
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Major metropolitan areas positioned inside active warning polygons compared with places explicitly named in agency bulletins.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Column 1: Inside Alert Areas */}
          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522]">
            <div className="flex items-baseline justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Inside alert areas
              </h3>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {formatNumber(placesInAreasTotal)} places total
              </span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {citiesInside.map((city) => {
                const widthPct = Math.max((city.population / maxCityInsidePop) * 100, 5);
                const canFocus = Boolean(lookupCoords(city.place));
                return (
                  <div
                    key={`ci-${city.rank}-${city.place}`}
                    className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/35 transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="w-5 font-mono text-xs text-slate-400 tabular-nums shrink-0">
                        {city.rank}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white truncate">
                            {city.place}
                          </span>
                          <span className="text-xs text-slate-400 dark:text-slate-500">
                            {city.type}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1 w-32 sm:w-44 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div style={{ width: `${widthPct}%` }} className="h-full bg-sky-500" />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-sm font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                        {formatNumber(city.population)}
                      </span>
                      {canFocus && (
                        <button
                          type="button"
                          onClick={() =>
                            focusPlace(
                              city.place,
                              `Major city inside alert zone · Pop. ${formatCompact(city.population)}`
                            )
                          }
                          aria-label={`Focus satellite map on ${city.place}`}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                        >
                          <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Column 2: Named in Bulletins */}
          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522]">
            <div className="flex items-baseline justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Named in agency bulletins
              </h3>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {formatNumber(namedPlacesTotal)} places named
              </span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {citiesNamed.map((city) => {
                const widthPct = Math.max((city.population / maxCityNamedPop) * 100, 6);
                const canFocus = Boolean(lookupCoords(city.place));
                return (
                  <div
                    key={`cn-${city.rank}-${city.place}`}
                    className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/35 transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="w-5 font-mono text-xs text-slate-400 tabular-nums shrink-0">
                        {city.rank}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <span className="font-semibold text-slate-900 dark:text-white truncate">
                            {city.place}
                          </span>
                          <span className="text-xs text-emerald-600 dark:text-emerald-400">
                            {city.match}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1 w-32 sm:w-44 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div style={{ width: `${widthPct}%` }} className="h-full bg-teal-500" />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-sm font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                        {formatNumber(city.population)}
                      </span>
                      {canFocus && (
                        <button
                          type="button"
                          onClick={() =>
                            focusPlace(
                              city.place,
                              `Named in agency bulletin (${city.match}) · Pop. ${formatCompact(city.population)}`
                            )
                          }
                          aria-label={`Focus satellite map on ${city.place}`}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                        >
                          <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
