import {
  loadUnifiedTasksForPcReport,
  taskMatchesBucket,
  unifiedTaskToRef,
  type TaskBucket,
  type UnifiedTask,
} from '@/lib/pc-dashboard/unifiedTasks';
import { resolveTaskDetails } from './taskDetails';

export interface PcReportFilters {
  bucket?: TaskBucket;
  doerName?: string;
  sourceModule?: string;
  detailLevel?: 'compact' | 'full';
  limit?: number;
}

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 100;

function applyFilters(tasks: UnifiedTask[], filters: PcReportFilters): UnifiedTask[] {
  const bucket = filters.bucket ?? 'all';
  let filtered = tasks.filter((t) => taskMatchesBucket(t, bucket));

  if (filters.doerName) {
    const needle = filters.doerName.trim().toLowerCase();
    filtered = filtered.filter((t) => t.doerName.toLowerCase().includes(needle));
  }
  if (filters.sourceModule) {
    const mod = filters.sourceModule.trim().toLowerCase();
    filtered = filtered.filter((t) => t.sourceModule.toLowerCase() === mod);
  }
  return filtered;
}

function compactRow(task: UnifiedTask) {
  return {
    taskRef: unifiedTaskToRef(task),
    id: task.id,
    title: task.title,
    doerName: task.doerName,
    dueDate: task.dueDate ? task.dueDate.toISOString().slice(0, 10) : null,
    status: task.status,
    sourceModule: task.sourceModule,
  };
}

export async function summarizeTasks(filters: PcReportFilters = {}) {
  const tasks = await loadUnifiedTasksForPcReport();
  const filtered = applyFilters(tasks, filters);
  const today = filtered.filter((t) => taskMatchesBucket(t, 'today')).length;
  const overdue = filtered.filter((t) => taskMatchesBucket(t, 'overdue')).length;
  const pending = filtered.filter((t) => taskMatchesBucket(t, 'pending')).length;
  return {
    route: '/pc-dashboard',
    bucket: filters.bucket ?? 'all',
    total: filtered.length,
    counts: { today, overdue, pending },
  };
}

export async function summarizeByDoer(filters: PcReportFilters = {}) {
  const tasks = await loadUnifiedTasksForPcReport();
  const base = applyFilters(tasks, { ...filters, bucket: 'all' });
  const buckets = ['today', 'overdue', 'pending'] as const;
  const byDoer = new Map<string, { doerName: string; today: number; overdue: number; pending: number; total: number }>();

  for (const task of base) {
    const name = task.doerName || 'Unassigned';
    if (!byDoer.has(name)) {
      byDoer.set(name, { doerName: name, today: 0, overdue: 0, pending: 0, total: 0 });
    }
    const row = byDoer.get(name)!;
    for (const b of buckets) {
      if (taskMatchesBucket(task, b)) {
        row[b] += 1;
        row.total += 1;
      }
    }
  }

  if (filters.bucket && filters.bucket !== 'all') {
    const b = filters.bucket as 'today' | 'overdue' | 'pending';
    return {
      route: '/pc-dashboard',
      groupBy: 'doer',
      bucket: b,
      rows: [...byDoer.values()]
        .map((r) => ({
          doerName: r.doerName,
          count: r[b],
        }))
        .filter((r) => r.count > 0)
        .sort((a, b) => b.count - a.count),
    };
  }

  return {
    route: '/pc-dashboard',
    groupBy: 'doer',
    rows: [...byDoer.values()].sort((a, b) => b.total - a.total),
  };
}

export async function summarizeBySourceModule(filters: PcReportFilters = {}) {
  const tasks = await loadUnifiedTasksForPcReport();
  const base = applyFilters(tasks, { ...filters, bucket: 'all' });
  const buckets = ['today', 'overdue', 'pending'] as const;
  const byMod = new Map<string, { sourceModule: string; today: number; overdue: number; pending: number; total: number }>();

  for (const task of base) {
    const mod = task.sourceModule;
    if (!byMod.has(mod)) {
      byMod.set(mod, { sourceModule: mod, today: 0, overdue: 0, pending: 0, total: 0 });
    }
    const row = byMod.get(mod)!;
    for (const b of buckets) {
      if (taskMatchesBucket(task, b)) {
        row[b] += 1;
        row.total += 1;
      }
    }
  }

  if (filters.bucket && filters.bucket !== 'all') {
    const b = filters.bucket as 'today' | 'overdue' | 'pending';
    return {
      route: '/pc-dashboard',
      groupBy: 'sourceModule',
      bucket: b,
      rows: [...byMod.values()]
        .map((r) => ({
          sourceModule: r.sourceModule,
          count: r[b],
        }))
        .filter((r) => r.count > 0)
        .sort((a, b) => b.count - a.count),
    };
  }

  return {
    route: '/pc-dashboard',
    groupBy: 'sourceModule',
    rows: [...byMod.values()].sort((a, b) => b.total - a.total),
  };
}

export async function listTasks(filters: PcReportFilters = {}) {
  const tasks = await loadUnifiedTasksForPcReport();
  const filtered = applyFilters(tasks, filters);
  const limit = Math.min(filters.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
  const slice = filtered.slice(0, limit);

  if (filters.detailLevel === 'full') {
    const refs = slice.map(unifiedTaskToRef);
    const details = await resolveTaskDetails(refs);
    return {
      route: '/pc-dashboard',
      total: filtered.length,
      returned: slice.length,
      items: details.items,
    };
  }

  return {
    route: '/pc-dashboard',
    total: filtered.length,
    returned: slice.length,
    items: slice.map(compactRow),
  };
}

export { resolveTaskDetails };