'use client';

import { useCallback, useMemo, useState } from 'react';
import { Loader2, Package, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { getTagClassName } from '@/lib/crmPipelineTags';
import {
  kitNameIsChecked,
  type CrmKitCatalogRow,
} from '@/lib/crmPipelineKit';

const DASH_SHADOW = 'shadow-[0_2px_4px_rgba(15,23,42,0.12),0_8px_16px_-2px_rgba(15,23,42,0.22)]';
const LIGHT_SURFACE =
  'bg-[var(--theme-light)] dark:bg-[var(--theme-primary)]/15 border border-[var(--theme-primary)]/25';

export type CrmPipelineKitPartyRow = {
  id: string;
  contact_name?: string;
  phone?: string;
  tags?: string;
  kit_names?: string;
};

type Props = {
  parties: CrmPipelineKitPartyRow[];
  kits: CrmKitCatalogRow[];
  kitsLoading?: boolean;
  pipelineName?: string;
  submittingKits?: boolean;
  addingKit?: boolean;
  savingKitId?: string | null;
  onSubmitPending: (entries: { oppId: string; kitName: string }[]) => Promise<void>;
  onAddKit: (name: string) => Promise<void>;
  onRenameKit: (kitId: string, name: string) => Promise<void>;
  onDeleteKit: (kitId: string, kitName: string) => Promise<void>;
};

function pendingKey(oppId: string, kitId: string) {
  return `${oppId}:${kitId}`;
}

function parseTags(tags?: string): string[] {
  if (!tags) return [];
  return String(tags)
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
}

function ContactTags({ tags }: { tags: string[] }) {
  if (!tags.length) return null;
  return (
    <div className="flex flex-wrap gap-0.5 mt-1">
      {tags.map((t) => (
        <span
          key={t}
          className={`px-1 py-px rounded-full text-[8px] font-semibold border shrink-0 ${getTagClassName(t)}`}
        >
          {t}
        </span>
      ))}
    </div>
  );
}

function PhoneCell({ phone }: { phone?: string }) {
  const raw = String(phone || '').trim();
  if (!raw) return <span className="text-slate-400">—</span>;
  const parts = raw
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 1) {
    return (
      <div className="text-sm leading-[1.35] text-slate-700 dark:text-slate-200 whitespace-nowrap tabular-nums">
        {parts[0] ?? raw}
      </div>
    );
  }
  return (
    <div className="text-sm leading-[1.35] text-slate-700 dark:text-slate-200 space-y-0.5">
      {parts.slice(0, 2).map((line, i) => (
        <div key={i} className="whitespace-nowrap tabular-nums">
          {line}
        </div>
      ))}
      {parts.length > 2 ? (
        <div className="text-xs text-slate-400">+{parts.length - 2} more</div>
      ) : null}
    </div>
  );
}

function KitColumnHeader({
  kit,
  busy,
  onRename,
  onDelete,
  onSelectColumn,
}: {
  kit: CrmKitCatalogRow;
  busy?: boolean;
  onRename: (name: string) => Promise<void>;
  onDelete: () => Promise<void>;
  onSelectColumn: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(kit.name);

  const startEdit = () => {
    setDraft(kit.name);
    setEditing(true);
  };

  const cancel = () => {
    setDraft(kit.name);
    setEditing(false);
  };

  const save = async () => {
    const next = draft.trim();
    if (!next || next === kit.name) {
      cancel();
      return;
    }
    await onRename(next);
    setEditing(false);
  };

  const handleDelete = async () => {
    if (
      !window.confirm(
        `Delete kit “${kit.name}”? This removes it from the list and from parties that had it checked.`
      )
    ) {
      return;
    }
    await onDelete();
  };

  if (editing) {
    return (
      <div className="flex flex-col items-stretch gap-1 min-w-[5.5rem] max-w-[8rem]">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void save();
            if (e.key === 'Escape') cancel();
          }}
          className="w-full text-[10px] font-semibold px-1 py-0.5 rounded border border-amber-400 bg-white dark:bg-slate-800"
          autoFocus
          disabled={busy}
        />
        <div className="flex justify-center gap-0.5">
          <button
            type="button"
            onClick={() => void save()}
            disabled={busy}
            className="p-0.5 rounded bg-emerald-600 text-white"
            title="Save"
          >
            <Pencil size={12} />
          </button>
          <button
            type="button"
            onClick={cancel}
            disabled={busy}
            className="p-0.5 rounded bg-slate-200 text-slate-700"
            title="Cancel"
          >
            <X size={12} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="group relative flex flex-col items-center gap-0.5 min-w-[4rem] max-w-[5rem] mx-auto">
      <span className="text-[11px] font-bold leading-[1.2] text-center whitespace-normal break-words line-clamp-3">
        {kit.name}
      </span>
      <button
        type="button"
        onClick={onSelectColumn}
        className="text-[10px] font-bold text-violet-700 dark:text-violet-300 underline-offset-2 hover:underline"
        title="Select all visible (not yet submitted) for this kit"
      >
        Select all
      </button>
      <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={startEdit}
          disabled={busy}
          className="p-0.5 rounded text-slate-600 hover:bg-amber-100 dark:hover:bg-amber-950"
          title="Edit kit name"
        >
          <Pencil size={11} />
        </button>
        <button
          type="button"
          onClick={() => void handleDelete()}
          disabled={busy}
          className="p-0.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
          title="Delete kit"
        >
          <Trash2 size={11} />
        </button>
      </div>
    </div>
  );
}

export default function CrmPipelineKitView({
  parties,
  kits,
  kitsLoading,
  pipelineName,
  submittingKits,
  addingKit,
  savingKitId,
  onSubmitPending,
  onAddKit,
  onRenameKit,
  onDeleteKit,
}: Props) {
  const [newKitName, setNewKitName] = useState('');
  const [kitFind, setKitFind] = useState('');
  const [pending, setPending] = useState<Set<string>>(() => new Set());

  const filteredParties = useMemo(() => {
    const q = kitFind.trim().toLowerCase();
    if (!q) return parties;
    return parties.filter((row) => {
      const contact = String(row.contact_name || '').toLowerCase();
      const phone = String(row.phone || '').replace(/\s+/g, '');
      const qPhone = q.replace(/\s+/g, '');
      return contact.includes(q) || phone.includes(qPhone);
    });
  }, [parties, kitFind]);

  const isSaved = useCallback(
    (row: CrmPipelineKitPartyRow, kitName: string) => kitNameIsChecked(row.kit_names, kitName),
    []
  );

  const togglePending = useCallback((oppId: string, kitId: string, kitName: string, row: CrmPipelineKitPartyRow) => {
    if (isSaved(row, kitName) || submittingKits) return;
    const key = pendingKey(oppId, kitId);
    setPending((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, [isSaved, submittingKits]);

  const selectAllVisible = useCallback(() => {
    setPending((prev) => {
      const next = new Set(prev);
      for (const row of filteredParties) {
        for (const kit of kits) {
          if (isSaved(row, kit.name)) continue;
          next.add(pendingKey(row.id, kit.id));
        }
      }
      return next;
    });
  }, [filteredParties, kits, isSaved]);

  const selectColumn = useCallback(
    (kitId: string, kitName: string) => {
      setPending((prev) => {
        const next = new Set(prev);
        for (const row of filteredParties) {
          if (isSaved(row, kitName)) continue;
          next.add(pendingKey(row.id, kitId));
        }
        return next;
      });
    },
    [filteredParties, isSaved]
  );

  const clearPending = useCallback(() => setPending(new Set()), []);

  const pendingEntries = useMemo(() => {
    const out: { oppId: string; kitName: string }[] = [];
    for (const key of pending) {
      const sep = key.indexOf(':');
      if (sep < 0) continue;
      const oppId = key.slice(0, sep);
      const kitId = key.slice(sep + 1);
      const kit = kits.find((k) => k.id === kitId);
      if (!oppId || !kit) continue;
      const row = parties.find((p) => p.id === oppId);
      if (row && isSaved(row, kit.name)) continue;
      out.push({ oppId, kitName: kit.name });
    }
    return out;
  }, [pending, kits, parties, isSaved]);

  const handleSubmit = async () => {
    if (!pendingEntries.length || submittingKits) return;
    await onSubmitPending(pendingEntries);
    setPending(new Set());
  };

  const handleAddKit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newKitName.trim();
    if (!name || addingKit) return;
    await onAddKit(name);
    setNewKitName('');
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 px-4 py-3 bg-[var(--theme-light)] dark:bg-slate-900">
      <div
        className={`flex flex-wrap items-center gap-3 px-4 py-3 rounded-xl mb-2 ${LIGHT_SURFACE} ${DASH_SHADOW}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Package size={20} className="text-[var(--theme-primary)] shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-black uppercase tracking-widest text-slate-800 dark:text-slate-100">
              Kit tracking
            </h2>
            {pipelineName ? (
              <p className="text-xs text-slate-500">{pipelineName}</p>
            ) : null}
          </div>
        </div>
        <form onSubmit={handleAddKit} className="flex items-center gap-2 ml-auto flex-wrap">
          <input
            type="text"
            value={newKitName}
            onChange={(e) => setNewKitName(e.target.value)}
            placeholder="New kit name…"
            disabled={addingKit}
            className="min-w-[10rem] max-w-[14rem] px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 outline-none focus:ring-2 focus:ring-[var(--theme-primary)]/40"
          />
          <button
            type="submit"
            disabled={addingKit || !newKitName.trim()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold bg-[var(--theme-primary)] text-gray-900 disabled:opacity-50"
          >
            {addingKit ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
            Add kit
          </button>
        </form>
        <span className="text-xs font-semibold text-slate-500 w-full lg:w-auto">
          {filteredParties.length} shown · {kits.length} kits
        </span>
      </div>

      <div
        className={`flex flex-wrap items-center gap-2 px-3 py-2.5 rounded-xl mb-2 border border-slate-200/90 dark:border-slate-600 bg-white dark:bg-slate-900 ${DASH_SHADOW}`}
      >
        <Search size={18} className="text-slate-400 shrink-0" />
        <input
          type="search"
          value={kitFind}
          onChange={(e) => setKitFind(e.target.value)}
          placeholder="Find contact or phone…"
          className="flex-1 min-w-[12rem] text-sm bg-transparent outline-none"
        />
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:ml-auto">
          <button
            type="button"
            onClick={selectAllVisible}
            disabled={submittingKits || kits.length === 0}
            className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-violet-200 text-violet-800 bg-violet-50 hover:bg-violet-100 disabled:opacity-50"
          >
            Select all visible
          </button>
          <button
            type="button"
            onClick={clearPending}
            disabled={submittingKits || pending.size === 0}
            className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 text-slate-700 bg-slate-50 hover:bg-slate-100 disabled:opacity-50"
          >
            Clear all
          </button>
          {pendingEntries.length > 0 ? (
            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={submittingKits}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-black rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {submittingKits ? <Loader2 size={14} className="animate-spin" /> : null}
              Submit {pendingEntries.length} kit{pendingEntries.length === 1 ? '' : 's'}
            </button>
          ) : null}
        </div>
      </div>

      <div
        className={`flex-1 min-h-0 overflow-auto rounded-xl border border-slate-200/90 dark:border-slate-600 bg-white dark:bg-slate-900 ${DASH_SHADOW}`}
      >
        {kitsLoading && kits.length === 0 ? (
          <div className="flex items-center justify-center min-h-[12rem] text-slate-500 gap-2">
            <Loader2 size={20} className="animate-spin" />
            Loading kits…
          </div>
        ) : filteredParties.length === 0 ? (
          <div className="flex items-center justify-center min-h-[12rem] text-slate-500 text-sm px-4 text-center">
            {parties.length === 0
              ? 'No parties on this pipeline match your filters. Adjust filters or return to the board.'
              : 'No contacts match your search.'}
          </div>
        ) : (
          <table className="w-full min-w-max text-sm border-collapse">
            <colgroup>
              <col className="w-[8.25rem]" />
              <col style={{ width: '7.75rem', minWidth: '7.75rem' }} />
              {kits.map((kit) => (
                <col key={kit.id} className="w-[4rem]" />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th className="sticky top-0 z-20 text-left px-2 py-2 text-xs font-bold uppercase tracking-wide bg-amber-200 dark:bg-amber-900 text-slate-900 dark:text-amber-50 border-b border-r border-amber-400/60">
                  Contact
                </th>
                <th className="sticky top-0 z-20 text-left px-1.5 py-2 text-xs font-bold uppercase tracking-wide bg-amber-200 dark:bg-amber-900 text-slate-900 dark:text-amber-50 border-b border-r border-amber-400/60 whitespace-nowrap min-w-[7.75rem]">
                  Phone
                </th>
                {kits.map((kit) => (
                  <th
                    key={kit.id}
                    className="sticky top-0 z-20 px-1 py-1.5 bg-amber-200 dark:bg-amber-900 text-slate-900 dark:text-amber-50 border-b border-r border-amber-400/60 align-top"
                    title={kit.name}
                  >
                    <KitColumnHeader
                      kit={kit}
                      busy={savingKitId === kit.id}
                      onRename={(name) => onRenameKit(kit.id, name)}
                      onDelete={() => onDeleteKit(kit.id, kit.name)}
                      onSelectColumn={() => selectColumn(kit.id, kit.name)}
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredParties.map((row, rowIdx) => {
                const tagList = parseTags(row.tags);
                return (
                  <tr
                    key={row.id}
                    className={
                      rowIdx % 2 === 0
                        ? 'bg-white dark:bg-slate-900'
                        : 'bg-slate-50/80 dark:bg-slate-800/40'
                    }
                  >
                    <td className="px-2 py-1.5 border-b border-r border-slate-100 dark:border-slate-800 align-top">
                      <div className="text-sm font-medium text-slate-800 dark:text-slate-100 whitespace-normal break-words leading-snug">
                        {row.contact_name || '—'}
                      </div>
                      <ContactTags tags={tagList} />
                    </td>
                    <td className="px-1.5 py-1.5 border-b border-r border-slate-100 dark:border-slate-800 align-top whitespace-nowrap min-w-[7.75rem]">
                      <PhoneCell phone={row.phone} />
                    </td>
                    {kits.map((kit) => {
                      const key = pendingKey(row.id, kit.id);
                      const saved = isSaved(row, kit.name);
                      const isPending = pending.has(key);
                      if (saved) {
                        return (
                          <td
                            key={kit.id}
                            className="p-0 border-b border-r border-amber-500/30 align-middle bg-[var(--theme-primary)]"
                            title="Kit sent"
                          >
                            <div className="flex items-center justify-center min-h-[2.75rem] w-full text-xs font-black text-white tracking-wide">
                              Sent
                            </div>
                          </td>
                        );
                      }
                      return (
                        <td
                          key={kit.id}
                          className="px-0.5 py-1.5 border-b border-r border-slate-100 dark:border-slate-800 text-center align-middle"
                        >
                          <label
                            className={`relative inline-flex items-center justify-center min-h-[1.5rem] min-w-[1.5rem] ${
                              submittingKits ? 'cursor-not-allowed' : 'cursor-pointer'
                            }`}
                            title={
                              isPending
                                ? 'Selected — click Submit to save'
                                : 'Select to send this kit'
                            }
                          >
                            <input
                              type="checkbox"
                              checked={isPending}
                              disabled={submittingKits}
                              onChange={() => togglePending(row.id, kit.id, kit.name, row)}
                              className={`w-4 h-4 accent-[var(--theme-primary)] ${
                                isPending ? 'ring-2 ring-violet-400/80 ring-offset-1' : ''
                              }`}
                            />
                          </label>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}