import type { UnifiedTask } from './types';

export function unifiedTaskToRef(task: UnifiedTask): string {
  const raw = task.rawTaskData || {};
  const type = String(raw.type || '').toLowerCase();

  if (type === 'delegation' || task.id.startsWith('del-')) {
    const id = raw.id ?? task.id.replace(/^del-/, '');
    return `delegation:${id}`;
  }
  if (type === 'checklist' || task.id.startsWith('chk-')) {
    const id = raw.id ?? task.id.replace(/^chk-/, '');
    return `checklist:${id}`;
  }
  if (type === 'todo' || task.id.startsWith('todo-')) {
    const id = raw.id ?? task.id.replace(/^todo-/, '');
    return `todo:${id}`;
  }
  if (raw.module && raw.recordId != null) {
    const step = raw.step_number ?? raw.currentStep;
    return `fms:${raw.module}:${raw.recordId}:step:${step}`;
  }
  const fmsMatch = /^fms:([^:]+):([^:]+):step:(\d+)$/.exec(task.id);
  if (fmsMatch) {
    return `fms:${fmsMatch[1]}:${fmsMatch[2]}:step:${fmsMatch[3]}`;
  }

  return `pc:${task.id}`;
}

export function parseTaskRef(ref: string): {
  kind: 'delegation' | 'checklist' | 'todo' | 'fms' | 'pc' | 'unknown';
  id?: string | number;
  module?: string;
  recordId?: string | number;
  step?: number;
} {
  const d = /^delegation:(.+)$/.exec(ref);
  if (d) return { kind: 'delegation', id: d[1] };

  const c = /^checklist:(.+)$/.exec(ref);
  if (c) return { kind: 'checklist', id: c[1] };

  const t = /^todo:(.+)$/.exec(ref);
  if (t) return { kind: 'todo', id: t[1] };

  const f = /^fms:([^:]+):([^:]+):step:(\d+)$/.exec(ref);
  if (f) {
    return {
      kind: 'fms',
      module: f[1],
      recordId: f[2],
      step: Number(f[3]),
    };
  }

  const p = /^pc:(.+)$/.exec(ref);
  if (p) return { kind: 'pc', id: p[1] };

  return { kind: 'unknown' };
}

export const MAX_TASK_REFS_PER_CALL = 25;