import type { ReactNode } from 'react';
import { IMS_TH } from '@/components/imsTableTheme';
import { formatDateToString, parseDateString } from '@/lib/dateUtils';

export type ImsMasterTab = 'Finish Goods' | 'Raw Material';

export type ImsTableColumn = { label: string; key: string; sortable?: boolean };

/** UI-only row index column (not sheet data). */
export const IMS_SERIAL_COLUMN_KEY = '_ui_serial';

export function isImsSerialColumn(key: string) {
  return key === IMS_SERIAL_COLUMN_KEY;
}

function getVal(item: Record<string, unknown>, key: string) {
  const raw =
    item[key] ??
    item[key.toLowerCase().replace(/ /g, '_')] ??
    item[key.replace(/ /g, '')];
  if (raw === undefined || raw === null || raw === '') return '-';
  return String(raw);
}

const cellText = 'text-sm font-normal text-gray-800 dark:text-gray-100 leading-snug';
const numericCell =
  'text-sm font-normal text-gray-800 dark:text-gray-100 tabular-nums text-right whitespace-nowrap';

const IMS_NUMERIC_KEYS = new Set([
  'average_daily_consumption',
  'safety_factor',
  'moq',
  'max_level',
  'live_stock',
  'material_in_transit',
]);

function parseImsNumber(raw: string): number | null {
  if (raw === '-' || raw.trim() === '') return null;
  const n = Number(String(raw).replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : null;
}

/** One decimal place; removes float noise (e.g. -934.6300000000005 → -934.6). */
export function formatImsDecimalOne(raw: string): string {
  const n = parseImsNumber(raw);
  if (n === null) return raw;
  const rounded = Math.round(n * 10) / 10;
  return rounded.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function ImsNumericDisplay({ display }: { display: string }) {
  return <span className={numericCell}>{display}</span>;
}

export function buildImsInventoryColumns(masterTab: ImsMasterTab, activeTab: string): ImsTableColumn[] {
  const cols: ImsTableColumn[] = [{ label: 'No.', key: IMS_SERIAL_COLUMN_KEY, sortable: false }];

  if (activeTab === masterTab || activeTab === 'Ready To Order') {
    cols.push({ label: 'Action', key: 'action', sortable: false });
  }
  if (activeTab === 'Confirmed Order') {
    cols.push({ label: 'Timestamp', key: 'timestamp' });
    cols.push({ label: 'Day', key: 'timestamp_badge', sortable: false });
  }

  cols.push(
    { label: 'Item Name', key: 'item_name' },
    { label: 'Item Code', key: 'item_code' },
    { label: 'Party Name', key: 'party_name' },
    { label: 'Address', key: 'party_address' },
    { label: 'GSTIN', key: 'gstin_uin' },
    { label: 'HSN', key: 'hsn_code_sac_code' },
    { label: 'Consumption', key: 'average_daily_consumption' },
    { label: 'Lead Time', key: 'lead_time_from_indent_to_receipt' },
    { label: 'Safety', key: 'safety_factor' },
    { label: 'MOQ', key: 'moq' },
    { label: 'Max Level', key: 'max_level' }
  );

  if (activeTab === 'Live Stock') {
    cols.push(
      { label: 'Live Stock', key: 'live_stock' },
      { label: 'In Transit', key: 'material_in_transit' },
      { label: 'Total', key: 'stock_total', sortable: false }
    );
  } else if (activeTab === 'Ready To Order' || activeTab === 'Confirmed Order') {
    cols.push({ label: 'Live Stock', key: 'live_stock' }, { label: 'In Transit', key: 'material_in_transit' });
  }

  return cols;
}

const COL_WIDTH: Record<string, string> = {
  [IMS_SERIAL_COLUMN_KEY]: '3%',
  action: '4%',
  item_name: '18%',
  item_code: '6%',
  party_name: '12%',
  party_address: '12%',
  gstin_uin: '7%',
  hsn_code_sac_code: '5%',
  average_daily_consumption: '5%',
  lead_time_from_indent_to_receipt: '5%',
  safety_factor: '4%',
  moq: '3.5%',
  max_level: '4.5%',
  live_stock: '5.5%',
  material_in_transit: '5.5%',
  stock_total: '5%',
  timestamp: '7%',
  timestamp_badge: '4%',
};

export function imsColWidthPercent(key: string) {
  return COL_WIDTH[key] ?? '5%';
}

export function imsColumnWrapClass(key: string) {
  if (isImsSerialColumn(key)) return 'text-center';
  if (key === 'item_name' || key === 'party_address' || key === 'party_name' || key === 'gstin_uin') {
    return 'whitespace-normal break-words align-top';
  }
  if (IMS_NUMERIC_KEYS.has(key) || key === 'stock_total') {
    return 'align-top text-right';
  }
  return 'align-top';
}

export function renderImsSerialCell(serialNo: number) {
  return <span className="text-xs font-medium text-slate-500 tabular-nums">{serialNo}</span>;
}

export type ImsSortConfig = { key: string; direction: 'asc' | 'desc' } | null;

/** Table header: up to 2 lines of label + sort affordance (no overlap). */
export function ImsTableHeaderCell({
  col,
  sortConfig,
  onSort,
}: {
  col: ImsTableColumn;
  sortConfig: ImsSortConfig;
  onSort: (key: string) => void;
}) {
  const isSorted = sortConfig?.key === col.key;
  const sortable = !isImsSerialColumn(col.key) && col.sortable !== false;
  const serial = isImsSerialColumn(col.key);

  return (
    <th
      onClick={() => sortable && onSort(col.key)}
      className={`${IMS_TH} ${serial ? 'text-center cursor-default min-h-[2.25rem]' : ''}`}
    >
      <div className={`flex items-start gap-0.5 ${serial ? 'justify-center' : ''}`}>
        <span
          className={`min-w-0 flex-1 overflow-hidden leading-snug ${
            serial ? '' : 'line-clamp-2'
          }`}
          title={col.label}
        >
          {col.label}
        </span>
        {sortable && (
          <span className="mt-0.5 flex shrink-0 flex-col opacity-40">
            <svg
              className={`h-2 w-2 ${isSorted && sortConfig?.direction === 'asc' ? 'opacity-100' : ''}`}
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z"
                clipRule="evenodd"
              />
            </svg>
            <svg
              className={`h-2 w-2 ${isSorted && sortConfig?.direction === 'desc' ? 'opacity-100' : ''}`}
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </span>
        )}
      </div>
    </th>
  );
}

type CellHandlers = {
  masterTab: ImsMasterTab;
  activeTab: string;
  onEditParty: (item: Record<string, unknown>) => void;
  onConfirmOrder: (item: Record<string, unknown>) => void;
};

export function renderImsInventoryCell(
  item: Record<string, unknown>,
  colKey: string,
  handlers: CellHandlers
): ReactNode {
  const { masterTab, activeTab, onEditParty, onConfirmOrder } = handlers;

  if (colKey === 'action') {
    if (activeTab === masterTab) {
      return (
        <button
          type="button"
          onClick={() => onEditParty(item)}
          className="p-1.5 bg-blue-50 dark:bg-blue-900/20 text-blue-500 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors"
          title="Edit Party Details"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
        </button>
      );
    }
    if (activeTab === 'Ready To Order') {
      return (
        <button
          type="button"
          onClick={() => onConfirmOrder(item)}
          className="p-1.5 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/30 transition-colors"
          title="Confirm Order"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
          </svg>
        </button>
      );
    }
    return null;
  }

  switch (colKey) {
    case 'timestamp': {
      const date = parseDateString(getVal(item, 'timestamp'));
      return <span className={cellText}>{date ? formatDateToString(date) : getVal(item, 'timestamp')}</span>;
    }
    case 'timestamp_badge': {
      const date = parseDateString(getVal(item, 'timestamp'));
      if (!date) return <span className="text-slate-400">—</span>;
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const targetDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      const diffDays = Math.round((today.getTime() - targetDate.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays === 0) {
        return (
          <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-600 border border-emerald-100">
            TODAY
          </span>
        );
      }
      if (diffDays === 1) {
        return (
          <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-50 text-blue-600 border border-blue-100">
            YESTERDAY
          </span>
        );
      }
      if (diffDays === 2) {
        return (
          <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-50 text-purple-600 border border-purple-100">
            DAY BEFORE
          </span>
        );
      }
      return <span className="text-slate-400">—</span>;
    }
    case 'item_code': {
      const code = getVal(item, 'item_code');
      if (code !== '-') return <span className={cellText}>{code}</span>;
      return <span className={cellText}>{getVal(item, 'sku_code')}</span>;
    }
    case 'lead_time_from_indent_to_receipt': {
      const raw = getVal(item, 'lead_time_from_indent_to_receipt');
      if (raw === '-') return <span className={cellText}>-</span>;
      const n = parseImsNumber(raw);
      const days = n !== null ? String(Math.round(n)) : raw;
      const label = `${days} Days`;
      return <span className={cellText}>{label}</span>;
    }
    case 'stock_total': {
      const liveRaw = getVal(item, 'live_stock');
      const transitRaw = getVal(item, 'material_in_transit');
      const live = parseImsNumber(liveRaw) ?? 0;
      const transit = parseImsNumber(transitRaw) ?? 0;
      const sum = formatImsDecimalOne(String(live + transit));
      return <ImsNumericDisplay display={sum} />;
    }
    case 'live_stock':
    case 'material_in_transit':
    case 'max_level':
    case 'safety_factor':
    case 'moq':
    case 'average_daily_consumption': {
      const raw = getVal(item, colKey);
      if (raw === '-') return <span className={cellText}>-</span>;
      const display = formatImsDecimalOne(raw);
      return <ImsNumericDisplay display={display} />;
    }
    default: {
      const raw = getVal(item, colKey);
      return <span className={cellText}>{raw}</span>;
    }
  }
}