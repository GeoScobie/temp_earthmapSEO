import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Globe } from 'lucide-react';
import { CountriesAndFaqSection } from './components/CountriesAndFaqSection';
import { CountryLeaderboardsSection } from './components/CountryLeaderboardsSection';
import { DeepDiveView } from './components/DeepDiveView';
import { HazardMatrixSection } from './components/HazardMatrixSection';
import { HeroSection } from './components/HeroSection';
import { SatelliteMapStage } from './components/SatelliteMapStage';
import { SeveritySection } from './components/SeveritySection';
import { SubregionsAndCitiesSection } from './components/SubregionsAndCitiesSection';
import { TopBar } from './components/TopBar';
import { WORLD_FOCUS } from './data/geoCoords';
import snapshotData from './data/snapshot.json';
import type {
  AlertsApiResponse,
  DeepDiveApiResponse,
  GlobalAlertsData,
  LeaderboardRow,
  MapFocusTarget,
  WeatherDeepDiveData,
} from './types/alerts';

function readInitialWeatherPath(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const p = params.get('page');
  if (p && p.startsWith('/weather/') && p !== '/weather/alerts/' && p !== '/weather/alerts') {
    return p;
  }
  return null;
}

export default function App() {
  const [data, setData] = useState<GlobalAlertsData>(snapshotData as GlobalAlertsData);
  const [source, setSource] = useState<'live' | 'snapshot'>('snapshot');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [mapFocus, setMapFocus] = useState<MapFocusTarget>(WORLD_FOCUS);

  // Deep-dive route state (e.g. "/weather/au/", "/weather/alerts/wildfire/", "/weather/us/california/")
  const [activePath, setActivePath] = useState<string | null>(readInitialWeatherPath);
  const [deepDiveData, setDeepDiveData] = useState<WeatherDeepDiveData | null>(null);
  const [deepDiveLoading, setDeepDiveLoading] = useState(false);
  const [deepDiveError, setDeepDiveError] = useState<string | null>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    }
    return 'dark';
  });

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      if (next === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      try {
        localStorage.setItem('earthmap-theme', next);
      } catch {
        // Ignore storage errors in restricted iframes
      }
      return next;
    });
  }, []);

  const loadFeed = useCallback(async (forceRefresh = false) => {
    setIsRefreshing(true);
    setErrorNotice(null);
    try {
      const res = await fetch(forceRefresh ? '/api/alerts?refresh=1' : '/api/alerts');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as AlertsApiResponse;
      if (json?.data?.stats?.length) {
        setData(json.data);
        setSource(json.source);
      }
    } catch {
      if (forceRefresh) {
        setErrorNotice('Could not reach live feed right now — displaying latest verified snapshot.');
      }
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const loadDeepDive = useCallback(async (pathToLoad: string, forceRefresh = false) => {
    setDeepDiveLoading(true);
    setDeepDiveError(null);
    try {
      const url = `/api/weather-page?path=${encodeURIComponent(pathToLoad)}${forceRefresh ? '&refresh=1' : ''}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as DeepDiveApiResponse;
      if (json?.data?.title) {
        setDeepDiveData(json.data);
      } else {
        throw new Error('Malformed page payload');
      }
    } catch {
      setDeepDiveError(`Unable to load live data for ${pathToLoad}.`);
    } finally {
      setDeepDiveLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFeed(false);
  }, [loadFeed]);

  useEffect(() => {
    if (activePath) {
      void loadDeepDive(activePath, false);
    } else {
      setDeepDiveData(null);
      setDeepDiveError(null);
    }
  }, [activePath, loadDeepDive]);

  // Browser back/forward button sync
  useEffect(() => {
    const onPopState = () => {
      setActivePath(readInitialWeatherPath());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateToPath = useCallback((weatherPath: string | null) => {
    const normalized =
      weatherPath && weatherPath !== '/weather/alerts/' && weatherPath !== '/weather/alerts'
        ? weatherPath
        : null;

    setActivePath(normalized);
    try {
      const url = new URL(window.location.href);
      if (normalized) {
        url.searchParams.set('page', normalized);
        url.hash = '';
      } else {
        url.searchParams.delete('page');
      }
      window.history.pushState({ page: normalized }, '', url.toString());
    } catch {
      // Ignore history errors in restricted sandboxes
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleNavigateHome = useCallback(
    (hash?: string) => {
      if (activePath) {
        navigateToPath(null);
        if (hash) {
          setTimeout(() => {
            const el = document.querySelector(hash);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 80);
        }
      } else if (hash) {
        const el = document.querySelector(hash);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [activePath, navigateToPath]
  );

  // Build quick country stats lookup for the satellite map footer readout
  const countryStatsLookup = useMemo(() => {
    const map = new Map<string, LeaderboardRow>();
    for (const board of data.boards) {
      for (const row of board.rows) {
        const key = row.country.toLowerCase();
        if (!map.has(key)) {
          map.set(key, row);
        }
      }
    }
    return map;
  }, [data.boards]);

  const handleFocusLocation = useCallback((target: MapFocusTarget) => {
    setMapFocus(target);
    const mapEl = document.getElementById('map');
    if (mapEl) {
      mapEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleJumpToSeverity = useCallback(() => {
    const el = document.getElementById('severity');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const placesInAreasTotal =
    data.stats.find((s) => s.label.toLowerCase().includes('places in alert'))?.num ?? 0;
  const namedPlacesTotal =
    data.stats.find((s) => s.label.toLowerCase().includes('named'))?.num ?? 0;

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-slate-900 dark:bg-[#070B12] dark:text-slate-100 transition-colors">
      <TopBar isDeepDive={Boolean(activePath)} onNavigateHome={handleNavigateHome} />

      {errorNotice && !activePath && (
        <div
          role="status"
          className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-center text-xs text-amber-800 dark:text-amber-200"
        >
          {errorNotice}
        </div>
      )}

      <main>
        {activePath ? (
          deepDiveLoading && (!deepDiveData || deepDiveData.path !== activePath) ? (
            <div className="mx-auto max-w-[1360px] px-4 py-16 sm:px-6 lg:px-8">
              <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] py-20 text-center">
                <Globe
                  className="h-8 w-8 text-sky-500 animate-spin"
                  style={{ animationDuration: '3s' }}
                  aria-hidden="true"
                />
                <div>
                  <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Loading live alerts feed
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">
                    {activePath}
                  </p>
                </div>
              </div>
            </div>
          ) : deepDiveError && !deepDiveData ? (
            <div className="mx-auto max-w-[1360px] px-4 py-16 sm:px-6 lg:px-8">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] p-8 text-center">
                <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {deepDiveError}
                </p>
                <div className="mt-4 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => void loadDeepDive(activePath, true)}
                    className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
                  >
                    Retry
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateToPath(null)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-sky-500 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Back to Global Alerts</span>
                  </button>
                </div>
              </div>
            </div>
          ) : deepDiveData ? (
            <>
              <DeepDiveView
                key={deepDiveData.path}
                data={deepDiveData}
                isLoading={deepDiveLoading}
                theme={theme}
                onToggleTheme={toggleTheme}
                onRefresh={() => void loadDeepDive(activePath, true)}
                onNavigatePath={navigateToPath}
              />

              {/* Compact Footer on Deep-Dive Views */}
              <footer className="mt-6 border-t border-slate-200 dark:border-slate-800/80 bg-white/60 dark:bg-[#090D16]">
                <div className="mx-auto flex max-w-[1360px] flex-col gap-4 px-4 py-7 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8 text-xs text-slate-500 dark:text-slate-400">
                  <p className="max-w-2xl">
                    Live situational awareness from national weather services, civil protection agencies, USGS, and NASA EONET. Always follow official local authorities.
                  </p>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-medium text-slate-600 dark:text-slate-400">
                    <button
                      type="button"
                      onClick={() => navigateToPath(null)}
                      className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Global Alerts
                    </button>
                    <a
                      href="https://earthmap.live/floods/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-slate-950 dark:hover:text-white transition-colors"
                    >
                      Floods
                    </a>
                    <a
                      href="https://earthmap.live/satellites/loops/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-slate-950 dark:hover:text-white transition-colors"
                    >
                      Satellite Loops
                    </a>
                    <a
                      href="https://earthmap.live/countries/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-slate-950 dark:hover:text-white transition-colors"
                    >
                      Countries
                    </a>
                    <a
                      href="https://earthmap.live/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-slate-950 dark:hover:text-white transition-colors"
                    >
                      Live Map
                    </a>
                  </div>
                </div>
              </footer>
            </>
          ) : null
        ) : (
          <>
            <HeroSection
              data={data}
              source={source}
              isRefreshing={isRefreshing}
              onRefresh={() => void loadFeed(true)}
              theme={theme}
              onToggleTheme={toggleTheme}
              onJumpToSeverity={handleJumpToSeverity}
            />

            <SatelliteMapStage
              focus={mapFocus}
              onSelectFocus={setMapFocus}
              countryStatsLookup={countryStatsLookup}
              onNavigatePath={navigateToPath}
            />

            <HazardMatrixSection
              hazards={data.hazards}
              onFocusLocation={handleFocusLocation}
              onNavigatePath={navigateToPath}
            />

            <SeveritySection
              severities={data.severities}
              onNavigatePath={navigateToPath}
            />

            <CountryLeaderboardsSection
              boards={data.boards}
              onFocusLocation={handleFocusLocation}
              onNavigatePath={navigateToPath}
            />

            <SubregionsAndCitiesSection
              subregionsByAlerts={data.subregionsByAlerts}
              subregionsByPopulation={data.subregionsByPopulation}
              citiesInside={data.citiesInside}
              citiesNamed={data.citiesNamed}
              placesInAreasTotal={placesInAreasTotal}
              namedPlacesTotal={namedPlacesTotal}
              onFocusLocation={handleFocusLocation}
              onNavigatePath={navigateToPath}
            />

            <CountriesAndFaqSection
              countries={data.countries}
              faqs={data.faqs}
              onFocusLocation={handleFocusLocation}
              onNavigatePath={navigateToPath}
            />
          </>
        )}
      </main>
    </div>
  );
}
