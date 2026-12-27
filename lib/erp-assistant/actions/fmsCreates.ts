import type { SessionUser } from '../auth';
import { roleAllowed } from '../auth';
import type { FmsModuleId } from '../fms/modules';
import { FMS_MODULES } from '../fms/modules';
import { createO2DOrder } from '@/lib/sheets';

const ALLOWED = ['Admin', 'Manager'];

export function previewCreateFmsRecord(
  user: SessionUser,
  draft: { module: FmsModuleId; data: Record<string, unknown> }
) {
  const mod = FMS_MODULES[draft.module];
  if (!mod) return { error: 'Invalid FMS module' };
  if (!roleAllowed(user.role_name || '', mod.allowedRoles)) return { error: 'No access' };
  return {
    route: mod.route,
    module: mod.id,
    summary: `Create ${mod.label} record`,
    data: draft.data,
  };
}

export async function confirmCreateFmsRecord(
  user: SessionUser,
  draft: { module: FmsModuleId; data: Record<string, unknown>; confirmed?: boolean }
) {
  if (!draft.confirmed) return { error: 'Set confirmed: true' };
  const preview = previewCreateFmsRecord(user, draft);
  if ('error' in preview) return preview;
  return {
    success: false,
    error: `Use module-specific API fields for ${draft.module}. Wire POST handler in confirm_create_fms_record when adding this module.`,
    route: preview.route,
  };
}

export function previewCreateO2d(user: SessionUser, draft: Record<string, unknown>) {
  if (!roleAllowed(user.role_name || '', ALLOWED)) return { error: 'Admin or Manager required' };
  return { route: '/o2d', summary: `Create O2D for ${draft.party_name || 'party'}`, draft };
}

export async function confirmCreateO2d(user: SessionUser, draft: Record<string, unknown> & { confirmed?: boolean }) {
  if (!draft.confirmed) return { error: 'Set confirmed: true' };
  const p = previewCreateO2d(user, draft);
  if ('error' in p) return p;
  const order = await createO2DOrder(draft);
  return { success: true, order, route: '/o2d' };
}