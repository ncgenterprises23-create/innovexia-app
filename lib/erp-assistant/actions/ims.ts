import {
  submitIMSPartyDetails,
  submitIMSFGPartyDetails,
  confirmIMSRMOrder,
  confirmIMSFGOrder,
} from '@/lib/sheets';
import type { SessionUser } from '../auth';
import { roleAllowed } from '../auth';

const ALLOWED = ['Admin', 'Manager'];
export type ImsKind = 'rm' | 'fg';

function maxLevelFromFields(consumption: number, lead: number, safety: number) {
  if (!consumption || !lead || !safety) return 0;
  return consumption * lead * safety;
}

export function previewSubmitImsPartyDetails(
  user: SessionUser,
  draft: { kind: ImsKind; data: Record<string, unknown> }
) {
  if (!roleAllowed(user.role_name || '', ALLOWED)) {
    return { error: 'Admin or Manager required for IMS writes.' };
  }
  const data = { ...draft.data };
  const adc = Number(data.average_daily_consumption ?? data['average_daily_consumption']);
  const lead = Number(data.lead_time_from_indent_to_receipt ?? 0);
  const safety = Number(data.safety_factor ?? 0);
  if (adc && lead && safety) {
    data.max_level = maxLevelFromFields(adc, lead, safety);
  }
  return {
    route: draft.kind === 'rm' ? '/ims-rm' : '/ims-fg',
    action: 'submit_party_details',
    summary: `Submit party details for ${data.item_name || data.item_code || 'item'}`,
    draft: { kind: draft.kind, data },
  };
}

export async function confirmSubmitImsPartyDetails(
  user: SessionUser,
  draft: { kind: ImsKind; data: Record<string, unknown>; confirmed?: boolean }
) {
  if (!draft.confirmed) return { error: 'Set confirmed: true after preview approval.' };
  const preview = previewSubmitImsPartyDetails(user, draft);
  if ('error' in preview) return preview;
  const payload = {
    ...preview.draft.data,
    submitted_at: new Date().toISOString(),
  };
  if (draft.kind === 'fg') {
    await submitIMSFGPartyDetails(payload);
  } else {
    await submitIMSPartyDetails(payload);
  }
  return { success: true, route: preview.route };
}

export function previewConfirmImsOrder(
  user: SessionUser,
  draft: { kind: ImsKind; data: Record<string, unknown> }
) {
  if (!roleAllowed(user.role_name || '', ALLOWED)) {
    return { error: 'Admin or Manager required for IMS writes.' };
  }
  const row = { ...draft.data };
  row.sku_code = row.item_code || row.sku_code || '-';
  return {
    route: draft.kind === 'rm' ? '/ims-rm' : '/ims-fg',
    action: 'confirm_order',
    summary: `Confirm order: ${row.item_name || row.sku_code}`,
    draft: { kind: draft.kind, data: row },
  };
}

export async function confirmConfirmImsOrder(
  user: SessionUser,
  draft: { kind: ImsKind; data: Record<string, unknown>; confirmed?: boolean }
) {
  if (!draft.confirmed) return { error: 'Set confirmed: true after preview approval.' };
  const preview = previewConfirmImsOrder(user, draft);
  if ('error' in preview) return preview;
  const payload = preview.draft.data;
  if (draft.kind === 'fg') {
    await confirmIMSFGOrder(payload);
  } else {
    await confirmIMSRMOrder(payload);
  }
  return { success: true, route: preview.route };
}