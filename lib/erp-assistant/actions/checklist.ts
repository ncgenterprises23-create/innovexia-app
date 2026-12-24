import { createChecklist } from '@/lib/sheets';
import { formatToSheetDate, parseDateString } from '@/lib/dateUtils';
import type { SessionUser } from '../auth';
import { roleAllowed } from '../auth';

const ALLOWED = ['Admin', 'Manager'];

export interface ChecklistDraft {
  question: string;
  assignee: string;
  doerName?: string;
  department?: string;
  frequency: string;
  dueDate: string;
  priority?: string;
  confirmed?: boolean;
}

function normalizeDraft(draft: ChecklistDraft) {
  return {
    question: String(draft.question || '').trim(),
    assignee: String(draft.assignee || '').trim(),
    doerName: draft.doerName ? String(draft.doerName).trim() : '',
    department: draft.department ? String(draft.department) : '',
    frequency: String(draft.frequency || 'once').trim(),
    dueDate: String(draft.dueDate || '').trim(),
    priority: draft.priority ? String(draft.priority) : 'medium',
  };
}

export function previewCreateChecklist(user: SessionUser, draft: ChecklistDraft) {
  if (!roleAllowed(user.role_name || '', ALLOWED)) {
    return { error: 'Only Admin or Manager can create checklists.' };
  }
  const d = normalizeDraft(draft);
  if (!d.question || !d.assignee || !d.frequency || !d.dueDate) {
    return { error: 'question, assignee, frequency, and dueDate are required.' };
  }
  return {
    summary: `Create ${d.frequency} checklist "${d.question}" for ${d.doerName || d.assignee}, due ${d.dueDate}.`,
    draft: d,
    route: '/checklist',
  };
}

export async function confirmCreateChecklist(user: SessionUser, draft: ChecklistDraft) {
  if (!draft.confirmed) {
    return { error: 'Set confirmed: true after user approves the preview.' };
  }
  const preview = previewCreateChecklist(user, draft);
  if ('error' in preview) return preview;
  const d = preview.draft as ReturnType<typeof normalizeDraft>;
  const parsed = parseDateString(d.dueDate) || new Date(d.dueDate);
  if (Number.isNaN(parsed.getTime())) {
    return { error: 'Invalid dueDate' };
  }

  const created = await createChecklist({
    question: d.question,
    assignee: d.assignee,
    doer_name: d.doerName || d.assignee,
    department: d.department,
    frequency: d.frequency,
    due_date: formatToSheetDate(parsed),
    priority: d.priority,
    status: 'pending',
    created_by: user.username,
  });

  return {
    id: created?.id,
    route: '/checklist',
    taskRef: created?.id ? `checklist:${created.id}` : undefined,
  };
}