import {
  getCrmPipelines,
  getCrmPipelineDashboardData,
  getCrmActivitiesForPipelines,
  getSalesPerformancePlannedRows,
  getCrmBoardBundle,
  getCrmPipelineStages,
  getCrmActivities,
  getCrmKitCatalog,
} from '@/lib/crmPipelineSheets';
import { applyPlannedMapToFiveForThree, buildCrmPipelineFiveForThree } from '@/lib/crmPipelineFiveForThree';
import {
  applySalesPerformanceClientFilters,
  buildCrmPipelineSalesPerformance,
  filterOpportunitiesByStatus,
  type SalesPerformanceStatusFilter,
} from '@/lib/crmPipelineSalesPerformance';
import {
  applyPlannedMapToSalesPerformance,
  plannedRowsToMap,
  yearMonthFromDate,
} from '@/lib/crmPipelineSalesPerformancePlanned';
import {
  buildCrmPipelineDashboard,
  collectCrmLeadTagOptions,
  parseDashboardRange,
  type DashboardGranularity,
} from '@/lib/crmPipelineDashboard';
import {
  resolveSalesPerformanceClip,
  monthKeyForClip,
  type SalesPerformanceDatePreset,
} from '@/lib/crmSalesPerformanceDateRange';
import {
  buildSalesPerformanceInspect,
  type SalesPerformanceInspectMetric,
} from '@/lib/crmPipelineSalesPerformanceInspect';

export const CRM_ALL_PIPELINES = 'all';

export type CrmDashboardLoadOpts = {
  pipelineIds?: string;
  mine?: string;
};

export async function loadCrmDashboardBundles(opts: CrmDashboardLoadOpts = {}) {
  const pipelineIdsParam = opts.pipelineIds?.trim() || CRM_ALL_PIPELINES;
  const allPipelines = await getCrmPipelines();
  const nameById = new Map(allPipelines.map((p) => [String(p.id), String(p.name || p.id)]));

  let ids = pipelineIdsParam
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (ids.length === 1 && ids[0].toLowerCase() === CRM_ALL_PIPELINES) {
    ids = allPipelines.map((p) => String(p.id));
  }
  if (ids.length === 0) {
    return { error: 'No pipelines available' as const };
  }

  const opportunities: Record<string, unknown>[] = [];
  const wonDatesByOppId: Record<string, string> = {};
  for (const pipelineId of ids) {
    const bundle = await getCrmPipelineDashboardData(pipelineId, { mine: opts.mine });
    opportunities.push(...bundle.opportunities);
    Object.assign(wonDatesByOppId, bundle.wonDatesByOppId);
  }

  const scopeAll = pipelineIdsParam.toLowerCase() === CRM_ALL_PIPELINES;
  const primaryId = scopeAll ? CRM_ALL_PIPELINES : ids[0];

  return {
    ids,
    primaryId,
    scopeAll,
    nameById,
    opportunities,
    wonDatesByOppId,
    allPipelines,
  };
}

export async function buildCrmFiveForFiveReport(
  opts: CrmDashboardLoadOpts & {
    granularity?: DashboardGranularity;
    presetCount?: number;
    from?: string | null;
    to?: string | null;
  }
) {
  const loaded = await loadCrmDashboardBundles(opts);
  if ('error' in loaded) return loaded;

  const granularity = opts.granularity ?? 'month';
  const presetCount = opts.presetCount === 1 || opts.presetCount === 6 ? opts.presetCount : 3;
  const { from, to } = parseDashboardRange(opts.from ?? null, opts.to ?? null, presetCount, granularity);

  const dashboard = buildCrmPipelineDashboard({
    opportunities: loaded.opportunities,
    wonDatesByOppId: loaded.wonDatesByOppId,
    from,
    to,
    granularity,
    marginPct: 30,
    profitPct: 15,
    includeQAvg: granularity === 'month',
  });

  return {
    report: 'fiveFor5' as const,
    route: '/crm-pipeline',
    pipelineId: loaded.primaryId,
    pipelineName: loaded.scopeAll
      ? 'All pipelines'
      : loaded.nameById.get(loaded.primaryId) || loaded.primaryId,
    from: from.toISOString(),
    to: to.toISOString(),
    granularity,
    dashboard,
  };
}

export async function buildCrmFiveForThreeReport(
  opts: CrmDashboardLoadOpts & {
    yearMonth?: string;
    from?: string | null;
    to?: string | null;
  }
) {
  const loaded = await loadCrmDashboardBundles(opts);
  if ('error' in loaded) return loaded;

  const { from, to } = parseDashboardRange(opts.from ?? null, opts.to ?? null, 1, 'month');
  const activities = await getCrmActivitiesForPipelines(loaded.ids);
  let fiveForThree = buildCrmPipelineFiveForThree({
    opportunities: loaded.opportunities,
    activities,
    wonDatesByOppId: loaded.wonDatesByOppId,
    from,
    to,
  });
  const yearMonth = opts.yearMonth?.trim() || yearMonthFromDate(to);
  const plannedRows = await getSalesPerformancePlannedRows(loaded.primaryId, yearMonth);
  fiveForThree = applyPlannedMapToFiveForThree(fiveForThree, plannedRowsToMap(plannedRows));

  return {
    report: 'fiveFor3' as const,
    route: '/crm-pipeline',
    pipelineId: loaded.primaryId,
    from: from.toISOString(),
    to: to.toISOString(),
    yearMonth,
    fiveForThree,
  };
}

export type SalesPerfMcpOpts = CrmDashboardLoadOpts & {
  yearMonth?: string;
  status?: SalesPerformanceStatusFilter;
  tag?: string;
  datePreset?: SalesPerformanceDatePreset | 'currentWeek';
  customFrom?: string;
  customTo?: string;
  weekKey?: string;
  salesperson?: string;
  detailLevel?: 'full' | 'compact';
};

function resolveClipWithCurrentWeek(
  preset: SalesPerfMcpOpts['datePreset'],
  customFrom?: string,
  customTo?: string
) {
  if (preset === 'currentWeek') {
    const anchor = new Date();
    const clip = resolveSalesPerformanceClip('today', '', '', anchor);
    if (!clip) return null;
    const { y, m, day } = (() => {
      const s = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(anchor);
      const [yy, mo, dd] = s.split('-').map(Number);
      return { y: yy, m: mo, day: dd };
    })();
    const wd = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', weekday: 'short' }).format(anchor);
    const map: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const w = map[wd] ?? 0;
    const daysSinceMon = (w + 6) % 7;
    const startDay = new Date(Date.UTC(y, m - 1, day - daysSinceMon, 12, 0, 0));
    const endDay = new Date(startDay.getTime() + 6 * 86400000);
    const toIstBounds = (d: Date) => {
      const s = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
      const [yy, mo, dd] = s.split('-').map(Number);
      const startMs = Date.UTC(yy, mo - 1, dd, 0, 0, 0, 0) - 5.5 * 3600 * 1000;
      const endMs = Date.UTC(yy, mo - 1, dd, 23, 59, 59, 999) - 5.5 * 3600 * 1000;
      return { startMs, endMs };
    };
    const start = toIstBounds(startDay);
    const end = toIstBounds(endDay);
    return { startMs: start.startMs, endMs: end.endMs, label: 'Current week (Mon–Sun)' };
  }
  return resolveSalesPerformanceClip(
    (preset || 'month') as SalesPerformanceDatePreset,
    customFrom || '',
    customTo || ''
  );
}

export async function buildCrmSalesPerformanceReport(opts: SalesPerfMcpOpts) {
  const loaded = await loadCrmDashboardBundles(opts);
  if ('error' in loaded) return loaded;

  const statusFilter: SalesPerformanceStatusFilter =
    opts.status === 'open' || opts.status === 'won' || opts.status === 'lost' ? opts.status : 'all';
  const tagFilter = opts.tag?.trim() || 'all';

  const clip = resolveClipWithCurrentWeek(opts.datePreset, opts.customFrom, opts.customTo);
  const fallbackMonth = opts.yearMonth?.trim() || yearMonthFromDate(new Date());
  const yearMonth = monthKeyForClip(clip, fallbackMonth);

  const buildTo = clip ? new Date(clip.endMs) : new Date();
  if (!clip) {
    const [y, m] = yearMonth.split('-').map(Number);
    buildTo.setFullYear(y, m, 0);
    buildTo.setHours(23, 59, 59, 999);
  }

  const activities = await getCrmActivitiesForPipelines(loaded.ids);
  const tagOptions = collectCrmLeadTagOptions(
    filterOpportunitiesByStatus(loaded.opportunities as never[], statusFilter)
  );

  let performance = buildCrmPipelineSalesPerformance({
    opportunities: loaded.opportunities,
    activities,
    wonDatesByOppId: loaded.wonDatesByOppId,
    to: buildTo,
    statusFilter,
    tagFilter,
    clipRange: clip || undefined,
  });

  const plannedRows = await getSalesPerformancePlannedRows(loaded.primaryId, yearMonth);
  performance = applyPlannedMapToSalesPerformance(performance, plannedRowsToMap(plannedRows));
  performance = {
    ...performance,
    plannedContext: { pipelineId: loaded.primaryId, yearMonth },
    tagOptions,
  };

  const weekKey = opts.weekKey?.trim();
  const salesperson = opts.salesperson?.trim();
  if (weekKey || salesperson) {
    const filtered = applySalesPerformanceClientFilters(performance, {
      weekKey: weekKey && weekKey !== 'all' ? weekKey : undefined,
      salesperson: salesperson && salesperson !== 'all' ? salesperson : undefined,
    });
    performance = { ...performance, ...filtered };
  }

  const detailLevel = opts.detailLevel || 'full';
  const payload =
    detailLevel === 'compact'
      ? {
          monthLabel: performance.monthLabel,
          rangeLabel: performance.rangeLabel,
          kpiSummary: performance.kpiSummary,
          weeks: performance.weeks.map((w) => ({
            weekKey: w.weekKey,
            weekLabel: w.weekLabel,
            rows: w.rows.filter((r) => r.isTotal),
          })),
          plannedContext: performance.plannedContext,
        }
      : performance;

  return {
    report: 'salesPerformance' as const,
    route: '/crm-pipeline',
    pipelineId: loaded.primaryId,
    statusFilter,
    tagFilter,
    yearMonth,
    clipLabel: clip?.label ?? null,
    salesPerformance: payload,
  };
}

export async function inspectCrmSalesPerformanceCell(
  opts: SalesPerfMcpOpts & {
    metric: SalesPerformanceInspectMetric;
    weekKey: string;
    salesperson: string;
    isTotal?: boolean;
  }
) {
  const loaded = await loadCrmDashboardBundles(opts);
  if ('error' in loaded) return loaded;

  const statusFilter: SalesPerformanceStatusFilter =
    opts.status === 'open' || opts.status === 'won' || opts.status === 'lost' ? opts.status : 'all';
  const tagFilter = opts.tag?.trim() || 'all';
  const clip = resolveClipWithCurrentWeek(opts.datePreset, opts.customFrom, opts.customTo);
  const yearMonth = opts.yearMonth?.trim() || monthKeyForClip(clip, yearMonthFromDate(new Date()));

  const activities = await getCrmActivitiesForPipelines(loaded.ids);
  const result = buildSalesPerformanceInspect({
    opportunities: loaded.opportunities,
    activities,
    wonDatesByOppId: loaded.wonDatesByOppId,
    yearMonth,
    weekKey: opts.weekKey,
    salesperson: opts.salesperson,
    isTotalRow: Boolean(opts.isTotal),
    metric: opts.metric,
    statusFilter,
    tagFilter,
    clipRange: clip || undefined,
  });
  if (!result) return { error: 'Could not build inspect result for given week/metric' };
  return { route: '/crm-pipeline', inspect: result };
}

export async function listCrmPipelineOpportunitiesMcp(opts: {
  pipelineId: string;
  outcome?: string;
  mine?: string;
  search?: string;
  limit?: number;
}) {
  const pipelineId = opts.pipelineId?.trim();
  if (!pipelineId) return { error: 'pipelineId is required' };
  const { opportunities, openActivitiesByOpp } = await getCrmBoardBundle(pipelineId, {
    outcome: opts.outcome || 'open',
    mine: opts.mine,
  });
  let rows = opportunities;
  const q = opts.search?.trim().toLowerCase();
  if (q) {
    rows = rows.filter((o: Record<string, unknown>) => {
      const blob = JSON.stringify(o).toLowerCase();
      return blob.includes(q);
    });
  }
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  return {
    route: '/crm-pipeline',
    pipelineId,
    total: rows.length,
    opportunities: rows.slice(0, limit),
    openActivitiesByOpp,
  };
}

export async function getCrmPipelineCatalogMcp() {
  const pipelines = await getCrmPipelines();
  const stagesByPipeline: Record<string, unknown[]> = {};
  for (const p of pipelines.slice(0, 20)) {
    stagesByPipeline[String(p.id)] = await getCrmPipelineStages(String(p.id));
  }
  const kits = await getCrmKitCatalog();
  return { route: '/crm-pipeline', pipelines, stagesByPipeline, kits };
}

export async function listCrmPipelineActivitiesMcp(opportunityId: string) {
  if (!opportunityId?.trim()) return { error: 'opportunityId is required' };
  const activities = await getCrmActivities(opportunityId.trim());
  return { route: '/crm-pipeline', opportunityId, activities };
}

export async function getCrmPipelineOpportunityMcp(pipelineId: string, opportunityId: string) {
  const { opportunities, openActivitiesByOpp } = await getCrmBoardBundle(pipelineId, { outcome: 'all' });
  const opp = opportunities.find((o: { id?: string }) => String(o.id) === String(opportunityId));
  if (!opp) return { error: 'Opportunity not found' };
  const activities = await getCrmActivities(opportunityId);
  return {
    route: '/crm-pipeline',
    opportunity: opp,
    openActivities: openActivitiesByOpp[opportunityId],
    activities,
  };
}