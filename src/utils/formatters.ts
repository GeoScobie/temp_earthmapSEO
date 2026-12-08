import {
  Activity,
  AlertTriangle,
  CloudFog,
  CloudLightning,
  CloudRain,
  Flame,
  Mountain,
  Snowflake,
  Sun,
  ThermometerSun,
  Tornado,
  Waves,
  Wind,
  Orbit,
  type LucideIcon,
} from 'lucide-react';

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(n));
}

export function formatCompact(n: number): string {
  if (n >= 1_000_000) {
    const val = n / 1_000_000;
    return `${val >= 10 ? val.toFixed(1) : val.toFixed(2)}M`;
  }
  if (n >= 10_000) {
    return `${(n / 1_000).toFixed(1)}K`;
  }
  return formatNumber(n);
}

export interface HazardStyle {
  icon: LucideIcon;
  barClass: string;
  accentText: string;
  iconBg: string;
  shortLabel: string;
}

const HAZARD_STYLE_MAP: Record<string, HazardStyle> = {
  'winter-cold': {
    icon: Snowflake,
    barClass: 'bg-sky-500',
    accentText: 'text-sky-600 dark:text-sky-400',
    iconBg: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
    shortLabel: 'Winter & Cold',
  },
  'high-wind': {
    icon: Wind,
    barClass: 'bg-teal-500',
    accentText: 'text-teal-600 dark:text-teal-400',
    iconBg: 'bg-teal-500/10 text-teal-600 dark:text-teal-400',
    shortLabel: 'Wind & Gale',
  },
  flood: {
    icon: CloudRain,
    barClass: 'bg-blue-500',
    accentText: 'text-blue-600 dark:text-blue-400',
    iconBg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    shortLabel: 'Flood & Rain',
  },
  'severe-storm': {
    icon: CloudLightning,
    barClass: 'bg-indigo-500',
    accentText: 'text-indigo-600 dark:text-indigo-400',
    iconBg: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
    shortLabel: 'Storms',
  },
  tornado: {
    icon: Tornado,
    barClass: 'bg-rose-500',
    accentText: 'text-rose-600 dark:text-rose-400',
    iconBg: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
    shortLabel: 'Tornado',
  },
  wildfire: {
    icon: Flame,
    barClass: 'bg-orange-500',
    accentText: 'text-orange-600 dark:text-orange-400',
    iconBg: 'bg-orange-500/10 text-orange-600 dark:text-orange-400',
    shortLabel: 'Wildfire',
  },
  'extreme-heat': {
    icon: ThermometerSun,
    barClass: 'bg-red-500',
    accentText: 'text-red-600 dark:text-red-400',
    iconBg: 'bg-red-500/10 text-red-600 dark:text-red-400',
    shortLabel: 'Extreme Heat',
  },
  drought: {
    icon: Sun,
    barClass: 'bg-amber-500',
    accentText: 'text-amber-600 dark:text-amber-400',
    iconBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    shortLabel: 'Drought',
  },
  'coastal-marine': {
    icon: Waves,
    barClass: 'bg-cyan-500',
    accentText: 'text-cyan-600 dark:text-cyan-400',
    iconBg: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
    shortLabel: 'Coastal & Marine',
  },
  'fog-dust': {
    icon: CloudFog,
    barClass: 'bg-slate-400',
    accentText: 'text-slate-600 dark:text-slate-300',
    iconBg: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
    shortLabel: 'Fog & Dust',
  },
  'tropical-cyclone': {
    icon: Orbit,
    barClass: 'bg-fuchsia-500',
    accentText: 'text-fuchsia-600 dark:text-fuchsia-400',
    iconBg: 'bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400',
    shortLabel: 'Cyclone',
  },
  earthquake: {
    icon: Activity,
    barClass: 'bg-amber-600',
    accentText: 'text-amber-700 dark:text-amber-400',
    iconBg: 'bg-amber-600/10 text-amber-700 dark:text-amber-400',
    shortLabel: 'Earthquake',
  },
  volcano: {
    icon: Mountain,
    barClass: 'bg-red-600',
    accentText: 'text-red-600 dark:text-red-400',
    iconBg: 'bg-red-600/10 text-red-600 dark:text-red-400',
    shortLabel: 'Volcano',
  },
  'hazard-alert': {
    icon: AlertTriangle,
    barClass: 'bg-yellow-500',
    accentText: 'text-yellow-700 dark:text-yellow-400',
    iconBg: 'bg-yellow-500/10 text-yellow-700 dark:text-yellow-400',
    shortLabel: 'Other Hazards',
  },
};

export function getHazardStyle(slug: string): HazardStyle {
  return (
    HAZARD_STYLE_MAP[slug] || {
      icon: AlertTriangle,
      barClass: 'bg-slate-500',
      accentText: 'text-slate-600 dark:text-slate-300',
      iconBg: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
      shortLabel: 'Hazard',
    }
  );
}

export interface SeverityStyle {
  barBg: string;
  textClass: string;
  markerClass: string;
  glyph: string;
}

export function getSeverityStyle(level: string): SeverityStyle {
  const key = level.toLowerCase();
  if (key.includes('extreme')) {
    return {
      barBg: 'bg-rose-600',
      textClass: 'text-rose-600 dark:text-rose-400',
      markerClass: 'bg-rose-600',
      glyph: '▲',
    };
  }
  if (key.includes('severe')) {
    return {
      barBg: 'bg-orange-500',
      textClass: 'text-orange-600 dark:text-orange-400',
      markerClass: 'bg-orange-500',
      glyph: '◆',
    };
  }
  if (key.includes('moderate')) {
    return {
      barBg: 'bg-amber-400',
      textClass: 'text-amber-700 dark:text-amber-300',
      markerClass: 'bg-amber-400',
      glyph: '●',
    };
  }
  return {
    barBg: 'bg-sky-500',
    textClass: 'text-sky-700 dark:text-sky-300',
    markerClass: 'bg-sky-500',
    glyph: '○',
  };
}
