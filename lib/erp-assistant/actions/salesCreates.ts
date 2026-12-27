import { createNBD, createNBDIncoming, createCRR } from '@/lib/sheets';
import type { SessionUser } from '../auth';
import { roleAllowed } from '../auth';

const ALLOWED = ['Admin', 'Manager'];

export function previewCreateNbd(user: SessionUser, draft: Record<string, unknown>) {
  if (!roleAllowed(user.role_name || '', ALLOWED)) return { error: 'Admin or Manager required' };
  return { route: '/nbd', summary: 'Create NBD record', draft };
}

export async function confirmCreateNbd(user: SessionUser, draft: Record<string, unknown> & { confirmed?: boolean }) {
  if (!draft.confirmed) return { error: 'Set confirmed: true' };
  const p = previewCreateNbd(user, draft);
  if ('error' in p) return p;
  const result = await createNBD(draft);
  return { success: true, result, route: '/nbd' };
}

export function previewCreateNbdIncoming(user: SessionUser, draft: Record<string, unknown>) {
  if (!roleAllowed(user.role_name || '', ALLOWED)) return { error: 'Admin or Manager required' };
  return { route: '/nbd-incoming', summary: 'Create NBD incoming lead', draft };
}

export async function confirmCreateNbdIncoming(
  user: SessionUser,
  draft: Record<string, unknown> & { confirmed?: boolean }
) {
  if (!draft.confirmed) return { error: 'Set confirmed: true' };
  const p = previewCreateNbdIncoming(user, draft);
  if ('error' in p) return p;
  const result = await createNBDIncoming(draft);
  return { success: true, result, route: '/nbd-incoming' };
}

export function previewCreateCrr(user: SessionUser, draft: Record<string, unknown>) {
  if (!roleAllowed(user.role_name || '', ALLOWED)) return { error: 'Admin or Manager required' };
  return { route: '/crr', summary: 'Create CRR record', draft };
}

export async function confirmCreateCrr(user: SessionUser, draft: Record<string, unknown> & { confirmed?: boolean }) {
  if (!draft.confirmed) return { error: 'Set confirmed: true' };
  const p = previewCreateCrr(user, draft);
  if ('error' in p) return p;
  const result = await createCRR(draft);
  return { success: true, result, route: '/crr' };
}