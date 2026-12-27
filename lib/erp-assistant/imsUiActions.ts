import type { ImsKind } from './actions/ims';

/** Every write the IMS RM / IMS FG pages perform (nothing else in UI). */
export const IMS_UI_WRITE_ACTIONS = [
  {
    id: 'edit_party_details',
    erpLabel: 'Edit party details → Submit Changes',
    erpTab: 'Raw Material (RM) or Finish Goods (FG)',
    mcpPreview: 'preview_submit_ims_party_details',
    mcpConfirm: 'confirm_submit_ims_party_details',
    api: 'POST /api/ims-{rm|fg}/submit',
    draftKind: 'rm | fg on draft.kind',
    steps: [
      'query_ims_inventory with sheet Raw Material or Finish Goods — copy full row into draft.data',
      'preview_submit_ims_party_details — change any editable fields',
      'confirm_submit_ims_party_details with confirmed: true',
    ],
  },
  {
    id: 'confirm_order',
    erpLabel: 'Confirm order (checkmark)',
    erpTab: 'Ready To Order',
    mcpPreview: 'preview_confirm_ims_order',
    mcpConfirm: 'confirm_confirm_ims_order',
    api: 'POST /api/ims-{rm|fg}/confirm',
    draftKind: 'rm | fg on draft.kind',
    steps: [
      'query_ims_inventory with sheet Ready To Order',
      'preview_confirm_ims_order with full row in draft.data',
      'confirm_confirm_ims_order with confirmed: true',
    ],
  },
] as const;

/** Fields user can change in ERP edit modal (item name/code are read-only). */
export const IMS_PARTY_EDITABLE_FIELDS = [
  { key: 'party_name', required: true, label: 'Party Name' },
  { key: 'party_address', label: 'Party Address' },
  { key: 'gstin_uin', label: 'GSTIN / UIN' },
  { key: 'hsn_code_sac_code', label: 'HSN / SAC' },
  { key: 'average_daily_consumption', label: 'Avg daily consumption' },
  { key: 'lead_time_from_indent_to_receipt', label: 'Lead time (days)' },
  { key: 'safety_factor', label: 'Safety factor' },
  { key: 'moq', label: 'MOQ' },
  { key: 'max_level', label: 'Max level (computed unless target_max_level or use_manual_max_level)' },
] as const;

export const IMS_PARTY_COMPUTED_HINTS = [
  'max_level = average_daily_consumption × lead_time_from_indent_to_receipt × safety_factor (ERP auto-calc).',
  'Set target_max_level (e.g. 400) to keep consumption/lead and adjust safety_factor automatically.',
  'Or set use_manual_max_level: true and pass max_level explicitly.',
  'On confirm: appends Submit Party Details only (same as UI; master tab unchanged until applied elsewhere).',
];

export const IMS_ALIASES: Record<string, string> = {
  preview_edit_ims_party_details: 'preview_submit_ims_party_details',
  confirm_edit_ims_party_details: 'confirm_submit_ims_party_details',
  preview_confirm_ims_ready_to_order: 'preview_confirm_ims_order',
  confirm_confirm_ims_ready_to_order: 'confirm_confirm_ims_order',
};

export function imsUiActionsForKind(kind: ImsKind) {
  const route = kind === 'rm' ? '/ims-rm' : '/ims-fg';
  const masterSheet = kind === 'rm' ? 'Raw Material' : 'Finish Goods';
  return {
    kind,
    route,
    readTools: [
      'get_ims_summary',
      'get_ims_ui_actions',
      'list_ims_item_catalog',
      'query_ims_inventory',
      'get_ims_item_detail',
      'query_ims_live_stock_compare',
    ],
    writeTools: IMS_UI_WRITE_ACTIONS.map((a) => ({
      ...a,
      aliases: {
        preview:
          a.mcpPreview === 'preview_submit_ims_party_details'
            ? 'preview_edit_ims_party_details'
            : 'preview_confirm_ims_ready_to_order',
        confirm:
          a.mcpConfirm === 'confirm_submit_ims_party_details'
            ? 'confirm_edit_ims_party_details'
            : 'confirm_confirm_ims_ready_to_order',
      },
    })),
    masterSheet,
    readyToOrderSheet: 'Ready To Order',
    editablePartyFields: IMS_PARTY_EDITABLE_FIELDS,
    maxLevelHints: IMS_PARTY_COMPUTED_HINTS,
    notAvailableInUi: [
      'Delete master row',
      'Create new master item (use other FMS screens / ims-item API)',
      'Export CSV (client-only)',
    ],
  };
}