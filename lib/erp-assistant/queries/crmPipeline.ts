import {
  buildCrmPipelineDashboard,
  parseDashboardRange,
  type DashboardGranularity,
} from '@/lib/crmPipelineDashboard';
import { getCrmPipelineDashboardData, getCrmPipelines } from '@/lib/crmPipelineSheets';
import { roleAllowed, type SessionUser } from '../auth';

const ADMIN_MANAGER = ['Admin', 'Manager'];

export async function queryCrmPipelineDashboard(
  user: SessionUser,
  opts: { granularity?: DashboardGranularity; presetMonths?: number } = {}
) {
  if (!roleAllowed(user.role_name || '', ADMIN_MANAGER)) {
    return { error: 'You do not have access to the CRM pipeline dashboard (/crm-pipeline-dashboard).' };
  }

  const granularity = opts.granularity ?? 'month';
  const presetCount = opts.presetMonths === 1 || opts.presetMonths === 6 ? opts.presetMonths : 3;
  const { from, to } = parseDashboardRange(null, null, presetCount, granularity);

  const pipelines = await getCrmPipelines();
  const ids = pipelines.map((p) => String(p.id));
  if (!ids.length) {
    return { error: 'No CRM pipelines configured.' };
  }

  const opportunities: Record<string, unknown>[] = [];
  const wonDatesByOppId: Record<string, string> = {};
  for (const pipelineId of ids) {
    const bundle = await getCrmPipelineDashboardData(pipelineId);
    opportunities.push(...bundle.opportunities);
    Object.assign(wonDatesByOppId, bundle.wonDatesByOppId);
  }

  const dashboard = buildCrmPipelineDashboard({
    opportunities,
    wonDatesByOppId,
    from,
    to,
    granularity,
    marginPct: 30,
    profitPct: 15,
    includeQAvg: granularity === 'month',
  });

  return {
    route: '/crm-pipeline-dashboard',
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
    granularity,
    opportunityCount: opportunities.length,
    dashboard,
  };
}