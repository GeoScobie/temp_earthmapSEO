import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  Crosshair,
  Globe,
  Orbit,
  Search,
  Waves,
  X,
} from 'lucide-react';
import { lookupCoords, resolveEarthMapUrl } from '../data/geoCoords';
import type { CountryDirectoryItem, FaqItem, MapFocusTarget } from '../types/alerts';
import { formatNumber } from '../utils/formatters';
import { CountryFlag } from './CountryFlag';

interface CountriesAndFaqSectionProps {
  countries: CountryDirectoryItem[];
  faqs: FaqItem[];
  onFocusLocation: (target: MapFocusTarget) => void;
  onNavigatePath: (path: string) => void;
}

const EARTHMAP_HUBS = [
  {
    title: 'Global Flood Tracker',
    href: '/floods/',
    icon: Waves,
    iconStyle: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    description:
      'Active river basin alerts, flood risk zones, and regional flood bulletins across countries and subregions worldwide.',
    links: [
      { label: 'All Floods', href: '/floods/' },
      { label: 'Brazil', href: '/floods/brazil/' },
      { label: 'Canada', href: '/floods/canada/' },
      { label: 'Indonesia', href: '/floods/indonesia/' },
    ],
  },
  {
    title: 'Geostationary Satellite Loops',
    href: '/satellites/loops/',
    icon: Orbit,
    iconStyle: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
    description:
      'Continuous multi-hour orbital satellite animations tracking tropical systems, frontal clouds, and active storms in motion.',
    links: [
      { label: 'Satellite Loops', href: '/satellites/loops/' },
      { label: 'Live Loop Player', href: 'https://earthmap.live/satellite-loop/' },
      { label: 'Full Earth Map', href: 'https://earthmap.live/' },
    ],
  },
  {
    title: 'Countries & Regional Weather',
    href: 'https://earthmap.live/countries/',
    icon: Globe,
    iconStyle: 'bg-teal-500/10 text-teal-600 dark:text-teal-400',
    description:
      'Browse dedicated live satellite views, local weather warnings, and subregion coverage for every country on Earth.',
    links: [
      { label: 'All Countries', href: 'https://earthmap.live/countries/' },
      { label: 'Severe Alerts', href: '/weather/alerts/severity/severe/' },
      { label: 'Wildfires', href: '/weather/alerts/wildfire/' },
    ],
  },
];

function isInternalAppHref(href: string): boolean {
  return href.startsWith('/floods/') || href.startsWith('/weather/') || href.startsWith('/satellites/');
}

export function CountriesAndFaqSection({
  countries,
  faqs,
  onFocusLocation,
  onNavigatePath,
}: CountriesAndFaqSectionProps) {
  const [countryQuery, setCountryQuery] = useState('');
  const [sortBy, setSortBy] = useState<'alerts' | 'alpha'>('alerts');
  const [openFaq, setOpenFaq] = useState<number>(0);

  const visibleCountries = useMemo(() => {
    const q = countryQuery.trim().toLowerCase();
    const list = q
      ? countries.filter((c) => c.name.toLowerCase().includes(q))
      : countries;
    return [...list].sort((a, b) => {
      if (sortBy === 'alpha') return a.name.localeCompare(b.name);
      return b.alerts - a.alerts;
    });
  }, [countries, countryQuery, sortBy]);

  const handleFocus = (item: CountryDirectoryItem) => {
    const coords = lookupCoords(item.name);
    if (!coords) return;
    onFocusLocation({
      id: `dir-${item.name.toLowerCase()}`,
      label: item.name,
      subtitle: `${item.alerts} active alerts`,
      mode: 'center',
      lon: coords.lon,
      lat: coords.lat,
      zoom: coords.zoom,
      href: item.href,
    });
  };

  return (
    <>
      {/* Countries Directory with Flags */}
      <section
        id="countries"
        className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Countries with active alerts
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Select any country or regional feed to focus the satellite view or open its full alert bulletin.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-60">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={countryQuery}
                onChange={(e) => setCountryQuery(e.target.value)}
                placeholder="Find country..."
                aria-label="Filter countries with active alerts"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] py-1.5 pl-8 pr-7 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
              />
              {countryQuery && (
                <button
                  type="button"
                  onClick={() => setCountryQuery('')}
                  aria-label="Clear country search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label="Sort countries"
              className="flex items-center gap-0.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#0E1522] p-1"
            >
              <button
                type="button"
                onClick={() => setSortBy('alerts')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  sortBy === 'alerts'
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
                }`}
              >
                By alerts
              </button>
              <button
                type="button"
                onClick={() => setSortBy('alpha')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  sortBy === 'alpha'
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
                }`}
              >
                A–Z
              </button>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {visibleCountries.map((country) => {
            const hasCoords = Boolean(lookupCoords(country.name));
            return (
              <div
                key={country.name}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] px-3.5 py-3 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <CountryFlag country={country.name} className="w-5 h-3.5" />
                  {country.href ? (
                    <button
                      type="button"
                      onClick={() => onNavigatePath(country.href)}
                      className="block truncate text-left text-sm font-medium text-slate-900 dark:text-white hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                    >
                      {country.name}
                    </button>
                  ) : (
                    <span className="block truncate text-sm font-medium text-slate-900 dark:text-white">
                      {country.name}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono text-sm font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                    {formatNumber(country.alerts)}
                  </span>
                  {hasCoords && (
                    <button
                      type="button"
                      onClick={() => handleFocus(country)}
                      aria-label={`Focus map on ${country.name}`}
                      title={`Center satellite map on ${country.name}`}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                    >
                      <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                  {country.href && (
                    <button
                      type="button"
                      onClick={() => onNavigatePath(country.href)}
                      aria-label={`Open ${country.name} deep dive`}
                      title={`Deep dive: ${country.name}`}
                      className="rounded p-1 text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Explore More EarthMap Live Hubs (Floods, Satellite Loops, Countries) */}
      <section
        id="hubs"
        className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70"
      >
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            More live tracking on EarthMap
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Jump directly to dedicated flood monitors, geostationary satellite animation loops, and country hubs.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {EARTHMAP_HUBS.map((hub) => {
            const Icon = hub.icon;
            return (
              <article
                key={hub.title}
                className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${hub.iconStyle}`}
                      >
                        <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                      </div>
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                        {isInternalAppHref(hub.href) ? (
                          <button
                            type="button"
                            onClick={() => onNavigatePath(hub.href)}
                            className="text-left hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                          >
                            {hub.title}
                          </button>
                        ) : (
                          <a
                            href={hub.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                          >
                            {hub.title}
                          </a>
                        )}
                      </h3>
                    </div>
                    {isInternalAppHref(hub.href) ? (
                      <button
                        type="button"
                        onClick={() => onNavigatePath(hub.href)}
                        aria-label={`Open ${hub.title}`}
                        className="text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors shrink-0 cursor-pointer"
                      >
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : (
                      <a
                        href={hub.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${hub.title}`}
                        className="text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors shrink-0"
                      >
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {hub.description}
                  </p>
                </div>

                <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                  {hub.links.map((link, idx) => (
                    <span key={link.href} className="inline-flex items-center gap-2.5">
                      {isInternalAppHref(link.href) ? (
                        <button
                          type="button"
                          onClick={() => onNavigatePath(link.href)}
                          className="font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap cursor-pointer"
                        >
                          {link.label}
                        </button>
                      ) : (
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap"
                        >
                          {link.label}
                        </a>
                      )}
                      {idx < hub.links.length - 1 && (
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section
        id="faq"
        className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70"
      >
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Frequently asked questions
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Live summary answers derived directly from the current global weather alerts feed, updated every 5 minutes.
            </p>
          </div>

          <div className="lg:col-span-8 divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
            {faqs.map((faq, idx) => {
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
                    <p className="pb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300 max-w-3xl">
                      {faq.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Authentic EarthMap Live Footer */}
      <footer className="mt-6 border-t border-slate-200 dark:border-slate-800/80 bg-white/60 dark:bg-[#090D16]">
        <div className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-2xl space-y-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              <p>
                <strong className="font-semibold text-slate-700 dark:text-slate-300">
                  Alert data:
                </strong>{' '}
                Global Alerts feed (official national weather services, civil protection agencies, and detection networks including USGS and NASA EONET), refreshed every 5 minutes. Populated places via GeoNames. All times UTC.
              </p>
              <p>
                This page is for situational awareness only. It is not an official emergency warning and is not a substitute for local authorities or emergency services. Always follow guidance from your issuing national agency.
              </p>
            </div>

            <nav
              aria-label="Footer links"
              className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              <a
                href="https://earthmap.live/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                Live Map
              </a>
              <a
                href="https://earthmap.live/weather/alerts/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                Global Alerts
              </a>
              <button
                type="button"
                onClick={() => onNavigatePath('/floods/')}
                className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
              >
                Floods
              </button>
              <button
                type="button"
                onClick={() => onNavigatePath('/satellites/loops/')}
                className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
              >
                Satellite Loops
              </button>
              <a
                href="https://earthmap.live/countries/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                Countries
              </a>
              <a
                href="https://earthmap.live/about/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                About
              </a>
              <a
                href="https://earthmap.live/privacy/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                Privacy
              </a>
              <a
                href="https://earthmap.live/contact/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                Contact
              </a>
            </nav>
          </div>
        </div>
      </footer>
    </>
  );
}
