import { ArrowUpRight } from 'lucide-react';

interface TopBarProps {
  activeSection: 'weather' | 'weather-deep' | 'floods' | 'satellites';
  onNavigateHome: (hash?: string) => void;
  onNavigatePath: (path: string) => void;
}

export function TopBar({ activeSection, onNavigateHome, onNavigatePath }: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-[#F4F7FA]/90 dark:bg-[#070B12]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigateHome()}
          className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          EarthMap Live
        </button>

        {/* Zone 2: Concise single-line navigation links across EarthMap hubs */}
        <nav
          aria-label="EarthMap Live sections"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400"
        >
          <button
            type="button"
            onClick={() => onNavigateHome()}
            aria-current={activeSection === 'weather' ? 'page' : undefined}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors underline-offset-4 cursor-pointer ${
              activeSection === 'weather'
                ? 'text-slate-950 dark:text-white underline decoration-sky-500 decoration-2'
                : 'hover:text-slate-950 dark:hover:text-white hover:underline decoration-sky-500/70'
            }`}
          >
            Global Alerts
          </button>

          <button
            type="button"
            onClick={() => onNavigatePath('/floods/')}
            aria-current={activeSection === 'floods' ? 'page' : undefined}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors underline-offset-4 cursor-pointer ${
              activeSection === 'floods'
                ? 'text-slate-950 dark:text-white underline decoration-sky-500 decoration-2'
                : 'hover:text-slate-950 dark:hover:text-white hover:underline decoration-sky-500/70'
            }`}
          >
            Floods
          </button>

          <button
            type="button"
            onClick={() => onNavigatePath('/satellites/loops/')}
            aria-current={activeSection === 'satellites' ? 'page' : undefined}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors underline-offset-4 cursor-pointer ${
              activeSection === 'satellites'
                ? 'text-slate-950 dark:text-white underline decoration-sky-500 decoration-2'
                : 'hover:text-slate-950 dark:hover:text-white hover:underline decoration-sky-500/70'
            }`}
          >
            Satellites
          </button>

          <button
            type="button"
            onClick={() => onNavigateHome('#countries')}
            className="whitespace-nowrap shrink-0 py-1 hover:text-slate-950 dark:hover:text-white transition-colors underline-offset-4 hover:underline decoration-sky-500/70 cursor-pointer"
          >
            Countries
          </button>

          <button
            type="button"
            onClick={() => onNavigateHome('#rankings')}
            className="whitespace-nowrap shrink-0 py-1 hover:text-slate-950 dark:hover:text-white transition-colors underline-offset-4 hover:underline decoration-sky-500/70 cursor-pointer"
          >
            Rankings
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="shrink-0">
          <a
            href="https://earthmap.live/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
          >
            <span>Open Live Map</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </header>
  );
}
