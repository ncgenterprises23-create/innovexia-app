import {
  submitIMSPartyDetails,
  submitIMSFGPartyDetails,
  confirmIMSRMOrder,
  confirmIMSFGOrder,
  updateImsMasterPartyFields,
} from '@/lib/sheets';
import type { SessionUser } from '../auth';
import { roleAllowed } from '../auth';
import { IMS_PARTY_COMPUTED_HINTS, IMS_PARTY_EDITABLE_FIELDS } from '../imsUiActions';
import { invalidateAssistantImsCache } from '../toolCache';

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
  const adc = Number(data.average_daily_consumption ?? 0);
  const lead = Number(data.lead_time_from_indent_to_receipt ?? 0);
  const safety = Number(data.safety_factor ?? 0);
  const targetMax = Number(data.target_max_level ?? 0);
  const manualMax = Boolean(data.use_manual_max_level);

  if (targetMax > 0 && adc > 0 && lead > 0) {
    data.max_level = targetMax;
    data.safety_factor = Number((targetMax / (adc * lead)).toFixed(4));
  } else if (manualMax && data.max_level != null && String(data.max_level) !== '') {
    // keep explicit max_level from draft
  } else if (adc && lead && safety) {
    data.max_level = maxLevelFromFields(adc, lead, safety);
  }

  const notes: string[] = [];
  notes.push('Same as ERP Edit party details on Raw Material / Finish Goods tab.');
  notes.push('Updates master sheet row + appends Submit Party Details on confirm.');
  if (data.max_level != null) notes.push(`max_level will be ${data.max_level}.`);

  return {
    route: draft.kind === 'rm' ? '/ims-rm' : '/ims-fg',
    action: 'edit_party_details',
    summary: `Edit party / stock policy for ${data.item_name || data.item_code || 'item'}`,
    help: notes,
    editableFields: IMS_PARTY_EDITABLE_FIELDS,
    maxLevelHints: IMS_PARTY_COMPUTED_HINTS,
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
  const master = await updateImsMasterPartyFields(draft.kind, payload);
  invalidateAssistantImsCache();
  return { success: true, route: preview.route, masterUpdate: master };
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
    erpTab: 'Ready To Order',
    summary: `Confirm order: ${row.item_name || row.sku_code}`,
    help: 'Appends row to Confirmed Order sheet with timestamp (same as ERP checkmark).',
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
  invalidateAssistantImsCache();
  return { success: true, route: preview.route };
}