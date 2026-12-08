export interface StatItem {
  hot: boolean;
  value: string;
  num: number;
  label: string;
}

export interface HazardTopCountry {
  name: string;
  href: string;
  count: number;
}

export interface HazardItem {
  slug: string;
  name: string;
  href: string;
  alerts: number;
  share: number;
  warnings: number;
  activeEvents: number;
  countries: number;
  exposedPopulation: number;
  topCountries: HazardTopCountry[];
}

export interface SeverityItem {
  level: string;
  href: string;
  alerts: number;
  share: number;
  exposedPopulation: number;
  topTypes: string;
}

export interface LeaderboardRow {
  rank: number;
  country: string;
  countryHref: string;
  metricValue: number;
  alerts: number;
  warnings: number;
  activeEvents: number;
  extremeSevere: number;
  placesInZone: number;
  exposedPopulation: number;
  topHazard: string;
  topHazardHref: string;
}

export interface Leaderboard {
  title: string;
  rows: LeaderboardRow[];
}

export interface SubregionByAlerts {
  rank: number;
  subregion: string;
  subregionHref: string;
  country: string;
  countryHref: string;
  alerts: number;
  extremeSevere: number;
  placesInZone: number;
  namedPlaces: number;
}

export interface SubregionByPopulation {
  rank: number;
  subregion: string;
  subregionHref: string;
  country: string;
  countryHref: string;
  exposedPopulation: number;
  alerts: number;
  extremeSevere: number;
  placesInZone: number;
}

export interface CityInsideItem {
  rank: number;
  place: string;
  type: string;
  population: number;
}

export interface CityNamedItem {
  rank: number;
  place: string;
  match: string;
  population: number;
}

export interface CountryDirectoryItem {
  name: string;
  href: string;
  alerts: number;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface GlobalAlertsData {
  feedIso: string;
  feedLabel: string;
  lede: string;
  stats: StatItem[];
  hazards: HazardItem[];
  severities: SeverityItem[];
  boards: Leaderboard[];
  subregionsByAlerts: SubregionByAlerts[];
  subregionsByPopulation: SubregionByPopulation[];
  citiesInside: CityInsideItem[];
  citiesNamed: CityNamedItem[];
  countries: CountryDirectoryItem[];
  faqs: FaqItem[];
}

export interface AlertsApiResponse {
  data: GlobalAlertsData;
  source: 'live' | 'snapshot';
  fetchedAt: string;
}

export interface MapFocusTarget {
  id: string;
  label: string;
  subtitle?: string;
  mode: 'world' | 'center';
  lon?: number;
  lat?: number;
  zoom?: number;
  href?: string;
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface DeepDiveLinkChip {
  label: string;
  href?: string;
  count?: number;
  detail?: string;
}

export interface DeepDiveMostActiveItem {
  rank: number;
  kind: string;
  name: string;
  href: string;
  meta: string;
}

export interface DeepDiveSeverityCount {
  level: string;
  href: string;
  count: number;
}

export interface DeepDiveSubregionCard {
  name: string;
  href: string;
  alerts: number;
  meta: string;
}

export interface DeepDiveCountryRow {
  rank: number;
  country: string;
  href: string;
  alerts: number;
  warnings?: number;
  activeEvents?: number;
}

export interface DeepDivePlaceRow {
  rank: number;
  place: string;
  detail: string;
  population: string;
}

export interface DeepDiveBulletin {
  title: string;
  href: string;
  severity: 'Extreme' | 'Severe' | 'Moderate' | 'Minor';
  kind: 'Official warning' | 'Active event';
  agency: string;
  eventType: string;
  country?: string;
  countryHref?: string;
  area: string;
  startIso?: string;
  startLabel?: string;
  endIso?: string;
  endLabel?: string;
  metaRaw: string;
}

export interface DeepDiveExternalCta {
  label: string;
  href: string;
  description: string;
}

export interface WeatherDeepDiveData {
  path: string;
  pageType: 'country' | 'subregion' | 'hazard' | 'country-hazard' | 'severity';
  title: string;
  countryName?: string;
  lede: string;
  feedIso: string;
  feedLabel: string;
  crumbs: BreadcrumbItem[];
  stats: StatItem[];
  mapIframeSrc: string;
  aboutIntro?: string;
  aboutLinks: DeepDiveLinkChip[];
  externalCta?: DeepDiveExternalCta;
  ranksText?: string;
  mostActiveTitle?: string;
  mostActiveSubtitle?: string;
  mostActive: DeepDiveMostActiveItem[];
  severities: DeepDiveSeverityCount[];
  hazardBreakdownTitle?: string;
  hazardBreakdown: DeepDiveLinkChip[];
  subtypes: DeepDiveLinkChip[];
  topCountriesTitle?: string;
  topCountries: DeepDiveCountryRow[];
  subregionsTitle?: string;
  subregions: DeepDiveSubregionCard[];
  placesInsideSummary?: string;
  placesInside: DeepDivePlaceRow[];
  placesNamedSummary?: string;
  placesNamed: DeepDivePlaceRow[];
  bulletinsTitle?: string;
  bulletins: DeepDiveBulletin[];
  faqs: FaqItem[];
  relatedNavTitle?: string;
  relatedNav: DeepDiveLinkChip[];
}

export interface DeepDiveApiResponse {
  data: WeatherDeepDiveData;
  fetchedAt: string;
}

