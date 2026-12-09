import type { MapFocusTarget } from '../types/alerts';

interface CoordEntry {
  lon: number;
  lat: number;
  zoom: number;
}

const GEO_COORDS: Record<string, CoordEntry> = {
  // Countries & regions
  australia: { lon: 133.8, lat: -25.3, zoom: 4 },
  japan: { lon: 138.2, lat: 36.8, zoom: 5 },
  'united states': { lon: -98.5, lat: 39.5, zoom: 4 },
  china: { lon: 104.2, lat: 35.8, zoom: 4 },
  spain: { lon: -3.7, lat: 40.2, zoom: 5 },
  poland: { lon: 19.1, lat: 52.1, zoom: 6 },
  germany: { lon: 10.4, lat: 51.2, zoom: 6 },
  croatia: { lon: 16.0, lat: 45.1, zoom: 6 },
  kazakhstan: { lon: 66.9, lat: 48.0, zoom: 4 },
  sweden: { lon: 16.2, lat: 62.0, zoom: 5 },
  canada: { lon: -96.8, lat: 56.1, zoom: 3 },
  czechia: { lon: 15.5, lat: 49.8, zoom: 6 },
  belgium: { lon: 4.5, lat: 50.5, zoom: 7 },
  'new zealand': { lon: 173.0, lat: -41.5, zoom: 5 },
  india: { lon: 78.9, lat: 21.1, zoom: 4 },
  italy: { lon: 12.6, lat: 42.5, zoom: 5 },
  norway: { lon: 8.5, lat: 61.5, zoom: 5 },
  'saudi arabia': { lon: 45.0, lat: 23.9, zoom: 5 },
  denmark: { lon: 10.0, lat: 56.1, zoom: 6 },
  indonesia: { lon: 117.5, lat: -2.2, zoom: 4 },
  colombia: { lon: -74.3, lat: 4.6, zoom: 5 },
  chile: { lon: -71.5, lat: -33.4, zoom: 4 },
  finland: { lon: 25.7, lat: 62.9, zoom: 5 },
  israel: { lon: 34.9, lat: 31.5, zoom: 7 },
  somalia: { lon: 46.2, lat: 5.1, zoom: 5 },
  brazil: { lon: -51.9, lat: -14.2, zoom: 4 },
  france: { lon: 2.2, lat: 46.6, zoom: 5 },
  malaysia: { lon: 109.7, lat: 3.1, zoom: 5 },
  jordan: { lon: 36.8, lat: 31.2, zoom: 6 },
  guatemala: { lon: -90.2, lat: 15.8, zoom: 7 },
  nigeria: { lon: 8.7, lat: 9.1, zoom: 5 },
  'papua new guinea': { lon: 145.2, lat: -6.3, zoom: 5 },
  'united kingdom': { lon: -2.5, lat: 54.5, zoom: 5 },
  uk: { lon: -2.5, lat: 54.5, zoom: 5 },
  ireland: { lon: -8.2, lat: 53.4, zoom: 6 },
  netherlands: { lon: 5.3, lat: 52.1, zoom: 7 },
  switzerland: { lon: 8.2, lat: 46.8, zoom: 7 },
  austria: { lon: 14.5, lat: 47.5, zoom: 6 },
  portugal: { lon: -8.2, lat: 39.4, zoom: 6 },
  greece: { lon: 21.8, lat: 39.1, zoom: 6 },
  turkey: { lon: 35.2, lat: 39.0, zoom: 5 },
  ukraine: { lon: 31.2, lat: 48.4, zoom: 5 },
  russia: { lon: 95.0, lat: 60.0, zoom: 3 },
  iceland: { lon: -19.0, lat: 64.9, zoom: 6 },
  mexico: { lon: -102.5, lat: 23.6, zoom: 5 },
  argentina: { lon: -63.6, lat: -38.4, zoom: 4 },
  peru: { lon: -75.0, lat: -9.2, zoom: 5 },
  ecuador: { lon: -78.2, lat: -1.8, zoom: 6 },
  paraguay: { lon: -58.4, lat: -23.4, zoom: 6 },
  'south korea': { lon: 127.8, lat: 36.5, zoom: 6 },
  philippines: { lon: 122.0, lat: 12.9, zoom: 5 },
  vietnam: { lon: 108.3, lat: 14.1, zoom: 5 },
  thailand: { lon: 100.9, lat: 15.9, zoom: 5 },
  taiwan: { lon: 121.0, lat: 23.7, zoom: 7 },
  pakistan: { lon: 69.3, lat: 30.4, zoom: 5 },
  'south africa': { lon: 22.9, lat: -30.6, zoom: 5 },
  'sri lanka': { lon: 80.7, lat: 7.9, zoom: 7 },
  lebanon: { lon: 35.8, lat: 33.9, zoom: 8 },
  suriname: { lon: -56.0, lat: 3.9, zoom: 7 },
  afghanistan: { lon: 67.7, lat: 33.9, zoom: 5 },
  bangladesh: { lon: 90.4, lat: 23.7, zoom: 6 },
  nepal: { lon: 84.1, lat: 28.4, zoom: 6 },
  myanmar: { lon: 96.0, lat: 21.9, zoom: 5 },
  cambodia: { lon: 104.9, lat: 12.6, zoom: 6 },
  laos: { lon: 102.5, lat: 19.9, zoom: 6 },
  bolivia: { lon: -63.6, lat: -16.3, zoom: 5 },
  uruguay: { lon: -55.8, lat: -32.5, zoom: 6 },
  venezuela: { lon: -66.6, lat: 6.4, zoom: 5 },
  kenya: { lon: 37.9, lat: -0.02, zoom: 5 },
  ethiopia: { lon: 40.5, lat: 9.1, zoom: 5 },
  mozambique: { lon: 35.5, lat: -18.7, zoom: 5 },
  madagascar: { lon: 46.9, lat: -18.8, zoom: 5 },
  'dr congo': { lon: 21.8, lat: -4.0, zoom: 4 },
  'democratic republic of the congo': { lon: 21.8, lat: -4.0, zoom: 4 },
  sudan: { lon: 30.2, lat: 12.9, zoom: 5 },
  iran: { lon: 53.7, lat: 32.4, zoom: 5 },
  iraq: { lon: 43.7, lat: 33.2, zoom: 5 },
  egypt: { lon: 30.8, lat: 26.8, zoom: 5 },
  morocco: { lon: -7.1, lat: 31.8, zoom: 5 },
  algeria: { lon: 1.7, lat: 28.0, zoom: 4 },
  romania: { lon: 25.0, lat: 45.9, zoom: 6 },
  hungary: { lon: 19.5, lat: 47.2, zoom: 6 },
  slovakia: { lon: 19.7, lat: 48.7, zoom: 7 },
  serbia: { lon: 21.0, lat: 44.0, zoom: 6 },
  bulgaria: { lon: 25.5, lat: 42.7, zoom: 6 },
  slovenia: { lon: 15.0, lat: 46.2, zoom: 7 },
  estonia: { lon: 25.0, lat: 58.6, zoom: 7 },
  latvia: { lon: 24.6, lat: 56.9, zoom: 7 },
  lithuania: { lon: 23.9, lat: 55.2, zoom: 7 },
  'asia (region)': { lon: 100.0, lat: 28.0, zoom: 3 },
  asia: { lon: 100.0, lat: 28.0, zoom: 3 },
  'oceania (region)': { lon: 148.0, lat: -22.0, zoom: 3 },
  oceania: { lon: 148.0, lat: -22.0, zoom: 3 },

  // Subregions
  'canary islands': { lon: -15.6, lat: 28.3, zoom: 7 },
  hokkaido: { lon: 142.8, lat: 43.2, zoom: 6 },
  victoria: { lon: 144.8, lat: -36.9, zoom: 6 },
  'new south wales': { lon: 147.0, lat: -32.2, zoom: 5 },
  saxony: { lon: 13.3, lat: 51.0, zoom: 7 },
  thuringia: { lon: 11.0, lat: 50.9, zoom: 7 },
  tasmania: { lon: 146.6, lat: -42.0, zoom: 6 },
  'western australia': { lon: 121.6, lat: -25.0, zoom: 5 },
  quebec: { lon: -71.2, lat: 49.0, zoom: 5 },
  'kuyavian-pomeranian voivodeship': { lon: 18.5, lat: 53.1, zoom: 7 },
  'pomeranian voivodeship': { lon: 18.2, lat: 54.2, zoom: 7 },
  zhejiang: { lon: 120.2, lat: 29.2, zoom: 6 },
  'atyrau region': { lon: 51.9, lat: 47.1, zoom: 6 },
  'north rhine-westphalia': { lon: 7.5, lat: 51.5, zoom: 7 },
  florida: { lon: -81.5, lat: 27.9, zoom: 6 },
  'dongcheng district': { lon: 116.41, lat: 39.93, zoom: 7 },
  gujarat: { lon: 71.6, lat: 22.3, zoom: 6 },
  mecca: { lon: 39.8, lat: 21.4, zoom: 7 },

  // Major Cities
  beijing: { lon: 116.4, lat: 39.9, zoom: 7 },
  melbourne: { lon: 144.96, lat: -37.81, zoom: 7 },
  jeddah: { lon: 39.17, lat: 21.54, zoom: 7 },
  surat: { lon: 72.83, lat: 21.17, zoom: 7 },
  madrid: { lon: -3.7, lat: 40.42, zoom: 7 },
  almaty: { lon: 76.89, lat: 43.24, zoom: 7 },
  sapporo: { lon: 141.35, lat: 43.06, zoom: 7 },
  taizhou: { lon: 121.42, lat: 28.66, zoom: 7 },
  dammam: { lon: 50.1, lat: 26.43, zoom: 7 },
  prague: { lon: 14.42, lat: 50.08, zoom: 7 },
  chemnitz: { lon: 12.92, lat: 50.83, zoom: 7 },
  liège: { lon: 5.57, lat: 50.63, zoom: 7 },
  liege: { lon: 5.57, lat: 50.63, zoom: 7 },
  kushiro: { lon: 144.38, lat: 42.98, zoom: 7 },
  calama: { lon: -68.93, lat: -22.46, zoom: 7 },
  lanzarote: { lon: -13.63, lat: 29.04, zoom: 7 },
  kitami: { lon: 143.89, lat: 43.8, zoom: 7 },
  fuerteventura: { lon: -14.05, lat: 28.36, zoom: 7 },
  namur: { lon: 4.87, lat: 50.47, zoom: 7 },
  merced: { lon: -120.48, lat: 37.3, zoom: 7 },
};

export function lookupCoords(name: string, fallbackCountry?: string): CoordEntry | null {
  const clean = name
    .replace(/[“”"].*?[“”"]/g, '')
    .trim()
    .toLowerCase();
  if (GEO_COORDS[clean]) return GEO_COORDS[clean];

  for (const [key, val] of Object.entries(GEO_COORDS)) {
    if (clean.includes(key) || key.includes(clean)) {
      return val;
    }
  }

  if (fallbackCountry) {
    const fb = fallbackCountry.trim().toLowerCase();
    if (GEO_COORDS[fb]) return GEO_COORDS[fb];
  }

  return null;
}

export function getCountryOverviewZoom(baseZoom: number): number {
  if (baseZoom >= 7) return 4.5;
  if (baseZoom >= 6) return 4;
  if (baseZoom >= 5) return 3.5;
  if (baseZoom >= 4) return 2.8;
  return 2.2;
}

export const WORLD_FOCUS: MapFocusTarget = {
  id: 'world',
  label: 'Global View',
  subtitle: 'Worldwide geostationary satellite loop & active alerts',
  mode: 'world',
  href: '/',
};

export const QUICK_REGIONS: MapFocusTarget[] = [
  WORLD_FOCUS,
  {
    id: 'au',
    label: 'Australia',
    subtitle: 'Wildfire & Bushfire hotspot',
    mode: 'center',
    lon: 133.8,
    lat: -25.3,
    zoom: 2.8,
    href: '/weather/au/',
  },
  {
    id: 'jp',
    label: 'Japan',
    subtitle: 'Storms, fog & seismic activity',
    mode: 'center',
    lon: 138.2,
    lat: 36.8,
    zoom: 3.5,
    href: '/weather/jp/',
  },
  {
    id: 'us',
    label: 'United States',
    subtitle: 'Floods & severe warnings',
    mode: 'center',
    lon: -98.5,
    lat: 39.5,
    zoom: 2.8,
    href: '/weather/us/',
  },
  {
    id: 'eu',
    label: 'Central Europe',
    subtitle: 'Winter, snow & cold advisories',
    mode: 'center',
    lon: 12.5,
    lat: 50.5,
    zoom: 3.8,
    href: '/weather/de/',
  },
  {
    id: 'cn',
    label: 'East Asia',
    subtitle: 'Winter cold & dense fog alerts',
    mode: 'center',
    lon: 112.0,
    lat: 35.0,
    zoom: 2.8,
    href: '/weather/cn/',
  },
  {
    id: 'me',
    label: 'Middle East',
    subtitle: 'High wind & heavy rain alerts',
    mode: 'center',
    lon: 44.0,
    lat: 24.5,
    zoom: 3.5,
    href: '/weather/sa/',
  },
];

export const EARTHMAP_BASE = 'https://staging.earthmap.live';

export function resolveEarthMapUrl(href?: string): string {
  if (!href) return 'https://earthmap.live/';
  if (href.startsWith('http://') || href.startsWith('https://')) return href;
  return `${EARTHMAP_BASE}${href.startsWith('/') ? '' : '/'}${href}`;
}
