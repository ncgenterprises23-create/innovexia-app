import { getIMSFGData, getIMSItemCatalog, getIMSRMData, type ImsItemCatalogEntry } from '@/lib/sheets';
import { roleAllowed, type SessionUser } from '../auth';
import { cachedAssistantFetch } from '../toolCache';
import { imsUiActionsForKind, IMS_UI_WRITE_ACTIONS } from '../imsUiActions';

const ADMIN_MANAGER = ['Admin', 'Manager'];

export type ImsKind = 'rm' | 'fg';

export const IMS_RM_SHEETS = [
  'Raw Material',
  'Live Stock',
  'Ready To Order',
  'Confirmed Order',
  'Submit Party Details',
] as const;

export const IMS_FG_SHEETS = [
  'Finish Goods',
  'Live Stock',
  'Ready To Order',
  'Confirmed Order',
  'Submit Party Details',
] as const;

export type ImsRmSheet = (typeof IMS_RM_SHEETS)[number];
export type ImsFgSheet = (typeof IMS_FG_SHEETS)[number];
export type ImsSharedSheet = 'Live Stock' | 'Ready To Order' | 'Confirmed Order' | 'Submit Party Details';

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 40;

function getVal(row: Record<string, unknown>, key: string): string {
  const direct = row[key];
  if (direct !== undefined && direct !== null && String(direct).trim() !== '') {
    return String(direct);
  }
  const snake = key.toLowerCase().replace(/ /g, '_');
  const compact = key.replace(/ /g, '');
  for (const k of [snake, compact, key]) {
    const v = row[k];
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v);
  }
  for (const [header, value] of Object.entries(row)) {
    const n = String(header).toLowerCase().replace(/[\s._-]+/g, '');
    const want = snake.replace(/[\s._-]+/g, '');
    if (n === want && value !== undefined && value !== null && String(value).trim() !== '') {
      return String(value);
    }
  }
  return '';
}

function itemNameFromRow(row: Record<string, unknown>): string {
  return (
    getVal(row, 'item_name') ||
    getVal(row, 'Item Name') ||
    getVal(row, 'itemName') ||
    getVal(row, 'Name')
  );
}

function itemCodeFromRow(row: Record<string, unknown>): string {
  return (
    getVal(row, 'item_code') ||
    getVal(row, 'sku_code') ||
    getVal(row, 'SKU Code') ||
    getVal(row, 'Item Code')
  );
}

function numField(row: Record<string, unknown>, key: string): number | null {
  const v = getVal(row, key);
  if (!v || v === '-') return null;
  const n = parseFloat(v.replace(/,/g, ''));
  return Number.isNaN(n) ? null : n;
}

function compactImsRow(row: Record<string, unknown>, sheet: string, kind: ImsKind) {
  const live = numField(row, 'live_stock');
  const maxLevel = numField(row, 'max_level');
  const transit = numField(row, 'material_in_transit');
  return {
    kind,
    sheet,
    id: getVal(row, 'id') || getVal(row, 'Id'),
    item_name: itemNameFromRow(row),
    item_code: itemCodeFromRow(row),
    party_name: getVal(row, 'party_name'),
    party_address: getVal(row, 'party_address'),
    gstin_uin: getVal(row, 'gstin_uin'),
    hsn_code_sac_code: getVal(row, 'hsn_code_sac_code'),
    average_daily_consumption: numField(row, 'average_daily_consumption'),
    lead_time_from_indent_to_receipt: numField(row, 'lead_time_from_indent_to_receipt'),
    safety_factor: numField(row, 'safety_factor'),
    moq: numField(row, 'moq'),
    max_level: maxLevel,
    live_stock: live,
    material_in_transit: transit,
    timestamp: getVal(row, 'timestamp') || getVal(row, 'submitted_at'),
    below_max_level: live != null && maxLevel != null && maxLevel > 0 ? live < maxLevel : null,
  };
}

async function loadSheet(kind: ImsKind, sheetName: string): Promise<Record<string, unknown>[]> {
  return cachedAssistantFetch('ims', { kind, sheet: sheetName }, async () => {
    const rows = kind === 'rm' ? await getIMSRMData(sheetName) : await getIMSFGData(sheetName);
    return rows as Record<string, unknown>[];
  });
}

function masterSheet(kind: ImsKind): string {
  return kind === 'rm' ? 'Raw Material' : 'Finish Goods';
}

function routeFor(kind: ImsKind): string {
  return kind === 'rm' ? '/ims-rm' : '/ims-fg';
}

function matchesSearch(row: Record<string, unknown>, search: string): boolean {
  const q = search.toLowerCase();
  return Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(q));
}

function matchesItem(row: Record<string, unknown>, itemName?: string, itemCode?: string): boolean {
  if (itemName) {
    const n = itemNameFromRow(row).toLowerCase();
    if (!n.includes(itemName.toLowerCase())) return false;
  }
  if (itemCode) {
    const c = itemCodeFromRow(row).toLowerCase();
    if (!c.includes(itemCode.toLowerCase())) return false;
  }
  return true;
}

function matchesParty(row: Record<string, unknown>, partyName?: string): boolean {
  if (!partyName) return true;
  return getVal(row, 'party_name').toLowerCase().includes(partyName.toLowerCase());
}

export async function queryImsSummary(_user: SessionUser) {
  if (!roleAllowed(_user.role_name || '', ADMIN_MANAGER)) {
    return { error: 'You do not have access to IMS (Admin/Manager only).' };
  }

  const kinds: ImsKind[] = ['rm', 'fg'];
  const sections = await Promise.all(
    kinds.map(async (kind) => {
      const sheets = kind === 'rm' ? IMS_RM_SHEETS : IMS_FG_SHEETS;
      const counts: Record<string, number> = {};
      for (const sheet of sheets) {
        const rows = await loadSheet(kind, sheet);
        counts[sheet] = rows.length;
      }
      return {
        kind,
        label: kind === 'rm' ? 'IMS RM (raw material)' : 'IMS FG (finished goods)',
        route: routeFor(kind),
        sheets: [...sheets],
        rowCounts: counts,
      };
    })
  );

  const catalog = await cachedAssistantFetch('ims-catalog', {}, () => getIMSItemCatalog());

  return {
    route: '/ims-rm',
    companionRoute: '/ims-fg',
    sections,
    catalog: {
      totalItems: catalog.length,
      rmItems: catalog.filter((c) => c.ims_type === 'rm').length,
      fgItems: catalog.filter((c) => c.ims_type === 'fg').length,
    },
    views: {
      rm: [
        'Raw Material — master + party planning fields',
        'Live Stock — live_stock vs max_level',
        'Ready To Order — items to confirm order',
        'Confirmed Order — recent confirmations with timestamp',
        'Submit Party Details — party submissions',
      ],
      fg: [
        'Finish Goods — master + party planning fields',
        'Live Stock',
        'Ready To Order',
        'Confirmed Order',
        'Submit Party Details',
      ],
    },
    writeActions: {
      note: 'Claude can perform every ERP IMS write via preview then confirm (kind rm or fg).',
      tools: [
        'preview_submit_ims_party_details / confirm_submit_ims_party_details (aliases: preview_edit_ims_party_details)',
        'preview_confirm_ims_order / confirm_confirm_ims_order',
      ],
      callGetImsUiActions: 'get_ims_ui_actions for full field list and workflows',
    },
    examplePrompts: [
      'IMS RM live stock below max level',
      'Which FG items are ready to order?',
      'Edit party details for Tent 3×3 Blue FG — set target_max_level 400',
      'Confirm ready to order for item X in IMS RM',
      'Compare live stock and transit for item ABC (RM)',
    ],
  };
}

export function queryImsUiActions(kind?: ImsKind) {
  if (kind === 'rm' || kind === 'fg') {
    return { ...imsUiActionsForKind(kind), parity: 'matches /ims-rm and /ims-fg ERP UI writes only' };
  }
  return {
    route: '/ims-rm',
    companionRoute: '/ims-fg',
    actions: IMS_UI_WRITE_ACTIONS,
    rm: imsUiActionsForKind('rm'),
    fg: imsUiActionsForKind('fg'),
    parity: 'All ERP IMS UI actions for both RM and FG are available in MCP (no extra UI-only writes).',
  };
}

export interface QueryImsInventoryOpts {
  kind: ImsKind;
  sheet?: string;
  search?: string;
  itemName?: string;
  itemCode?: string;
  partyName?: string;
  belowMaxLevelOnly?: boolean;
  limit?: number;
  detailLevel?: 'compact' | 'full';
}

export async function queryImsInventory(user: SessionUser, opts: QueryImsInventoryOpts) {
  if (!roleAllowed(user.role_name || '', ADMIN_MANAGER)) {
    return { error: 'You do not have access to IMS inventory.' };
  }

  const kind = opts.kind;
  const sheetsList = kind === 'rm' ? IMS_RM_SHEETS : IMS_FG_SHEETS;
  const sheet = opts.sheet || 'Live Stock';
  if (!(sheetsList as readonly string[]).includes(sheet)) {
    return {
      error: `Invalid sheet for ${kind}. Use one of: ${sheetsList.join(', ')}`,
    };
  }

  const limit = Math.min(opts.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
  let rows = await loadSheet(kind, sheet);

  if (opts.search) rows = rows.filter((r) => matchesSearch(r, opts.search!));
  if (opts.itemName || opts.itemCode) {
    rows = rows.filter((r) => matchesItem(r, opts.itemName, opts.itemCode));
  }
  rows = rows.filter((r) => matchesParty(r, opts.partyName));

  if (opts.belowMaxLevelOnly) {
    rows = rows.filter((r) => {
      const c = compactImsRow(r, sheet, kind);
      return c.below_max_level === true;
    });
  }

  const total = rows.length;
  const slice = rows.slice(0, limit);

  const items =
    opts.detailLevel === 'full'
      ? slice.map((r) => ({ kind, sheet, ...r }))
      : slice.map((r) => compactImsRow(r, sheet, kind));

  return {
    kind,
    route: routeFor(kind),
    sheet,
    total,
    returned: items.length,
    items,
  };
}

export async function listImsItemCatalog(
  user: SessionUser,
  opts: { kind?: ImsKind; search?: string; limit?: number } = {}
) {
  if (!roleAllowed(user.role_name || '', ADMIN_MANAGER)) {
    return { error: 'You do not have access to IMS catalog.' };
  }

  let catalog: ImsItemCatalogEntry[] = await cachedAssistantFetch('ims-catalog', {}, () =>
    getIMSItemCatalog()
  );

  if (opts.kind === 'rm') catalog = catalog.filter((c) => c.ims_type === 'rm');
  if (opts.kind === 'fg') catalog = catalog.filter((c) => c.ims_type === 'fg');

  if (opts.search) {
    const q = opts.search.toLowerCase();
    catalog = catalog.filter(
      (c) =>
        c.item_name.toLowerCase().includes(q) ||
        (c.item_code && c.item_code.toLowerCase().includes(q))
    );
  }

  const limit = Math.min(opts.limit ?? 50, 200);
  return {
    routes: { rm: '/ims-rm', fg: '/ims-fg' },
    kindFilter: opts.kind ?? 'all',
    total: catalog.length,
    returned: Math.min(catalog.length, limit),
    items: catalog.slice(0, limit),
  };
}

export async function getImsItemDetail(
  user: SessionUser,
  opts: { kind: ImsKind; itemName?: string; itemCode?: string }
) {
  if (!roleAllowed(user.role_name || '', ADMIN_MANAGER)) {
    return { error: 'You do not have access to IMS item details.' };
  }
  if (!opts.itemName && !opts.itemCode) {
    return { error: 'Provide itemName and/or itemCode.' };
  }

  const kind = opts.kind;
  const sheets = kind === 'rm' ? IMS_RM_SHEETS : IMS_FG_SHEETS;
  const bySheet: Record<string, Record<string, unknown>[]> = {};

  for (const sheet of sheets) {
    const rows = await loadSheet(kind, sheet);
    const matched = rows.filter((r) => matchesItem(r, opts.itemName, opts.itemCode));
    if (matched.length) {
      bySheet[sheet] = matched.map((r) => ({
        ...compactImsRow(r, sheet, kind),
        row: r,
      }));
    }
  }

  const found = Object.keys(bySheet).length > 0;
  return {
    kind,
    route: routeFor(kind),
    itemName: opts.itemName,
    itemCode: opts.itemCode,
    found,
    bySheet,
    hint: found
      ? 'Use Live Stock / Ready To Order for levels; Raw Material or Finish Goods for party MOQ planning.'
      : 'Try list_ims_item_catalog with search, or query_ims_inventory on Live Stock.',
  };
}

/** Cross-kind snapshot: RM + FG counts for same search on Live Stock. */
export async function queryImsLiveStockCompare(
  user: SessionUser,
  opts: { search?: string; belowMaxLevelOnly?: boolean; limit?: number }
) {
  if (!roleAllowed(user.role_name || '', ADMIN_MANAGER)) {
    return { error: 'You do not have access to IMS.' };
  }
  const limit = Math.min(opts.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
  const kinds: ImsKind[] = ['rm', 'fg'];
  const out: Record<string, unknown> = { routes: { rm: '/ims-rm', fg: '/ims-fg' }, liveStock: {} as Record<string, unknown> };

  for (const kind of kinds) {
    const inv = await queryImsInventory(user, {
      kind,
      sheet: 'Live Stock',
      search: opts.search,
      belowMaxLevelOnly: opts.belowMaxLevelOnly,
      limit,
      detailLevel: 'compact',
    });
    if ('error' in inv) return inv;
    (out.liveStock as Record<string, unknown>)[kind] = inv;
  }
  return out;
}