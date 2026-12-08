import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { resolveEarthMapUrl } from '../data/geoCoords';
import type { SeverityItem } from '../types/alerts';
import { formatCompact, formatNumber, getSeverityStyle } from '../utils/formatters';

interface SeveritySectionProps {
  severities: SeverityItem[];
  onNavigatePath: (path: string) => void;
}

export function SeveritySection({ severities, onNavigatePath }: SeveritySectionProps) {
  const [activeLevel, setActiveLevel] = useState<string | null>(null);
  const maxPop = Math.max(...severities.map((s) => s.exposedPopulation), 1);

  return (
    <section
      id="severity"
      className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Severity breakdown
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Distribution of extreme, severe, moderate, and minor alerts worldwide.
          </p>
        </div>
        {activeLevel && (
          <button
            type="button"
            onClick={() => setActiveLevel(null)}
            className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline self-start sm:self-auto cursor-pointer"
          >
            Clear highlight ({activeLevel})
          </button>
        )}
      </div>

      {/* Interactive Proportional Severity Spectrum Bar */}
      <div className="mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522] p-5">
        <div
          role="group"
          aria-label="Severity distribution bar"
          className="flex h-4 w-full overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800"
        >
          {severities.map((sev) => {
            const style = getSeverityStyle(sev.level);
            const isHighlighted = activeLevel === sev.level;
            const isDimmed = activeLevel !== null && !isHighlighted;
            return (
              <button
                key={sev.level}
                type="button"
                onClick={() =>
                  setActiveLevel((prev) => (prev === sev.level ? null : sev.level))
                }
                style={{ width: `${Math.max(sev.share, 1.5)}%` }}
                title={`${sev.level}: ${formatNumber(sev.alerts)} alerts (${sev.share}%)`}
                className={`${style.barBg} h-full transition-opacity cursor-pointer border-r border-white dark:border-[#0E1522] last:border-r-0 ${
                  isDimmed ? 'opacity-30' : 'opacity-100 hover:opacity-90'
                }`}
              />
            );
          })}
        </div>

        {/* High-Density Accessible Table */}
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4">Severity tier</th>
                <th className="py-2.5 px-4 text-right">Alerts</th>
                <th className="py-2.5 px-4 text-right">Share</th>
                <th className="py-2.5 px-4 text-right">Exposed population</th>
                <th className="py-2.5 pl-4">Primary alert types</th>
                <th className="py-2.5 pl-3 text-right">Feed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {severities.map((sev) => {
                const style = getSeverityStyle(sev.level);
                const isSelected = activeLevel === sev.level;
                const popWidth = Math.max((sev.exposedPopulation / maxPop) * 100, 2);

                return (
                  <tr
                    key={sev.level}
                    onClick={() =>
                      setActiveLevel((prev) => (prev === sev.level ? null : sev.level))
                    }
                    className={`transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-sky-500/8 dark:bg-sky-500/12'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-3.5 pr-4 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-2 font-semibold ${style.textClass}`}>
                        <span aria-hidden="true" className="text-xs">
                          {style.glyph}
                        </span>
                        <span>{sev.level}</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                      {formatNumber(sev.alerts)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                      {sev.share.toFixed(1)}%
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex flex-col items-end gap-1 min-w-[130px]">
                        <span className="font-mono text-slate-800 dark:text-slate-200 tabular-nums">
                          {formatNumber(sev.exposedPopulation)}
                        </span>
                        <div className="h-1 w-24 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            style={{ width: `${popWidth}%` }}
                            className={`h-full ${style.barBg}`}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 pl-4 text-slate-600 dark:text-slate-300">
                      {sev.topTypes}
                    </td>
                    <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (sev.href) onNavigatePath(sev.href);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        <span>Deep dive</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Concise Summary Note */}
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Click any severity segment or row to highlight its share and population impact.
          </span>
          <span className="font-mono tabular-nums">
            Total tracked exposure:{' '}
            {formatCompact(severities.reduce((sum, s) => sum + s.exposedPopulation, 0))} across tiers
          </span>
        </div>
      </div>
    </section>
  );
}
