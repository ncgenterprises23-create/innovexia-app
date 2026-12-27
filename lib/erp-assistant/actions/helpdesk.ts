import { createHelpdeskTicket } from '@/lib/sheets';
import { getHelpdeskTickets } from '@/lib/sheets';
import type { SessionUser } from '../auth';

export function previewCreateHelpdesk(user: SessionUser, draft: Record<string, unknown>) {
  const subject = String(draft.subject || '').trim();
  if (!subject) return { error: 'subject is required' };
  return {
    route: '/helpdesk',
    summary: `Create helpdesk: ${subject}`,
    draft,
  };
}

export async function confirmCreateHelpdesk(user: SessionUser, draft: Record<string, unknown> & { confirmed?: boolean }) {
  if (!draft.confirmed) return { error: 'Set confirmed: true' };
  const preview = previewCreateHelpdesk(user, draft);
  if ('error' in preview) return preview;
  const created = await createHelpdeskTicket({
    raisedBy: draft.raisedBy || user.username,
    raisedByName: draft.raisedByName || user.full_name,
    category: draft.category,
    priority: draft.priority || 'medium',
    subject: draft.subject,
    description: draft.description,
    assignedTo: draft.assignedTo,
  });
  return { success: true, ticket: created, route: '/helpdesk' };
}

export async function getHelpdeskTicketDetail(ticketId: string) {
  const tickets = await getHelpdeskTickets({});
  const ticket = tickets.find((t: { id?: string | number }) => String(t.id) === String(ticketId));
  if (!ticket) return { error: 'Ticket not found' };
  return { route: '/helpdesk', ticket };
}