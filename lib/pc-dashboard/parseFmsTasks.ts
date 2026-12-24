import { parseSheetDate } from '@/lib/dateUtils';
import type { UnifiedTask } from './types';

export type FmsLoaderPair = {
  moduleName: string;
  typeStr: string;
  moduleKey: string;
  maxSteps: number;
  loadData: () => Promise<unknown>;
  loadConfig: () => Promise<unknown>;
};

function fmsItemTitle(order: Record<string, unknown>, item: Record<string, unknown>, stepName: string): string {
  const label =
    order.party_name ||
    item.party_name ||
    order.client_name ||
    order.clientName ||
    item.clientName ||
    order['Client Name'] ||
    item['Client Name'] ||
    order.vendor_name ||
    order.vendorName ||
    item.vendorName ||
    order['Vendor Name'] ||
    item['Vendor Name'] ||
    order.materialName ||
    item.materialName ||
    order.Product ||
    item.Product ||
    order.piNumber ||
    order.PI_Number ||
    item.piNumber ||
    order.invoice_number ||
    order.Invoice_Number ||
    item.invoice_number ||
    order['Job Work Name'] ||
    item['Job Work Name'] ||
    order['Item Name'] ||
    item['Item Name'] ||
    order['Party Name'] ||
    item['Party Name'] ||
    order.Company_Name ||
    item.Company_Name ||
    order.Item_name ||
    item.Item_name ||
    order.Party_Name ||
    item.Party_Name ||
    order.Name ||
    item.Name ||
    order.requirement ||
    item.requirement ||
    order['Po No.'] ||
    item['Po No.'] ||
    'Item';
  return `${label} - ${stepName}`;
}

function normalizeConfig(config: unknown): { step: number; stepName?: string; doerName?: string }[] {
  if (!config || typeof config !== 'object') return [];
  const c = config as { config?: unknown };
  const list = Array.isArray(c.config) ? c.config : Array.isArray(config) ? config : [];
  return list as { step: number; stepName?: string; doerName?: string }[];
}

function normalizeDataList(fmsData: unknown): Record<string, unknown>[] {
  if (!fmsData) return [];
  if (Array.isArray(fmsData)) return fmsData as Record<string, unknown>[];
  if (typeof fmsData === 'object' && fmsData !== null && 'data' in fmsData) {
    const data = (fmsData as { data?: unknown }).data;
    return Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
  }
  return [];
}

export function appendFmsTasksFromLoads(
  target: UnifiedTask[],
  moduleName: string,
  typeStr: string,
  moduleKey: string,
  fmsData: unknown,
  fmsConfig: unknown,
  maxSteps: number
): void {
  const dList = normalizeDataList(fmsData);
  const cList = normalizeConfig(fmsConfig);
  if (!dList.length || !cList.length) return;

  dList.forEach((order) => {
    const itemsToProcess = Array.isArray(order.items) ? (order.items as Record<string, unknown>[]) : [order];
    itemsToProcess.forEach((item) => {
      for (let i = 1; i <= maxSteps; i++) {
        const stepConfig = cList.find((c) => String(c.step) === String(i));
        if (!stepConfig) continue;

        const itemKeys = Object.keys(item);
        const plannedKey = itemKeys.find((k) => k.toLowerCase() === `planned_${i}`);
        const actualKey = itemKeys.find((k) => k.toLowerCase() === `actual_${i}`);

        const plannedRaw = plannedKey ? item[plannedKey] : undefined;
        const actualRaw = actualKey ? item[actualKey] : undefined;
        const plannedDate = parseSheetDate(plannedRaw as string | number | null | undefined);
        const actualDate = parseSheetDate(actualRaw as string | number | null | undefined);

        if (!plannedDate && !actualDate) continue;

        const recordId = item.id ?? item.Id ?? item.ID ?? order.id ?? order.Id ?? order.ID;
        target.push({
          id: `${typeStr}-${recordId}-${i}`,
          title: fmsItemTitle(order, item, stepConfig.stepName || `Step ${i}`),
          sourceModule: moduleName,
          status: actualDate ? 'Completed' : 'Pending',
          dueDate: plannedDate ? new Date(plannedDate) : null,
          updatedDate: actualDate ? new Date(actualDate) : null,
          doerName: stepConfig.doerName || 'Unassigned',
          rawTaskData: {
            ...item,
            type: typeStr,
            module: moduleKey,
            recordId,
            step_number: i,
            step_name: stepConfig.stepName,
            planned_date: plannedDate || null,
            actual_date: actualDate || null,
          },
        });
      }
    });
  });
}