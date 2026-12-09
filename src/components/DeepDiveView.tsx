import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  Clock,
  Globe,
  Moon,
  Pause,
  Play,
  RefreshCw,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { resolveEarthMapUrl } from '../data/geoCoords';
import type { WeatherDeepDiveData } from '../types/alerts';
import { formatNumber, getSeverityStyle } from '../utils/formatters';
import { CountryFlag } from './CountryFlag';

interface DeepDiveViewProps {
  data: WeatherDeepDiveData;
  isLoading: boolean;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onRefresh: () => void;
  onNavigatePath: (weatherPath: string | null) => void;
}

const HERO_IMAGE_PATH = '/src/assets/images/orbital_earth_atmosphere_1796688093197.jpg';
const LOOP_HOURS = [3, 6, 12, 24] as const;

const FLOOD_COUNTRIES = new Set([
  'argentina',
  'brazil',
  'canada',
  'ecuador',
  'indonesia',
  'israel',
  'lebanon',
  'malaysia',
  'paraguay',
  'peru',
  'sri lanka',
  'suriname',
]);

function isInternalWeatherPath(href?: string): boolean {
  if (!href) return false;
  return (
    (href.startsWith('/weather/') && href !== '/weather/') ||
    href === '/floods' ||
    href.startsWith('/floods/') ||
    href === '/satellites' ||
    href.startsWith('/satellites/')
  );
}

export function DeepDiveView({
  data,
  isLoading,
  theme,
  onToggleTheme,
  onRefresh,
  onNavigatePath,
}: DeepDiveViewProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [hours, setHours] = useState<(typeof LOOP_HOURS)[number]>(6);
  const [looping, setLooping] = useState(true);
  const [iframeLoaded, setIframeLoaded] = useState(false);

  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [kindFilter, setKindFilter] = useState<'all' | 'warning' | 'event'>('all');
  const [bulletinQuery, setBulletinQuery] = useState('');
  const [showAllBulletins, setShowAllBulletins] = useState(false);
  const [subregionQuery, setSubregionQuery] = useState('');
  const [showAllSubregions, setShowAllSubregions] = useState(false);
  const [openFaq, setOpenFaq] = useState<number>(0);

  const mapUrl = useMemo(() => {
    try {
      const url = new URL(data.mapIframeSrc);
      url.searchParams.set('hours', String(hours));
      url.searchParams.set('loop', looping ? '1' : '0');
      return url.toString();
    } catch {
      return `https://earthmap.live/?embed=1&fit=world&minZoom=2&maxZoom=7&loop=${looping ? 1 : 0}&hours=${hours}`;
    }
  }, [data.mapIframeSrc, hours, looping]);

  const effectiveStats = useMemo(() => {
    if (data.stats.length > 0) return data.stats.slice(0, 4);
    const total = data.bulletins.length;
    const warnings = data.bulletins.filter((b) => b.kind === 'Official warning').length;
    const events = data.bulletins.filter((b) => b.kind === 'Active event').length;
    const highSev = data.bulletins.filter(
      (b) => b.severity === 'Extreme' || b.severity === 'Severe'
    ).length;
    return [
      { hot: false, value: formatNumber(total), num: total, label: 'active alerts' },
      { hot: highSev > 0, value: formatNumber(highSev), num: highSev, label: 'extreme or severe' },
      { hot: false, value: formatNumber(warnings), num: warnings, label: 'official warnings' },
      { hot: false, value: formatNumber(events), num: events, label: 'active events' },
    ];
  }, [data.stats, data.bulletins]);

  const totalSeverityCount = useMemo(
    () => data.severities.reduce((sum, s) => sum + s.count, 0),
    [data.severities]
  );

  const filteredBulletins = useMemo(() => {
    const q = bulletinQuery.trim().toLowerCase();
    return data.bulletins.filter((b) => {
      if (severityFilter !== 'all' && b.severity.toLowerCase() !== severityFilter) {
        return false;
      }
      if (kindFilter === 'warning' && b.kind !== 'Official warning') return false;
      if (kindFilter === 'event' && b.kind !== 'Active event') return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.agency.toLowerCase().includes(q) ||
        b.eventType.toLowerCase().includes(q) ||
        b.area.toLowerCase().includes(q) ||
        (b.country && b.country.toLowerCase().includes(q))
      );
    });
  }, [data.bulletins, severityFilter, kindFilter, bulletinQuery]);

  const displayedBulletins = showAllBulletins
    ? filteredBulletins
    : filteredBulletins.slice(0, 24);

  const filteredSubregions = useMemo(() => {
    const q = subregionQuery.trim().toLowerCase();
    if (!q) return data.subregions;
    return data.subregions.filter(
      (s) => s.name.toLowerCase().includes(q) || s.meta.toLowerCase().includes(q)
    );
  }, [data.subregions, subregionQuery]);

  const displayedSubregions = showAllSubregions
    ? filteredSubregions
    : filteredSubregions.slice(0, 12);

  const countryFloodSlug = useMemo(() => {
    if (!data.countryName) return null;
    const key = data.countryName.toLowerCase();
    if (!FLOOD_COUNTRIES.has(key)) return null;
    return key.replace(/\s+/g, '-');
  }, [data.countryName]);

  const handleLinkClick = (href?: string) => {
    if (!href) return;
    if (href === '/weather/alerts/' || href === '/weather/alerts') {
      onNavigatePath(null);
      return;
    }
    if (isInternalWeatherPath(href)) {
      onNavigatePath(href);
    }
  };

  return (
    <article>
      {/* Cinematic Orbital Deep-Dive Hero */}
      <section className="relative overflow-hidden border-b border-slate-200 dark:border-slate-800/80 bg-[#0B1220]">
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
            <div className="h-full w-full bg-gradient-to-br from-[#070B12] via-[#0F1E3A] to-[#08101E]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-[#070B12]/90 via-[#070B12]/78 to-[#070B12]/96" />
        </div>

        <div className="relative mx-auto max-w-[1360px] px-4 pt-7 pb-0 sm:px-6 lg:px-8 lg:pt-10">
          {/* Top Breadcrumb + Utility Row */}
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

              <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5">
                {data.crumbs.map((crumb, idx) => {
                  const isLast = idx === data.crumbs.length - 1;
                  const internal =
                    crumb.href === '/weather/alerts/' || isInternalWeatherPath(crumb.href);
                  return (
                    <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1.5">
                      {idx > 0 && (
                        <span aria-hidden="true" className="text-slate-600">
                          /
                        </span>
                      )}
                      {!isLast && crumb.href ? (
                        internal ? (
                          <button
                            type="button"
                            onClick={() => handleLinkClick(crumb.href)}
                            className="text-sky-300 hover:text-sky-200 transition-colors cursor-pointer"
                          >
                            {crumb.label}
                          </button>
                        ) : (
                          <a
                            href={resolveEarthMapUrl(crumb.href)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sky-300 hover:text-sky-200 transition-colors"
                          >
                            {crumb.label}
                          </a>
                        )
                      ) : (
                        <span className="text-slate-200 font-medium">{crumb.label}</span>
                      )}
                    </span>
                  );
                })}
              </nav>

              <span aria-hidden="true" className="hidden sm:inline text-slate-600">
                ·
              </span>
              <span className="hidden sm:inline font-mono tabular-nums text-slate-400">
                Feed {data.feedLabel}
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

          {/* Country Flag + Headline + Lede */}
          <div className="max-w-4xl pb-7 lg:pb-9">
            <div className="flex items-center gap-4">
              {data.countryName && (
                <CountryFlag
                  country={data.countryName}
                  className="w-11 h-7 sm:w-12 sm:h-8 rounded-[4px] ring-1 ring-white/25"
                />
              )}
              <h1
                className="font-display text-2xl font-bold tracking-tight text-white sm:text-4xl lg:text-[2.5rem] lg:leading-[1.14]"
                style={{ textWrap: 'balance' }}
              >
                {data.title}
              </h1>
            </div>

            {data.lede && (
              <p className="mt-3 text-base leading-relaxed text-slate-300 sm:text-lg max-w-3xl">
                {data.lede}
              </p>
            )}

            {data.ranksText && (
              <p className="mt-2.5 font-mono text-xs text-sky-300/95">
                {data.ranksText}
              </p>
            )}

            {/* Quick Companion Links (Satellite Map, Flood Tracker, External CTA) */}
            {(data.aboutLinks.length > 0 || data.externalCta || countryFloodSlug) && (
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
                {data.aboutLinks
                  .filter((l) => l.href && l.href !== '/weather/alerts/')
                  .map((link) =>
                    isInternalWeatherPath(link.href) ? (
                      <button
                        key={link.label}
                        type="button"
                        onClick={() => handleLinkClick(link.href)}
                        className="inline-flex items-center gap-1 font-medium text-sky-300 hover:text-sky-200 hover:underline transition-colors cursor-pointer"
                      >
                        <span>{link.label}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : (
                      <a
                        key={link.label}
                        href={resolveEarthMapUrl(link.href)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-sky-300 hover:text-sky-200 hover:underline transition-colors"
                      >
                        <span>{link.label}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )
                  )}
                {countryFloodSlug && (
                  <button
                    type="button"
                    onClick={() => onNavigatePath(`/floods/${countryFloodSlug}/`)}
                    className="inline-flex items-center gap-1 font-medium text-sky-300 hover:text-sky-200 hover:underline transition-colors cursor-pointer"
                  >
                    <span>{data.countryName} Flood Tracker</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
                {data.externalCta && (
                  <a
                    href={data.externalCta.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-amber-300 hover:text-amber-200 hover:underline transition-colors"
                  >
                    <span>
                      {data.externalCta.label} — {data.externalCta.description}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* 4-Column Executive KPI Strip */}
          {effectiveStats.length > 0 && (
            <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-white/12 divide-y lg:divide-y-0 sm:divide-x divide-white/10">
              {effectiveStats.map((stat, idx) => (
                <div
                  key={`${stat.label}-${idx}`}
                  className={`py-5 ${idx === 0 ? 'sm:pr-6' : idx === effectiveStats.length - 1 ? 'sm:pl-6' : 'sm:px-6'}`}
                >
                  <div className="text-xs font-medium text-slate-400 capitalize">
                    {stat.label}
                  </div>
                  <div
                    className={`mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums ${
                      stat.hot ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Regional Live Satellite Map Viewport */}
      <section className="mx-auto max-w-[1360px] px-4 pt-8 pb-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-4 py-3">
            <div className="flex items-center gap-2.5 text-xs">
              {data.countryName && <CountryFlag country={data.countryName} className="w-5 h-3.5" />}
              <span className="font-semibold text-slate-900 dark:text-white">
                Live satellite view · {data.countryName || data.title}
              </span>
            </div>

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
                    onClick={() => {
                      setIframeLoaded(false);
                      setHours(h);
                    }}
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

          <div className="relative w-full h-[400px] sm:h-[460px] lg:h-[520px] bg-[#07101E]">
            {!iframeLoaded && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#07101E] text-slate-300">
                <Globe
                  className="h-7 w-7 text-sky-400 animate-spin"
                  style={{ animationDuration: '4s' }}
                  aria-hidden="true"
                />
                <p className="text-xs font-mono text-slate-400">
                  Loading live satellite imagery · {data.title}
                </p>
              </div>
            )}
            <iframe
              key={mapUrl}
              src={mapUrl}
              title={`Live satellite map for ${data.title}`}
              loading="eager"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
              onLoad={() => setIframeLoaded(true)}
              className="absolute inset-0 h-full w-full border-0"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0A101B] px-4 py-2.5 text-xs">
            <span className="text-slate-600 dark:text-slate-400">
              {data.aboutIntro || 'Geostationary satellite imagery paired with active official hazard polygons.'}
            </span>
            <div className="flex items-center gap-4 shrink-0">
              <button
                type="button"
                onClick={() => onNavigatePath('/satellites/loops/')}
                className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Satellite loops</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <a
                href={resolveEarthMapUrl(data.path)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap"
              >
                <span>Open on EarthMap.live</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Most Active Now Highlights */}
      {data.mostActive.length > 0 && (
        <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {data.mostActiveTitle || 'Most active right now'}
            </h2>
            {data.mostActiveSubtitle && (
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {data.mostActiveSubtitle}
              </p>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {data.mostActive.map((item) => (
              <button
                key={`${item.rank}-${item.href}`}
                type="button"
                onClick={() => handleLinkClick(item.href)}
                className="group flex items-start gap-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] p-4 text-left hover:border-sky-500/60 transition-colors cursor-pointer"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800 font-mono text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                  {item.rank}
                </span>
                <div className="min-w-0 flex-1">
                  {item.kind && (
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {item.kind}
                    </div>
                  )}
                  <div className="mt-0.5 font-display text-sm font-semibold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                    {item.name}
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    {item.meta}
                  </p>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-sky-500 transition-colors"
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Severity Distribution + Hazard/Subtype Breakdown */}
      {(data.severities.length > 0 || data.hazardBreakdown.length > 0 || data.subtypes.length > 0) && (
        <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Severity Spectrum Card */}
            {data.severities.length > 0 && (
              <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] p-5">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Severity summary
                  </h2>
                  {severityFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setSeverityFilter('all')}
                      className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      Show all
                    </button>
                  )}
                </div>

                {totalSeverityCount > 0 && (
                  <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    {data.severities
                      .filter((s) => s.count > 0)
                      .map((sev) => {
                        const style = getSeverityStyle(sev.level);
                        const pct = (sev.count / totalSeverityCount) * 100;
                        return (
                          <button
                            key={sev.level}
                            type="button"
                            onClick={() =>
                              setSeverityFilter((prev) =>
                                prev === sev.level.toLowerCase() ? 'all' : sev.level.toLowerCase()
                              )
                            }
                            style={{ width: `${Math.max(pct, 2)}%` }}
                            title={`${sev.level}: ${sev.count} alerts`}
                            className={`${style.barBg} h-full border-r border-white dark:border-[#0E1522] last:border-r-0 cursor-pointer hover:opacity-85 transition-opacity`}
                          />
                        );
                      })}
                  </div>
                )}

                <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800/70">
                  {data.severities.map((sev) => {
                    const style = getSeverityStyle(sev.level);
                    const pct =
                      totalSeverityCount > 0
                        ? ((sev.count / totalSeverityCount) * 100).toFixed(1)
                        : '0.0';
                    const isSelected = severityFilter === sev.level.toLowerCase();
                    return (
                      <div
                        key={sev.level}
                        className={`flex items-center justify-between gap-3 py-2.5 text-sm ${
                          isSelected ? 'bg-sky-500/8 -mx-2 px-2 rounded-md' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setSeverityFilter((prev) =>
                              prev === sev.level.toLowerCase() ? 'all' : sev.level.toLowerCase()
                            )
                          }
                          className={`inline-flex items-center gap-2 font-semibold cursor-pointer ${style.textClass}`}
                        >
                          <span aria-hidden="true" className="text-xs">
                            {style.glyph}
                          </span>
                          <span>{sev.level}</span>
                        </button>
                        <div className="flex items-center gap-4">
                          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {pct}%
                          </span>
                          <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums w-10 text-right">
                            {formatNumber(sev.count)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleLinkClick(sev.href)}
                            title={`Open global ${sev.level} alerts`}
                            className="text-xs text-sky-600 dark:text-sky-400 hover:underline cursor-pointer whitespace-nowrap"
                          >
                            Global
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Hazard Breakdown or Subtype Breakdown */}
            <div
              className={`${
                data.severities.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'
              } rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] p-5`}
            >
              {data.hazardBreakdown.length > 0 && (
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {data.hazardBreakdownTitle || 'Hazard breakdown'}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Select any hazard to inspect its dedicated live view and filtered bulletins.
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {data.hazardBreakdown.map((item) => (
                      <button
                        key={`${item.label}-${item.href}`}
                        type="button"
                        onClick={() => handleLinkClick(item.href)}
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0A101B] px-3.5 py-2.5 text-left hover:border-sky-500/60 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {item.label}
                          </div>
                          {item.detail && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {item.detail}
                            </div>
                          )}
                        </div>
                        {item.count !== undefined && (
                          <span className="font-mono text-sm font-semibold text-sky-600 dark:text-sky-400 tabular-nums shrink-0">
                            {formatNumber(item.count)}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {data.subtypes.length > 0 && (
                <div className={data.hazardBreakdown.length > 0 ? 'mt-6 pt-5 border-t border-slate-100 dark:border-slate-800' : ''}>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Alert subtypes
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Click any subtype to filter the active agency bulletins below.
                  </p>
                  <div className="mt-3.5 flex flex-wrap gap-2">
                    {data.subtypes.map((st) => {
                      const active = bulletinQuery.toLowerCase() === st.label.toLowerCase();
                      return (
                        <button
                          key={st.label}
                          type="button"
                          onClick={() =>
                            setBulletinQuery((prev) =>
                              prev.toLowerCase() === st.label.toLowerCase() ? '' : st.label
                            )
                          }
                          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-sky-500 bg-sky-600 text-white'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0A101B] text-slate-800 dark:text-slate-200 hover:border-sky-500/60'
                          }`}
                        >
                          <span>{st.label}</span>
                          {st.count !== undefined && (
                            <span
                              className={`font-mono tabular-nums ${
                                active ? 'text-sky-100' : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {formatNumber(st.count)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Top Affected Countries (Hazard & Severity Pages) */}
      {data.topCountries.length > 0 && (
        <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70">
          <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {data.topCountriesTitle || 'Affected countries'}
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {data.topCountries.map((row) => (
              <button
                key={`${row.rank}-${row.country}`}
                type="button"
                onClick={() => handleLinkClick(row.href)}
                className="flex items-center justify-between gap-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] px-3.5 py-3 text-left hover:border-sky-500/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <CountryFlag country={row.country} className="w-5 h-3.5" />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {row.country}
                    </div>
                    {row.warnings !== undefined && row.activeEvents !== undefined && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {row.warnings} warn · {row.activeEvents} events
                      </div>
                    )}
                  </div>
                </div>
                <span className="font-mono text-sm font-semibold text-sky-600 dark:text-sky-400 tabular-nums shrink-0">
                  {formatNumber(row.alerts)}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Subregions, States & Provinces */}
      {data.subregions.length > 0 && (
        <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                {data.subregionsTitle || 'Subregions, states & provinces'}
              </h2>
              <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                Drill into any affected state, province, or region ({data.subregions.length} active).
              </p>
            </div>
            {data.subregions.length > 6 && (
              <div className="relative w-full sm:w-60">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={subregionQuery}
                  onChange={(e) => setSubregionQuery(e.target.value)}
                  placeholder="Filter subregions..."
                  aria-label="Filter subregions"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] py-1.5 pl-8 pr-7 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                />
                {subregionQuery && (
                  <button
                    type="button"
                    onClick={() => setSubregionQuery('')}
                    aria-label="Clear subregion filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {displayedSubregions.map((sub) => (
              <button
                key={`${sub.name}-${sub.href}`}
                type="button"
                onClick={() => handleLinkClick(sub.href)}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] p-4 text-left hover:border-sky-500/60 transition-colors cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="font-display text-sm font-semibold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                    {sub.name}
                  </span>
                  <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums shrink-0">
                    {formatNumber(sub.alerts)}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                  {sub.meta}
                </p>
              </button>
            ))}
          </div>

          {filteredSubregions.length > 12 && (
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => setShowAllSubregions((prev) => !prev)}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-sky-500 transition-colors cursor-pointer"
              >
                {showAllSubregions
                  ? 'Show fewer subregions'
                  : `Show all ${filteredSubregions.length} subregions`}
              </button>
            </div>
          )}
        </section>
      )}

      {/* Populated Places Inside Warning Areas & Named in Bulletins */}
      {(data.placesInside.length > 0 || data.placesNamed.length > 0) && (
        <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70">
          <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Affected cities &amp; populated places
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {data.placesInside.length > 0 && (
              <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522]">
                <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-3.5 text-sm font-semibold text-slate-900 dark:text-white">
                  {data.placesInsideSummary || 'Inside alert areas'}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {data.placesInside.map((p) => (
                        <tr key={`pi-${p.rank}-${p.place}`}>
                          <td className="py-2.5 pl-5 pr-2 font-mono text-xs text-slate-400 tabular-nums w-10">
                            {p.rank}
                          </td>
                          <td className="py-2.5 px-2 font-medium text-slate-900 dark:text-white">
                            {p.place}
                          </td>
                          <td className="py-2.5 px-2 text-xs text-slate-500 dark:text-slate-400">
                            {p.detail}
                          </td>
                          <td className="py-2.5 pl-2 pr-5 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                            {p.population}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {data.placesNamed.length > 0 && (
              <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522]">
                <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-3.5 text-sm font-semibold text-slate-900 dark:text-white">
                  {data.placesNamedSummary || 'Named in official bulletins'}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {data.placesNamed.map((p) => (
                        <tr key={`pn-${p.rank}-${p.place}`}>
                          <td className="py-2.5 pl-5 pr-2 font-mono text-xs text-slate-400 tabular-nums w-10">
                            {p.rank}
                          </td>
                          <td className="py-2.5 px-2 font-medium text-slate-900 dark:text-white">
                            {p.place}
                          </td>
                          <td className="py-2.5 px-2 text-xs text-emerald-600 dark:text-emerald-400">
                            {p.detail}
                          </td>
                          <td className="py-2.5 pl-2 pr-5 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                            {p.population}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* LIVE ACTIVE AGENCY BULLETINS FEED */}
      <section
        id="bulletins"
        className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {data.bulletinsTitle || 'Active alerts & agency bulletins'}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
              Showing {formatNumber(filteredBulletins.length)} of {formatNumber(data.bulletins.length)}{' '}
              active bulletins, sorted most severe and newest first.
            </p>
          </div>

          {/* Search & Source Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={bulletinQuery}
                onChange={(e) => setBulletinQuery(e.target.value)}
                placeholder="Search headline, agency, city..."
                aria-label="Search active bulletins"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] py-1.5 pl-8 pr-7 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
              />
              {bulletinQuery && (
                <button
                  type="button"
                  onClick={() => setBulletinQuery('')}
                  aria-label="Clear bulletin search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label="Filter by bulletin source kind"
              className="flex items-center gap-0.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#0E1522] p-1"
            >
              {(
                [
                  ['all', 'All'],
                  ['warning', 'Warnings'],
                  ['event', 'Events'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setKindFilter(key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    kindFilter === key
                      ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Severity Quick Filter Bar */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {(['all', 'extreme', 'severe', 'moderate', 'minor'] as const).map((tier) => {
            const count =
              tier === 'all'
                ? data.bulletins.length
                : data.bulletins.filter((b) => b.severity.toLowerCase() === tier).length;
            const active = severityFilter === tier;
            return (
              <button
                key={tier}
                type="button"
                onClick={() => setSeverityFilter(tier)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <span className="capitalize">{tier === 'all' ? 'All severities' : tier}</span>
                <span
                  className={`ml-1.5 font-mono tabular-nums ${
                    active ? 'text-sky-100' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bulletins List Container */}
        <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522]">
          {displayedBulletins.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No active bulletins match the current filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSeverityFilter('all');
                  setKindFilter('all');
                  setBulletinQuery('');
                }}
                className="mt-2 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {displayedBulletins.map((b, idx) => {
                const sevStyle = getSeverityStyle(b.severity);
                return (
                  <li
                    key={`${b.href || b.title}-${idx}`}
                    className="px-5 py-4 hover:bg-slate-50/90 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        {/* Clean Unboxed Metadata Line */}
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <span className={`inline-flex items-center gap-1 font-semibold ${sevStyle.textClass}`}>
                            <span aria-hidden="true" className="text-[10px]">
                              {sevStyle.glyph}
                            </span>
                            <span>{b.severity}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {b.kind}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{b.agency}</span>
                          {b.eventType && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{b.eventType}</span>
                            </>
                          )}
                          {b.country && (
                            <>
                              <span aria-hidden="true">·</span>
                              {b.countryHref && isInternalWeatherPath(b.countryHref) ? (
                                <button
                                  type="button"
                                  onClick={() => handleLinkClick(b.countryHref)}
                                  className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer"
                                >
                                  <CountryFlag country={b.country} className="w-4 h-3" />
                                  <span>{b.country}</span>
                                </button>
                              ) : (
                                <span className="inline-flex items-center gap-1.5">
                                  <CountryFlag country={b.country} className="w-4 h-3" />
                                  <span>{b.country}</span>
                                </span>
                              )}
                            </>
                          )}
                        </div>

                        {/* Official Headline */}
                        <h3 className="mt-1.5 font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-white leading-snug">
                          {b.href ? (
                            <a
                              href={resolveEarthMapUrl(b.href)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                            >
                              {b.title}
                            </a>
                          ) : (
                            b.title
                          )}
                        </h3>

                        {/* Area & UTC Validity Window */}
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                          {b.area && <span className="text-slate-600 dark:text-slate-300">{b.area}</span>}
                          {(b.startLabel || b.endLabel) && (
                            <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[11px]">
                              <Clock className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
                              <span>
                                {b.startLabel}
                                {b.endLabel ? ` → ${b.endLabel}` : ''}
                              </span>
                            </span>
                          )}
                        </div>
                      </div>

                      {b.href && (
                        <a
                          href={resolveEarthMapUrl(b.href)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 self-start sm:mt-1"
                        >
                          <span>Full bulletin</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {filteredBulletins.length > 24 && (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setShowAllBulletins((prev) => !prev)}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-sky-500 transition-colors cursor-pointer"
            >
              {showAllBulletins
                ? 'Collapse bulletin list'
                : `Show all ${formatNumber(filteredBulletins.length)} bulletins`}
            </button>
          </div>
        )}
      </section>

      {/* Sibling / Related Navigation (All Hazard Pages for Country or All Tiers) */}
      {data.relatedNav.length > 0 && (
        <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {data.relatedNavTitle || 'Explore related alert pages'}
          </h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {data.relatedNav.map((item) => (
              <button
                key={`${item.label}-${item.href}`}
                type="button"
                onClick={() => handleLinkClick(item.href)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-sky-500/70 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
              >
                <span>{item.label}</span>
                {item.count !== undefined && (
                  <span className="font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                    {formatNumber(item.count)}
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Page-Specific FAQ Accordion */}
      {data.faqs.length > 0 && (
        <section className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Frequently asked questions
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Live summary for {data.title}, refreshed every 5 minutes.
              </p>
            </div>
            <div className="lg:col-span-8 divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
              {data.faqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={faq.question}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-4 py-4 text-left cursor-pointer group"
                    >
                      <span className="font-display text-base font-semibold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-sky-500' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <p className="pb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {faq.answer}
                      </p>
                    )}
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
