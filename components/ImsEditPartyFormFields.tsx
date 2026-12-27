import type { ChangeEventHandler } from 'react';

export function getImsRowField(item: Record<string, unknown> | null | undefined, key: string): string {
  if (!item) return '';
  const raw =
    item[key] ??
    item[key.toLowerCase().replace(/ /g, '_')] ??
    item[key.replace(/ /g, '')];
  return raw != null && raw !== '' ? String(raw) : '';
}

function ImsEditSectionLabel({ color, icon, title }: { color: string; icon: string; title: string }) {
  return (
    <p className={`text-[10px] font-black ${color} uppercase tracking-widest mb-3 flex items-center gap-2`}>
      <span className="w-4 h-4 rounded flex items-center justify-center text-[10px]">{icon}</span>
      {title}
    </p>
  );
}

function ImsEditField({
  label,
  name,
  value,
  required = false,
  readOnly = false,
  onChange,
}: {
  label: string;
  name: string;
  value: unknown;
  required?: boolean;
  readOnly?: boolean;
  onChange: ChangeEventHandler<HTMLInputElement>;
}) {
  return (
    <div>
      <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-2">
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>
      <input
        name={name}
        value={value != null && value !== '' ? String(value) : ''}
        onChange={onChange}
        required={required}
        readOnly={readOnly}
        className={`w-full px-4 py-2.5 border-0 rounded-xl text-sm font-semibold outline-none transition ${
          readOnly
            ? 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 cursor-not-allowed'
            : 'bg-[var(--theme-lighter)] dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-[var(--theme-primary)]'
        }`}
      />
    </div>
  );
}

export function ImsEditPartyFormFields({
  editingItem,
  editFormState,
  onInputChange,
}: {
  editingItem: Record<string, unknown>;
  editFormState: Record<string, unknown>;
  onInputChange: ChangeEventHandler<HTMLInputElement>;
}) {
  const gv = (key: string) => getImsRowField(editingItem, key);

  return (
    <>
      <div>
        <ImsEditSectionLabel color="text-[var(--theme-primary)]" icon="📦" title="Item Details" />
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-2">Item Name</label>
            <input
              name="item_name"
              defaultValue={gv('item_name')}
              readOnly
              className="w-full px-4 py-2.5 bg-gray-100 dark:bg-gray-800 border-0 rounded-xl text-gray-500 dark:text-gray-400 outline-none text-sm font-semibold cursor-not-allowed"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-2">Item Code / SKU</label>
            <input
              name="item_code"
              defaultValue={gv('item_code') || gv('sku_code')}
              readOnly
              className="w-full px-4 py-2.5 bg-gray-100 dark:bg-gray-800 border-0 rounded-xl text-gray-500 dark:text-gray-400 outline-none text-sm font-semibold cursor-not-allowed"
            />
          </div>
        </div>
      </div>

      <div>
        <ImsEditSectionLabel color="text-blue-500" icon="🏢" title="Party Details" />
        <div className="grid grid-cols-2 gap-4">
          <ImsEditField
            label="Party Name"
            name="party_name"
            value={editFormState.party_name}
            required
            onChange={onInputChange}
          />
          <ImsEditField
            label="Party Address"
            name="party_address"
            value={editFormState.party_address}
            onChange={onInputChange}
          />
          <ImsEditField label="GSTIN / UIN" name="gstin_uin" value={editFormState.gstin_uin} onChange={onInputChange} />
          <ImsEditField
            label="HSN Code / SAC Code"
            name="hsn_code_sac_code"
            value={editFormState.hsn_code_sac_code}
            onChange={onInputChange}
          />
        </div>
      </div>

      <div>
        <ImsEditSectionLabel color="text-emerald-500" icon="📈" title="Consumption & Lead Time" />
        <div className="grid grid-cols-2 gap-4">
          <ImsEditField
            label="Avg Daily Consumption"
            name="average_daily_consumption"
            value={editFormState.average_daily_consumption}
            onChange={onInputChange}
          />
          <ImsEditField
            label="Lead Time (Days)"
            name="lead_time_from_indent_to_receipt"
            value={editFormState.lead_time_from_indent_to_receipt}
            onChange={onInputChange}
          />
        </div>
      </div>

      <div>
        <ImsEditSectionLabel color="text-violet-500" icon="📊" title="Stock Policy" />
        <div className="grid grid-cols-3 gap-4">
          <ImsEditField label="Safety Factor" name="safety_factor" value={editFormState.safety_factor} onChange={onInputChange} />
          <ImsEditField label="MOQ" name="moq" value={editFormState.moq} onChange={onInputChange} />
          <ImsEditField label="Max Level" name="max_level" value={editFormState.max_level} readOnly onChange={onInputChange} />
        </div>
      </div>
    </>
  );
}