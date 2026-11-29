'use client';

import type { SalesPerformanceOutcomeBreakdownRow } from '@/lib/crmPipelineSalesPerformance';
import type { OutcomeBreakdownBucket, OutcomeBreakdownDimension } from '@/lib/crmPipelineSalesPerformanceInspect';

const DASH_SHADOW = 'shadow-[0_2px_4px_rgba(15,23,42,0.12),0_8px_16px_-2px_rgba(15,23,42,0.22)]';
const LIGHT_SURFACE =
  'bg-[var(--theme-light)] dark:bg-[var(--theme-primary)]/15 border border-[var(--theme-primary)]/25';

const TH =
  'bg-amber-200/90 dark:bg-amber-900/55 text-slate-900 dark:text-amber-50 border-r border-amber-400/60 font-bold text-[10px] uppercase tracking-wide px-2 py-2';

export type OutcomeBreakdownInspectPayload = {
  dimension: OutcomeBreakdownDimension;
  groupLabel: string;
  outcome: OutcomeBreakdownBucket;
};

const COUNT_BTN =
  'w-full min-h-[1.35rem] rounded px-1 text-center tabular-nums font-medium underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/80 cursor-pointer';

function CountCell({
  value,
  className = '',
  onInspect,
}: {
  value: number;
  className?: string;
  onInspect?: () => void;
}) {
  if (value <= 0 || !onInspect) {
    return <span className={`tabular-nums ${className}`}>{value}</span>;
  }
  return (
    <button
      type="button"
      className={`${COUNT_BTN} ${className}`}
      title="View leads behind this count"
      onClick={onInspect}
    >
      {value}
    </button>
  );
}

function OutcomeTable({
  title,
  nameHeader,
  dimension,
  rows,
  onInspectCount,
}: {
  title: string;
  nameHeader: string;
  dimension: OutcomeBreakdownDimension;
  rows: SalesPerformanceOutcomeBreakdownRow[];
  onInspectCount?: (payload: OutcomeBreakdownInspectPayload) => void;
}) {
  const fire = (groupLabel: string, outcome: OutcomeBreakdownBucket) => {
    onInspectCount?.({ dimension, groupLabel, outcome });
  };

  return (
    <div className={`rounded-xl ${LIGHT_SURFACE} ${DASH_SHADOW} flex flex-col min-h-0 overflow-hidden`}>
      <h3 className="text-center text-sm font-bold text-slate-800 dark:text-slate-100 py-2 border-b border-amber-300/60 bg-amber-50/40 dark:bg-amber-950/20 shrink-0">
        {title}
      </h3>
      <div className="overflow-x-auto max-h-[280px] overflow-y-auto custom-scrollbar">
        <table className="w-full text-xs border-collapse min-w-[20rem]">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className={`${TH} text-left min-w-[8rem]`}>{nameHeader}</th>
              <th className={`${TH} text-center w-[4rem]`}>Total</th>
              <th className={`${TH} text-center w-[4rem]`}>Open</th>
              <th className={`${TH} text-center w-[4rem]`}>Won</th>
              <th className={`${TH} text-center w-[4rem] border-r-0`}>Lost</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                  No leads in this period for the current filters.
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => (
                <tr
                  key={row.key}
                  className={`border-b border-amber-200/70 dark:border-amber-800/50 ${
                    idx % 2 === 1 ? 'bg-amber-50/25 dark:bg-slate-900/25' : 'bg-white/80 dark:bg-slate-950/10'
                  }`}
                >
                  <td className="px-2 py-1.5 font-semibold text-slate-800 dark:text-slate-100 border-r border-amber-100/80">
                    {row.label}
                  </td>
                  <td className="px-2 py-1.5 text-center border-r border-amber-100/80">
                    <CountCell
                      value={row.total}
                      className="font-bold text-slate-800 dark:text-slate-100"
                      onInspect={onInspectCount ? () => fire(row.label, 'all') : undefined}
                    />
                  </td>
                  <td className="px-2 py-1.5 text-center border-r border-amber-100/80">
                    <CountCell
                      value={row.open}
                      className="text-slate-700 dark:text-slate-200"
                      onInspect={onInspectCount ? () => fire(row.label, 'open') : undefined}
                    />
                  </td>
                  <td className="px-2 py-1.5 text-center border-r border-amber-100/80">
                    <CountCell
                      value={row.won}
                      className="text-emerald-800 dark:text-emerald-300"
                      onInspect={onInspectCount ? () => fire(row.label, 'won') : undefined}
                    />
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <CountCell
                      value={row.lost}
                      className="text-red-700 dark:text-red-300"
                      onInspect={onInspectCount ? () => fire(row.label, 'lost') : undefined}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

type Props = {
  bySalesperson: SalesPerformanceOutcomeBreakdownRow[];
  byTag: SalesPerformanceOutcomeBreakdownRow[];
  onInspectCount?: (payload: OutcomeBreakdownInspectPayload) => void;
};

export default function CrmPipelineOutcomeBreakdownTables({
  bySalesperson,
  byTag,
  onInspectCount,
}: Props) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 shrink-0">
      <OutcomeTable
        title="By sales person"
        nameHeader="Unique salesperson"
        dimension="salesperson"
        rows={bySalesperson}
        onInspectCount={onInspectCount}
      />
      <OutcomeTable
        title="By tag"
        nameHeader="Unique tag"
        dimension="tag"
        rows={byTag}
        onInspectCount={onInspectCount}
      />
    </div>
  );
}