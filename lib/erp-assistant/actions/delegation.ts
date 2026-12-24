import { createDelegation } from '@/lib/sheets';
import { formatToSheetDate, parseDateString } from '@/lib/dateUtils';
import type { SessionUser } from '../auth';
import { roleAllowed } from '../auth';

const ALLOWED = ['Admin', 'Manager'];

export interface DelegationDraft {
  delegationName: string;
  description?: string;
  assignedTo: string;
  doerName?: string;
  department?: string;
  priority?: string;
  dueDate?: string;
  confirmed?: boolean;
}

function normalizeDraft(draft: DelegationDraft) {
  return {
    delegationName: String(draft.delegationName || '').trim(),
    description: String(draft.description || '').trim(),
    assignedTo: String(draft.assignedTo || '').trim(),
    doerName: draft.doerName ? String(draft.doerName).trim() : '',
    department: draft.department ? String(draft.department) : '',
    priority: draft.priority ? String(draft.priority) : 'medium',
    dueDate: draft.dueDate ? String(draft.dueDate) : '',
  };
}

function statusFromDue(dueDate: string): string {
  if (!dueDate) return 'pending';
  const due = parseDateString(dueDate);
  if (!due) return 'pending';
  const now = new Date();
  if (due < now) return 'overdue';
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  if (dueDay.getTime() === today.getTime()) return 'pending';
  return 'planned';
}

export function previewCreateDelegation(user: SessionUser, draft: DelegationDraft) {
  if (!roleAllowed(user.role_name || '', ALLOWED)) {
    return { error: 'Only Admin or Manager can create delegations.' };
  }
  const d = normalizeDraft(draft);
  if (!d.delegationName || !d.assignedTo) {
    return { error: 'delegationName and assignedTo are required.' };
  }
  const warnings: string[] = [];
  if (!d.doerName) warnings.push('No doerName set; task will use assignedTo only.');
  return {
    summary: `Create delegation "${d.delegationName}" for ${d.doerName || d.assignedTo}, due ${d.dueDate || 'unset'}.`,
    draft: d,
    warnings: warnings.length ? warnings : undefined,
    route: '/delegation',
  };
}

export async function confirmCreateDelegation(user: SessionUser, draft: DelegationDraft) {
  if (!draft.confirmed) {
    return { error: 'Set confirmed: true after user approves the preview.' };
  }
  const preview = previewCreateDelegation(user, draft);
  if ('error' in preview) return preview;

  const d = preview.draft as ReturnType<typeof normalizeDraft>;
  let dueForSheet = d.dueDate;
  if (d.dueDate) {
    const parsed = parseDateString(d.dueDate);
    if (parsed) dueForSheet = formatToSheetDate(parsed);
  }

  const created = await createDelegation({
    delegation_name: d.delegationName,
    description: d.description,
    assigned_to: d.assignedTo,
    doer_name: d.doerName || d.assignedTo,
    department: d.department,
    priority: d.priority,
    due_date: dueForSheet,
    status: statusFromDue(d.dueDate),
    created_by: user.username,
  });

  return {
    id: created?.id,
    route: '/delegation',
    taskRef: created?.id ? `delegation:${created.id}` : undefined,
  };
}