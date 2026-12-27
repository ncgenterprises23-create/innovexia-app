import type { ReactNode } from 'react';
import { formatDateToString, parseDateString } from '@/lib/dateUtils';

export type ImsMasterTab = 'Finish Goods' | 'Raw Material';

export type ImsTableColumn = { label: string; key: string; sortable?: boolean };

function getVal(item: Record<string, unknown>, key: string) {
  const raw =
    item[key] ??
    item[key.toLowerCase().replace(/ /g, '_')] ??
    item[key.replace(/ /g, '')];
  if (raw === undefined || raw === null || raw === '') return '-';
  return String(raw);
}

const cellText = 'text-sm font-bold text-gray-900 dark:text-white';

export function buildImsInventoryColumns(masterTab: ImsMasterTab, activeTab: string): ImsTableColumn[] {
  const cols: ImsTableColumn[] = [];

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

export function imsColumnWrapClass(key: string) {
  if (key === 'item_name' || key === 'party_address') return 'whitespace-normal';
  return '';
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
      const v = getVal(item, 'lead_time_from_indent_to_receipt');
      return <span className={cellText}>{v === '-' ? v : `${v} Days`}</span>;
    }
    case 'stock_total': {
      const live = Number(getVal(item, 'live_stock')) || 0;
      const transit = Number(getVal(item, 'material_in_transit')) || 0;
      return <span className={`${cellText} text-[var(--theme-primary)]`}>{live + transit}</span>;
    }
    case 'live_stock':
    case 'material_in_transit':
    case 'max_level':
      return <span className={cellText}>{getVal(item, colKey)}</span>;
    case 'safety_factor':
      return <span className={`${cellText} text-emerald-600`}>{getVal(item, colKey)}</span>;
    case 'moq':
      return <span className={`${cellText} text-blue-600`}>{getVal(item, colKey)}</span>;
    case 'average_daily_consumption':
      return <span className={`${cellText} text-[var(--theme-primary)]`}>{getVal(item, colKey)}</span>;
    default:
      return <span className={cellText}>{getVal(item, colKey)}</span>;
  }
}