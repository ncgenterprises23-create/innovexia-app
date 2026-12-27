import type { SessionUser } from '@/lib/erp-assistant/auth';
import {
  previewCreateChecklist,
  confirmCreateChecklist,
} from '@/lib/erp-assistant/actions/checklist';
import {
  previewCreateDelegation,
  confirmCreateDelegation,
} from '@/lib/erp-assistant/actions/delegation';
import { previewCreateTodo, confirmCreateTodo } from '@/lib/erp-assistant/actions/todo';
import {
  previewSubmitImsPartyDetails,
  confirmSubmitImsPartyDetails,
  previewConfirmImsOrder,
  confirmConfirmImsOrder,
} from '@/lib/erp-assistant/actions/ims';
import {
  previewCrmPipelineAction,
  confirmCrmPipelineAction,
  type CrmPipelineAction,
} from '@/lib/erp-assistant/actions/crmPipeline';
import {
  previewCreateHelpdesk,
  confirmCreateHelpdesk,
  getHelpdeskTicketDetail,
} from '@/lib/erp-assistant/actions/helpdesk';
import {
  previewCreateNbd,
  confirmCreateNbd,
  previewCreateNbdIncoming,
  confirmCreateNbdIncoming,
  previewCreateCrr,
  confirmCreateCrr,
} from '@/lib/erp-assistant/actions/salesCreates';
import {
  previewCreateFmsRecord,
  confirmCreateFmsRecord,
  previewCreateO2d,
  confirmCreateO2d,
} from '@/lib/erp-assistant/actions/fmsCreates';
import { queryFmsPending } from '@/lib/erp-assistant/queries/pendingByStep';
import {
  listTasks,
  summarizeByDoer,
  summarizeBySourceModule,
  summarizeTasks,
  resolveTaskDetails,
} from '@/lib/erp-assistant/queries/pcReport';
import { getFmsTaskDetail } from '@/lib/erp-assistant/queries/taskDetails';
import { listErpPagesForAssistant } from '@/lib/erp-assistant/queries/navPages';
import { queryCrmPipelineDashboard } from '@/lib/erp-assistant/queries/crmPipeline';
import {
  buildCrmFiveForThreeReport,
  buildCrmSalesPerformanceReport,
  inspectCrmSalesPerformanceCell,
  listCrmPipelineOpportunitiesMcp,
  getCrmPipelineCatalogMcp,
  listCrmPipelineActivitiesMcp,
  getCrmPipelineOpportunityMcp,
} from '@/lib/crm-pipeline/mcpDashboard';
import {
  getImsItemDetail,
  listImsItemCatalog,
  queryImsInventory,
  queryImsLiveStockCompare,
  queryImsSummary,
  queryImsUiActions,
  type ImsKind,
} from '@/lib/erp-assistant/queries/ims';
import { IMS_ALIASES } from '@/lib/erp-assistant/imsUiActions';
import {
  queryCollectionLedger,
  queryPayableLedger,
  listNbdRecords,
  listNbdIncoming,
  listCrrRecords,
  listO2dOrders,
  listFmsRecords,
  listExtendedModuleRecords,
  listErpUsers,
  queryClientInterface,
  getErpDashboardSummary,
  queryCosting,
  queryDealerKit,
  queryScrapSales,
  queryProduction,
  listNotifications,
  getFmsDoerAlignment,
} from '@/lib/erp-assistant/queries/erpReads';
import { queryAttendance } from '@/lib/erp-assistant/queries/attendanceSnapshot';
import { computeUserScores } from '@/lib/score/computeUserScores';
import {
  queryChecklists,
  queryDelegations,
  queryHelpdesk,
  queryTodos,
} from '@/lib/erp-assistant/queries/tasks';
import type { FmsModuleId } from '@/lib/erp-assistant/fms/modules';
import { FMS_MODULES } from '@/lib/erp-assistant/fms/modules';
import type { TaskBucket } from '@/lib/pc-dashboard/types';
import type { SalesPerformanceInspectMetric } from '@/lib/crmPipelineSalesPerformanceInspect';

export interface ToolSource {
  module: string;
  path: string;
  count?: number;
}

const started = () => Date.now();

export async function routeMcpTool(
  name: string,
  args: Record<string, unknown>,
  user: SessionUser
): Promise<{ result: unknown; sources?: ToolSource[] }> {
  const t0 = started();

  const finish = (result: unknown, sources?: ToolSource[]) => {
    console.log(`[MCP] ${name} ${Date.now() - t0}ms`);
    return { result, sources };
  };

  const resolvedName = IMS_ALIASES[name] ?? name;

  switch (resolvedName) {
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
    case 'get_helpdesk_ticket':
      return finish(await getHelpdeskTicketDetail(String(args.ticketId || '')));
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
    case 'list_fms_records':
      return finish(
        await listFmsRecords(user, {
          module: String(args.module) as FmsModuleId,
          search: args.search as string | undefined,
          limit: args.limit != null ? Number(args.limit) : undefined,
        })
      );
    case 'list_extended_fms_records':
      return finish(
        await listExtendedModuleRecords(user, {
          module: String(args.module || ''),
          search: args.search as string | undefined,
          limit: args.limit != null ? Number(args.limit) : undefined,
        })
      );
    case 'get_pc_task_summary': {
      const filters = {
        bucket: args.bucket as TaskBucket | undefined,
        doerName: args.doerName as string | undefined,
        sourceModule: args.sourceModule as string | undefined,
      };
      const groupBy = String(args.groupBy || 'none');
      if (groupBy === 'doer') return finish(await summarizeByDoer(filters));
      if (groupBy === 'sourceModule') return finish(await summarizeBySourceModule(filters));
      if (args.includeByDoer) {
        const byDoer = await summarizeByDoer(filters);
        const summary = await summarizeTasks(filters);
        return finish({ ...summary, byDoer: byDoer.rows });
      }
      if (args.includeBySystem) {
        const bySystem = await summarizeBySourceModule(filters);
        const summary = await summarizeTasks(filters);
        return finish({ ...summary, bySystem: bySystem.rows });
      }
      return finish(await summarizeTasks(filters));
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
    case 'get_task_details':
      return finish(
        await resolveTaskDetails(Array.isArray(args.taskRefs) ? (args.taskRefs as string[]) : [])
      );
    case 'get_fms_task_detail':
      return finish(
        await getFmsTaskDetail(
          String(args.module || ''),
          args.recordId as string | number,
          args.step != null ? Number(args.step) : undefined
        )
      );
    case 'list_erp_pages':
      return finish(listErpPagesForAssistant());
    case 'get_erp_dashboard_summary':
      return finish(await getErpDashboardSummary(user));
    case 'query_attendance':
      return finish(await queryAttendance(user, { userId: args.userId as string | undefined }));
    case 'get_score_report': {
      const result = await computeUserScores({
        dateFrom: args.dateFrom as string | undefined,
        dateTo: args.dateTo as string | undefined,
        username: args.username as string | undefined,
        includeItems: Boolean(args.includeItems),
        chartFilterType: (args.chartFilterType as string) || 'week',
      });
      if (args.includeItems) return finish(result);
      return finish(
        {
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
        },
        [{ module: 'Score', path: '/score', count: result.users }]
      );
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
    case 'get_crm_pipeline_dashboard':
      return finish(await queryCrmPipelineDashboard(user, {
        granularity: args.granularity as 'month' | 'quarter' | 'year' | undefined,
        presetMonths: args.presetMonths != null ? Number(args.presetMonths) : undefined,
      }));
    case 'get_crm_pipeline_five_for_three':
      return finish(
        await buildCrmFiveForThreeReport({
          pipelineIds: args.pipelineId as string | undefined,
          yearMonth: args.yearMonth as string | undefined,
          mine: args.mine as string | undefined,
        })
      );
    case 'get_crm_pipeline_sales_performance':
      return finish(
        await buildCrmSalesPerformanceReport({
          pipelineIds: (args.pipelineId as string) || 'all',
          yearMonth: args.yearMonth as string | undefined,
          status: args.status as 'all' | 'open' | 'won' | 'lost' | undefined,
          tag: args.tag as string | undefined,
          mine: args.mine as string | undefined,
          datePreset: args.datePreset as never,
          customFrom: args.customFrom as string | undefined,
          customTo: args.customTo as string | undefined,
          weekKey: args.weekKey as string | undefined,
          salesperson: args.salesperson as string | undefined,
          detailLevel: (args.detailLevel as 'full' | 'compact') || 'full',
        })
      );
    case 'inspect_crm_pipeline_sales_performance_cell':
      return finish(
        await inspectCrmSalesPerformanceCell({
          pipelineIds: (args.pipelineId as string) || 'all',
          yearMonth: args.yearMonth as string | undefined,
          status: args.status as 'all' | 'open' | 'won' | 'lost' | undefined,
          tag: args.tag as string | undefined,
          mine: args.mine as string | undefined,
          datePreset: args.datePreset as never,
          customFrom: args.customFrom as string | undefined,
          customTo: args.customTo as string | undefined,
          metric: args.metric as SalesPerformanceInspectMetric,
          weekKey: String(args.weekKey || ''),
          salesperson: String(args.salesperson || ''),
          isTotal: Boolean(args.isTotal),
        })
      );
    case 'list_crm_pipeline_opportunities':
      return finish(
        await listCrmPipelineOpportunitiesMcp({
          pipelineId: String(args.pipelineId || ''),
          outcome: args.outcome as string | undefined,
          mine: args.mine as string | undefined,
          search: args.search as string | undefined,
          limit: args.limit != null ? Number(args.limit) : undefined,
        })
      );
    case 'get_crm_pipeline_catalog':
      return finish(await getCrmPipelineCatalogMcp());
    case 'list_crm_pipeline_activities':
      return finish(await listCrmPipelineActivitiesMcp(String(args.opportunityId || '')));
    case 'get_crm_pipeline_opportunity':
      return finish(
        await getCrmPipelineOpportunityMcp(
          String(args.pipelineId || ''),
          String(args.opportunityId || '')
        )
      );
    case 'list_crm_pipeline_kits': {
      const catalog = await getCrmPipelineCatalogMcp();
      return finish({ route: '/crm-pipeline', kits: catalog.kits });
    }
    case 'get_ims_ui_actions':
      return finish(queryImsUiActions(args.kind as ImsKind | undefined));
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
        { module: kind === 'rm' ? 'IMS RM' : 'IMS FG', path: result.route, count: result.total },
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
        { module: result.kind === 'rm' ? 'IMS RM' : 'IMS FG', path: result.route },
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
    case 'query_collection_ledger':
      return finish(
        await queryCollectionLedger(user, {
          search: args.search as string | undefined,
          limit: args.limit != null ? Number(args.limit) : undefined,
        })
      );
    case 'query_payable_ledger':
      return finish(
        await queryPayableLedger(user, {
          search: args.search as string | undefined,
          limit: args.limit != null ? Number(args.limit) : undefined,
        })
      );
    case 'list_nbd_records':
      return finish(
        await listNbdRecords(user, {
          search: args.search as string | undefined,
          limit: args.limit != null ? Number(args.limit) : undefined,
        })
      );
    case 'list_nbd_incoming':
      return finish(
        await listNbdIncoming(user, {
          search: args.search as string | undefined,
          limit: args.limit != null ? Number(args.limit) : undefined,
        })
      );
    case 'list_crr_records':
      return finish(
        await listCrrRecords(user, {
          search: args.search as string | undefined,
          limit: args.limit != null ? Number(args.limit) : undefined,
        })
      );
    case 'list_o2d_orders':
      return finish(
        await listO2dOrders(user, {
          search: args.search as string | undefined,
          status: args.status as string | undefined,
          limit: args.limit != null ? Number(args.limit) : undefined,
        })
      );
    case 'list_erp_users':
      return finish(await listErpUsers(user));
    case 'query_client_interface':
      return finish(
        await queryClientInterface(user, {
          tab: args.tab as string | undefined,
          limit: args.limit != null ? Number(args.limit) : undefined,
        })
      );
    case 'query_costing':
      return finish(
        await queryCosting(user, {
          search: args.search as string | undefined,
          limit: args.limit != null ? Number(args.limit) : undefined,
        })
      );
    case 'query_dealer_kit':
      return finish(await queryDealerKit(user));
    case 'query_scrap_sales':
      return finish(await queryScrapSales(user, { limit: args.limit != null ? Number(args.limit) : undefined }));
    case 'query_production':
      return finish(await queryProduction(user, { limit: args.limit != null ? Number(args.limit) : undefined }));
    case 'list_notifications':
      return finish(await listNotifications(user, { limit: args.limit != null ? Number(args.limit) : undefined }));
    case 'get_fms_doer_alignment':
      return finish(await getFmsDoerAlignment(user));
    case 'preview_create_delegation':
      return finish(previewCreateDelegation(user, args.draft as never));
    case 'confirm_create_delegation':
      return finish(await confirmCreateDelegation(user, args.draft as never));
    case 'preview_create_checklist':
      return finish(previewCreateChecklist(user, args.draft as never));
    case 'confirm_create_checklist':
      return finish(await confirmCreateChecklist(user, args.draft as never));
    case 'preview_create_todo':
      return finish(previewCreateTodo(user, args.draft as never));
    case 'confirm_create_todo':
      return finish(await confirmCreateTodo(user, args.draft as never));
    case 'preview_submit_ims_party_details':
      return finish(previewSubmitImsPartyDetails(user, args.draft as never));
    case 'confirm_submit_ims_party_details':
      return finish(await confirmSubmitImsPartyDetails(user, args.draft as never));
    case 'preview_confirm_ims_order':
      return finish(previewConfirmImsOrder(user, args.draft as never));
    case 'confirm_confirm_ims_order':
      return finish(await confirmConfirmImsOrder(user, args.draft as never));
    case 'preview_crm_pipeline_action':
      return finish(
        previewCrmPipelineAction(user, {
          action: args.action as CrmPipelineAction,
          payload: (args.payload as Record<string, unknown>) || {},
        })
      );
    case 'confirm_crm_pipeline_action': {
      const payload = (args.payload as Record<string, unknown>) || {};
      const confirmed =
        Boolean((args as { confirmed?: boolean }).confirmed) || Boolean(payload.confirmed);
      return finish(
        await confirmCrmPipelineAction(user, {
          action: args.action as CrmPipelineAction,
          payload,
          confirmed,
        })
      );
    }
    case 'preview_create_helpdesk':
      return finish(previewCreateHelpdesk(user, (args.draft as Record<string, unknown>) || {}));
    case 'confirm_create_helpdesk':
      return finish(await confirmCreateHelpdesk(user, args.draft as never));
    case 'preview_create_nbd':
      return finish(previewCreateNbd(user, (args.draft as Record<string, unknown>) || {}));
    case 'confirm_create_nbd':
      return finish(await confirmCreateNbd(user, args.draft as never));
    case 'preview_create_nbd_incoming':
      return finish(previewCreateNbdIncoming(user, (args.draft as Record<string, unknown>) || {}));
    case 'confirm_create_nbd_incoming':
      return finish(await confirmCreateNbdIncoming(user, args.draft as never));
    case 'preview_create_crr':
      return finish(previewCreateCrr(user, (args.draft as Record<string, unknown>) || {}));
    case 'confirm_create_crr':
      return finish(await confirmCreateCrr(user, args.draft as never));
    case 'preview_create_fms_record':
      return finish(previewCreateFmsRecord(user, args.draft as never));
    case 'confirm_create_fms_record':
      return finish(await confirmCreateFmsRecord(user, args.draft as never));
    case 'preview_create_o2d':
      return finish(previewCreateO2d(user, (args.draft as Record<string, unknown>) || {}));
    case 'confirm_create_o2d':
      return finish(await confirmCreateO2d(user, args.draft as never));
    default:
      return finish({ error: `Unknown tool: ${name}` });
  }
}