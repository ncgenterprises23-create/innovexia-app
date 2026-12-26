import type { SessionUser } from '../auth';
import {
  previewCreateChecklist,
  confirmCreateChecklist,
} from '../actions/checklist';
import {
  previewCreateDelegation,
  confirmCreateDelegation,
} from '../actions/delegation';
import { previewCreateTodo, confirmCreateTodo } from '../actions/todo';
import { queryFmsPending } from '../queries/pendingByStep';
import {
  listTasks,
  summarizeByDoer,
  summarizeBySourceModule,
  summarizeTasks,
  resolveTaskDetails,
} from '../queries/pcReport';
import { getFmsTaskDetail } from '../queries/taskDetails';
import { listErpPagesForAssistant } from '../queries/navPages';
import { queryCrmPipelineDashboard } from '../queries/crmPipeline';
import {
  getImsItemDetail,
  listImsItemCatalog,
  queryImsInventory,
  queryImsLiveStockCompare,
  queryImsSummary,
  type ImsKind,
} from '../queries/ims';
import { computeUserScores } from '@/lib/score/computeUserScores';
import {
  queryChecklists,
  queryDelegations,
  queryHelpdesk,
  queryTodos,
} from '../queries/tasks';
import type { FmsModuleId } from '../fms/modules';
import { FMS_MODULES } from '../fms/modules';
import type { TaskBucket } from '@/lib/pc-dashboard/types';

export interface ToolSource {
  module: string;
  path: string;
  count?: number;
}

const started = () => Date.now();

export async function runTool(
  name: string,
  args: Record<string, unknown>,
  user: SessionUser
): Promise<{ result: unknown; sources?: ToolSource[] }> {
  const t0 = started();

  const finish = (result: unknown, sources?: ToolSource[]) => {
    console.log(`[MCP] ${name} ${Date.now() - t0}ms`);
    return { result, sources };
  };

  switch (name) {
    case 'list_delegations': {
      const result = await queryDelegations(user, {
        status: args.status as string | undefined,
        limit: args.limit as number | undefined,
        doerName: args.doerName as string | undefined,
        includeDescription: Boolean(args.includeDescription),
      });
      if ('error' in result) return finish(result);
      return finish(result, [{ module: 'Delegations', path: result.route!, count: result.total }]);
    }
    case 'list_todos': {
      const result = await queryTodos(user, { limit: args.limit as number | undefined });
      if ('error' in result) return finish(result);
      return finish(result, [{ module: 'Todo', path: result.route!, count: result.total }]);
    }
    case 'list_checklists': {
      const result = await queryChecklists(user, {
        limit: args.limit as number | undefined,
        includeDescription: Boolean(args.includeDescription),
      });
      if ('error' in result) return finish(result);
      return finish(result, [{ module: 'Checklist', path: result.route!, count: result.total }]);
    }
    case 'list_helpdesk_tickets': {
      const result = await queryHelpdesk(user, {
        status: args.status as string | undefined,
        limit: args.limit as number | undefined,
      });
      if ('error' in result) return finish(result);
      return finish(result, [{ module: 'Helpdesk', path: result.route!, count: result.total }]);
    }
    case 'query_fms_pending': {
      const moduleId = String(args.module || '') as FmsModuleId;
      if (!FMS_MODULES[moduleId]) {
        return finish({
          error: `Invalid module. Use one of: ${Object.keys(FMS_MODULES).join(', ')}`,
        });
      }
      const result = await queryFmsPending(user, {
        module: moduleId,
        step: args.step != null ? Number(args.step) : undefined,
        overdueOnly: Boolean(args.overdueOnly),
        search: args.search as string | undefined,
        limit: args.limit != null ? Number(args.limit) : undefined,
      });
      if ('error' in result) return finish(result);
      return finish(result, [{ module: result.module!, path: result.route!, count: result.total }]);
    }
    case 'get_pc_task_summary': {
      const filters = {
        bucket: args.bucket as TaskBucket | undefined,
        doerName: args.doerName as string | undefined,
        sourceModule: args.sourceModule as string | undefined,
      };
      const groupBy = String(args.groupBy || 'none');
      if (groupBy === 'doer') {
        return finish(await summarizeByDoer(filters));
      }
      if (groupBy === 'sourceModule') {
        return finish(await summarizeBySourceModule(filters));
      }
      const summary = await summarizeTasks(filters);
      const includeBreakdown = Boolean(args.includeByDoer || args.includeBySystem);
      if (args.includeByDoer) {
        const byDoer = await summarizeByDoer(filters);
        return finish({ ...summary, byDoer: byDoer.rows });
      }
      if (args.includeBySystem) {
        const bySystem = await summarizeBySourceModule(filters);
        return finish({ ...summary, bySystem: bySystem.rows });
      }
      if (!includeBreakdown) return finish(summary);
      return finish(summary);
    }
    case 'list_pc_tasks': {
      const result = await listTasks({
        bucket: (args.bucket as TaskBucket) || 'pending',
        doerName: args.doerName as string | undefined,
        sourceModule: args.sourceModule as string | undefined,
        detailLevel: (args.detailLevel as 'compact' | 'full') || 'compact',
        limit: args.limit != null ? Number(args.limit) : undefined,
      });
      return finish(result, [{ module: 'PC Dashboard', path: '/pc-dashboard', count: result.total }]);
    }
    case 'get_task_details': {
      const refs = Array.isArray(args.taskRefs) ? (args.taskRefs as string[]) : [];
      const result = await resolveTaskDetails(refs);
      return finish(result);
    }
    case 'get_fms_task_detail': {
      const module = String(args.module || '');
      const recordId = args.recordId as string | number;
      const step = args.step != null ? Number(args.step) : undefined;
      if (!module || recordId == null) {
        return finish({ error: 'module and recordId are required' });
      }
      return finish(await getFmsTaskDetail(module, recordId, step));
    }
    case 'list_erp_pages': {
      return finish(listErpPagesForAssistant());
    }
    case 'get_score_report': {
      const result = await computeUserScores({
        dateFrom: args.dateFrom as string | undefined,
        dateTo: args.dateTo as string | undefined,
        username: args.username as string | undefined,
        includeItems: Boolean(args.includeItems),
        chartFilterType: (args.chartFilterType as string) || 'week',
      });
      if (args.includeItems) return finish(result);
      const compact = {
        ...result,
        scores: result.scores.map((s) => ({
          username: s.user.username,
          totalTasks: s.totalTasks,
          completedTasks: s.completedTasks,
          onTimeTasks: s.onTimeTasks,
          scorePercentage: s.scorePercentage,
          onTimePercentage: s.onTimePercentage,
          finalScorePercentage: s.finalScorePercentage,
        })),
      };
      return finish(compact, [{ module: 'Score', path: '/score', count: result.users }]);
    }
    case 'get_score_user_detail': {
      const username = String(args.username || '');
      if (!username) return finish({ error: 'username is required' });
      const result = await computeUserScores({
        dateFrom: args.dateFrom as string | undefined,
        dateTo: args.dateTo as string | undefined,
        username,
        includeItems: true,
        chartFilterType: (args.chartFilterType as string) || 'week',
      });
      const detail = result.scores[0];
      if (!detail) return finish({ error: `No score data for user: ${username}` });
      return finish({ route: '/score', dateFrom: result.dateFrom, dateTo: result.dateTo, score: detail });
    }
    case 'get_crm_pipeline_dashboard': {
      const result = await queryCrmPipelineDashboard(user, {
        granularity: args.granularity as 'month' | 'quarter' | 'year' | undefined,
        presetMonths: args.presetMonths != null ? Number(args.presetMonths) : undefined,
      });
      return finish(result);
    }
    case 'get_ims_summary': {
      const result = await queryImsSummary(user);
      if ('error' in result) return finish(result);
      return finish(result, [
        { module: 'IMS RM', path: '/ims-rm' },
        { module: 'IMS FG', path: '/ims-fg' },
      ]);
    }
    case 'list_ims_item_catalog': {
      const result = await listImsItemCatalog(user, {
        kind: args.kind as ImsKind | undefined,
        search: args.search as string | undefined,
        limit: args.limit != null ? Number(args.limit) : undefined,
      });
      if ('error' in result) return finish(result);
      return finish(result, [{ module: 'IMS', path: '/ims-rm', count: result.total }]);
    }
    case 'query_ims_inventory': {
      const kind = String(args.kind || 'rm') as ImsKind;
      const result = await queryImsInventory(user, {
        kind,
        sheet: args.sheet as string | undefined,
        search: args.search as string | undefined,
        itemName: args.itemName as string | undefined,
        itemCode: args.itemCode as string | undefined,
        partyName: args.partyName as string | undefined,
        belowMaxLevelOnly: Boolean(args.belowMaxLevelOnly),
        limit: args.limit != null ? Number(args.limit) : undefined,
        detailLevel: (args.detailLevel as 'compact' | 'full') || 'compact',
      });
      if ('error' in result) return finish(result);
      return finish(result, [
        {
          module: kind === 'rm' ? 'IMS RM' : 'IMS FG',
          path: result.route,
          count: result.total,
        },
      ]);
    }
    case 'get_ims_item_detail': {
      const result = await getImsItemDetail(user, {
        kind: String(args.kind || 'rm') as ImsKind,
        itemName: args.itemName as string | undefined,
        itemCode: args.itemCode as string | undefined,
      });
      if ('error' in result) return finish(result);
      return finish(result, [
        {
          module: result.kind === 'rm' ? 'IMS RM' : 'IMS FG',
          path: result.route,
        },
      ]);
    }
    case 'query_ims_live_stock_compare': {
      const result = await queryImsLiveStockCompare(user, {
        search: args.search as string | undefined,
        belowMaxLevelOnly: Boolean(args.belowMaxLevelOnly),
        limit: args.limit != null ? Number(args.limit) : undefined,
      });
      if ('error' in result) return finish(result);
      return finish(result, [
        { module: 'IMS RM', path: '/ims-rm' },
        { module: 'IMS FG', path: '/ims-fg' },
      ]);
    }
    case 'preview_create_delegation': {
      return finish(previewCreateDelegation(user, args.draft as never));
    }
    case 'confirm_create_delegation': {
      return finish(await confirmCreateDelegation(user, args.draft as never));
    }
    case 'preview_create_checklist': {
      return finish(previewCreateChecklist(user, args.draft as never));
    }
    case 'confirm_create_checklist': {
      return finish(await confirmCreateChecklist(user, args.draft as never));
    }
    case 'preview_create_todo': {
      return finish(previewCreateTodo(user, args.draft as never));
    }
    case 'confirm_create_todo': {
      return finish(await confirmCreateTodo(user, args.draft as never));
    }
    default:
      return finish({ error: `Unknown tool: ${name}` });
  }
}