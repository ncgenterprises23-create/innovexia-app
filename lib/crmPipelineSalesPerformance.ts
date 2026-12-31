import { parseSheetDate } from '@/lib/dateUtils';
import {
  CRM_LEAD_UNTAGGED_LABEL,
  CRM_TAG_FILTER_ALL,
  DASHBOARD_SECTION_TOTAL_LABEL,
  crmClientKey,
  crmCreatedIso,
  crmInRange,
  crmOpportunityMatchesTagFilter,
  crmRevenueOf,
  crmWonIso,
  parseCrmLeadTags,
} from '@/lib/crmPipelineDashboard';
import {
  buildMonthWeekBuckets,
  salespersonLabel,
  type PlannedActual,
} from '@/lib/crmPipelineFiveForThree';
import { crmOpportunityCostingTotal } from '@/lib/crmOpportunityCosting';

export type SalesPerformanceStatusFilter = 'all' | 'open' | 'won' | 'lost';

export type SalesPerformanceMetricKey =
  | 'leads'
  | 'meetings'
  | 'won_clients'
  | 'conversion_ratio'
  | 'revenue'
  | 'costing'
  | 'profit';

export const SALES_PERFORMANCE_METRIC_ORDER: SalesPerformanceMetricKey[] = [
  'leads',
  'meetings',
  'won_clients',
  'conversion_ratio',
  'revenue',
  'costing',
  'profit',
];

export const SALES_PERFORMANCE_METRIC_LABELS: Record<SalesPerformanceMetricKey, string> = {
  leads: 'No. of Leads',
  meetings: 'No. of Meetings',
  won_clients: 'No. of Won Clients',
  conversion_ratio: 'Conversion Ratio',
  revenue: 'Revenue',
  costing: 'Costing',
  profit: 'Profit',
};

export type SalesPerformanceRow = {
  weekKey: string;
  weekLabel: string;
  salesperson: string;
  isTotal: boolean;
  metrics: Record<SalesPerformanceMetricKey, PlannedActual>;
};

export type SalesPerformanceWeek = {
  weekKey: string;
  weekLabel: string;
  start: number;
  end: number;
  rows: SalesPerformanceRow[];
};

export type SalesPerformanceKpiSummary = Record<SalesPerformanceMetricKey, number>;

export type SalesPerformanceChartPoint = {
  weekKey: string;
  weekLabel: string;
  revenue: number;
  profit: number;
};

export type SalesPerformancePlannedContext = {
  pipelineId: string;
  yearMonth: string;
};

export type SalesPerformanceClipRange = {
  startMs: number;
  endMs: number;
  label?: string;
};

export type SalesPerformanceOutcomeBreakdownRow = {
  key: string;
  label: string;
  total: number;
  open: number;
  won: number;
  lost: number;
};

export type SalesPerformanceBuildResult = {
  monthLabel: string;
  rangeLabel?: string;
  plannedContext?: SalesPerformancePlannedContext;
  weeks: SalesPerformanceWeek[];
  flatRows: SalesPerformanceRow[];
  salespeople: string[];
  weekOptions: { key: string; label: string }[];
  tagOptions: string[];
  outcomeBySalesperson: SalesPerformanceOutcomeBreakdownRow[];
  outcomeByTag: SalesPerformanceOutcomeBreakdownRow[];
  kpiSummary: SalesPerformanceKpiSummary;
  chartSeries: SalesPerformanceChartPoint[];
};

const FOLLOW_UP_ACTIVITY_TYPES = new Set(['todo', 'email', 'call', 'meeting']);

function activityDoneAt(act: any): string | null {
  return parseSheetDate(act.done_at) || parseSheetDate(act.created_at);
}

function isCompletedFollowUp(act: any): boolean {
  if (String(act.event_type || '').toLowerCase() !== 'activity') return false;
  if (String(act.is_done || 'N').toUpperCase() !== 'Y') return false;
  const type = String(act.activity_type || '').toLowerCase();
  return FOLLOW_UP_ACTIVITY_TYPES.has(type);
}

export function crmCostingOf(opp: any): number {
  return crmOpportunityCostingTotal(opp);
}

function monthLabel(year: number, monthIndex: number): string {
  const d = new Date(year, monthIndex, 1);
  return d.toLocaleString('en-IN', { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
}

function singleDisplayMonth(to: Date): { year: number; month: number } {
  return { year: to.getFullYear(), month: to.getMonth() };
}

function oppMatchesStatus(opp: any, status: SalesPerformanceStatusFilter): boolean {
  if (status === 'all') return true;
  const o = String(opp.outcome || 'open').toLowerCase();
  return o === status;
}

export function filterOpportunitiesByStatus(
  opps: any[],
  status: SalesPerformanceStatusFilter
): any[] {
  if (status === 'all') return opps;
  return opps.filter((o) => oppMatchesStatus(o, status));
}

export function filterSalesPerformanceOpportunities(
  opps: any[],
  status: SalesPerformanceStatusFilter,
  tag: string
): any[] {
  const byStatus = filterOpportunitiesByStatus(opps, status);
  const want = String(tag || CRM_TAG_FILTER_ALL).trim();
  if (!want || want === CRM_TAG_FILTER_ALL) return byStatus;
  return byStatus.filter((o) => crmOpportunityMatchesTagFilter(o, want));
}

type WeekAccum = {
  leads: number;
  meetingParties: Set<string>;
  clientParties: Set<string>;
  revenue: number;
  costing: number;
};

function newWeekAccum(): WeekAccum {
  return { leads: 0, meetingParties: new Set(), clientParties: new Set(), revenue: 0, costing: 0 };
}

function finalizeMetrics(acc: WeekAccum): Record<SalesPerformanceMetricKey, PlannedActual> {
  const meetings = acc.meetingParties.size;
  const clients = acc.clientParties.size;
  const revenue = acc.revenue;
  const costing = acc.costing;
  const profit = revenue - costing;
  const conversion = meetings > 0 ? (clients / meetings) * 100 : 0;
  const blank = { planned: null, actual: null as number | null };
  return {
    leads: { planned: null, actual: acc.leads },
    meetings: { planned: null, actual: meetings },
    won_clients: { planned: null, actual: clients },
    conversion_ratio: { planned: null, actual: conversion },
    revenue: { planned: null, actual: revenue },
    costing: { planned: null, actual: costing },
    profit: { planned: null, actual: profit },
  };
}

function collectSalespeople(opps: any[]): string[] {
  const set = new Set<string>();
  for (const o of opps) set.add(salespersonLabel(o.salesperson));
  return [...set].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}

function metricActual(row: SalesPerformanceRow, key: SalesPerformanceMetricKey): number {
  const v = row.metrics[key]?.actual;
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

export function summarizeSalesPerformanceRows(rows: SalesPerformanceRow[]): SalesPerformanceKpiSummary {
  const dataRows = rows.filter((r) => !r.isTotal);
  const leads = dataRows.reduce((s, r) => s + metricActual(r, 'leads'), 0);
  const meetings = dataRows.reduce((s, r) => s + metricActual(r, 'meetings'), 0);
  const revenue = dataRows.reduce((s, r) => s + metricActual(r, 'revenue'), 0);
  const costing = dataRows.reduce((s, r) => s + metricActual(r, 'costing'), 0);
  const profit = revenue - costing;
  const won_clients = dataRows.reduce((s, r) => s + metricActual(r, 'won_clients'), 0);
  const conversion_ratio = meetings > 0 ? (won_clients / meetings) * 100 : 0;

  return {
    leads,
    meetings,
    won_clients,
    conversion_ratio,
    revenue,
    costing,
    profit,
  };
}

export function summarizeSalesPerformanceFromWeeks(weeks: SalesPerformanceWeek[]): SalesPerformanceKpiSummary {
  const totals = weeks
    .map((w) => w.rows.find((r) => r.isTotal))
    .filter((r): r is SalesPerformanceRow => Boolean(r));
  return sumSalesPerformanceMetrics(totals);
}

function summaryToMetrics(summary: SalesPerformanceKpiSummary): Record<SalesPerformanceMetricKey, PlannedActual> {
  return {
    leads: { planned: null, actual: summary.leads },
    meetings: { planned: null, actual: summary.meetings },
    won_clients: { planned: null, actual: summary.won_clients },
    conversion_ratio: { planned: null, actual: summary.conversion_ratio },
    revenue: { planned: null, actual: summary.revenue },
    costing: { planned: null, actual: summary.costing },
    profit: { planned: null, actual: summary.profit },
  };
}

export function applySalesPerformanceClientFilters(
  source: SalesPerformanceBuildResult,
  opts: { weekKey?: string; salesperson?: string }
): Pick<SalesPerformanceBuildResult, 'weeks' | 'kpiSummary' | 'chartSeries'> {
  let weeks = source.weeks;
  if (opts.weekKey && opts.weekKey !== 'all') {
    weeks = weeks.filter((w) => w.weekKey === opts.weekKey);
  }
  if (opts.salesperson && opts.salesperson !== 'all') {
    weeks = weeks
      .map((w) => {
        const spRows = w.rows.filter((r) => !r.isTotal && r.salesperson === opts.salesperson);
        if (spRows.length === 0) return null;
        const sum = sumSalesPerformanceMetrics(spRows);
        return {
          ...w,
          rows: [
            ...spRows,
            {
              weekKey: w.weekKey,
              weekLabel: w.weekLabel,
              salesperson: DASHBOARD_SECTION_TOTAL_LABEL,
              isTotal: true,
              metrics: summaryToMetrics(sum),
            },
          ],
        };
      })
      .filter((w): w is SalesPerformanceWeek => w != null);
  }
  const kpiSummary =
    (opts.weekKey && opts.weekKey !== 'all') || (opts.salesperson && opts.salesperson !== 'all')
      ? summarizeSalesPerformanceRows(weeks.flatMap((w) => w.rows.filter((r) => !r.isTotal)))
      : source.kpiSummary;
  const chartSeries = chartSeriesFromWeeks(weeks);
  return { weeks, kpiSummary, chartSeries };
}

function sumSalesPerformanceMetrics(rows: SalesPerformanceRow[]): SalesPerformanceKpiSummary {
  const leads = rows.reduce((s, r) => s + metricActual(r, 'leads'), 0);
  const meetings = rows.reduce((s, r) => s + metricActual(r, 'meetings'), 0);
  const revenue = rows.reduce((s, r) => s + metricActual(r, 'revenue'), 0);
  const costing = rows.reduce((s, r) => s + metricActual(r, 'costing'), 0);
  const profit = revenue - costing;
  const won_clients = rows.reduce((s, r) => s + metricActual(r, 'won_clients'), 0);
  const conversion_ratio = meetings > 0 ? (won_clients / meetings) * 100 : 0;
  return { leads, meetings, won_clients, conversion_ratio, revenue, costing, profit };
}

export function chartSeriesFromWeeks(weeks: SalesPerformanceWeek[]): SalesPerformanceChartPoint[] {
  return weeks.map((w) => {
    const total = w.rows.find((r) => r.isTotal);
    const revenue = total ? metricActual(total, 'revenue') : 0;
    const profit = total ? metricActual(total, 'profit') : 0;
    return { weekKey: w.weekKey, weekLabel: w.weekLabel, revenue, profit };
  });
}

export function filterSalesPerformanceFlatRows(
  flatRows: SalesPerformanceRow[],
  opts: { weekKey?: string; salesperson?: string }
): SalesPerformanceRow[] {
  let rows = flatRows.filter((r) => !r.isTotal);
  if (opts.weekKey && opts.weekKey !== 'all') {
    rows = rows.filter((r) => r.weekKey === opts.weekKey);
  }
  if (opts.salesperson && opts.salesperson !== 'all') {
    rows = rows.filter((r) => r.salesperson === opts.salesperson);
  }
  return rows;
}

export type BuildSalesPerformanceParams = {
  opportunities: any[];
  activities: any[];
  wonDatesByOppId: Record<string, string>;
  to: Date;
  statusFilter?: SalesPerformanceStatusFilter;
  tagFilter?: string;
  clipRange?: SalesPerformanceClipRange;
};

function bucketRangeForClip(
  bucketStart: number,
  bucketEnd: number,
  clip?: SalesPerformanceClipRange
): { start: number; end: number } | null {
  if (!clip) return { start: bucketStart, end: bucketEnd };
  const start = Math.max(bucketStart, clip.startMs);
  const end = Math.min(bucketEnd, clip.endMs);
  if (end < start) return null;
  return { start, end };
}

function crmInEffectiveRange(iso: string | null | undefined, range: { start: number; end: number }): boolean {
  return crmInRange(iso ?? null, range.start, range.end);
}

type OutcomeCounts = { total: number; open: number; won: number; lost: number };

function newOutcomeCounts(): OutcomeCounts {
  return { total: 0, open: 0, won: 0, lost: 0 };
}

function bumpOutcomeBucket(acc: OutcomeCounts, opp: any): void {
  acc.total += 1;
  const outcome = String(opp.outcome || 'open').toLowerCase();
  if (outcome === 'won') acc.won += 1;
  else if (outcome === 'lost') acc.lost += 1;
  else acc.open += 1;
}

function outcomeRowsFromMap(map: Map<string, OutcomeCounts>): SalesPerformanceOutcomeBreakdownRow[] {
  return [...map.entries()]
    .map(([label, counts]) => ({
      key: label,
      label,
      total: counts.total,
      open: counts.open,
      won: counts.won,
      lost: counts.lost,
    }))
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
}

function buildOutcomeBreakdowns(
  opportunities: any[],
  reportStart: number,
  reportEnd: number
): {
  outcomeBySalesperson: SalesPerformanceOutcomeBreakdownRow[];
  outcomeByTag: SalesPerformanceOutcomeBreakdownRow[];
} {
  const bySp = new Map<string, OutcomeCounts>();
  const byTag = new Map<string, OutcomeCounts>();

  for (const o of opportunities) {
    const created = crmCreatedIso(o);
    if (!crmInRange(created, reportStart, reportEnd)) continue;

    const sp = salespersonLabel(o.salesperson);
    const spAcc = bySp.get(sp) ?? newOutcomeCounts();
    if (!bySp.has(sp)) bySp.set(sp, spAcc);
    bumpOutcomeBucket(spAcc, o);

    const tags = parseCrmLeadTags(o.tags);
    if (tags.length === 0) {
      const u = byTag.get(CRM_LEAD_UNTAGGED_LABEL) ?? newOutcomeCounts();
      if (!byTag.has(CRM_LEAD_UNTAGGED_LABEL)) byTag.set(CRM_LEAD_UNTAGGED_LABEL, u);
      bumpOutcomeBucket(u, o);
    } else {
      for (const tag of tags) {
        const tAcc = byTag.get(tag) ?? newOutcomeCounts();
        if (!byTag.has(tag)) byTag.set(tag, tAcc);
        bumpOutcomeBucket(tAcc, o);
      }
    }
  }

  return {
    outcomeBySalesperson: outcomeRowsFromMap(bySp),
    outcomeByTag: outcomeRowsFromMap(byTag),
  };
}

export function buildCrmPipelineSalesPerformance(
  params: BuildSalesPerformanceParams
): SalesPerformanceBuildResult {
  const statusFilter = params.statusFilter ?? 'all';
  const tagFilter = params.tagFilter ?? CRM_TAG_FILTER_ALL;
  const opportunities = filterSalesPerformanceOpportunities(params.opportunities, statusFilter, tagFilter);
  const { activities, wonDatesByOppId, to, clipRange } = params;

  const oppById = new Map<string, any>();
  for (const o of opportunities) oppById.set(String(o.id), o);

  const salespeople = collectSalespeople(opportunities);
  const { year, month } = singleDisplayMonth(to);
  const weekDefs = buildMonthWeekBuckets(year, month);

  let weeks: SalesPerformanceWeek[] = weekDefs.map((def, wi) => {
    const weekNumMatch = def.label.match(/^Week\s+(\d+)/i);
    const weekKey = weekNumMatch ? `w${weekNumMatch[1]}` : `w${wi + 1}`;
    const perSp = new Map<string, WeekAccum>();
    for (const sp of salespeople) perSp.set(sp, newWeekAccum());
    const totalAcc = newWeekAccum();
    const effective = bucketRangeForClip(def.start, def.end, clipRange);
    if (!effective) {
      const rows: SalesPerformanceRow[] = salespeople.map((sp) => ({
        weekKey,
        weekLabel: def.label,
        salesperson: sp,
        isTotal: false,
        metrics: finalizeMetrics(newWeekAccum()),
      }));
      rows.push({
        weekKey,
        weekLabel: def.label,
        salesperson: DASHBOARD_SECTION_TOTAL_LABEL,
        isTotal: true,
        metrics: finalizeMetrics(newWeekAccum()),
      });
      return { weekKey, weekLabel: def.label, start: def.start, end: def.end, rows };
    }

    for (const o of opportunities) {
      const sp = salespersonLabel(o.salesperson);
      const created = crmCreatedIso(o);
      if (crmInEffectiveRange(created, effective)) {
        const acc = perSp.get(sp) || newWeekAccum();
        if (!perSp.has(sp)) perSp.set(sp, acc);
        acc.leads += 1;
        totalAcc.leads += 1;
      }

      const won = crmWonIso(o, wonDatesByOppId);
      if (String(o.outcome || '').toLowerCase() === 'won' && crmInEffectiveRange(won, effective)) {
        const key = crmClientKey(o);
        const acc = perSp.get(sp) || newWeekAccum();
        if (!perSp.has(sp)) perSp.set(sp, acc);
        acc.clientParties.add(key);
        acc.revenue += crmRevenueOf(o);
        acc.costing += crmCostingOf(o);
        totalAcc.clientParties.add(key);
        totalAcc.revenue += crmRevenueOf(o);
        totalAcc.costing += crmCostingOf(o);
      }
    }

    for (const act of activities) {
      if (!isCompletedFollowUp(act)) continue;
      const at = activityDoneAt(act);
      if (!crmInEffectiveRange(at, effective)) continue;
      const opp = oppById.get(String(act.opportunity_id));
      if (!opp) continue;
      if (!oppMatchesStatus(opp, statusFilter)) continue;
      if (!crmOpportunityMatchesTagFilter(opp, tagFilter)) continue;
      const sp = salespersonLabel(opp.salesperson);
      const partyKey = `${sp}|${crmClientKey(opp)}`;
      const acc = perSp.get(sp) || newWeekAccum();
      if (!perSp.has(sp)) perSp.set(sp, acc);
      acc.meetingParties.add(partyKey);
      totalAcc.meetingParties.add(crmClientKey(opp));
    }

    const rows: SalesPerformanceRow[] = salespeople.map((sp) => ({
      weekKey,
      weekLabel: def.label,
      salesperson: sp,
      isTotal: false,
      metrics: finalizeMetrics(perSp.get(sp) || newWeekAccum()),
    }));

    rows.push({
      weekKey,
      weekLabel: def.label,
      salesperson: DASHBOARD_SECTION_TOTAL_LABEL,
      isTotal: true,
      metrics: finalizeMetrics(totalAcc),
    });

    return { weekKey, weekLabel: def.label, start: def.start, end: def.end, rows };
  });

  if (clipRange) {
    weeks = weeks.filter((w) => w.end > clipRange.startMs && w.start < clipRange.endMs);
  }

  const flatRows = weeks.flatMap((w) => w.rows);
  const kpiSummary = summarizeSalesPerformanceFromWeeks(weeks);
  const chartSeries = chartSeriesFromWeeks(weeks);
  const weekOptions = weeks.map((w) => ({ key: w.weekKey, label: w.weekLabel }));

  const monthStart = new Date(year, month, 1).getTime();
  const monthEnd = new Date(year, month + 1, 0, 23, 59, 59, 999).getTime();
  const reportStart = clipRange ? Math.max(monthStart, clipRange.startMs) : monthStart;
  const reportEnd = clipRange ? Math.min(monthEnd, clipRange.endMs) : monthEnd;
  const { outcomeBySalesperson, outcomeByTag } = buildOutcomeBreakdowns(opportunities, reportStart, reportEnd);

  return {
    monthLabel: monthLabel(year, month),
    rangeLabel: clipRange?.label,
    weeks,
    flatRows,
    salespeople,
    weekOptions,
    tagOptions: [],
    outcomeBySalesperson,
    outcomeByTag,
    kpiSummary,
    chartSeries,
  };
}

export function formatSalesPerformanceActual(
  metric: SalesPerformanceMetricKey,
  value: number | null | undefined
): string {
  if (value == null || !Number.isFinite(value)) return '—';
  if (metric === 'conversion_ratio') return `${value.toFixed(1)}%`;
  if (metric === 'revenue' || metric === 'costing' || metric === 'profit') {
    return value.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }
  return String(Math.round(value));
}

export function formatSalesPerformanceCurrency(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  if (value === 0) return '₹0';
  const abs = Math.abs(value);
  if (abs >= 1_00_000) return `₹${(value / 1_00_000).toFixed(2)}L`;
  return `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}