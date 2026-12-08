/** CRM Kit tracking — sheet column + comma-separated values (client-safe). */

/** Column on CRM Opportunities (comma-separated kits sent per party). */
export const CRM_KIT_NAMES_SHEET_HEADER = 'Kit Names';
export const CRM_KIT_NAMES_FIELD = 'kit_names';

/** Google Sheet tab listing all kit types (one name per row). */
export const CRM_KIT_NAMES_CATALOG_SHEET = 'Kit Names';

export const CRM_DEFAULT_KIT_NAMES = [
  'A-Frame WhatsApp',
  'A-Frame Insight Letter',
] as const;

export type CrmKitCatalogRow = {
  id: string;
  name: string;
  sequence: number;
  active?: string;
};

function kitKey(name: string): string {
  return String(name || '').trim().toLowerCase();
}

export function validateKitCatalogName(name: string): string {
  const trimmed = String(name || '').trim();
  if (!trimmed) throw new Error('Kit name is required');
  if (trimmed.includes(',')) throw new Error('Kit name cannot contain a comma');
  return trimmed;
}

/** Parse comma-separated kit names from sheet cell. */
export function parseKitNames(raw: unknown): string[] {
  const s = raw == null ? '' : String(raw);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of s.split(',')) {
    const name = part.trim();
    if (!name) continue;
    const key = kitKey(name);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

/** Join kit names for sheet storage (no spaces after commas). */
export function serializeKitNames(names: string[], catalogOrder?: string[]): string {
  const list = names.map((n) => String(n).trim()).filter(Boolean);
  if (!catalogOrder?.length) {
    const seen = new Set<string>();
    const deduped: string[] = [];
    for (const n of list) {
      const key = kitKey(n);
      if (seen.has(key)) continue;
      seen.add(key);
      deduped.push(n);
    }
    return deduped.join(',');
  }
  const orderIndex = new Map<string, number>();
  catalogOrder.forEach((n, i) => orderIndex.set(kitKey(n), i));
  const inList = new Map<string, string>();
  for (const n of list) {
    const key = kitKey(n);
    if (!inList.has(key)) inList.set(key, n);
  }
  const sorted = [...inList.values()].sort((a, b) => {
    const ia = orderIndex.get(kitKey(a)) ?? 9999;
    const ib = orderIndex.get(kitKey(b)) ?? 9999;
    if (ia !== ib) return ia - ib;
    return a.localeCompare(b);
  });
  return sorted.join(',');
}

export function kitNameIsChecked(raw: unknown, kitName: string): boolean {
  const key = kitKey(kitName);
  return parseKitNames(raw).some((n) => kitKey(n) === key);
}

/** Add or remove one kit; re-serialize in catalog column order when provided. */
/** Rename or remove a kit name in a stored comma-separated opportunity value. */
export function replaceKitNameInCell(
  raw: unknown,
  oldName: string,
  newName: string | null
): string {
  const key = kitKey(oldName);
  const names = parseKitNames(raw);
  let next: string[];
  if (newName === null) {
    next = names.filter((n) => kitKey(n) !== key);
  } else {
    let replaced = false;
    next = names.map((n) => {
      if (kitKey(n) !== key) return n;
      replaced = true;
      return newName.trim();
    });
    if (!replaced) return serializeKitNames(names);
  }
  return serializeKitNames(next);
}

export function toggleKitInList(
  current: unknown,
  kitName: string,
  checked: boolean,
  catalogOrder?: string[]
): string {
  const canonical = String(kitName || '').trim();
  if (!canonical) return serializeKitNames(parseKitNames(current), catalogOrder);
  const key = kitKey(canonical);
  let names = parseKitNames(current);
  if (checked) {
    if (!names.some((n) => kitKey(n) === key)) {
      const fromCatalog = catalogOrder?.find((n) => kitKey(n) === key);
      names.push(fromCatalog || canonical);
    }
  } else {
    names = names.filter((n) => kitKey(n) !== key);
  }
  return serializeKitNames(names, catalogOrder);
}

/** Map API field names to live CRM Opportunities header row. */
export function applyOpportunitySheetFieldAliases(
  updates: Record<string, unknown>
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...updates };
  if (Object.prototype.hasOwnProperty.call(out, CRM_KIT_NAMES_FIELD)) {
    out[CRM_KIT_NAMES_SHEET_HEADER] = out[CRM_KIT_NAMES_FIELD];
    delete out[CRM_KIT_NAMES_FIELD];
  }
  return out;
}