import { Globe } from 'lucide-react';

interface CountryFlagProps {
  country: string;
  className?: string;
}

const NAME_TO_ISO: Record<string, string> = {
  australia: 'AU',
  japan: 'JP',
  'united states': 'US',
  usa: 'US',
  china: 'CN',
  spain: 'ES',
  poland: 'PL',
  germany: 'DE',
  croatia: 'HR',
  kazakhstan: 'KZ',
  sweden: 'SE',
  canada: 'CA',
  czechia: 'CZ',
  'czech republic': 'CZ',
  belgium: 'BE',
  'new zealand': 'NZ',
  india: 'IN',
  italy: 'IT',
  norway: 'NO',
  'saudi arabia': 'SA',
  denmark: 'DK',
  indonesia: 'ID',
  colombia: 'CO',
  chile: 'CL',
  finland: 'FI',
  israel: 'IL',
  somalia: 'SO',
  brazil: 'BR',
  france: 'FR',
  malaysia: 'MY',
  jordan: 'JO',
  guatemala: 'GT',
  nigeria: 'NG',
  'papua new guinea': 'PG',
  'united kingdom': 'GB',
  uk: 'GB',
  ireland: 'IE',
  netherlands: 'NL',
  austria: 'AT',
  switzerland: 'CH',
  portugal: 'PT',
  greece: 'GR',
  turkey: 'TR',
  ukraine: 'UA',
  romania: 'RO',
  hungary: 'HU',
  slovakia: 'SK',
  slovenia: 'SI',
  serbia: 'RS',
  bulgaria: 'BG',
  iceland: 'IS',
  mexico: 'MX',
  argentina: 'AR',
  peru: 'PE',
  ecuador: 'EC',
  'south korea': 'KR',
  philippines: 'PH',
  vietnam: 'VN',
  thailand: 'TH',
  taiwan: 'TW',
  'south africa': 'ZA',
  egypt: 'EG',
  morocco: 'MA',
  pakistan: 'PK',
  bangladesh: 'BD',
  'sri lanka': 'LK',
  russia: 'RU',
};

export function getCountryIso(name: string): string | null {
  const key = name.trim().toLowerCase();
  if (key.includes('(region)') || key === 'asia' || key === 'oceania' || key === 'europe' || key === 'world') {
    return 'REGION';
  }
  if (NAME_TO_ISO[key]) return NAME_TO_ISO[key];
  for (const [k, iso] of Object.entries(NAME_TO_ISO)) {
    if (key.includes(k)) return iso;
  }
  return null;
}

function renderFlagSvg(iso: string) {
  switch (iso) {
    case 'AU':
      return (
        <>
          <rect width="24" height="16" fill="#012169" />
          <rect width="11" height="7" fill="#012169" />
          <path d="M0,0 L11,7 M11,0 L0,7" stroke="#FFF" strokeWidth="1.4" />
          <path d="M0,0 L11,7 M11,0 L0,7" stroke="#C8102E" strokeWidth="0.6" />
          <path d="M5.5,0 V7 M0,3.5 H11" stroke="#FFF" strokeWidth="2.1" />
          <path d="M5.5,0 V7 M0,3.5 H11" stroke="#C8102E" strokeWidth="1.1" />
          <circle cx="5.5" cy="11.5" r="1.35" fill="#FFF" />
          <circle cx="18" cy="4.2" r="0.85" fill="#FFF" />
          <circle cx="20.6" cy="7.2" r="0.85" fill="#FFF" />
          <circle cx="17.5" cy="8.8" r="0.85" fill="#FFF" />
          <circle cx="18.2" cy="12.6" r="0.95" fill="#FFF" />
          <circle cx="15.2" cy="6.8" r="0.65" fill="#FFF" />
        </>
      );
    case 'NZ':
      return (
        <>
          <rect width="24" height="16" fill="#012169" />
          <path d="M0,0 L11,7 M11,0 L0,7" stroke="#FFF" strokeWidth="1.4" />
          <path d="M0,0 L11,7 M11,0 L0,7" stroke="#C8102E" strokeWidth="0.6" />
          <path d="M5.5,0 V7 M0,3.5 H11" stroke="#FFF" strokeWidth="2.1" />
          <path d="M5.5,0 V7 M0,3.5 H11" stroke="#C8102E" strokeWidth="1.1" />
          <circle cx="18" cy="3.8" r="1" fill="#C8102E" stroke="#FFF" strokeWidth="0.4" />
          <circle cx="20.7" cy="6.8" r="0.9" fill="#C8102E" stroke="#FFF" strokeWidth="0.4" />
          <circle cx="15.5" cy="7.4" r="0.9" fill="#C8102E" stroke="#FFF" strokeWidth="0.4" />
          <circle cx="18" cy="12.2" r="1.1" fill="#C8102E" stroke="#FFF" strokeWidth="0.4" />
        </>
      );
    case 'JP':
      return (
        <>
          <rect width="24" height="16" fill="#FFFFFF" />
          <circle cx="12" cy="8" r="4.5" fill="#BC002D" />
        </>
      );
    case 'US':
      return (
        <>
          <rect width="24" height="16" fill="#FFFFFF" />
          {[0, 2.46, 4.92, 7.38, 9.84, 12.3, 14.76].map((y) => (
            <rect key={y} y={y} width="24" height="1.25" fill="#B22234" />
          ))}
          <rect width="10.5" height="8.6" fill="#3C3B6E" />
          <circle cx="2.3" cy="2.1" r="0.55" fill="#FFF" />
          <circle cx="5.2" cy="2.1" r="0.55" fill="#FFF" />
          <circle cx="8.1" cy="2.1" r="0.55" fill="#FFF" />
          <circle cx="3.7" cy="4.3" r="0.55" fill="#FFF" />
          <circle cx="6.7" cy="4.3" r="0.55" fill="#FFF" />
          <circle cx="2.3" cy="6.5" r="0.55" fill="#FFF" />
          <circle cx="5.2" cy="6.5" r="0.55" fill="#FFF" />
          <circle cx="8.1" cy="6.5" r="0.55" fill="#FFF" />
        </>
      );
    case 'CN':
      return (
        <>
          <rect width="24" height="16" fill="#DE2910" />
          <circle cx="5" cy="5" r="2" fill="#FFDE00" />
          <circle cx="9.2" cy="2.6" r="0.65" fill="#FFDE00" />
          <circle cx="10.4" cy="4.4" r="0.65" fill="#FFDE00" />
          <circle cx="10.3" cy="6.7" r="0.65" fill="#FFDE00" />
          <circle cx="9.0" cy="8.4" r="0.65" fill="#FFDE00" />
        </>
      );
    case 'ES':
      return (
        <>
          <rect width="24" height="16" fill="#AA151B" />
          <rect y="4" width="24" height="8" fill="#F1BF00" />
          <rect x="5" y="6" width="2.4" height="4" rx="0.5" fill="#AA151B" />
        </>
      );
    case 'PL':
      return (
        <>
          <rect width="24" height="8" fill="#FFFFFF" />
          <rect y="8" width="24" height="8" fill="#DC143C" />
        </>
      );
    case 'DE':
      return (
        <>
          <rect width="24" height="5.34" fill="#111111" />
          <rect y="5.34" width="24" height="5.34" fill="#DD0000" />
          <rect y="10.67" width="24" height="5.34" fill="#FFCE00" />
        </>
      );
    case 'HR':
      return (
        <>
          <rect width="24" height="5.34" fill="#FF0000" />
          <rect y="5.34" width="24" height="5.34" fill="#FFFFFF" />
          <rect y="10.67" width="24" height="5.34" fill="#171796" />
          <rect x="9.7" y="5.2" width="4.6" height="5.6" rx="0.8" fill="#FF0000" stroke="#FFF" strokeWidth="0.5" />
          <rect x="11.2" y="6.6" width="1.6" height="1.4" fill="#FFF" />
          <rect x="10.1" y="8.2" width="1.5" height="1.4" fill="#FFF" />
          <rect x="12.4" y="8.2" width="1.5" height="1.4" fill="#FFF" />
        </>
      );
    case 'KZ':
      return (
        <>
          <rect width="24" height="16" fill="#00AFCA" />
          <circle cx="12.5" cy="7.5" r="2.6" fill="#FEC50C" />
          <path d="M8.5,11.2 Q12.5,9.4 16.5,11.2" stroke="#FEC50C" strokeWidth="1.2" fill="none" />
          <rect x="1.6" y="1.5" width="1.4" height="13" fill="#FEC50C" opacity="0.85" />
        </>
      );
    case 'SE':
      return (
        <>
          <rect width="24" height="16" fill="#006AA7" />
          <rect x="7" width="3" height="16" fill="#FECC02" />
          <rect y="6.5" width="24" height="3" fill="#FECC02" />
        </>
      );
    case 'CA':
      return (
        <>
          <rect width="24" height="16" fill="#FFFFFF" />
          <rect width="6" height="16" fill="#D80621" />
          <rect x="18" width="6" height="16" fill="#D80621" />
          <path d="M12,3.4 L13.1,6.4 L15.2,5.9 L14.1,8.3 L15.6,9.2 L12.6,10.2 L12.6,12.6 L11.4,12.6 L11.4,10.2 L8.4,9.2 L9.9,8.3 L8.8,5.9 L10.9,6.4 Z" fill="#D80621" />
        </>
      );
    case 'CZ':
      return (
        <>
          <rect width="24" height="8" fill="#FFFFFF" />
          <rect y="8" width="24" height="8" fill="#D7141A" />
          <polygon points="0,0 11.5,8 0,16" fill="#11457E" />
        </>
      );
    case 'BE':
      return (
        <>
          <rect width="8" height="16" fill="#111111" />
          <rect x="8" width="8" height="16" fill="#FDDA24" />
          <rect x="16" width="8" height="16" fill="#EF3340" />
        </>
      );
    case 'IN':
      return (
        <>
          <rect width="24" height="5.34" fill="#FF9933" />
          <rect y="5.34" width="24" height="5.34" fill="#FFFFFF" />
          <rect y="10.67" width="24" height="5.34" fill="#138808" />
          <circle cx="12" cy="8" r="1.8" fill="none" stroke="#000080" strokeWidth="0.7" />
        </>
      );
    case 'IT':
      return (
        <>
          <rect width="8" height="16" fill="#009246" />
          <rect x="8" width="8" height="16" fill="#FFFFFF" />
          <rect x="16" width="8" height="16" fill="#CE2B37" />
        </>
      );
    case 'NO':
      return (
        <>
          <rect width="24" height="16" fill="#BA0C2F" />
          <rect x="6.5" width="4" height="16" fill="#FFFFFF" />
          <rect y="6" width="24" height="4" fill="#FFFFFF" />
          <rect x="7.5" width="2" height="16" fill="#00205B" />
          <rect y="7" width="24" height="2" fill="#00205B" />
        </>
      );
    case 'SA':
      return (
        <>
          <rect width="24" height="16" fill="#006C35" />
          <rect x="5" y="5.5" width="14" height="2.2" rx="0.8" fill="#FFFFFF" opacity="0.9" />
          <rect x="6" y="10.2" width="12" height="1.1" rx="0.5" fill="#FFFFFF" />
        </>
      );
    case 'DK':
      return (
        <>
          <rect width="24" height="16" fill="#C8102E" />
          <rect x="7" width="2.6" height="16" fill="#FFFFFF" />
          <rect y="6.7" width="24" height="2.6" fill="#FFFFFF" />
        </>
      );
    case 'ID':
      return (
        <>
          <rect width="24" height="8" fill="#CE1126" />
          <rect y="8" width="24" height="8" fill="#FFFFFF" />
        </>
      );
    case 'CO':
      return (
        <>
          <rect width="24" height="8" fill="#FCD116" />
          <rect y="8" width="24" height="4" fill="#003893" />
          <rect y="12" width="24" height="4" fill="#CE1126" />
        </>
      );
    case 'CL':
      return (
        <>
          <rect width="24" height="8" fill="#FFFFFF" />
          <rect y="8" width="24" height="8" fill="#D52B1E" />
          <rect width="8.5" height="8" fill="#0039A6" />
          <circle cx="4.25" cy="4" r="1.4" fill="#FFFFFF" />
        </>
      );
    case 'FI':
      return (
        <>
          <rect width="24" height="16" fill="#FFFFFF" />
          <rect x="7" width="3.4" height="16" fill="#003580" />
          <rect y="6.3" width="24" height="3.4" fill="#003580" />
        </>
      );
    case 'IL':
      return (
        <>
          <rect width="24" height="16" fill="#FFFFFF" />
          <rect y="2" width="24" height="2.2" fill="#0038B8" />
          <rect y="11.8" width="24" height="2.2" fill="#0038B8" />
          <polygon points="12,5.3 14.3,9.5 9.7,9.5" fill="none" stroke="#0038B8" strokeWidth="0.7" />
          <polygon points="12,10.7 14.3,6.5 9.7,6.5" fill="none" stroke="#0038B8" strokeWidth="0.7" />
        </>
      );
    case 'SO':
      return (
        <>
          <rect width="24" height="16" fill="#4189DD" />
          <polygon points="12,4.2 13,7.1 16,7.1 13.5,8.9 14.4,11.8 12,10 9.6,11.8 10.5,8.9 8,7.1 11,7.1" fill="#FFFFFF" />
        </>
      );
    case 'BR':
      return (
        <>
          <rect width="24" height="16" fill="#009B3A" />
          <polygon points="12,2.2 21.2,8 12,13.8 2.8,8" fill="#FEDF00" />
          <circle cx="12" cy="8" r="3.1" fill="#002776" />
          <path d="M9.1,7.6 Q12,6.6 14.9,8.4" stroke="#FFFFFF" strokeWidth="0.7" fill="none" />
        </>
      );
    case 'FR':
      return (
        <>
          <rect width="8" height="16" fill="#002395" />
          <rect x="8" width="8" height="16" fill="#FFFFFF" />
          <rect x="16" width="8" height="16" fill="#ED2939" />
        </>
      );
    case 'MY':
      return (
        <>
          <rect width="24" height="16" fill="#FFFFFF" />
          {[0, 2.3, 4.6, 6.9, 9.2, 11.5, 13.8].map((y) => (
            <rect key={y} y={y} width="24" height="1.15" fill="#CC0001" />
          ))}
          <rect width="12" height="9" fill="#010066" />
          <circle cx="5.2" cy="4.5" r="2.2" fill="#FFCC00" />
          <circle cx="6.1" cy="4.5" r="1.8" fill="#010066" />
          <circle cx="8.4" cy="4.5" r="1.1" fill="#FFCC00" />
        </>
      );
    case 'JO':
      return (
        <>
          <rect width="24" height="5.34" fill="#111111" />
          <rect y="5.34" width="24" height="5.34" fill="#FFFFFF" />
          <rect y="10.67" width="24" height="5.34" fill="#007A3D" />
          <polygon points="0,0 11,8 0,16" fill="#CE1126" />
          <circle cx="3.8" cy="8" r="1.1" fill="#FFFFFF" />
        </>
      );
    case 'GT':
      return (
        <>
          <rect width="8" height="16" fill="#4997D0" />
          <rect x="8" width="8" height="16" fill="#FFFFFF" />
          <rect x="16" width="8" height="16" fill="#4997D0" />
          <circle cx="12" cy="8" r="2" fill="#5D8A4D" />
        </>
      );
    case 'NG':
      return (
        <>
          <rect width="8" height="16" fill="#008751" />
          <rect x="8" width="8" height="16" fill="#FFFFFF" />
          <rect x="16" width="8" height="16" fill="#008751" />
        </>
      );
    case 'PG':
      return (
        <>
          <polygon points="0,0 24,0 24,16" fill="#CE1126" />
          <polygon points="0,0 0,16 24,16" fill="#111111" />
          <circle cx="17.5" cy="5.5" r="2.2" fill="#FCD116" />
          <circle cx="5.5" cy="10" r="0.7" fill="#FFF" />
          <circle cx="7.5" cy="12" r="0.7" fill="#FFF" />
          <circle cx="4" cy="12.5" r="0.7" fill="#FFF" />
          <circle cx="6.2" cy="14" r="0.7" fill="#FFF" />
        </>
      );
    case 'GB':
      return (
        <>
          <rect width="24" height="16" fill="#012169" />
          <path d="M0,0 L24,16 M24,0 L0,16" stroke="#FFF" strokeWidth="3" />
          <path d="M0,0 L24,16 M24,0 L0,16" stroke="#C8102E" strokeWidth="1.2" />
          <path d="M12,0 V16 M0,8 H24" stroke="#FFF" strokeWidth="4.6" />
          <path d="M12,0 V16 M0,8 H24" stroke="#C8102E" strokeWidth="2.4" />
        </>
      );
    case 'NL':
      return (
        <>
          <rect width="24" height="5.34" fill="#AE1C28" />
          <rect y="5.34" width="24" height="5.34" fill="#FFFFFF" />
          <rect y="10.67" width="24" height="5.34" fill="#21468B" />
        </>
      );
    case 'AT':
      return (
        <>
          <rect width="24" height="5.34" fill="#ED2939" />
          <rect y="5.34" width="24" height="5.34" fill="#FFFFFF" />
          <rect y="10.67" width="24" height="5.34" fill="#ED2939" />
        </>
      );
    case 'CH':
      return (
        <>
          <rect width="24" height="16" fill="#FF0000" />
          <rect x="10.3" y="3.5" width="3.4" height="9" fill="#FFFFFF" />
          <rect x="7.5" y="6.3" width="9" height="3.4" fill="#FFFFFF" />
        </>
      );
    case 'PT':
      return (
        <>
          <rect width="9.5" height="16" fill="#006600" />
          <rect x="9.5" width="14.5" height="16" fill="#FF0000" />
          <circle cx="9.5" cy="8" r="2.6" fill="#FFCC00" />
        </>
      );
    case 'UA':
      return (
        <>
          <rect width="24" height="8" fill="#005BBB" />
          <rect y="8" width="24" height="8" fill="#FFD500" />
        </>
      );
    case 'MX':
      return (
        <>
          <rect width="8" height="16" fill="#006847" />
          <rect x="8" width="8" height="16" fill="#FFFFFF" />
          <rect x="16" width="8" height="16" fill="#CE1126" />
          <circle cx="12" cy="8" r="1.6" fill="#7A5230" />
        </>
      );
    case 'AR':
      return (
        <>
          <rect width="24" height="5.34" fill="#74ACDF" />
          <rect y="5.34" width="24" height="5.34" fill="#FFFFFF" />
          <rect y="10.67" width="24" height="5.34" fill="#74ACDF" />
          <circle cx="12" cy="8" r="1.6" fill="#F6B40E" />
        </>
      );
    case 'KR':
      return (
        <>
          <rect width="24" height="16" fill="#FFFFFF" />
          <circle cx="12" cy="8" r="3.4" fill="#CD2E3A" />
          <path d="M8.6,8 A3.4,3.4 0 0,0 15.4,8 A1.7,1.7 0 0,0 12,8 A1.7,1.7 0 0,1 8.6,8 Z" fill="#0047A0" />
        </>
      );
    case 'PH':
      return (
        <>
          <rect width="24" height="8" fill="#0038A8" />
          <rect y="8" width="24" height="8" fill="#CE1126" />
          <polygon points="0,0 10.5,8 0,16" fill="#FFFFFF" />
          <circle cx="3.8" cy="8" r="1.5" fill="#FCD116" />
        </>
      );
    case 'TR':
      return (
        <>
          <rect width="24" height="16" fill="#E30A17" />
          <circle cx="10" cy="8" r="3.3" fill="#FFFFFF" />
          <circle cx="11.1" cy="8" r="2.6" fill="#E30A17" />
          <circle cx="14.2" cy="8" r="1.1" fill="#FFFFFF" />
        </>
      );
    default:
      return null;
  }
}

export function CountryFlag({ country, className = 'w-5 h-3.5' }: CountryFlagProps) {
  const iso = getCountryIso(country);

  if (iso === 'REGION') {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-center rounded-[2px] bg-sky-500/15 text-sky-600 dark:text-sky-400 shrink-0 ${className}`}
      >
        <Globe className="h-3 w-3" />
      </span>
    );
  }

  const svgBody = iso ? renderFlagSvg(iso) : null;

  if (!svgBody) {
    const fallbackCode = (iso || country.slice(0, 2)).toUpperCase();
    return (
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-center rounded-[2px] bg-slate-200 dark:bg-slate-800 font-mono text-[9px] font-semibold text-slate-600 dark:text-slate-300 shrink-0 ${className}`}
      >
        {fallbackCode}
      </span>
    );
  }

  return (
    <svg
      viewBox="0 0 24 16"
      aria-hidden="true"
      className={`inline-block rounded-[2px] ring-1 ring-black/10 dark:ring-white/15 shrink-0 object-cover ${className}`}
    >
      {svgBody}
    </svg>
  );
}
