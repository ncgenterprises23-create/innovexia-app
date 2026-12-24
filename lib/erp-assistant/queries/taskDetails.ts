import { parseTaskRef, MAX_TASK_REFS_PER_CALL } from '@/lib/pc-dashboard/taskRef';
import { FMS_MODULES, type FmsModuleId } from '../fms/modules';
import { getCurrentStep } from '../fms/steps';
import {
  getChecklists,
  getClientComplainConfig,
  getClientComplainData,
  getDelegations,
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
import { fetchCollectionLedgerRows, fetchPayableLedgerRows } from '@/lib/pc-dashboard/ledgerData';
import { getDealerKitDealers, getDealerKitMonthlyFrequency, getDealerKitTracking } from '@/lib/sheets';

type FmsExtraLoader = {
  maxStep: number;
  stepStrategy: 'sequential' | 'firstGap' | 'sequentialWithSkip';
  getData: () => Promise<Record<string, unknown>[]>;
  getStepConfig: () => Promise<{ step: number; stepName?: string; doerName?: string }[]>;
};

async function normalizeRows(loader: () => Promise<unknown>): Promise<Record<string, unknown>[]> {
  const result = await loader();
  if (Array.isArray(result)) return result as Record<string, unknown>[];
  if (result && typeof result === 'object' && 'data' in result) {
    const data = (result as { data?: unknown }).data;
    return Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
  }
  return [];
}

const EXTRA_FMS: Record<string, FmsExtraLoader> = {
  o2d: {
    maxStep: 8,
    stepStrategy: 'sequential',
    getData: () => normalizeRows(() => getO2DOrders()),
    getStepConfig: async () => (await getO2DStepConfig()) as { step: number; stepName?: string; doerName?: string }[],
  },
  client_complain: {
    maxStep: 11,
    stepStrategy: 'sequential',
    getData: () => normalizeRows(() => getClientComplainData()),
    getStepConfig: async () => (await getClientComplainConfig()) as { step: number; stepName?: string; doerName?: string }[],
  },
  rm_defects: {
    maxStep: 11,
    stepStrategy: 'sequential',
    getData: () => normalizeRows(() => getRMDefectsData()),
    getStepConfig: async () => (await getRMDefectsConfig()) as { step: number; stepName?: string; doerName?: string }[],
  },
  igst_refund: {
    maxStep: 11,
    stepStrategy: 'sequential',
    getData: () => normalizeRows(() => getIgstRefundData()),
    getStepConfig: async () => (await getIgstRefundConfig()) as { step: number; stepName?: string; doerName?: string }[],
  },
};

function findRowById(rows: Record<string, unknown>[], id: string | number): Record<string, unknown> | null {
  const target = String(id);
  for (const row of rows) {
    const rid = row.id ?? row.Id ?? row.ID;
    if (rid != null && String(rid) === target) return row;
    if (Array.isArray(row.items)) {
      for (const item of row.items as Record<string, unknown>[]) {
        const iid = item.id ?? item.Id ?? item.ID;
        if (iid != null && String(iid) === target) return item;
      }
    }
  }
  return null;
}

async function fmsDetail(moduleKey: string, recordId: string | number, step?: number) {
  let loader: FmsExtraLoader | null = EXTRA_FMS[moduleKey] ?? null;
  let mod = FMS_MODULES[moduleKey as FmsModuleId];

  if (mod) {
    const rows = await mod.getData();
    const item = findRowById(rows, recordId);
    if (!item) return { error: 'Record not found', module: moduleKey, recordId };
    const config = await mod.getStepConfig();
    const currentStep = step ?? getCurrentStep(item, mod.maxStep, mod.stepStrategy);
    const stepCfg = config.find((c) => c.step === currentStep);
    return {
      kind: 'fms',
      taskRef: `fms:${moduleKey}:${recordId}:step:${currentStep}`,
      module: moduleKey,
      recordId,
      currentStep,
      currentStepName: stepCfg?.stepName || `Step ${currentStep}`,
      plannedDate: item[`Planned_${currentStep}`] ?? null,
      actualDate: item[`Actual_${currentStep}`] ?? null,
      doerName: (stepCfg as { doerName?: string })?.doerName,
      row: item,
    };
  }

  if (loader) {
    const rows = await loader.getData();
    const item = findRowById(rows, recordId);
    if (!item) return { error: 'Record not found', module: moduleKey, recordId };
    const config = await loader.getStepConfig();
    const currentStep = step ?? getCurrentStep(item, loader.maxStep, loader.stepStrategy);
    const stepCfg = config.find((c) => c.step === currentStep);
    return {
      kind: 'fms',
      taskRef: `fms:${moduleKey}:${recordId}:step:${currentStep}`,
      module: moduleKey,
      recordId,
      currentStep,
      currentStepName: stepCfg?.stepName || `Step ${currentStep}`,
      plannedDate: item[`Planned_${currentStep}`] ?? null,
      actualDate: item[`Actual_${currentStep}`] ?? null,
      doerName: stepCfg?.doerName,
      row: item,
    };
  }

  if (moduleKey === 'collection' || moduleKey === 'payable') {
    const rows =
      moduleKey === 'collection' ? await fetchCollectionLedgerRows() : await fetchPayableLedgerRows();
    const item = rows.find((r) => String(r.Id) === String(recordId));
    if (!item) return { error: 'Record not found', module: moduleKey, recordId };
    return { kind: moduleKey, taskRef: `${moduleKey}:${recordId}`, row: item };
  }

  return { error: `Unknown FMS module: ${moduleKey}` };
}

export async function getFmsTaskDetail(module: string, recordId: string | number, step?: number) {
  return fmsDetail(module, recordId, step);
}

export async function resolveTaskDetails(taskRefs: string[]) {
  if (!taskRefs.length) {
    return { error: 'taskRefs required' };
  }
  if (taskRefs.length > MAX_TASK_REFS_PER_CALL) {
    return { error: `Maximum ${MAX_TASK_REFS_PER_CALL} taskRefs per call` };
  }

  const [delegations, checklists, todos] = await Promise.all([
    getDelegations(0, 'admin'),
    getChecklists(),
    getTodos(),
  ]);

  const items: Record<string, unknown>[] = [];

  for (const ref of taskRefs) {
    const parsed = parseTaskRef(ref);
    if (parsed.kind === 'delegation') {
      const row = (delegations as Record<string, unknown>[]).find(
        (d) => String(d.id) === String(parsed.id)
      );
      items.push(
        row
          ? { kind: 'delegation', taskRef: ref, ...row }
          : { kind: 'delegation', taskRef: ref, error: 'Not found' }
      );
      continue;
    }
    if (parsed.kind === 'checklist') {
      const row = (checklists as Record<string, unknown>[]).find(
        (c) => String(c.id) === String(parsed.id)
      );
      items.push(
        row
          ? { kind: 'checklist', taskRef: ref, ...row }
          : { kind: 'checklist', taskRef: ref, error: 'Not found' }
      );
      continue;
    }
    if (parsed.kind === 'todo') {
      const row = (todos as Record<string, unknown>[]).find((t) => String(t.id) === String(parsed.id));
      items.push(
        row ? { kind: 'todo', taskRef: ref, ...row } : { kind: 'todo', taskRef: ref, error: 'Not found' }
      );
      continue;
    }
    if (parsed.kind === 'fms' && parsed.module != null && parsed.recordId != null) {
      items.push(await fmsDetail(parsed.module, parsed.recordId, parsed.step));
      continue;
    }
    if (parsed.kind === 'pc') {
      const id = String(parsed.id || '');
      if (id.startsWith('dealerkit-')) {
        const rest = id.replace(/^dealerkit-/, '');
        const splitAt = rest.lastIndexOf('-');
        const dealerId = splitAt >= 0 ? rest.slice(0, splitAt) : rest;
        const contentId = splitAt >= 0 ? rest.slice(splitAt + 1) : '';
        const [dealers, plans, tracking] = await Promise.all([
          getDealerKitDealers(),
          getDealerKitMonthlyFrequency(),
          getDealerKitTracking(),
        ]);
        const dealer = (Array.isArray(dealers) ? dealers : []).find(
          (d: Record<string, unknown>) => String(d.dealerId) === dealerId
        );
        const plan = (Array.isArray(plans) ? plans : []).find(
          (p: Record<string, unknown>) => String(p.contentId) === contentId
        );
        const track = (Array.isArray(tracking) ? tracking : []).find(
          (t: Record<string, unknown>) =>
            String(t.dealerId) === dealerId && String(t.contentId) === contentId
        );
        items.push({ kind: 'dealer_kit', taskRef: ref, dealer, plan, tracking: track });
        continue;
      }
    }
    items.push({ taskRef: ref, error: 'Unsupported or unknown taskRef' });
  }

  return { items };
}