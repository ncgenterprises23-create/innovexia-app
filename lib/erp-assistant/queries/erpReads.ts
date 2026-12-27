import { roleAllowed, type SessionUser } from '../auth';
import { fetchCollectionLedgerRows, fetchPayableLedgerRows } from '@/lib/pc-dashboard/ledgerData';
import {
  getNBDs,
  getNBDIncomings,
  getCRRs,
  getO2DOrders,
  getClientComplainData,
  getRMDefectsData,
  getIgstRefundData,
  getDiyRequirements,
  getMachineBreakdownData,
  getAllUsers,
} from '@/lib/sheets';
import { FMS_MODULES, type FmsModuleId } from '../fms/modules';
import { cachedAssistantFetch } from '../toolCache';

const ADMIN_MANAGER = ['Admin', 'Manager'];

function gate(user: SessionUser) {
  if (!roleAllowed(user.role_name || '', ADMIN_MANAGER)) {
    return { error: 'Admin or Manager access required.' };
  }
  return null;
}

function filterSearch(rows: Record<string, unknown>[], search?: string, limit = 50) {
  let list = rows;
  const q = search?.trim().toLowerCase();
  if (q) {
    list = list.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
  }
  const cap = Math.min(Math.max(limit, 1), 200);
  return { total: list.length, rows: list.slice(0, cap) };
}

export async function queryCollectionLedger(user: SessionUser, opts: { search?: string; limit?: number }) {
  const err = gate(user);
  if (err) return { ...err, route: '/collection' };
  const rows = await cachedAssistantFetch('ledger:collection', {}, () => fetchCollectionLedgerRows());
  const { total, rows: slice } = filterSearch(rows, opts.search, opts.limit ?? 40);
  return { route: '/collection', total, rows: slice };
}

export async function queryPayableLedger(user: SessionUser, opts: { search?: string; limit?: number }) {
  const err = gate(user);
  if (err) return { ...err, route: '/payable' };
  const rows = await cachedAssistantFetch('ledger:payable', {}, () => fetchPayableLedgerRows());
  const { total, rows: slice } = filterSearch(rows, opts.search, opts.limit ?? 40);
  return { route: '/payable', total, rows: slice };
}

export async function listNbdRecords(user: SessionUser, opts: { search?: string; limit?: number }) {
  const err = gate(user);
  if (err) return { ...err, route: '/nbd' };
  const rows = (await getNBDs()) as Record<string, unknown>[];
  const { total, rows: slice } = filterSearch(rows, opts.search, opts.limit ?? 50);
  return { route: '/nbd', total, records: slice };
}

export async function listNbdIncoming(user: SessionUser, opts: { search?: string; limit?: number }) {
  const err = gate(user);
  if (err) return { ...err, route: '/nbd-incoming' };
  const rows = (await getNBDIncomings()) as Record<string, unknown>[];
  const { total, rows: slice } = filterSearch(rows, opts.search, opts.limit ?? 50);
  return { route: '/nbd-incoming', total, records: slice };
}

export async function listCrrRecords(user: SessionUser, opts: { search?: string; limit?: number }) {
  const err = gate(user);
  if (err) return { ...err, route: '/crr' };
  const rows = (await getCRRs()) as Record<string, unknown>[];
  const { total, rows: slice } = filterSearch(rows, opts.search, opts.limit ?? 50);
  return { route: '/crr', total, records: slice };
}

export async function listO2dOrders(user: SessionUser, opts: { search?: string; limit?: number; status?: string }) {
  const err = gate(user);
  if (err) return { ...err, route: '/o2d' };
  let rows = (await getO2DOrders()) as Record<string, unknown>[];
  const st = opts.status?.trim();
  if (st) rows = rows.filter((r) => String(r.status || r.Status || '').toLowerCase() === st.toLowerCase());
  const { total, rows: slice } = filterSearch(rows, opts.search, opts.limit ?? 40);
  return { route: '/o2d', total, orders: slice };
}

export async function listFmsRecords(
  user: SessionUser,
  opts: { module: FmsModuleId; search?: string; limit?: number }
) {
  const mod = FMS_MODULES[opts.module];
  if (!mod) return { error: `Unknown module. Valid: ${Object.keys(FMS_MODULES).join(', ')}` };
  if (!roleAllowed(user.role_name || '', mod.allowedRoles)) {
    return { error: `No access to ${mod.label}`, route: mod.route };
  }
  const data = await mod.getData();
  const { total, rows: slice } = filterSearch(data, opts.search, opts.limit ?? 40);
  return {
    route: mod.route,
    module: mod.id,
    label: mod.label,
    total,
    records: slice.map((item) => mod.summarizeItem(item)),
  };
}

const EXTENDED_LIST_LOADERS: Record<string, () => Promise<Record<string, unknown>[]>> = {
  client_complain: async () => (await getClientComplainData()) as Record<string, unknown>[],
  rm_defects: async () => (await getRMDefectsData()) as Record<string, unknown>[],
  igst_refund: async () => (await getIgstRefundData()) as Record<string, unknown>[],
  diy_requirement: async () => (await getDiyRequirements()) as Record<string, unknown>[],
  machine_breakdown: async () => {
    const raw = await getMachineBreakdownData();
    if (Array.isArray(raw)) return raw as Record<string, unknown>[];
    return (raw.data || []) as Record<string, unknown>[];
  },
};

export async function listExtendedModuleRecords(
  user: SessionUser,
  opts: { module: string; search?: string; limit?: number }
) {
  const err = gate(user);
  if (err) return err;
  const loader = EXTENDED_LIST_LOADERS[opts.module];
  if (!loader) return { error: `Unsupported extended module: ${opts.module}` };
  const rows = await loader();
  const { total, rows: slice } = filterSearch(rows, opts.search, opts.limit ?? 40);
  const routes: Record<string, string> = {
    client_complain: '/client-complain',
    rm_defects: '/rm-defects',
    igst_refund: '/igst-refund',
    diy_requirement: '/diy-requirement-fms',
    machine_breakdown: '/machine-breakdown',
  };
  return { route: routes[opts.module] || '/', module: opts.module, total, records: slice };
}

export async function listErpUsers(user: SessionUser) {
  if (!roleAllowed(user.role_name || '', ['Admin'])) {
    return { error: 'Admin only', route: '/users' };
  }
  const users = await getAllUsers();
  return { route: '/users', total: users.length, users };
}

export async function queryClientInterface(
  user: SessionUser,
  opts: { tab?: string; limit?: number }
) {
  const err = gate(user);
  if (err) return { ...err, route: '/client-interface' };
  const tab = opts.tab?.trim() || 'Sheet1';
  const { getClientInterfaceData } = await import('@/lib/sheets');
  const data = (await getClientInterfaceData(tab)) as Record<string, unknown>[];
  const arr = Array.isArray(data) ? data : [];
  const cap = Math.min(opts.limit ?? 50, 200);
  return { route: '/client-interface', tab, total: arr.length, rows: arr.slice(0, cap) };
}

export async function queryCosting(user: SessionUser, opts: { search?: string; limit?: number }) {
  const err = gate(user);
  if (err) return { ...err, route: '/costing' };
  const { listCostingRecords } = await import('@/lib/costingSheets');
  const rows = await listCostingRecords();
  const { total, rows: slice } = filterSearch(rows as Record<string, unknown>[], opts.search, opts.limit ?? 40);
  return { route: '/costing', total, records: slice };
}

export async function queryDealerKit(user: SessionUser) {
  const err = gate(user);
  if (err) return { ...err, route: '/Dealer_Kit' };
  const { getDealerKitDealers } = await import('@/lib/sheets');
  const dealers = await getDealerKitDealers();
  return { route: '/Dealer_Kit', dealers };
}

export async function queryScrapSales(user: SessionUser, opts: { limit?: number }) {
  const err = gate(user);
  if (err) return { ...err, route: '/scrap-sales' };
  const { getGoogleSheetsClient, rowToObject } = await import('@/lib/sheets');
  const SCRAP_SALES_SPREADSHEET_ID = '1CEUQzbNoQ0rxOhpFZlHLpjnhbGPY3dGDt1MKR_UvCx8';
  const sheets = await getGoogleSheetsClient();
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: SCRAP_SALES_SPREADSHEET_ID,
    range: 'Scrap Sheet!A:I',
  });
  const rows = response.data.values || [];
  if (rows.length <= 1) return { route: '/scrap-sales', total: 0, records: [] };
  const headers = rows[0];
  const data = rows.slice(1).map((row) => rowToObject(headers, row));
  const cap = Math.min(opts.limit ?? 50, 200);
  return { route: '/scrap-sales', total: data.length, records: data.slice(0, cap) };
}

export async function queryProduction(user: SessionUser, opts: { limit?: number }) {
  const err = gate(user);
  if (err) return { ...err, route: '/production' };
  const { getGoogleSheetsClient, rowToObject } = await import('@/lib/sheets');
  const PRODUCTION_SHEET_ID = '1ML6ZOBSEqz58aozo_lyUsRdKjDmkzS-qW5B8Ej5dcXQ';
  const sheets = await getGoogleSheetsClient();
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: PRODUCTION_SHEET_ID,
    range: `'Daily Production'!A:F`,
  });
  const rows = response.data.values || [];
  if (rows.length <= 1) return { route: '/production', total: 0, records: [] };
  const headers = rows[0];
  const data = rows.slice(1).map((row) => rowToObject(headers, row));
  const cap = Math.min(opts.limit ?? 50, 200);
  return { route: '/production', total: data.length, records: data.slice(0, cap) };
}

export async function listNotifications(user: SessionUser, opts: { limit?: number }) {
  const { getNotifications } = await import('@/lib/sheets');
  const uid = Number(user.id);
  if (!uid) return { route: '/notifications', notifications: [] };
  const list = await getNotifications(uid, user.role_name || '', false);
  const cap = Math.min(opts.limit ?? 30, 100);
  return { route: '/notifications', total: list.length, notifications: list.slice(0, cap) };
}

export async function getFmsDoerAlignment(user: SessionUser) {
  const err = gate(user);
  if (err) return { ...err, route: '/fms-doer-alignment' };
  return {
    route: '/fms-doer-alignment',
    note: 'Use list_fms_records + query_fms_pending per module for doer/step detail; full matrix is UI-only aggregation.',
  };
}

export async function getErpDashboardSummary(user: SessionUser) {
  const err = gate(user);
  if (err) return { ...err, route: '/dashboard' };
  const [{ queryDelegations, queryHelpdesk, queryTodos }, attendance] = await Promise.all([
    import('./tasks'),
    import('./attendanceSnapshot'),
  ]);
  const [delegations, helpdesk, todos, att] = await Promise.all([
    queryDelegations(user, { limit: 500 }),
    queryHelpdesk(user, { status: 'open', limit: 200 }),
    queryTodos(user, { limit: 200 }),
    attendance.queryAttendanceSnapshot(user),
  ]);
  return {
    route: '/dashboard',
    openHelpdesk: 'total' in helpdesk ? helpdesk.total : 0,
    pendingTodos: 'total' in todos ? todos.total : 0,
    pendingDelegations: 'total' in delegations ? delegations.total : 0,
    attendanceToday: att && 'error' in att ? null : att,
  };
}