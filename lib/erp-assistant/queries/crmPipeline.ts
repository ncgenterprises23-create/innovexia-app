import type { DashboardGranularity } from '@/lib/crmPipelineDashboard';
import { buildCrmFiveForFiveReport } from '@/lib/crm-pipeline/mcpDashboard';
import { roleAllowed, type SessionUser } from '../auth';

const ADMIN_MANAGER = ['Admin', 'Manager'];

export async function queryCrmPipelineDashboard(
  user: SessionUser,
  opts: { granularity?: DashboardGranularity; presetMonths?: number } = {}
) {
  if (!roleAllowed(user.role_name || '', ADMIN_MANAGER)) {
    return { error: 'You do not have access to CRM Pipeline (/crm-pipeline).' };
  }
  const presetCount = opts.presetMonths === 1 || opts.presetMonths === 6 ? opts.presetMonths : 3;
  const report = await buildCrmFiveForFiveReport({
    pipelineIds: 'all',
    granularity: opts.granularity ?? 'month',
    presetCount,
  });
  if ('error' in report) return report;
  return {
    ...report,
    report: 'fiveFor5',
  };
}