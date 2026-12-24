import { parseDateString, parseSheetDate } from '@/lib/dateUtils';
import {
  getChecklists,
  getClientComplainConfig,
  getClientComplainData,
  getCRMData,
  getCRMStepConfig,
  getDealerKitDealers,
  getDealerKitMonthlyFrequency,
  getDealerKitTracking,
  getDelegations,
  getExportFMSConfig,
  getExportFMSData,
  getFactoryRequirementConfig,
  getFactoryRequirements,
  getFMSProductSearchConfig,
  getFMSProductSearchData,
  getIgstRefundConfig,
  getIgstRefundData,
  getJobWorkConfig,
  getJobWorkData,
  getO2DOrders,
  getO2DStepConfig,
  getPurchaseFMSConfig,
  getPurchaseFMSOrders,
  getRMDefectsConfig,
  getRMDefectsData,
  getTodos,
} from '@/lib/sheets';
import { appendFmsTasksFromLoads } from './parseFmsTasks';
import {
  fetchCollectionDoer,
  fetchCollectionLedgerRows,
  fetchPayableDoer,
  fetchPayableLedgerRows,
} from './ledgerData';
import type { UnifiedTask } from './types';

export type { UnifiedTask, TaskBucket, UnifiedTaskStatus } from './types';
export { unifiedTaskToRef, parseTaskRef, MAX_TASK_REFS_PER_CALL } from './taskRef';
export { taskMatchesBucket, isTodayDate, isBeforeToday, isTodayOrFuture } from './buckets';

function appendCollectionPayable(
  target: UnifiedTask[],
  moduleName: string,
  ledgerRows: Record<string, unknown>[],
  doerName: string,
  typeStr: string,
  moduleKey: string
): void {
  for (const item of ledgerRows) {
    const pendingAmount = parseFloat(String(item.PendingAmount || '0'));
    if (pendingAmount <= 0) continue;

    let history: Record<string, unknown>[] = [];
    const followUp = item['Follow Up'];
    try {
      if (typeof followUp === 'string') {
        const parsed = JSON.parse(followUp);
        history = Array.isArray(parsed) ? parsed : [parsed];
      } else if (Array.isArray(followUp)) {
        history = followUp as Record<string, unknown>[];
      } else if (followUp) {
        history = [{ remark: followUp, timestamp: 'Legacy' }];
      }
    } catch {
      history = followUp ? [{ remark: followUp, timestamp: 'Legacy' }] : [];
    }

    const sortedHistory = [...history].sort((a, b) => {
      const tA = a.timestamp === 'Legacy' ? 0 : new Date(String(a.timestamp)).getTime();
      const tB = b.timestamp === 'Legacy' ? 0 : new Date(String(b.timestamp)).getTime();
      return tB - tA;
    });

    const latestWithDate = sortedHistory.find((h) => h.next_followup);
    const effectiveDateStr = latestWithDate?.next_followup || item['1 Day Before Due Date'];
    if (!effectiveDateStr) continue;

    const dueDate = parseSheetDate(String(effectiveDateStr));
    target.push({
      id: `${typeStr}-${item.Id || Math.random().toString(36).substring(2, 10)}`,
      title: `${item.Name || item.party_name || 'Item'} - ₹${pendingAmount.toLocaleString()}`,
      sourceModule: moduleName,
      status: 'Pending',
      dueDate: dueDate ? new Date(dueDate) : null,
      updatedDate: null,
      doerName: doerName || 'Unassigned',
      rawTaskData: {
        ...item,
        type: typeStr,
        module: moduleKey,
        recordId: item.Id,
        step_name: `Pending Amount: ₹${pendingAmount.toLocaleString()}`,
        party_name: item.Name,
        planned_date: effectiveDateStr,
        actual_date: null,
        step_number: 1,
      },
    });
  }
}

async function appendDealerKitFromSheets(target: UnifiedTask[]): Promise<void> {
  const [dealersRaw, plansRaw, trackingRaw] = await Promise.all([
    getDealerKitDealers(),
    getDealerKitMonthlyFrequency(),
    getDealerKitTracking(),
  ]);

  const dkDealers = Array.isArray(dealersRaw) ? dealersRaw : (dealersRaw as { data?: unknown })?.data;
  const dkPlans = Array.isArray(plansRaw) ? plansRaw : (plansRaw as { data?: unknown })?.data;
  const dkTracking = Array.isArray(trackingRaw)
    ? trackingRaw
    : (trackingRaw as { tracking?: unknown })?.tracking;

  const dealers = Array.isArray(dkDealers) ? (dkDealers as Record<string, unknown>[]) : [];
  const plans = Array.isArray(dkPlans) ? (dkPlans as Record<string, unknown>[]) : [];
  const tracking = Array.isArray(dkTracking) ? (dkTracking as Record<string, unknown>[]) : [];

  plans.forEach((plan) => {
    const planCat = String(plan.category || '').trim().toLowerCase();
    const dueDate = plan.dueDate ? parseDateString(String(plan.dueDate)) || new Date(String(plan.dueDate)) : null;
    const dueValid = dueDate && !Number.isNaN(dueDate.getTime()) ? dueDate : null;

    dealers.forEach((dealer) => {
      const dealerCat = String(dealer.category || '').trim().toLowerCase();
      if (planCat !== dealerCat) return;

      const track = tracking.find(
        (t) =>
          String(t.dealerId) === String(dealer.dealerId) &&
          String(t.contentId) === String(plan.contentId)
      );
      const isDone = String(track?.status || '').toLowerCase() === 'done';
      const firm = dealer.firmName || dealer.contactPerson || dealer.dealerId || 'Dealer';
      const contentLabel = [plan.contentType, plan.medium].filter(Boolean).join(' · ') || 'Content';

      target.push({
        id: `dealerkit-${dealer.dealerId}-${plan.contentId}`,
        title: `${firm} — ${contentLabel}`,
        sourceModule: 'Dealer Kit',
        status: isDone ? 'Completed' : 'Pending',
        dueDate: dueValid,
        updatedDate: null,
        doerName: String(dealer.relationshipOwner || track?.doneBy || 'Unassigned'),
        rawTaskData: {
          type: 'dealerkit',
          module: 'dealer_kit',
          dealerId: dealer.dealerId,
          contentId: plan.contentId,
          dealerName: firm,
          contentName: plan.contentType || '',
          medium: plan.medium || '',
          category: dealer.category || plan.category || '',
          month: dueValid ? dueValid.toLocaleString('en-US', { month: 'long' }) : plan.month || '',
          status: isDone ? 'Completed' : 'Pending',
          due_date: plan.dueDate || '',
          planned_date: plan.dueDate || '',
          actual_date: isDone ? plan.dueDate || null : null,
          step_name: contentLabel,
          step_number: 1,
          party_name: firm,
          link: track?.link || plan.fileLink || '',
          remarks: plan.remarks || '',
        },
      });
    });
  });
}

/** Admin-wide unified task list (same sources as PC Dashboard). */
export async function loadUnifiedTasksForPcReport(): Promise<UnifiedTask[]> {
  const allTasks: UnifiedTask[] = [];

  const [
    delegations,
    checklists,
    todos,
    o2dData,
    o2dConfig,
    crmData,
    crmConfig,
    complainData,
    complainConfig,
    purchaseData,
    purchaseConfig,
    factoryData,
    factoryConfig,
    jobWorkData,
    jobWorkConfig,
    rmData,
    rmConfig,
    productSearchData,
    productSearchConfig,
    exportData,
    exportConfig,
    igstData,
    igstConfig,
    collectionRows,
    collectionDoer,
    payableRows,
    payableDoer,
  ] = await Promise.all([
    getDelegations(0, 'admin'),
    getChecklists(),
    getTodos(),
    getO2DOrders(),
    getO2DStepConfig(),
    getCRMData(),
    getCRMStepConfig(),
    getClientComplainData(),
    getClientComplainConfig(),
    getPurchaseFMSOrders(),
    getPurchaseFMSConfig(),
    getFactoryRequirements(),
    getFactoryRequirementConfig(),
    getJobWorkData(),
    getJobWorkConfig(),
    getRMDefectsData(),
    getRMDefectsConfig(),
    getFMSProductSearchData(),
    getFMSProductSearchConfig(),
    getExportFMSData(),
    getExportFMSConfig(),
    getIgstRefundData(),
    getIgstRefundConfig(),
    fetchCollectionLedgerRows(),
    fetchCollectionDoer(),
    fetchPayableLedgerRows(),
    fetchPayableDoer(),
  ]);

  if (Array.isArray(delegations)) {
    const delList = delegations;
    delList.forEach((d: Record<string, unknown>) => {
      allTasks.push({
        id: `del-${d.id}`,
        title: String(d.delegation_name || d.description || 'Delegation Task'),
        sourceModule: 'Delegation',
        status: String(d.status || '').toLowerCase() === 'completed' ? 'Completed' : 'Pending',
        dueDate: parseDateString(d.due_date as string),
        updatedDate: parseDateString(d.updated_at as string),
        doerName: String(d.doer_name || d.assigned_to || 'Unassigned'),
        rawTaskData: { ...d, type: 'delegation' },
      });
    });
  }

  if (Array.isArray(checklists)) {
    const chkList = checklists;
    chkList.forEach((c: Record<string, unknown>) => {
      allTasks.push({
        id: `chk-${c.id}`,
        title: String(c.question || 'Checklist Task'),
        sourceModule: 'Checklist',
        status: String(c.status || '').toLowerCase() === 'completed' ? 'Completed' : 'Pending',
        dueDate: parseDateString(c.due_date as string),
        updatedDate: parseDateString(c.updated_at as string),
        doerName: String(c.doer_name || c.assignee || 'Unassigned'),
        rawTaskData: { ...c, type: 'checklist' },
      });
    });
  }

  if (Array.isArray(todos)) {
    const todoList = todos;
    todoList.forEach((t: Record<string, unknown>) => {
      allTasks.push({
        id: `todo-${t.id}`,
        title: String(t.task || 'Todo Task'),
        sourceModule: 'Todo',
        status: String(t.status || '').toLowerCase() === 'completed' ? 'Completed' : 'Pending',
        dueDate: parseDateString(t.due_date as string),
        updatedDate: parseDateString(t.updated_at as string),
        doerName: String(t.doer_name || t.assigned_to || 'Unassigned'),
        rawTaskData: { ...t, type: 'todo' },
      });
    });
  }

  const fmsLoads: [string, string, string, number, unknown, unknown][] = [
    ['O2D', 'o2d', 'o2d', 8, o2dData, o2dConfig],
    ['CRM', 'crm', 'crm', 11, crmData, crmConfig],
    ['Client Complain', 'complain', 'client_complain', 11, complainData, complainConfig],
    ['Purchase FMS', 'purchase', 'purchase_fms', 11, purchaseData, purchaseConfig],
    ['Factory Req.', 'factory', 'factory_requirements', 11, factoryData, factoryConfig],
    ['Job Work', 'jobwork', 'job_work', 11, jobWorkData, jobWorkConfig],
    ['RM Defects', 'rmdefect', 'rm_defects', 11, rmData, rmConfig],
    ['New Product Search', 'productsearch', 'fms_product_search', 11, productSearchData, productSearchConfig],
    ['Export FMS', 'exportfms', 'export_fms', 11, exportData, exportConfig],
    ['IGST Refund', 'igstrefund', 'igst_refund', 11, igstData, igstConfig],
  ];

  for (const [moduleName, typeStr, moduleKey, maxSteps, data, config] of fmsLoads) {
    appendFmsTasksFromLoads(allTasks, moduleName, typeStr, moduleKey, data, config, maxSteps);
  }

  appendCollectionPayable(allTasks, 'Collection', collectionRows, collectionDoer, 'collection', 'collection');
  appendCollectionPayable(allTasks, 'Payable', payableRows, payableDoer, 'payable', 'payable');

  await appendDealerKitFromSheets(allTasks);

  return allTasks;
}

/** Serialize for JSON API (client PC Dashboard). */
export function serializeUnifiedTasks(tasks: UnifiedTask[]): Record<string, unknown>[] {
  return tasks.map((t) => ({
    ...t,
    dueDate: t.dueDate ? t.dueDate.toISOString() : null,
    updatedDate: t.updatedDate ? t.updatedDate.toISOString() : null,
  }));
}

export function hydrateUnifiedTasks(rows: Record<string, unknown>[]): UnifiedTask[] {
  return rows.map((t) => ({
    id: String(t.id),
    title: String(t.title),
    sourceModule: String(t.sourceModule),
    status: t.status as UnifiedTask['status'],
    dueDate: t.dueDate ? new Date(String(t.dueDate)) : null,
    updatedDate: t.updatedDate ? new Date(String(t.updatedDate)) : null,
    doerName: String(t.doerName),
    rawTaskData: (t.rawTaskData as Record<string, unknown>) || {},
  }));
}