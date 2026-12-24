import { createTodo } from '@/lib/sheets';
import type { SessionUser } from '../auth';
import { roleAllowed } from '../auth';

const ALLOWED = ['Admin', 'Manager', 'Employee'];

export interface TodoDraft {
  task: string;
  assignedTo?: string;
  dueDate?: string;
  isImportant?: boolean;
  confirmed?: boolean;
}

function normalizeDraft(draft: TodoDraft) {
  return {
    task: String(draft.task || '').trim(),
    assignedTo: draft.assignedTo ? String(draft.assignedTo).trim() : '',
    dueDate: draft.dueDate ? String(draft.dueDate) : '',
    isImportant: Boolean(draft.isImportant),
  };
}

export function previewCreateTodo(user: SessionUser, draft: TodoDraft) {
  if (!roleAllowed(user.role_name || '', ALLOWED)) {
    return { error: 'You do not have permission to create todos.' };
  }
  const d = normalizeDraft(draft);
  if (!d.task) return { error: 'task is required.' };
  return {
    summary: `Create todo "${d.task}"${d.assignedTo ? ` for ${d.assignedTo}` : ''}.`,
    draft: d,
    route: '/todo',
  };
}

export async function confirmCreateTodo(user: SessionUser, draft: TodoDraft) {
  if (!draft.confirmed) {
    return { error: 'Set confirmed: true after user approves the preview.' };
  }
  const preview = previewCreateTodo(user, draft);
  if ('error' in preview) return preview;
  const d = preview.draft as ReturnType<typeof normalizeDraft>;

  const created = await createTodo({
    title: d.task,
    task: d.task,
    assigned_to: d.assignedTo || user.username,
    doer_name: d.assignedTo || user.username,
    due_date: d.dueDate,
    is_important: d.isImportant,
    status: 'pending',
    created_by: user.username,
  });

  return {
    id: created?.id,
    route: '/todo',
    taskRef: created?.id ? `todo:${created.id}` : undefined,
  };
}