'use client';

import type { ReactNode, InputHTMLAttributes, Dispatch, SetStateAction } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import LayoutWrapper from '@/components/LayoutWrapper';
import CrmPipelineDashboard from '@/components/crm-pipeline/CrmPipelineDashboard';
import CrmPipelineSalesPerformanceDashboard from '@/components/crm-pipeline/CrmPipelineSalesPerformanceDashboard';
import CrmPipelineKitView from '@/components/crm-pipeline/CrmPipelineKitView';
import CrmLeadOutcomeRibbon, {
  crmLeadHasOutcomeRibbon,
} from '@/components/crm-pipeline/CrmLeadOutcomeRibbon';
import {
  CrmPipelineHostProvider,
  ERP_CRM_HOST_CONFIG,
  useCrmPipelineHost,
  type CrmPipelineHostConfig,
} from '@/components/crm-pipeline/CrmPipelineHostContext';
import { useCrmPipelinePortalChrome } from '@/components/crm-pipeline/CrmPipelinePortalChromeContext';
import { isOutsourceUser } from '@/lib/portalAccess';
import CrmO2dWonModal from '@/components/crm-pipeline/CrmO2dWonModal';
import CrmPipelineOpportunityCostingEditor from '@/components/crm-pipeline/CrmPipelineOpportunityCostingEditor';
import {
  formatCrmCostingItemsForTimeline,
  formatCrmCostingTotalTimeline,
} from '@/lib/crmOpportunityCosting';
import {
  replaceKitNameInCell,
  toggleKitInList,
  type CrmKitCatalogRow,
} from '@/lib/crmPipelineKit';
import { ensureSessionId } from '@/utils/session';
import { useToast } from '@/components/ToastProvider';
import Icon from '@/components/Icon';
import {
  User,
  Briefcase,
  Mail,
  Phone,
  IndianRupee,
  Star,
  Clock,
  StickyNote,
  Tag,
  CheckCircle2,
  Check,
  XCircle,
  Building2,
  MapPin,
  Calendar,
  RefreshCw,
  Minimize2,
  Pencil,
  Wand2,
  Trash2,
  Hand,
  Filter,
  Layers,
  ChevronDown,
  Plus,
  X,
  MoreVertical,
  MessageSquare,
  ListTodo,
  Loader2,
  LayoutDashboard,
  LineChart,
  Package,
  Users,
  type LucideIcon,
} from 'lucide-react';
import {
  CRM_PIPELINE_TAG_NAMES,
  getTagClassName,
  mergeBuiltinAndCustomTags,
  mergeTagNames,
  persistCustomCrmPipelineTag,
  readCustomCrmPipelineTags,
  tagsToString,
} from '@/lib/crmPipelineTags';
import {
  FOLLOW_UP_FILTER_CHIPS,
  followUpBucket,
  leadCardCornerBubbleClass,
  leadCardCornerMenuClass,
  leadCardFollowUpSurface,
  type FollowUpFilter,
} from '@/lib/crmPipelineFollowUp';
import { parseSheetDate } from '@/lib/dateUtils';
import { compareBySequenceThenId } from '@/lib/crmPipelineStageSort';
import { crmExpectedRevenueOf, crmRevenueOf } from '@/lib/crmPipelineDashboard';
import {
  parsePipelineAccessUsernames,
  userCanManageCrmPipeline,
} from '@/lib/crmPipelineAccess';
import {
  CRM_BOARD_GROUP_BY,
  CRM_OPP_FILTER_FIELDS,
  buildGroupedBoardRows,
  collectDistinctFilterValues,
  opportunityMatchesFieldFilters,
  sortOppsForGroupBy,
  type CrmBoardGroupBy,
  type CrmOppFilterField,
} from '@/lib/crmPipelineBoardFilters';

const DASH_SHADOW = 'shadow-[0_2px_4px_rgba(15,23,42,0.12),0_8px_16px_-2px_rgba(15,23,42,0.22)]';
const LIGHT_BG = 'bg-[var(--theme-light)] dark:bg-[var(--theme-primary)]/15';
const LIGHT_BORDER = 'border border-[var(--theme-primary)]/25';
const LIGHT_SURFACE = `${LIGHT_BG} ${LIGHT_BORDER} ${DASH_SHADOW}`;
const PIPELINE_ICON = 'w-4 h-4 shrink-0 text-[var(--theme-primary)] opacity-90';
const BTN_SPINNER = 'w-4 h-4 animate-spin shrink-0';
const LEAD_CARD =
  'p-2.5 pt-2 rounded-md border shadow-sm cursor-grab active:cursor-grabbing hover:shadow-md transition-shadow overflow-hidden';
/** Scrollable lead list inside each stage column */
const STAGE_LEAD_SCROLL =
  'crm-stage-lead-scroll flex-1 min-h-0 overflow-y-auto scroll-smooth overscroll-y-contain';
const QUICK_ADD_CARD =
  'rounded-md border border-slate-200/90 dark:border-slate-600/50 shadow-sm bg-white dark:bg-slate-800 cursor-default shrink-0';
const GHOST_BTN =
  'inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors';
/** Odoo-style: bottom line only, no focus ring box */
/** Default 2-line remark fields; user can drag to resize vertically */
const CRM_REMARK_TEXTAREA =
  'w-full text-sm rounded-lg border border-slate-200 dark:border-slate-600 p-2.5 resize-y min-h-[3.25rem] leading-snug bg-slate-50/90 dark:bg-slate-800/90 placeholder:text-slate-400 focus:ring-2 focus:ring-[var(--theme-primary)]/35 focus:border-[var(--theme-primary)]/40 outline-none';

type CrmActivityTypeKey = 'todo' | 'email' | 'call' | 'meeting';

const CRM_ACTIVITY_TYPES: {
  key: CrmActivityTypeKey;
  label: string;
  icon: LucideIcon;
}[] = [
  { key: 'todo', label: 'Todo', icon: ListTodo },
  { key: 'email', label: 'Email', icon: Mail },
  { key: 'call', label: 'Call', icon: Phone },
  { key: 'meeting', label: 'Meeting', icon: Users },
];

function crmActivityTypeButtonClass(type: CrmActivityTypeKey, active: boolean): string {
  const base =
    'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold border transition-all';
  const map: Record<CrmActivityTypeKey, { on: string; off: string }> = {
    todo: {
      on: 'bg-sky-600 text-white border-sky-600 shadow-md ring-2 ring-sky-300/45',
      off: 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100 dark:bg-sky-950/45 dark:text-sky-200 dark:border-sky-700 dark:hover:bg-sky-900/60',
    },
    email: {
      on: 'bg-violet-600 text-white border-violet-600 shadow-md ring-2 ring-violet-300/45',
      off: 'bg-violet-50 text-violet-800 border-violet-200 hover:bg-violet-100 dark:bg-violet-950/45 dark:text-violet-200 dark:border-violet-700 dark:hover:bg-violet-900/60',
    },
    call: {
      on: 'bg-emerald-600 text-white border-emerald-600 shadow-md ring-2 ring-emerald-300/45',
      off: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/45 dark:text-emerald-200 dark:border-emerald-700 dark:hover:bg-emerald-900/60',
    },
    meeting: {
      on: 'bg-amber-500 text-gray-900 border-amber-500 shadow-md ring-2 ring-amber-300/50',
      off: 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100 dark:bg-amber-950/45 dark:text-amber-200 dark:border-amber-700 dark:hover:bg-amber-900/60',
    },
  };
  return `${base} ${active ? map[type].on : map[type].off}`;
}

const ODDO_INPUT =
  'w-full min-w-0 bg-transparent text-slate-800 dark:text-slate-100 placeholder:text-slate-400 border-0 border-b border-slate-300/90 dark:border-slate-600 rounded-none outline-none shadow-none ring-0 focus:outline-none focus:ring-0 focus:shadow-none focus:border-[var(--theme-primary)] appearance-none';

type Pipeline = {
  id: string;
  name: string;
  sequence?: number;
  owner_username?: string;
};
type AppUserOption = { username: string; full_name?: string; role_name?: string };
type Stage = { id: string; pipeline_id: string; name: string; sequence?: number };
type Opportunity = {
  id: string;
  pipeline_id: string;
  stage_id: string;
  name: string;
  contact_name?: string;
  email?: string;
  phone?: string;
  company?: string;
  city?: string;
  state?: string;
  country?: string;
  expected_revenue?: number | string;
  revenue?: number | string;
  costing?: number | string;
  costing_items?: string;
  priority?: number | string;
  tags?: string;
  salesperson?: string;
  expected_closing?: string;
  notes?: string;
  card_color?: string;
  outcome?: string;
  kit_names?: string;
  created_at?: string;
  updated_at?: string;
};
type Activity = {
  id: string;
  event_type: string;
  summary?: string;
  /** API may return parsed JSON from some layers; normalize before string ops */
  body?: string | Record<string, unknown>;
  activity_type?: string;
  due_date?: string;
  is_done?: string;
  user_name?: string;
  created_at?: string;
  old_value?: string;
  new_value?: string;
  field_name?: string;
};

type OppDraft = {
  name: string;
  contact_name: string;
  email: string;
  phone: string;
  company: string;
  city: string;
  state: string;
  country: string;
  expected_revenue: string;
  revenue: string;
  costing: string;
  costing_items: string;
  salesperson: string;
  expected_closing: string;
  tags: string;
  priority: number;
  notes: string;
};

function jsonSheetField(v: unknown): string {
  if (v == null || v === '') return '';
  if (typeof v === 'string') return v;
  if (Array.isArray(v) || (typeof v === 'object' && v !== null)) {
    try {
      return JSON.stringify(v);
    } catch {
      return '';
    }
  }
  return String(v);
}

function buildOppDraftFrom(opp: Opportunity): OppDraft {
  const strField = (v: unknown) => (v == null ? '' : String(v));
  const numish = (v: unknown) =>
    v != null && v !== '' && String(v).toLowerCase() !== 'null' ? String(v) : '';
  return {
    name: strField(opp.name),
    contact_name: strField(opp.contact_name),
    email: strField(opp.email),
    phone: strField(opp.phone),
    company: strField(opp.company),
    city: strField(opp.city),
    state: strField(opp.state),
    country: strField(opp.country),
    expected_revenue: numish(opp.expected_revenue),
    revenue: numish(opp.revenue),
    costing: numish(opp.costing),
    costing_items: jsonSheetField(opp.costing_items),
    salesperson: strField(opp.salesperson),
    expected_closing: opp.expected_closing ? strField(opp.expected_closing).slice(0, 10) : '',
    tags: strField(opp.tags),
    priority: Number(opp.priority) || 0,
    notes: strField(opp.notes),
  };
}

function formatInr(value: number | string | null | undefined): string {
  const n = Number(value);
  if (!Number.isFinite(n) || n === 0) return '₹ 0';
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);
}

function parseTags(tags?: string): string[] {
  if (!tags) return [];
  return String(tags)
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
}

function digitsOnly(value: unknown): string {
  return String(value ?? '').replace(/\D/g, '');
}

/** All searchable text for one lead in the current pipeline board */
function opportunitySearchText(opp: Opportunity): string {
  const fields = [
    opp.id,
    opp.name,
    opp.contact_name,
    opp.company,
    opp.email,
    opp.phone,
    opp.city,
    opp.state,
    opp.country,
    opp.tags,
    opp.salesperson,
    opp.notes,
    opp.expected_closing,
    opp.revenue,
    opp.expected_revenue,
    opp.costing,
    opp.priority,
    opp.card_color,
    opp.outcome,
  ];
  return fields
    .map((v) => (v == null ? '' : String(v)))
    .join(' ');
}

function opportunityMatchesSearch(opp: Opportunity, query: string): boolean {
  const q = query.trim();
  if (!q) return true;
  const lower = q.toLowerCase();
  const haystack = opportunitySearchText(opp).toLowerCase();
  if (haystack.includes(lower)) return true;
  const qDigits = digitsOnly(q);
  if (qDigits.length >= 2) {
    const digitHaystack = digitsOnly(opportunitySearchText(opp));
    if (digitHaystack.includes(qDigits)) return true;
  }
  return false;
}

function Stars({
  value,
  onChange,
  readOnly,
  size = 18,
}: {
  value: number;
  onChange?: (n: number) => void;
  readOnly?: boolean;
  size?: number;
}) {
  const v = Math.min(3, Math.max(0, Number(value) || 0));
  return (
    <div className="flex gap-1 items-center">
      {[1, 2, 3].map((star) => (
        <button
          key={star}
          type="button"
          disabled={readOnly}
          onClick={() => onChange?.(star === v ? 0 : star)}
          className={readOnly ? 'cursor-default' : 'hover:scale-110'}
        >
          <Star
            size={size}
            className={star <= v ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}
            strokeWidth={size >= 18 ? 1.75 : 1.5}
          />
        </button>
      ))}
    </div>
  );
}

function QuickInputRow({
  icon: IconComp,
  ...props
}: { icon: LucideIcon } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="flex items-center gap-2 py-1.5">
      <IconComp className={PIPELINE_ICON} strokeWidth={1.75} />
      <input className={`flex-1 text-xs ${ODDO_INPUT}`} {...props} />
    </div>
  );
}

function avatarColor(name?: string): string {
  const palette = ['bg-emerald-500', 'bg-teal-500', 'bg-sky-500', 'bg-violet-500', 'bg-amber-500', 'bg-rose-500'];
  const ch = (name || '?').charCodeAt(0);
  return palette[ch % palette.length];
}

function TagPills({ tags, max = 4 }: { tags: string[]; max?: number }) {
  if (!tags.length) return null;
  return (
    <div className="flex flex-wrap gap-1 mt-1.5">
      {tags.slice(0, max).map((t) => (
        <span
          key={t}
          className={`px-1.5 py-0.5 rounded-full text-[9px] font-semibold border ${getTagClassName(t)}`}
        >
          {t}
        </span>
      ))}
    </div>
  );
}

function opportunityRecencyMs(opp: Pick<Opportunity, 'created_at' | 'updated_at' | 'id'>): number {
  const created = parseSheetDate(opp.created_at);
  if (created) {
    const t = new Date(created).getTime();
    if (Number.isFinite(t)) return t;
  }
  const updated = parseSheetDate(opp.updated_at);
  if (updated) {
    const t = new Date(updated).getTime();
    if (Number.isFinite(t)) return t;
  }
  return 0;
}

function compareOpportunitiesNewestFirst(a: Opportunity, b: Opportunity): number {
  const diff = opportunityRecencyMs(b) - opportunityRecencyMs(a);
  if (diff !== 0) return diff;
  return String(b.id).localeCompare(String(a.id));
}

/** CRM display: `19 Nov 26` */
function formatCrmDisplayDate(d?: string | null, withTime = false): string {
  const raw = d != null ? String(d).trim() : '';
  if (!raw) return '';
  const iso = parseSheetDate(raw);
  const dt = iso ? new Date(iso) : new Date(raw.includes('T') ? raw : `${raw}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return raw;
  const datePart = dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
  });
  if (!withTime) return datePart;
  const timePart = dt.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart}, ${timePart}`;
}

function sheetDateToInputValue(d?: string | null): string {
  const iso = parseSheetDate(d);
  if (!iso) {
    const raw = d != null ? String(d).trim() : '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    return '';
  }
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function scheduledActivityFromLog(act: Activity): {
  activity_type: 'todo' | 'email' | 'call' | 'meeting';
  body: string;
  due_date: string;
} {
  const types = ['todo', 'email', 'call', 'meeting'] as const;
  const raw = activityBodyToString(act.body);
  let activity_type: (typeof types)[number] = 'call';
  let body = '';
  let due_date = sheetDateToInputValue(act.due_date);
  try {
    const parsed = JSON.parse(raw) as Record<string, any>;
    if (parsed?.kind === 'scheduled_activity') {
      const t = String(parsed.activity_type || act.activity_type || 'call').toLowerCase();
      if (types.includes(t as (typeof types)[number])) activity_type = t as (typeof types)[number];
      body = String(parsed.body ?? '');
      due_date = sheetDateToInputValue(parsed.due_date || act.due_date);
    }
  } catch {
    if (raw.trim()) body = raw;
    const t = String(act.activity_type || 'call').toLowerCase();
    if (types.includes(t as (typeof types)[number])) activity_type = t as (typeof types)[number];
  }
  return { activity_type, body, due_date };
}

function isOpenCrmScheduledActivity(act: Activity): boolean {
  if (String(act.event_type || '').toLowerCase() !== 'activity') return false;
  return String(act.is_done || 'N').toUpperCase() !== 'Y';
}

function activityTimelineSortTime(act: Activity): number {
  const iso = parseSheetDate(act.created_at);
  const t = iso ? new Date(iso).getTime() : 0;
  return Number.isFinite(t) ? t : 0;
}

function activityDueSortTime(act: Activity): number {
  const iso = parseSheetDate(act.due_date);
  if (!iso) return Number.MAX_SAFE_INTEGER;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : Number.MAX_SAFE_INTEGER;
}

function formatActivityDetailLine(line: string): string {
  const m = line.match(/^Due:\s*(.+)$/i);
  if (m) return `Due: ${formatCrmDisplayDate(m[1].trim())}`;
  return line;
}

function activityBodyToString(body: Activity['body']): string {
  if (body == null || body === '') return '';
  if (typeof body === 'string') return body;
  if (typeof body === 'object') {
    try {
      return JSON.stringify(body);
    } catch {
      return String(body);
    }
  }
  return String(body);
}

function formatActivityBodyDisplay(act: Activity): { title?: string; lines: string[] } {
  const raw = activityBodyToString(act.body);
  if (!raw.trim()) return { lines: [] };
  try {
    const parsed = JSON.parse(raw) as Record<string, any>;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      if (parsed.kind === 'note' && typeof parsed.text === 'string') {
        return { lines: [parsed.text] };
      }
      if (parsed.kind === 'scheduled_activity') {
        const lines: string[] = [];
        if (parsed.body) lines.push(String(parsed.body));
        const dueRaw = parsed.due_date || act.due_date;
        if (dueRaw) lines.push(`Due: ${formatCrmDisplayDate(String(dueRaw))}`);
        return { lines };
      }
      if (parsed.kind === 'activity_done' && parsed.remark) {
        return { title: 'Completion note', lines: [String(parsed.remark)] };
      }
      if (parsed.kind === 'lead_fields' && parsed.changes && typeof parsed.changes === 'object') {
        const changes = parsed.changes as Record<string, { from?: unknown; to?: unknown }>;
        const hasCostingItems = Object.prototype.hasOwnProperty.call(changes, 'costing_items');
        const lines: string[] = [];
        for (const [k, v] of Object.entries(changes)) {
          if (k === 'costing_items') {
            const fromRaw = String(v?.from ?? '').trim();
            if (fromRaw) {
              lines.push('FG costing (before):');
              lines.push(...formatCrmCostingItemsForTimeline(v?.from));
              lines.push('FG costing (after):');
            } else {
              lines.push('FG costing:');
            }
            lines.push(...formatCrmCostingItemsForTimeline(v?.to));
            continue;
          }
          if (k === 'costing' && hasCostingItems) continue;
          if (k === 'costing') {
            lines.push(
              `Costing total: ${formatCrmCostingTotalTimeline(v?.from)} → ${formatCrmCostingTotalTimeline(v?.to)}`
            );
            continue;
          }
          const label = k.replace(/_/g, ' ');
          lines.push(`${label}: "${v?.from ?? ''}" → "${v?.to ?? ''}"`);
        }
        return { title: 'Updated fields', lines };
      }
      if (parsed.kind === 'stage_change') {
        const from = String(parsed.from_label ?? parsed.from_stage_id ?? '');
        const to = String(parsed.to_label ?? parsed.to_stage_id ?? '');
        return { title: 'Stage', lines: [`${from} → ${to}`] };
      }
    }
  } catch {
    /* not JSON */
  }
  return { lines: [raw] };
}

function InlineSpinner({ className }: { className?: string }) {
  return <Loader2 className={className ?? BTN_SPINNER} aria-hidden />;
}

const STAGE_LEAD_BATCH = 15;

async function fetchCrmApi(url: string, init?: RequestInit): Promise<Response> {
  let last: Response | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, init);
    last = res;
    if (res.status !== 503 || attempt === 2) return res;
    await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
  }
  return last!;
}

function StageLeadScrollSentinel({
  stageId,
  hasMore,
  onLoadMore,
}: {
  stageId: string;
  hasMore: boolean;
  onLoadMore: (stageId: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!hasMore) return;
    const el = ref.current;
    const root = el?.closest('[data-stage-lead-scroll]') as HTMLElement | null;
    if (!el || !root) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) onLoadMore(stageId);
      },
      { root, rootMargin: '200px 0px 80px', threshold: 0 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [stageId, hasMore, onLoadMore]);
  if (!hasMore) return null;
  return <div ref={ref} className="h-1 w-full shrink-0" aria-hidden />;
}

function CrmPipelinePageShell({ children }: { children: ReactNode }) {
  const { useErpLayout } = useCrmPipelineHost();
  if (useErpLayout) return <LayoutWrapper>{children}</LayoutWrapper>;
  return <div className="flex flex-col flex-1 min-h-0 w-full">{children}</div>;
}

export function CrmPipelinePageContent() {
  const router = useRouter();
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const host = useCrmPipelineHost();
  const {
    apiBase,
    pageTitle,
    showPipelineDashboard,
    showSalesPerformance,
    showKitView,
    pipelineCreatePolicy,
    strictPipelineAccess,
    requireOutsourceRole,
    plannedEditPolicy,
  } = host;
  const { toolbarEnd } = useCrmPipelinePortalChrome();

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [selectedPipelineId, setSelectedPipelineId] = useState<string>('');
  const [stages, setStages] = useState<Stage[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [openActivities, setOpenActivities] = useState<Record<string, Activity>>({});
  const [myOnly, setMyOnly] = useState(false);
  const [filterUnassigned, setFilterUnassigned] = useState(false);
  const [filterPanelField, setFilterPanelField] = useState<CrmOppFilterField>('salesperson');
  const [fieldFilters, setFieldFilters] = useState<Partial<Record<CrmOppFilterField, string[]>>>({});
  const [fieldValueSearch, setFieldValueSearch] = useState('');
  const [boardGroupBy, setBoardGroupBy] = useState<CrmBoardGroupBy>('none');
  const [search, setSearch] = useState('');
  const [stageLeadVisible, setStageLeadVisible] = useState<Record<string, number>>({});
  const [viewMode, setViewMode] = useState<'board' | 'pipelineDashboard' | 'salesPerformance' | 'kit'>(
    'board'
  );
  const [kitCatalog, setKitCatalog] = useState<CrmKitCatalogRow[]>([]);
  const [kitsLoading, setKitsLoading] = useState(false);
  const [submittingKits, setSubmittingKits] = useState(false);
  const [addingKit, setAddingKit] = useState(false);
  const [savingKitId, setSavingKitId] = useState<string | null>(null);

  useEffect(() => {
    if (viewMode === 'pipelineDashboard' && !showPipelineDashboard) setViewMode('board');
    if (viewMode === 'salesPerformance' && !showSalesPerformance) setViewMode('board');
    if (viewMode === 'kit' && !showKitView) setViewMode('board');
  }, [showPipelineDashboard, showSalesPerformance, showKitView, viewMode]);
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const [pipelineDropdownOpen, setPipelineDropdownOpen] = useState(false);
  const [stageMenuAnchor, setStageMenuAnchor] = useState<{ top: number; left: number } | null>(null);
  const [leadMenuOppId, setLeadMenuOppId] = useState<string | null>(null);
  const [leadMenuAnchor, setLeadMenuAnchor] = useState<{ top: number; left: number } | null>(null);

  const [showNewPipeline, setShowNewPipeline] = useState(false);
  const [newPipelineName, setNewPipelineName] = useState('');
  const [newStageName, setNewStageName] = useState('');
  const [addingStage, setAddingStage] = useState(false);

  const [quickAddStageId, setQuickAddStageId] = useState<string | null>(null);
  const [quickForm, setQuickForm] = useState({
    contact_name: '',
    name: '',
    email: '',
    phone: '',
    expected_revenue: '',
    revenue: '',
    costing: '',
    costing_items: '',
  });

  const [selectedOpp, setSelectedOpp] = useState<Opportunity | null>(null);
  const [oppDraft, setOppDraft] = useState<OppDraft | null>(null);
  const [submittingLead, setSubmittingLead] = useState(false);
  const [creatingPipeline, setCreatingPipeline] = useState(false);
  const [quickAddingOpp, setQuickAddingOpp] = useState(false);
  const [movingOppId, setMovingOppId] = useState<string | null>(null);
  const [movingToStageId, setMovingToStageId] = useState<string | null>(null);
  const [settingOutcome, setSettingOutcome] = useState<'won' | 'lost' | null>(null);
  const [o2dWonModalOpen, setO2dWonModalOpen] = useState(false);
  const [submittingNote, setSubmittingNote] = useState(false);
  const [schedulingActivity, setSchedulingActivity] = useState(false);
  const [markingActivityId, setMarkingActivityId] = useState<string | null>(null);
  const [activityMarkDoneId, setActivityMarkDoneId] = useState<string | null>(null);
  const [markDoneRemark, setMarkDoneRemark] = useState('');
  const [markDoneNextRemark, setMarkDoneNextRemark] = useState('');
  const [markDoneNextDate, setMarkDoneNextDate] = useState('');
  const [markDoneStep, setMarkDoneStep] = useState<'choose' | 'form'>('choose');
  const [markDoneIntent, setMarkDoneIntent] = useState<'done' | 'schedule_next' | null>(null);
  const [markDoneNextType, setMarkDoneNextType] = useState<'todo' | 'email' | 'call' | 'meeting'>('call');
  const [updatingActivityId, setUpdatingActivityId] = useState<string | null>(null);
  const [activityInlineId, setActivityInlineId] = useState<string | null>(null);
  const [activityInlineMode, setActivityInlineMode] = useState<'reschedule' | 'edit'>('edit');
  const [activityInlineDraft, setActivityInlineDraft] = useState({
    activity_type: 'call' as 'todo' | 'email' | 'call' | 'meeting',
    due_date: '',
    body: '',
  });
  const [deletingOppId, setDeletingOppId] = useState<string | null>(null);
  const [renamingStageId, setRenamingStageId] = useState<string | null>(null);
  const [deletingStageId, setDeletingStageId] = useState<string | null>(null);
  const [reorderingStages, setReorderingStages] = useState(false);
  const [stageFollowUpFilters, setStageFollowUpFilters] = useState<Record<string, FollowUpFilter>>({});
  const [newPipelineAccessUsernames, setNewPipelineAccessUsernames] = useState<string[]>([]);
  const [showEditPipeline, setShowEditPipeline] = useState(false);
  const [editPipelineName, setEditPipelineName] = useState('');
  const [editPipelineAccessUsernames, setEditPipelineAccessUsernames] = useState<string[]>([]);
  const [savingPipelineSettings, setSavingPipelineSettings] = useState(false);
  const [pipelineUserOptions, setPipelineUserOptions] = useState<AppUserOption[]>([]);
  const [drawerMotionEntered, setDrawerMotionEntered] = useState(false);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [chatterTab, setChatterTab] = useState<'note' | 'activity'>('note');
  const [noteText, setNoteText] = useState('');
  const [activityForm, setActivityForm] = useState({
    activity_type: 'call' as 'todo' | 'email' | 'call' | 'meeting',
    due_date: '',
    body: '',
  });

  const [dragOppId, setDragOppId] = useState<string | null>(null);
  const [dragStageId, setDragStageId] = useState<string | null>(null);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);
  const [stageMenuId, setStageMenuId] = useState<string | null>(null);
  const [editStageName, setEditStageName] = useState('');
  const [stageEditInline, setStageEditInline] = useState<string | null>(null);
  const [foldedStageIds, setFoldedStageIds] = useState<Set<string>>(new Set());
  const [showTagModal, setShowTagModal] = useState(false);
  const [tagSearch, setTagSearch] = useState('');
  const [tagDropdownOpen, setTagDropdownOpen] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [customTagNames, setCustomTagNames] = useState<string[]>([]);
  const quickAddRef = useRef<HTMLDivElement>(null);
  const tagPickerRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const filterBarRef = useRef<HTMLDivElement>(null);
  const pipelineDropdownRef = useRef<HTMLDivElement>(null);
  const leadMenuRef = useRef<HTMLDivElement>(null);

  const userPayload = useMemo(
    () =>
      currentUser
        ? {
            id: currentUser.id,
            username: currentUser.username,
            full_name: currentUser.full_name,
            role_name: currentUser.role_name,
          }
        : undefined,
    [currentUser]
  );

  const isPipelineAdmin = useMemo(
    () => String(currentUser?.role_name || '').trim().toLowerCase() === 'admin',
    [currentUser?.role_name]
  );

  const canCreatePipeline = useMemo(() => {
    if (pipelineCreatePolicy === 'any_authenticated') return Boolean(currentUser?.username);
    return isPipelineAdmin;
  }, [pipelineCreatePolicy, isPipelineAdmin, currentUser?.username]);

  const pipelineAccessSuffix = useCallback(() => {
    if (!strictPipelineAccess || !currentUser?.username) return '';
    return `&username=${encodeURIComponent(currentUser.username)}`;
  }, [strictPipelineAccess, currentUser?.username]);

  const isPipelineAdminEffective = strictPipelineAccess ? false : isPipelineAdmin;

  const canEditSalesPerformancePlanned =
    plannedEditPolicy === 'authenticated' ? Boolean(currentUser?.username) : isPipelineAdmin;

  const loadPipelines = useCallback(
    async (user?: { username?: string; role_name?: string } | null): Promise<string> => {
      const u = user ?? currentUser;
      const qs = new URLSearchParams();
      if (u?.username) qs.set('username', String(u.username));
      if (u?.role_name) qs.set('role', String(u.role_name));
      const res = await fetchCrmApi(
        qs.toString() ? `${apiBase}/pipelines?${qs}` : `${apiBase}/pipelines`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load pipelines');
      const list: Pipeline[] = (data.pipelines || []).map((p: Pipeline) => ({
        ...p,
        id: String(p.id),
      }));
      setPipelines(list);
      let resolvedId = list[0]?.id || '';
      setSelectedPipelineId((prev) => {
        resolvedId = prev && list.some((p) => p.id === prev) ? prev : list[0]?.id || '';
        return resolvedId;
      });
      return resolvedId;
    },
    [currentUser, apiBase]
  );

  const loadBoard = useCallback(async (pipelineId: string) => {
    if (!pipelineId) return;
    const mine = myOnly && currentUser?.username ? currentUser.username : undefined;
    const accessQ = pipelineAccessSuffix();
    const [stRes, opRes] = await Promise.all([
      fetchCrmApi(`${apiBase}/stages?pipelineId=${encodeURIComponent(pipelineId)}${accessQ}`),
      fetchCrmApi(
        `${apiBase}/opportunities?pipelineId=${encodeURIComponent(pipelineId)}&outcome=board${mine ? `&mine=${encodeURIComponent(mine)}` : ''}${accessQ}`
      ),
    ]);
    const stData = await stRes.json();
    const opData = await opRes.json();
    if (!stRes.ok) throw new Error(stData.error);
    if (!opRes.ok) throw new Error(opData.error);
    setStages(stData.stages || []);
    setOpportunities(opData.opportunities || []);
    setOpenActivities(opData.openActivities || {});
    setStageLeadVisible({});
  }, [myOnly, currentUser?.username, apiBase, pipelineAccessSuffix]);

  const loadMoreStageLeads = useCallback((stageId: string) => {
    setStageLeadVisible((prev) => ({
      ...prev,
      [stageId]: (prev[stageId] ?? STAGE_LEAD_BATCH) + STAGE_LEAD_BATCH,
    }));
  }, []);

  const loadActivities = useCallback(async (oppId: string) => {
    const res = await fetch(
      `${apiBase}/activities?opportunityId=${encodeURIComponent(oppId)}${pipelineAccessSuffix()}`
    );
    const data = await res.json();
    if (res.ok) setActivities(data.activities || []);
  }, [apiBase, pipelineAccessSuffix]);

  useEffect(() => {
    setCustomTagNames(readCustomCrmPipelineTags());
  }, []);

  const allTagNames = useMemo(
    () => mergeBuiltinAndCustomTags(customTagNames),
    [customTagNames]
  );

  const applyLeadTag = useCallback(
    (name: string, opts?: { closeModal?: boolean }) => {
      if (!oppDraft) return;
      const trimmed = name.trim();
      if (!trimmed) return;
      const current = parseTags(oppDraft.tags);
      if (current.some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
        toast.info(`"${trimmed}" is already on this lead`);
        if (opts?.closeModal) {
          setShowTagModal(false);
          setTagSearch('');
        }
        return;
      }
      const next = mergeTagNames(current, trimmed);
      setOppDraft((d) => d && { ...d, tags: tagsToString(next) });
      toast.success(`Tag "${trimmed}" added — click Submit to save on the lead`);
      if (opts?.closeModal) {
        setShowTagModal(false);
        setTagSearch('');
      }
    },
    [oppDraft, toast]
  );

  const createLeadTag = useCallback(() => {
    const trimmed = newTagName.trim();
    if (!trimmed || !oppDraft) return;
    const isNewInCatalog = !allTagNames.some((n) => n.toLowerCase() === trimmed.toLowerCase());
    const updated = persistCustomCrmPipelineTag(trimmed);
    setCustomTagNames(updated);
    setNewTagName('');
    const current = parseTags(oppDraft.tags);
    if (current.some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
      toast.info(`"${trimmed}" is already on this lead`);
      setShowTagModal(false);
      setTagSearch('');
      return;
    }
    const next = mergeTagNames(current, trimmed);
    setOppDraft((d) => d && { ...d, tags: tagsToString(next) });
    setShowTagModal(false);
    setTagSearch('');
    toast.success(
      isNewInCatalog
        ? `Tag "${trimmed}" added and saved to your tag list on this browser — click Submit to save on the lead`
        : `Tag "${trimmed}" added — click Submit to save on the lead`
    );
  }, [newTagName, oppDraft, toast, allTagNames]);

  useEffect(() => {
    const init = async () => {
      try {
        setLoading(true);
        const sessionId = ensureSessionId();
        const authRes = await fetch('/api/auth', { headers: { 'x-session-id': sessionId } });
        const auth = await authRes.json();
        if (!auth.authenticated) {
          router.push('/login');
          return;
        }
        if (requireOutsourceRole && !isOutsourceUser(auth.user?.role_name)) {
          router.replace('/dashboard');
          return;
        }
        setCurrentUser(auth.user);
        await loadPipelines(auth.user);
      } catch (e) {
        console.error(e);
        toastRef.current.error('Failed to load CRM Pipeline');
      } finally {
        setLoading(false);
      }
    };
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount; loadPipelines must not depend on selectedPipelineId
  }, [router]);

  useEffect(() => {
    setStageFollowUpFilters({});
    setStageLeadVisible({});
  }, [selectedPipelineId]);

  useEffect(() => {
    setStageLeadVisible({});
  }, [search, myOnly, filterUnassigned, fieldFilters, boardGroupBy, stageFollowUpFilters]);

  useEffect(() => {
    if (!selectedPipelineId || (viewMode !== 'board' && viewMode !== 'kit')) return;
    let cancelled = false;
    loadBoard(selectedPipelineId).catch((e) => {
      if (cancelled) return;
      console.error(e);
      toastRef.current.error(
        String(e?.message || '').includes('rate limit')
          ? String(e.message)
          : 'Failed to load board'
      );
    });
    return () => {
      cancelled = true;
    };
  }, [selectedPipelineId, loadBoard, viewMode]);

  const loadKitCatalog = useCallback(async () => {
    setKitsLoading(true);
    try {
      const res = await fetch(`${apiBase}/kits`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load kits');
      setKitCatalog(
        (data.kits || []).map((k: CrmKitCatalogRow) => ({
          id: String(k.id),
          name: String(k.name),
          sequence: Number(k.sequence) || 0,
        }))
      );
    } catch (e: unknown) {
      console.error(e);
      toastRef.current.error(e instanceof Error ? e.message : 'Failed to load kits');
    } finally {
      setKitsLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    if (viewMode !== 'kit' || !showKitView) return;
    void loadKitCatalog();
  }, [viewMode, showKitView, loadKitCatalog]);

  useEffect(() => {
    if (selectedOpp) loadActivities(selectedOpp.id);
  }, [selectedOpp, loadActivities]);

  const timelineActivities = useMemo(() => {
    const open: Activity[] = [];
    const rest: Activity[] = [];
    for (const act of activities) {
      if (isOpenCrmScheduledActivity(act)) open.push(act);
      else rest.push(act);
    }
    open.sort((a, b) => {
      const dueDiff = activityDueSortTime(a) - activityDueSortTime(b);
      if (dueDiff !== 0) return dueDiff;
      return activityTimelineSortTime(b) - activityTimelineSortTime(a);
    });
    rest.sort((a, b) => activityTimelineSortTime(b) - activityTimelineSortTime(a));
    return [...open, ...rest];
  }, [activities]);

  useEffect(() => {
    if (selectedOpp) {
      setOppDraft(buildOppDraftFrom(selectedOpp));
    } else {
      setOppDraft(null);
      setDrawerMotionEntered(false);
    }
  }, [selectedOpp]);

  useEffect(() => {
    if (selectedOpp?.id) setDrawerMotionEntered(false);
  }, [selectedOpp?.id]);

  useEffect(() => {
    if (!quickAddStageId) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-pipeline-quick-add-trigger]')) return;
      if (quickAddRef.current?.contains(target)) return;
      setQuickAddStageId(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [quickAddStageId]);

  const stageMenuStage = useMemo(
    () => stages.find((s) => s.id === stageMenuId) ?? null,
    [stages, stageMenuId]
  );

  const leadMenuOpp = useMemo(
    () => opportunities.find((o) => o.id === leadMenuOppId) ?? null,
    [opportunities, leadMenuOppId]
  );

  const stageProgressItems = useMemo(() => {
    return [...stages].sort(compareBySequenceThenId).map((s, idx) => ({ stage: s, order: idx + 1 }));
  }, [stages]);

  useEffect(() => {
    if (!tagDropdownOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (tagPickerRef.current?.contains(t)) return;
      setTagDropdownOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [tagDropdownOpen]);

  useEffect(() => {
    if (!filterPanelOpen && !pipelineDropdownOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (filterBarRef.current?.contains(t)) return;
      if (pipelineDropdownRef.current?.contains(t)) return;
      setFilterPanelOpen(false);
      setPipelineDropdownOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [filterPanelOpen, pipelineDropdownOpen]);

  useEffect(() => {
    if (!leadMenuOppId) return;
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (leadMenuRef.current?.contains(t)) return;
      if (t.closest('[data-lead-menu-trigger]')) return;
      setLeadMenuOppId(null);
      setLeadMenuAnchor(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [leadMenuOppId]);

  const selectedPipeline = useMemo(
    () => pipelines.find((p) => p.id === selectedPipelineId) ?? null,
    [pipelines, selectedPipelineId]
  );

  const canManageSelectedPipeline = useMemo(() => {
    if (!selectedPipeline || !currentUser?.username) return false;
    return userCanManageCrmPipeline(
      selectedPipeline,
      currentUser.username,
      isPipelineAdminEffective
    );
  }, [selectedPipeline, currentUser?.username, isPipelineAdminEffective]);

  const toggleUsernameInAccessList = useCallback(
    (username: string, setter: Dispatch<SetStateAction<string[]>>) => {
      const key = username.trim().toLowerCase();
      if (!key) return;
      setter((prev) => {
        const has = prev.some((u) => u.toLowerCase() === key);
        if (has) return prev.filter((u) => u.toLowerCase() !== key);
        return [...prev, username.trim()];
      });
    },
    []
  );

  const openPipelineSettings = useCallback(
    (pipeline?: Pipeline | null) => {
      const target = pipeline ?? selectedPipeline;
      if (!target) return;
      if (
        !userCanManageCrmPipeline(target, currentUser?.username || '', isPipelineAdminEffective)
      ) {
        return;
      }
      setPipelineDropdownOpen(false);
      if (target.id !== selectedPipelineId) {
        setSelectedPipelineId(target.id);
      }
      setEditPipelineName(target.name);
      setEditPipelineAccessUsernames(parsePipelineAccessUsernames(target));
      setShowEditPipeline(true);
    },
    [selectedPipeline, selectedPipelineId, currentUser?.username, isPipelineAdminEffective]
  );

  const renderPipelineUserAccessPicker = (
    selected: string[],
    onToggle: (username: string) => void
  ) => (
    <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-600 divide-y divide-slate-100 dark:divide-slate-700 mb-3 custom-scrollbar">
      {pipelineUserOptions.length === 0 ? (
        <p className="px-3 py-2 text-xs text-slate-500">Loading users…</p>
      ) : (
        pipelineUserOptions.map((u) => {
          const checked = selected.some((x) => x.toLowerCase() === u.username.toLowerCase());
          return (
            <label
              key={u.username}
              className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 text-sm"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onToggle(u.username)}
                className="rounded border-slate-300"
              />
              <span className="truncate">
                {u.full_name ? `${u.full_name}` : u.username}
                <span className="text-slate-400 text-xs ml-1">({u.username})</span>
              </span>
            </label>
          );
        })
      )}
    </div>
  );

  const stageNameById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of stages) map[s.id] = s.name;
    return map;
  }, [stages]);

  const hasActiveFieldFilters = useMemo(
    () => CRM_OPP_FILTER_FIELDS.some((f) => (fieldFilters[f.key]?.length ?? 0) > 0),
    [fieldFilters]
  );

  const filterFieldValueOptions = useMemo(() => {
    if (!filterPanelField) return [];
    return collectDistinctFilterValues(opportunities, filterPanelField, stageNameById);
  }, [opportunities, filterPanelField, stageNameById]);

  const filteredFieldValueOptions = useMemo(() => {
    const q = fieldValueSearch.trim().toLowerCase();
    if (!q) return filterFieldValueOptions;
    return filterFieldValueOptions.filter(
      (o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q)
    );
  }, [filterFieldValueOptions, fieldValueSearch]);

  const toggleFieldFilterValue = useCallback((field: CrmOppFilterField, value: string) => {
    setFieldFilters((prev) => {
      const cur = prev[field] || [];
      const has = cur.includes(value);
      const next = has ? cur.filter((v) => v !== value) : [...cur, value];
      return { ...prev, [field]: next.length ? next : undefined };
    });
  }, []);

  const baseFilteredOpps = useMemo(() => {
    let list = opportunities;
    if (myOnly && currentUser?.username) {
      const mine = String(currentUser.username).toLowerCase();
      const name = String(currentUser.full_name || '').toLowerCase();
      list = list.filter((o) => {
        const sp = String(o.salesperson || '').toLowerCase();
        return sp === mine || sp.includes(mine) || (name && sp.includes(name));
      });
    }
    if (filterUnassigned) {
      list = list.filter((o) => !String(o.salesperson || '').trim());
    }
    list = list.filter((o) => opportunityMatchesFieldFilters(o, fieldFilters));
    const q = search.trim();
    if (!q) return list;
    return list.filter((o) => opportunityMatchesSearch(o, q));
  }, [opportunities, search, myOnly, filterUnassigned, fieldFilters, currentUser]);

  const kitPartyRows = useMemo(
    () => [...baseFilteredOpps].sort(compareOpportunitiesNewestFirst),
    [baseFilteredOpps]
  );

  const kitCatalogOrder = useMemo(() => kitCatalog.map((k) => k.name), [kitCatalog]);

  const oppsByStageBase = useMemo(() => {
    const map: Record<string, Opportunity[]> = {};
    for (const s of stages) map[s.id] = [];
    for (const o of baseFilteredOpps) {
      if (map[o.stage_id]) map[o.stage_id].push(o);
    }
    for (const sid of Object.keys(map)) {
      map[sid].sort(compareOpportunitiesNewestFirst);
    }
    return map;
  }, [stages, baseFilteredOpps]);

  const stageFollowUpCounts = useMemo(() => {
    const out: Record<string, { future: number; today: number; past: number; none: number }> = {};
    for (const s of stages) {
      const counts = { future: 0, today: 0, past: 0, none: 0 };
      for (const o of oppsByStageBase[s.id] || []) {
        counts[followUpBucket(openActivities[o.id]?.due_date)]++;
      }
      out[s.id] = counts;
    }
    return out;
  }, [stages, oppsByStageBase, openActivities]);

  const displayStages = useMemo(() => {
    if (!dragStageId || !dragOverStageId || dragStageId === dragOverStageId) return stages;
    const list = [...stages];
    const fromIdx = list.findIndex((s) => s.id === dragStageId);
    const toIdx = list.findIndex((s) => s.id === dragOverStageId);
    if (fromIdx < 0 || toIdx < 0) return stages;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    return list;
  }, [stages, dragStageId, dragOverStageId]);

  const oppsByStage = useMemo(() => {
    const map: Record<string, Opportunity[]> = {};
    for (const s of stages) {
      const list = oppsByStageBase[s.id] || [];
      const filter = stageFollowUpFilters[s.id] || 'all';
      const followFiltered =
        filter === 'all'
          ? list
          : list.filter((o) => followUpBucket(openActivities[o.id]?.due_date) === filter);
      map[s.id] = sortOppsForGroupBy(followFiltered, boardGroupBy, stageNameById);
    }
    return map;
  }, [stages, oppsByStageBase, stageFollowUpFilters, openActivities, boardGroupBy, stageNameById]);

  const stageTotals = useMemo(() => {
    const totals: Record<string, { revenue: number }> = {};
    for (const s of stages) {
      const list = oppsByStage[s.id] || [];
      totals[s.id] = {
        revenue: list.reduce((sum, o) => sum + crmExpectedRevenueOf(o), 0),
      };
    }
    return totals;
  }, [stages, oppsByStage]);

  const refreshAll = async () => {
    await loadPipelines();
    if (selectedPipelineId) await loadBoard(selectedPipelineId);
    if (selectedOpp) await loadActivities(selectedOpp.id);
  };

  useEffect(() => {
    if (!showNewPipeline && !showEditPipeline) return;
    if (showNewPipeline && !canCreatePipeline) return;
    let cancelled = false;
    (async () => {
      try {
        if (strictPipelineAccess && currentUser?.username) {
          setPipelineUserOptions([
            {
              username: currentUser.username,
              full_name: currentUser.full_name,
              role_name: currentUser.role_name,
            },
          ]);
          if (showNewPipeline) {
            setNewPipelineAccessUsernames([currentUser.username]);
          }
          return;
        }
        const res = await fetch('/api/users');
        const data = await res.json();
        if (!res.ok || cancelled) return;
        const list: AppUserOption[] = (data.users || [])
          .map((u: any) => ({
            username: String(u.username || ''),
            full_name: u.full_name,
            role_name: u.role_name,
          }))
          .filter((u: AppUserOption) => u.username);
        setPipelineUserOptions(list);
        if (list.length && showNewPipeline) {
          setNewPipelineAccessUsernames((prev) => {
            if (prev.length) return prev;
            const me = currentUser?.username;
            if (me && list.some((u) => u.username === me)) return [me];
            return [list[0].username];
          });
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [showNewPipeline, showEditPipeline, canCreatePipeline, currentUser?.username, strictPipelineAccess, currentUser?.full_name, currentUser?.role_name]);

  const handleSavePipelineSettings = async () => {
    if (!selectedPipelineId || !editPipelineName.trim()) {
      toast.error('Pipeline name is required');
      return;
    }
    if (editPipelineAccessUsernames.length === 0) {
      toast.error('Select at least one user with access');
      return;
    }
    if (savingPipelineSettings) return;
    setSavingPipelineSettings(true);
    try {
      const res = await fetch(`${apiBase}/pipelines`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedPipelineId,
          name: editPipelineName.trim(),
          access_usernames: editPipelineAccessUsernames,
          user: userPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success('Pipeline updated');
      setShowEditPipeline(false);
      await refreshAll();
    } catch (e: any) {
      toast.error(e.message || 'Failed to update pipeline');
    } finally {
      setSavingPipelineSettings(false);
    }
  };

  const handleCreatePipeline = async () => {
    if (!newPipelineName.trim()) return;
    if (!canCreatePipeline) {
      toast.error('You cannot create pipelines');
      return;
    }
    if (newPipelineAccessUsernames.length === 0) {
      toast.error('Select at least one user with access');
      return;
    }
    if (creatingPipeline) return;
    setCreatingPipeline(true);
    try {
      const res = await fetch(`${apiBase}/pipelines`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newPipelineName,
          user: userPayload,
          access_usernames: newPipelineAccessUsernames,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success('Pipeline created');
      setShowNewPipeline(false);
      setNewPipelineName('');
      setNewPipelineAccessUsernames([]);
      setSelectedPipelineId(data.pipeline.id);
      await refreshAll();
    } catch (e: any) {
      toast.error(e.message || 'Failed');
    } finally {
      setCreatingPipeline(false);
    }
  };

  const handleAddStage = async () => {
    const name = newStageName.trim();
    if (!name) {
      toast.error('Enter a stage name');
      return;
    }
    if (addingStage) return;
    setAddingStage(true);
    try {
      let pipelineId = selectedPipelineId;
      if (!pipelineId) {
        pipelineId = await loadPipelines();
      }
      if (!pipelineId) {
        toast.error('Create a pipeline first, then add stages.');
        setShowNewPipeline(true);
        return;
      }
      const res = await fetch(`${apiBase}/stages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pipelineId, name, user: userPayload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add stage');
      const stage = data.stage
        ? { ...data.stage, id: String(data.stage.id), pipeline_id: String(data.stage.pipeline_id) }
        : null;
      if (stage) {
        setStages((prev) => [...prev, stage].sort(compareBySequenceThenId));
      }
      setNewStageName('');
      toast.success(`Stage “${name}” added`);
      await loadBoard(pipelineId);
    } catch (e: any) {
      toast.error(e.message || 'Failed to add stage');
    } finally {
      setAddingStage(false);
    }
  };

  const handleQuickAdd = async (stageId: string) => {
    if (!selectedPipelineId) return;
    if (quickAddingOpp) return;
    setQuickAddingOpp(true);
    try {
      const res = await fetch(`${apiBase}/opportunities`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pipeline_id: selectedPipelineId,
          stage_id: stageId,
          ...quickForm,
          salesperson: userPayload?.full_name || userPayload?.username,
          user: userPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success('Opportunity added');
      setQuickAddStageId(null);
      setQuickForm({
        contact_name: '',
        name: '',
        email: '',
        phone: '',
        expected_revenue: '',
        revenue: '',
        costing: '',
        costing_items: '',
      });
      await loadBoard(selectedPipelineId);
    } catch (e: any) {
      toast.error(e.message || 'Failed');
    } finally {
      setQuickAddingOpp(false);
    }
  };

  const closeOpportunityDrawer = () => {
    setSelectedOpp(null);
    setShowTagModal(false);
    setTagDropdownOpen(false);
    setTagSearch('');
    setActivityInlineId(null);
    setActivityMarkDoneId(null);
    setMarkDoneRemark('');
    setMarkDoneNextRemark('');
    setMarkDoneNextDate('');
    setMarkDoneStep('choose');
    setMarkDoneIntent(null);
    setMarkDoneNextType('call');
  };

  const moveToStage = async (oppId: string, stageId: string) => {
    if (movingOppId) return;
    setMovingOppId(oppId);
    setMovingToStageId(stageId);
    try {
      const res = await fetch(`${apiBase}/opportunities`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: oppId, stage_id: stageId, user: userPayload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setOpportunities((prev) =>
        prev.map((o) => (o.id === oppId ? { ...o, stage_id: stageId, ...(data.opportunity || {}) } : o))
      );
      if (selectedOpp && String(selectedOpp.id) === String(oppId)) {
        void loadActivities(oppId);
        closeOpportunityDrawer();
      }
    } catch (e: any) {
      toast.error(e.message || 'Failed to move');
    } finally {
      setMovingOppId(null);
      setMovingToStageId(null);
    }
  };

  const patchLead = async (
    oppId: string,
    updates: Partial<Opportunity>,
    current?: Opportunity | null,
    opts?: { successToast?: string }
  ): Promise<boolean> => {
    const base = current ?? opportunities.find((o) => o.id === oppId);
    if (!base) return false;
    const hasChange = Object.entries(updates).some(
      ([key, val]) => String(base[key as keyof Opportunity] ?? '') !== String(val ?? '')
    );
    if (!hasChange) return true;
    try {
      const res = await fetch(`${apiBase}/opportunities`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: oppId, user: userPayload, ...updates }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setOpportunities((prev) =>
        prev.map((o) => (o.id === oppId ? { ...o, ...updates, ...(data.opportunity || {}) } : o))
      );
      if (selectedOpp?.id === oppId) {
        setSelectedOpp((prev) =>
          prev && prev.id === oppId
            ? { ...prev, ...updates, ...(data.opportunity || {}) }
            : prev
        );
        void loadActivities(oppId);
      }
      if (opts?.successToast) toast.success(opts.successToast);
      return true;
    } catch (e: any) {
      toast.error(e.message || 'Update failed');
      return false;
    }
  };

  const handleSubmitKitPending = async (
    entries: { oppId: string; kitName: string }[]
  ) => {
    if (!entries.length || submittingKits) return;
    setSubmittingKits(true);
    try {
      const byOpp = new Map<string, string[]>();
      for (const { oppId, kitName } of entries) {
        const list = byOpp.get(oppId) ?? [];
        list.push(kitName);
        byOpp.set(oppId, list);
      }
      let saved = 0;
      for (const [oppId, kitNames] of byOpp) {
        const opp = opportunities.find((o) => o.id === oppId);
        if (!opp) continue;
        let next = opp.kit_names;
        for (const kitName of kitNames) {
          next = toggleKitInList(next, kitName, true, kitCatalogOrder);
        }
        const ok = await patchLead(oppId, { kit_names: next }, opp);
        if (ok) saved += kitNames.length;
      }
      if (saved > 0) {
        toast.success(
          saved === 1 ? '1 kit submitted' : `${saved} kits submitted`
        );
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed to submit kits');
    } finally {
      setSubmittingKits(false);
    }
  };

  const handleAddKit = async (name: string) => {
    if (addingKit) return;
    setAddingKit(true);
    try {
      const res = await fetch(`${apiBase}/kits`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add kit');
      toast.success(`Kit “${data.kit?.name || name}” added`);
      await loadKitCatalog();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed to add kit');
    } finally {
      setAddingKit(false);
    }
  };

  const refreshKitPartiesFromBoard = async () => {
    if (selectedPipelineId) await loadBoard(selectedPipelineId);
  };

  const handleRenameKit = async (kitId: string, name: string) => {
    const prev = kitCatalog.find((k) => k.id === kitId);
    if (!prev || savingKitId) return;
    setSavingKitId(kitId);
    try {
      const res = await fetch(`${apiBase}/kits`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: kitId, name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to rename kit');
      const oldName = prev.name;
      setOpportunities((opps) =>
        opps.map((o) => ({
          ...o,
          kit_names: replaceKitNameInCell(o.kit_names, oldName, name),
        }))
      );
      toast.success('Kit renamed');
      await loadKitCatalog();
      await refreshKitPartiesFromBoard();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed to rename kit');
    } finally {
      setSavingKitId(null);
    }
  };

  const handleDeleteKit = async (kitId: string, kitName: string) => {
    if (savingKitId) return;
    setSavingKitId(kitId);
    try {
      const res = await fetch(`${apiBase}/kits`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: kitId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete kit');
      setOpportunities((opps) =>
        opps.map((o) => ({
          ...o,
          kit_names: replaceKitNameInCell(o.kit_names, kitName, null),
        }))
      );
      toast.success('Kit deleted');
      await loadKitCatalog();
      await refreshKitPartiesFromBoard();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed to delete kit');
    } finally {
      setSavingKitId(null);
    }
  };

  const submitLeadUpdates = async () => {
    if (!selectedOpp || !oppDraft) return;
    const base = buildOppDraftFrom(selectedOpp);
    const updates: Record<string, string | number> = {};
    if (oppDraft.name !== base.name) updates.name = oppDraft.name;
    if (oppDraft.contact_name !== base.contact_name) updates.contact_name = oppDraft.contact_name;
    if (oppDraft.email !== base.email) updates.email = oppDraft.email;
    if (oppDraft.phone !== base.phone) updates.phone = oppDraft.phone;
    if (oppDraft.company !== base.company) updates.company = oppDraft.company;
    if (oppDraft.city !== base.city) updates.city = oppDraft.city;
    if (oppDraft.state !== base.state) updates.state = oppDraft.state;
    if (oppDraft.country !== base.country) updates.country = oppDraft.country;
    if (oppDraft.expected_revenue !== base.expected_revenue) updates.expected_revenue = oppDraft.expected_revenue;
    if (oppDraft.revenue !== base.revenue) updates.revenue = oppDraft.revenue;
    if (oppDraft.costing !== base.costing) updates.costing = oppDraft.costing;
    if (oppDraft.costing_items !== base.costing_items) updates.costing_items = oppDraft.costing_items;
    if (oppDraft.salesperson !== base.salesperson) updates.salesperson = oppDraft.salesperson;
    if (oppDraft.expected_closing !== base.expected_closing) updates.expected_closing = oppDraft.expected_closing;
    if (oppDraft.tags !== base.tags) updates.tags = oppDraft.tags;
    if (oppDraft.priority !== base.priority) updates.priority = oppDraft.priority;
    if (oppDraft.notes !== base.notes) updates.notes = oppDraft.notes;
    if (Object.keys(updates).length === 0) {
      toast.info('No changes to save');
      return;
    }
    setSubmittingLead(true);
    try {
      const res = await fetch(`${apiBase}/opportunities`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selectedOpp.id, user: userPayload, batchSubmit: true, ...updates }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const merged = data.opportunity as Opportunity;
      setSelectedOpp((prev) => (prev && prev.id === merged.id ? merged : prev));
      setOppDraft(buildOppDraftFrom(merged));
      setOpportunities((prev) => prev.map((o) => (o.id === merged.id ? { ...o, ...merged } : o)));
      void loadActivities(selectedOpp.id);
      toast.success('Lead updated');
      closeOpportunityDrawer();
    } catch (e: any) {
      toast.error(e.message || 'Update failed');
    } finally {
      setSubmittingLead(false);
    }
  };

  const deleteLead = async (opp: Opportunity) => {
    if (!window.confirm(`Delete “${opp.name}”?`)) return;
    closeLeadMenu();
    if (deletingOppId) return;
    setDeletingOppId(opp.id);
    try {
      const res = await fetch(`${apiBase}/opportunities`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: opp.id, user: userPayload, outcome: 'deleted' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setOpportunities((prev) => prev.filter((o) => o.id !== opp.id));
      if (selectedOpp?.id === opp.id) closeOpportunityDrawer();
      toast.success('Lead removed');
    } catch (e: any) {
      toast.error(e.message || 'Delete failed');
    } finally {
      setDeletingOppId(null);
    }
  };

  const closeLeadMenu = () => {
    setLeadMenuOppId(null);
    setLeadMenuAnchor(null);
  };

  const openLeadMenu = (opp: Opportunity, anchorEl: HTMLElement) => {
    const rect = anchorEl.getBoundingClientRect();
    setLeadMenuAnchor({
      top: rect.bottom + 6,
      left: rect.right,
    });
    setLeadMenuOppId(opp.id);
    closeStageMenu();
  };

  const openWonO2dFlow = () => {
    if (!selectedOpp || settingOutcome) return;
    setO2dWonModalOpen(true);
  };

  const completeWonAfterO2d = async (): Promise<boolean> => {
    if (!selectedOpp) return false;
    setSettingOutcome('won');
    try {
      const ok = await patchLead(
        selectedOpp.id,
        { outcome: 'won' } as Partial<Opportunity>,
        selectedOpp,
        { successToast: 'Marked as Won — O2D started' }
      );
      if (ok) closeOpportunityDrawer();
      return ok;
    } finally {
      setSettingOutcome(null);
    }
  };

  const setOutcome = async (outcome: 'won' | 'lost') => {
    if (!selectedOpp || settingOutcome) return;
    if (outcome === 'won') {
      openWonO2dFlow();
      return;
    }
    setSettingOutcome(outcome);
    try {
      const ok = await patchLead(
        selectedOpp.id,
        { outcome } as Partial<Opportunity>,
        selectedOpp,
        { successToast: 'Marked as Lost' }
      );
      if (ok) closeOpportunityDrawer();
    } finally {
      setSettingOutcome(null);
    }
  };

  const submitNote = async () => {
    if (!selectedOpp || !noteText.trim() || submittingNote) return;
    setSubmittingNote(true);
    try {
      const res = await fetch(`${apiBase}/activities`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          opportunityId: selectedOpp.id,
          type: 'note',
          payload: { text: noteText.trim() },
          user: userPayload,
        }),
      });
      if (!res.ok) throw new Error('Failed');
      setNoteText('');
      void loadActivities(selectedOpp.id);
      toast.success('Note logged');
      closeOpportunityDrawer();
    } catch {
      toast.error('Failed to log note');
    } finally {
      setSubmittingNote(false);
    }
  };

  const submitActivity = async () => {
    if (!selectedOpp || schedulingActivity) return;
    const type = activityForm.activity_type;
    const summary = type.charAt(0).toUpperCase() + type.slice(1);
    setSchedulingActivity(true);
    try {
      const res = await fetch(`${apiBase}/activities`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          opportunityId: selectedOpp.id,
          type: 'activity',
          payload: {
            activity_type: type,
            summary,
            due_date: activityForm.due_date,
            body: activityForm.body,
            assigned_to: userPayload?.full_name || userPayload?.username || '',
          },
          user: userPayload,
        }),
      });
      if (!res.ok) throw new Error('Failed');
      setActivityForm({ activity_type: 'call', due_date: '', body: '' });
      void loadActivities(selectedOpp.id);
      void loadBoard(selectedPipelineId);
      toast.success('Activity scheduled');
      closeOpportunityDrawer();
    } catch {
      toast.error('Failed to schedule');
    } finally {
      setSchedulingActivity(false);
    }
  };

  const filteredCatalogTags = useMemo(() => {
    const q = tagSearch.trim().toLowerCase();
    const list = allTagNames;
    if (!q) return list;
    return list.filter((n) => n.toLowerCase().includes(q));
  }, [tagSearch, allTagNames]);

  const openActivityInline = (act: Activity, mode: 'reschedule' | 'edit') => {
    const fields = scheduledActivityFromLog(act);
    setActivityMarkDoneId(null);
    setMarkDoneRemark('');
    setMarkDoneNextRemark('');
    setMarkDoneStep('choose');
    setMarkDoneIntent(null);
    setMarkDoneNextDate('');
    setActivityInlineId(act.id);
    setActivityInlineMode(mode);
    setActivityInlineDraft(fields);
  };

  const openMarkDonePanel = (act: Activity) => {
    setActivityInlineId(null);
    setActivityMarkDoneId(act.id);
    setMarkDoneRemark('');
    setMarkDoneNextRemark('');
    setMarkDoneNextDate('');
    setMarkDoneStep('choose');
    setMarkDoneIntent(null);
    setMarkDoneNextType('call');
  };

  const discardMarkDone = () => {
    setActivityMarkDoneId(null);
    setMarkDoneRemark('');
    setMarkDoneNextRemark('');
    setMarkDoneNextDate('');
    setMarkDoneStep('choose');
    setMarkDoneIntent(null);
    setMarkDoneNextType('call');
  };

  const beginMarkDoneForm = (act: Activity, intent: 'done' | 'schedule_next') => {
    setMarkDoneIntent(intent);
    setMarkDoneStep('form');
    setMarkDoneRemark('');
    setMarkDoneNextRemark('');
    if (intent === 'schedule_next') {
      const fields = scheduledActivityFromLog(act);
      setMarkDoneNextType(fields.activity_type);
      setMarkDoneNextDate('');
    }
  };

  const scheduleNextActivityAfterDone = async (
    dueDate: string,
    activityType: 'todo' | 'email' | 'call' | 'meeting',
    details: string
  ) => {
    if (!selectedOpp) return;
    const type = activityType;
    const summary = type.charAt(0).toUpperCase() + type.slice(1);
    const res = await fetch(`${apiBase}/activities`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        opportunityId: selectedOpp.id,
        type: 'activity',
        payload: {
          activity_type: type,
          summary,
          due_date: dueDate,
          body: details,
          assigned_to: userPayload?.full_name || userPayload?.username || '',
        },
        user: userPayload,
      }),
    });
    if (!res.ok) throw new Error('Failed to schedule next follow-up');
  };

  const saveActivityInline = async () => {
    if (!activityInlineId || !selectedOpp || updatingActivityId) return;
    setUpdatingActivityId(activityInlineId);
    try {
      const type = activityInlineDraft.activity_type;
      const res = await fetch(`${apiBase}/activities`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activityId: activityInlineId,
          action: 'update',
          user: userPayload,
          updates: {
            activity_type: type,
            due_date: activityInlineDraft.due_date,
            body: activityInlineDraft.body,
          },
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed');
      }
      setActivityInlineId(null);
      void loadActivities(selectedOpp.id);
      void loadBoard(selectedPipelineId);
      toast.success(activityInlineMode === 'reschedule' ? 'Rescheduled' : 'Activity updated');
      closeOpportunityDrawer();
    } catch (e: any) {
      toast.error(e.message || 'Update failed');
    } finally {
      setUpdatingActivityId(null);
    }
  };

  const markActivityDone = async (
    activityId: string,
    act: Activity,
    opts: { scheduleNext: boolean }
  ) => {
    if (markingActivityId) return;
    const remark = markDoneRemark.trim();
    const nextDate = markDoneNextDate.trim();
    if (opts.scheduleNext && !nextDate) {
      toast.error('Choose a date for the next follow-up');
      return;
    }
    setMarkingActivityId(activityId);
    try {
      const res = await fetch(`${apiBase}/activities`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activityId, user: userPayload, remark }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed');
      }
      if (opts.scheduleNext) {
        await scheduleNextActivityAfterDone(
          nextDate,
          markDoneNextType,
          markDoneNextRemark.trim()
        );
      }
      setActivityMarkDoneId(null);
      setMarkDoneRemark('');
      setMarkDoneNextRemark('');
      setMarkDoneNextDate('');
      setMarkDoneStep('choose');
      setMarkDoneIntent(null);
      setMarkDoneNextType('call');
      toast.success(
        opts.scheduleNext ? 'Completed and next follow-up scheduled' : 'Activity completed'
      );
      if (selectedOpp) void loadActivities(selectedOpp.id);
      void loadBoard(selectedPipelineId);
      closeOpportunityDrawer();
    } catch (e: any) {
      toast.error(e.message || 'Failed to mark done');
    } finally {
      setMarkingActivityId(null);
    }
  };

  const renameStage = async (stageId: string) => {
    if (!editStageName.trim()) {
      toast.error('Enter a stage name');
      return;
    }
    const name = editStageName.trim();
    if (renamingStageId) return;
    setRenamingStageId(stageId);
    try {
      const res = await fetch(`${apiBase}/stages`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stageId,
          name,
          pipelineId: selectedPipelineId,
          user: userPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to rename');
      setStages((prev) => prev.map((s) => (s.id === stageId ? { ...s, name } : s)));
      closeStageMenu();
      toast.success('Stage renamed');
      void loadBoard(selectedPipelineId);
    } catch (e: any) {
      toast.error(e.message || 'Failed to rename stage');
    } finally {
      setRenamingStageId(null);
    }
  };

  const reorderStages = async (fromId: string, toId: string) => {
    if (fromId === toId || !selectedPipelineId || reorderingStages) return;
    const previous = stages;
    const list = [...stages];
    const fromIdx = list.findIndex((s) => s.id === fromId);
    const toIdx = list.findIndex((s) => s.id === toId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    const reordered = list.map((s, i) => ({ ...s, sequence: i + 1 }));
    setStages(reordered);
    setReorderingStages(true);
    try {
      await Promise.all(
        reordered.map((s) =>
          fetch(`${apiBase}/stages`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ stageId: s.id, sequence: s.sequence }),
          }).then(async (res) => {
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || res.statusText);
            return res;
          })
        )
      );
      toast.success('Stage order saved');
    } catch (e: any) {
      toast.error(e.message || 'Could not save stage order');
      setStages(previous);
      await loadBoard(selectedPipelineId);
    } finally {
      setReorderingStages(false);
    }
  };

  const closeStageMenu = () => {
    setStageMenuId(null);
    setStageEditInline(null);
    setStageMenuAnchor(null);
  };

  const openStageMenu = (stage: Stage, anchorEl: HTMLElement) => {
    const rect = anchorEl.getBoundingClientRect();
    setStageMenuAnchor({
      top: rect.bottom + 8,
      left: rect.left + rect.width / 2,
    });
    setStageMenuId(stage.id);
    setEditStageName(stage.name);
    setStageEditInline(null);
  };

  const deleteStage = async (stageId: string) => {
    if (deletingStageId) return;
    setDeletingStageId(stageId);
    try {
      const res = await fetch(`${apiBase}/stages`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stageId,
          pipelineId: selectedPipelineId,
          action: 'delete',
          user: userPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      closeStageMenu();
      await loadBoard(selectedPipelineId);
      toast.success('Stage removed');
    } catch (e: any) {
      toast.error(e.message || 'Cannot delete stage');
    } finally {
      setDeletingStageId(null);
    }
  };

  if (loading) {
    return (
      <CrmPipelinePageShell>
        <div className="flex items-center justify-center min-h-[50vh] text-slate-500">Loading CRM Pipeline…</div>
      </CrmPipelinePageShell>
    );
  }

  return (
    <CrmPipelinePageShell>
      <div
        className={`flex flex-col min-h-0 bg-[var(--theme-light)] dark:bg-slate-900 ${host.useErpLayout ? 'h-[calc(100vh-4rem)]' : 'h-[100dvh]'}`}
      >
        <div className={`flex flex-wrap items-center gap-3 w-full px-4 py-2.5 border-b ${LIGHT_BORDER} bg-white/90 dark:bg-slate-900/90`}>
          <h1 className="text-sm font-black uppercase tracking-widest text-slate-700 dark:text-slate-200 shrink-0">
            {pageTitle}
          </h1>

          {!canCreatePipeline && pipelines.length <= 1 ? (
            <div
              className={`flex items-center gap-2 shrink-0 pl-3 pr-2 py-2 rounded-lg text-sm font-bold ${LIGHT_SURFACE} max-w-[16rem]`}
              title={selectedPipeline?.name || 'Pipeline'}
            >
              <span className="truncate min-w-0 flex-1">{selectedPipeline?.name || 'Pipeline'}</span>
              {canManageSelectedPipeline && (
                <button
                  type="button"
                  title="Edit pipeline name & access"
                  onClick={() => openPipelineSettings()}
                  className="shrink-0 p-0.5 rounded text-slate-500 hover:text-[var(--theme-primary)]"
                >
                  <Pencil size={14} />
                </button>
              )}
            </div>
          ) : (
            <div className="relative shrink-0" ref={pipelineDropdownRef}>
              <button
                type="button"
                onClick={() => setPipelineDropdownOpen((v) => !v)}
                className={`flex items-center gap-1.5 pl-3 pr-2 py-2 rounded-lg text-sm font-bold ${LIGHT_SURFACE} min-w-[8rem] max-w-[14rem]`}
              >
                <span className="truncate min-w-0 flex-1 text-left">
                  {selectedPipeline?.name || 'Pipeline'}
                </span>
                {canManageSelectedPipeline && (
                  <span
                    role="button"
                    tabIndex={0}
                    title="Edit pipeline name & access"
                    onClick={(e) => {
                      e.stopPropagation();
                      openPipelineSettings();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        openPipelineSettings();
                      }
                    }}
                    className="shrink-0 p-0.5 rounded text-slate-500 hover:text-[var(--theme-primary)]"
                  >
                    <Pencil size={14} />
                  </span>
                )}
                <ChevronDown size={16} className="text-slate-500 shrink-0" />
              </button>
              {pipelineDropdownOpen && (
                <div className="absolute left-0 top-full mt-1 z-50 min-w-[14rem] rounded-lg border border-slate-200 bg-white dark:bg-slate-900 shadow-xl py-1 text-sm">
                  {pipelines.map((p) => {
                    const canEditRow = userCanManageCrmPipeline(
                      p,
                      currentUser?.username || '',
                      isPipelineAdminEffective
                    );
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center gap-0.5 hover:bg-slate-50 dark:hover:bg-slate-800 ${
                          p.id === selectedPipelineId ? 'bg-[var(--theme-light)]/40' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPipelineId(p.id);
                            setPipelineDropdownOpen(false);
                          }}
                          className={`flex-1 min-w-0 px-3 py-2 text-left truncate ${
                            p.id === selectedPipelineId
                              ? 'font-bold text-[var(--theme-primary)]'
                              : ''
                          }`}
                        >
                          {p.name}
                        </button>
                        {canEditRow && (
                          <button
                            type="button"
                            title="Edit pipeline name & access"
                            onClick={(e) => {
                              e.stopPropagation();
                              openPipelineSettings(p);
                            }}
                            className="shrink-0 p-2 mr-0.5 rounded text-slate-500 hover:text-[var(--theme-primary)] hover:bg-white/80 dark:hover:bg-slate-700"
                          >
                            <Pencil size={14} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {canCreatePipeline && (
                    <div className="border-t border-slate-100 dark:border-slate-700 mt-1 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setPipelineDropdownOpen(false);
                          setNewPipelineAccessUsernames(
                            currentUser?.username ? [currentUser.username] : []
                          );
                          setShowNewPipeline(true);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left font-semibold text-slate-700 hover:bg-[var(--theme-light)]"
                      >
                        <Plus size={16} className="text-[var(--theme-primary)]" />
                        Add pipeline
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {viewMode === 'board' ? (
          <div ref={filterBarRef} className="flex-1 flex min-w-[140px] max-w-xl relative">
            <div
              className={`flex flex-1 items-center gap-2 px-3 py-2 rounded-lg border border-slate-200/90 dark:border-slate-600 bg-white dark:bg-slate-800 ${DASH_SHADOW} min-h-[2.75rem]`}
            >
              <button
                type="button"
                title="Filters"
                onClick={() => setFilterPanelOpen((v) => !v)}
                className={`shrink-0 p-1.5 rounded-md transition-colors ${
                  filterPanelOpen || myOnly || filterUnassigned || hasActiveFieldFilters || boardGroupBy !== 'none'
                    ? 'bg-violet-100 text-violet-700'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                <Filter size={18} strokeWidth={2} />
              </button>
              {myOnly && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-100 text-violet-900 text-xs font-semibold shrink-0">
                  My Pipeline
                  <button type="button" onClick={() => setMyOnly(false)} className="hover:opacity-70">
                    <X size={12} />
                  </button>
                </span>
              )}
              {filterUnassigned && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-xs font-semibold shrink-0">
                  Unassigned
                  <button type="button" onClick={() => setFilterUnassigned(false)} className="hover:opacity-70">
                    <X size={12} />
                  </button>
                </span>
              )}
              {hasActiveFieldFilters && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-100 text-violet-900 text-xs font-semibold shrink-0">
                  {CRM_OPP_FILTER_FIELDS.reduce((n, f) => n + (fieldFilters[f.key]?.length ?? 0), 0)} filters
                  <button type="button" onClick={() => setFieldFilters({})} className="hover:opacity-70" title="Clear column filters">
                    <X size={12} />
                  </button>
                </span>
              )}
              {boardGroupBy !== 'none' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-xs font-semibold shrink-0">
                  Group: {CRM_BOARD_GROUP_BY.find((g) => g.key === boardGroupBy)?.label || boardGroupBy}
                  <button type="button" onClick={() => setBoardGroupBy('none')} className="hover:opacity-70">
                    <X size={12} />
                  </button>
                </span>
              )}
              <Icon name="search" size={18} className="text-slate-400 shrink-0" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onFocus={() => {
                  setPipelineDropdownOpen(false);
                  setFilterPanelOpen(true);
                }}
                placeholder="Search…"
                className="flex-1 min-w-0 bg-transparent text-sm outline-none ring-0 focus:outline-none focus:ring-0"
              />
              <button
                type="button"
                onClick={() => setFilterPanelOpen((v) => !v)}
                className="shrink-0 p-1 text-slate-400 hover:text-slate-600"
              >
                <ChevronDown size={18} className={filterPanelOpen ? 'rotate-180 transition-transform' : 'transition-transform'} />
              </button>
            </div>

            {filterPanelOpen && (
              <div className="absolute left-0 right-0 top-full mt-2 z-50 rounded-xl border border-slate-200 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden max-h-[min(28rem,70vh)] flex flex-col">
                <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100 dark:divide-slate-700 min-h-0 flex-1 overflow-hidden">
                  <div className="p-4 flex flex-col min-h-0 overflow-hidden">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500 mb-2 shrink-0">
                      <Filter size={14} /> Filters
                    </div>
                    <ul className="space-y-1 text-sm shrink-0 mb-3 pb-3 border-b border-slate-100 dark:border-slate-700">
                      {[
                        { id: 'my', label: 'My Pipeline', active: myOnly, toggle: () => setMyOnly((v) => !v) },
                        { id: 'unassigned', label: 'Unassigned', active: filterUnassigned, toggle: () => setFilterUnassigned((v) => !v) },
                      ].map((f) => (
                        <li key={f.id}>
                          <button
                            type="button"
                            onClick={f.toggle}
                            className={`flex w-full items-center gap-2 px-2 py-1.5 rounded-md text-left hover:bg-slate-50 dark:hover:bg-slate-800 ${
                              f.active ? 'font-semibold text-violet-800 bg-violet-50/80' : ''
                            }`}
                          >
                            <span className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] ${f.active ? 'bg-violet-600 border-violet-600 text-white' : 'border-slate-300'}`}>
                              {f.active ? '✓' : ''}
                            </span>
                            {f.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1 shrink-0">Filter by column</p>
                    <ul className="space-y-0.5 text-sm overflow-y-auto min-h-0 flex-1 pr-1">
                      {CRM_OPP_FILTER_FIELDS.map((f) => {
                        const count = fieldFilters[f.key]?.length ?? 0;
                        const selected = filterPanelField === f.key;
                        return (
                          <li key={f.key}>
                            <button
                              type="button"
                              onClick={() => {
                                setFilterPanelField(f.key);
                                setFieldValueSearch('');
                              }}
                              className={`flex w-full items-center justify-between gap-2 px-2 py-1.5 rounded-md text-left hover:bg-slate-50 dark:hover:bg-slate-800 ${
                                selected ? 'font-semibold text-violet-800 bg-violet-50/80' : 'text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              <span>{f.label}</span>
                              {count > 0 ? (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-violet-600 text-white">{count}</span>
                              ) : null}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                  <div className="p-4 flex flex-col min-h-0 overflow-hidden">
                    <div className="flex items-center justify-between gap-2 mb-2 shrink-0">
                      <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                        {CRM_OPP_FILTER_FIELDS.find((f) => f.key === filterPanelField)?.label || 'Values'}
                      </span>
                      {(fieldFilters[filterPanelField]?.length ?? 0) > 0 ? (
                        <button
                          type="button"
                          className="text-[10px] font-semibold text-violet-700 hover:underline"
                          onClick={() =>
                            setFieldFilters((prev) => {
                              const next = { ...prev };
                              delete next[filterPanelField];
                              return next;
                            })
                          }
                        >
                          Clear
                        </button>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2 px-2 py-1.5 mb-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50/80 dark:bg-slate-800/80 shrink-0">
                      <Icon name="search" size={14} className="text-slate-400 shrink-0" />
                      <input
                        type="search"
                        value={fieldValueSearch}
                        onChange={(e) => setFieldValueSearch(e.target.value)}
                        placeholder="Search values…"
                        className="flex-1 min-w-0 bg-transparent text-sm outline-none"
                      />
                    </div>
                    <ul className="space-y-0.5 text-sm overflow-y-auto min-h-0 flex-1 pr-1">
                      {filteredFieldValueOptions.length === 0 ? (
                        <li className="px-2 py-3 text-xs text-slate-500 text-center">No values found</li>
                      ) : (
                        filteredFieldValueOptions.map((opt) => {
                          const active = (fieldFilters[filterPanelField] || []).includes(opt.value);
                          return (
                            <li key={`${filterPanelField}-${opt.value}`}>
                              <button
                                type="button"
                                onClick={() => toggleFieldFilterValue(filterPanelField, opt.value)}
                                className={`flex w-full items-center gap-2 px-2 py-1.5 rounded-md text-left hover:bg-slate-50 dark:hover:bg-slate-800 ${
                                  active ? 'font-semibold text-violet-800 bg-violet-50/80' : ''
                                }`}
                              >
                                <span className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] shrink-0 ${active ? 'bg-violet-600 border-violet-600 text-white' : 'border-slate-300'}`}>
                                  {active ? '✓' : ''}
                                </span>
                                <span className="truncate" title={opt.label}>
                                  {opt.label}
                                </span>
                              </button>
                            </li>
                          );
                        })
                      )}
                    </ul>
                  </div>
                  <div className="p-4 flex flex-col min-h-0 overflow-hidden">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500 mb-3 shrink-0">
                      <Layers size={14} /> Group by
                    </div>
                    <ul className="space-y-1 text-sm overflow-y-auto min-h-0 flex-1 pr-1">
                      {CRM_BOARD_GROUP_BY.map((g) => {
                        const active = boardGroupBy === g.key;
                        return (
                          <li key={g.key}>
                            <button
                              type="button"
                              onClick={() => setBoardGroupBy(g.key)}
                              className={`flex w-full items-center gap-2 px-2 py-1.5 rounded-md text-left hover:bg-slate-50 dark:hover:bg-slate-800 ${
                                active ? 'font-semibold text-violet-800 bg-violet-50/80' : 'text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${active ? 'border-violet-600' : 'border-slate-300'}`}>
                                {active ? <span className="w-2 h-2 rounded-full bg-violet-600" /> : null}
                              </span>
                              {g.label}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
          ) : (
            <div className="flex-1 min-w-0" aria-hidden />
          )}

          <div className="flex items-center gap-2 shrink-0 ml-auto">
            {showPipelineDashboard ? (
            <button
              type="button"
              onClick={() =>
                setViewMode((m) => (m === 'pipelineDashboard' ? 'board' : 'pipelineDashboard'))
              }
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-bold ${LIGHT_SURFACE} ${DASH_SHADOW} ${
                viewMode === 'pipelineDashboard' ? 'ring-2 ring-[var(--theme-primary)]/50' : ''
              }`}
            >
              <LayoutDashboard size={18} className="text-[var(--theme-primary)]" />
              Pipeline Dashboard
            </button>
            ) : null}
            {showSalesPerformance ? (
            <button
              type="button"
              onClick={() =>
                setViewMode((m) => (m === 'salesPerformance' ? 'board' : 'salesPerformance'))
              }
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-bold ${LIGHT_SURFACE} ${DASH_SHADOW} ${
                viewMode === 'salesPerformance' ? 'ring-2 ring-[var(--theme-primary)]/50' : ''
              }`}
            >
              <LineChart size={18} className="text-[var(--theme-primary)]" />
              Sales Performance
            </button>
            ) : null}
            {showKitView ? (
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'kit' ? 'board' : 'kit'))}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-bold ${LIGHT_SURFACE} ${DASH_SHADOW} ${
                viewMode === 'kit' ? 'ring-2 ring-[var(--theme-primary)]/50' : ''
              }`}
            >
              <Package size={18} className="text-[var(--theme-primary)]" />
              Kit
            </button>
            ) : null}
            {viewMode !== 'board' && (showPipelineDashboard || showSalesPerformance || showKitView) ? (
              <button
                type="button"
                onClick={() => setViewMode('board')}
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-bold ${LIGHT_SURFACE} ${DASH_SHADOW}`}
              >
                Back to Stages
              </button>
            ) : null}
            {toolbarEnd ? (
              <div className="flex items-center gap-2 pl-3 ml-1 border-l border-slate-200/80 dark:border-slate-600">
                {toolbarEnd}
              </div>
            ) : null}
          </div>
        </div>

        {viewMode === 'kit' ? (
          <CrmPipelineKitView
            parties={kitPartyRows}
            kits={kitCatalog}
            kitsLoading={kitsLoading}
            pipelineName={selectedPipeline?.name}
            submittingKits={submittingKits}
            addingKit={addingKit}
            savingKitId={savingKitId}
            onSubmitPending={handleSubmitKitPending}
            onAddKit={handleAddKit}
            onRenameKit={handleRenameKit}
            onDeleteKit={handleDeleteKit}
          />
        ) : viewMode === 'pipelineDashboard' ? (
          <CrmPipelineDashboard
            pipelines={pipelines}
            myOnly={myOnly}
            currentUsername={currentUser?.username}
          />
        ) : viewMode === 'salesPerformance' ? (
          <CrmPipelineSalesPerformanceDashboard
            pipelines={pipelines}
            myOnly={myOnly}
            currentUsername={currentUser?.username}
            canEditPlanned={canEditSalesPerformancePlanned}
            currentUserRole={currentUser?.role_name}
          />
        ) : (
        <div className="flex-1 overflow-x-auto overflow-y-hidden px-4 py-3 min-h-0 bg-[var(--theme-light)] dark:bg-slate-900">
          <div className="flex gap-2 h-full min-h-0 min-w-max pb-2 items-stretch">
            {displayStages.map((stage) => (
              <motion.div
                key={stage.id}
                layout={false}
                className={`w-[17rem] flex flex-col h-full min-h-0 max-h-full flex-shrink-0 rounded-lg transition-all duration-200 ${
                  dragStageId === stage.id ? 'opacity-40 scale-[0.97]' : ''
                } ${
                  dragOverStageId === stage.id && dragStageId && dragStageId !== stage.id
                    ? 'ring-2 ring-[var(--theme-primary)]/50 ml-3 mr-1'
                    : ''
                } ${
                  dragOverStageId === stage.id && dragOppId ? 'ring-2 ring-emerald-500/50 bg-emerald-50/30 dark:bg-emerald-900/10' : ''
                }`}
                onDragEnter={(e) => {
                  e.preventDefault();
                  if (dragStageId || dragOppId) setDragOverStageId(stage.id);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                }}
                onDragLeave={(e) => {
                  const rel = e.relatedTarget as Node | null;
                  if (rel && (e.currentTarget as HTMLElement).contains(rel)) return;
                  setDragOverStageId((cur) => (cur === stage.id ? null : cur));
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragStageId) {
                    void reorderStages(dragStageId, stage.id);
                    setDragStageId(null);
                    setDragOverStageId(null);
                    return;
                  }
                  if (dragOppId) {
                    void moveToStage(dragOppId, stage.id);
                    setDragOppId(null);
                    setDragOverStageId(null);
                  }
                }}
              >
                <div className="flex items-center gap-1 mb-1 select-none">
                  <span
                    draggable={!reorderingStages}
                    title={reorderingStages ? 'Saving order…' : 'Drag to reorder stage'}
                    onDragStart={(e) => {
                      if (reorderingStages) {
                        e.preventDefault();
                        return;
                      }
                      setDragStageId(stage.id);
                      setDragOppId(null);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', stage.id);
                    }}
                    onDragEnd={() => {
                      setDragStageId(null);
                      setDragOverStageId(null);
                    }}
                    className={`p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 ${
                      reorderingStages ? 'cursor-not-allowed opacity-50' : 'cursor-grab active:cursor-grabbing'
                    }`}
                  >
                    <Hand size={16} strokeWidth={1.75} />
                  </span>
                  <h3 className="flex-1 min-w-0 text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                    {stage.name}
                  </h3>
                  <span
                    className="shrink-0 text-[10px] font-black tabular-nums text-slate-600 dark:text-slate-200 bg-slate-100 dark:bg-slate-700/80 px-1.5 py-0.5 rounded-full min-w-[1.4rem] text-center"
                    title="Active leads in this stage"
                  >
                    {oppsByStage[stage.id]?.length || 0}
                  </span>
                  <div className="flex items-center shrink-0 rounded-md border border-slate-200/80 dark:border-slate-600/80 bg-white/40 dark:bg-slate-800/40 overflow-hidden">
                    <button
                      type="button"
                      title="Quick add"
                      data-pipeline-quick-add-trigger
                      onClick={() =>
                        setQuickAddStageId((prev) => (prev === stage.id ? null : stage.id))
                      }
                      className={`${GHOST_BTN} rounded-none w-8 h-8 border-0 cursor-pointer`}
                    >
                      <Icon name="plus" size={16} />
                    </button>
                    <button
                      type="button"
                      title="Stage settings"
                      onClick={(e) => openStageMenu(stage, e.currentTarget)}
                      className={`${GHOST_BTN} rounded-none w-8 h-8 border-0 border-l border-slate-200/80 dark:border-slate-600/80 cursor-pointer`}
                    >
                      <Icon name="settings" size={15} />
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2 mb-1 min-h-[1rem]">
                  <div className="flex-1 min-w-0 h-1 bg-slate-200/90 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[var(--theme-primary)]/70 rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, ((oppsByStage[stage.id]?.length || 0) / Math.max(1, baseFilteredOpps.length)) * 100)}%`,
                      }}
                    />
                  </div>
                  <p
                    className="shrink-0 text-xs font-bold text-[#000000] dark:text-white tabular-nums text-right max-w-[6.5rem] truncate leading-snug"
                    title={formatInr(stageTotals[stage.id]?.revenue)}
                  >
                    {formatInr(stageTotals[stage.id]?.revenue)}
                  </p>
                </div>
                <div
                  className="flex items-center gap-1 mb-2 flex-wrap"
                  aria-label={`Follow-up filters for ${stage.name}`}
                >
                  {FOLLOW_UP_FILTER_CHIPS.map((chip) => {
                    const stageCounts = stageFollowUpCounts[stage.id];
                    const count = stageCounts?.[chip.id] ?? 0;
                    const stageFilter = stageFollowUpFilters[stage.id] || 'all';
                    const active = stageFilter === chip.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        title={`${chip.title} · ${count}`}
                        onClick={() =>
                          setStageFollowUpFilters((prev) => {
                            const cur = prev[stage.id] || 'all';
                            const next = cur === chip.id ? 'all' : chip.id;
                            return { ...prev, [stage.id]: next };
                          })
                        }
                        className={`w-6 h-6 rounded-full ${chip.ring} shrink-0 transition-all hover:scale-110 flex items-center justify-center text-[9px] font-black tabular-nums leading-none shadow-sm ${
                          chip.id === 'today' ? 'text-slate-900' : 'text-white'
                        } ${
                          active
                            ? `ring-2 ${chip.activeRing} ring-offset-1 ring-offset-[var(--theme-light)] dark:ring-offset-slate-900`
                            : 'opacity-90 hover:opacity-100'
                        }`}
                      >
                        {count}
                      </button>
                    );
                  })}
                </div>

                {quickAddStageId === stage.id && (
                  <div
                    ref={quickAddRef}
                    className={`mb-2 ${QUICK_ADD_CARD} flex flex-col max-h-[min(13.5rem,42vh)]`}
                  >
                    <div className="px-2.5 pt-2 pb-1 overflow-y-auto min-h-0 flex-1 space-y-0">
                      <QuickInputRow
                        icon={User}
                        placeholder="Contact name"
                        value={quickForm.contact_name}
                        onChange={(e) => setQuickForm({ ...quickForm, contact_name: e.target.value })}
                      />
                      <QuickInputRow
                        icon={Briefcase}
                        placeholder="Opportunity name"
                        value={quickForm.name}
                        onChange={(e) => setQuickForm({ ...quickForm, name: e.target.value })}
                      />
                      <QuickInputRow
                        icon={Mail}
                        placeholder="Email"
                        value={quickForm.email}
                        onChange={(e) => setQuickForm({ ...quickForm, email: e.target.value })}
                      />
                      <QuickInputRow
                        icon={Phone}
                        placeholder="Phone"
                        value={quickForm.phone}
                        onChange={(e) => setQuickForm({ ...quickForm, phone: e.target.value })}
                      />
                      <QuickInputRow
                        icon={IndianRupee}
                        placeholder="Expected revenue"
                        value={quickForm.expected_revenue}
                        onChange={(e) => setQuickForm({ ...quickForm, expected_revenue: e.target.value })}
                      />
                      <QuickInputRow
                        icon={IndianRupee}
                        placeholder="Revenue"
                        value={quickForm.revenue}
                        onChange={(e) => setQuickForm({ ...quickForm, revenue: e.target.value })}
                      />
                    </div>
                    <div className="shrink-0 flex items-center gap-1 px-2.5 py-2 border-t border-slate-200/90 dark:border-slate-600/60 bg-white dark:bg-slate-800 rounded-b-md">
                      <button
                        type="button"
                        disabled={quickAddingOpp}
                        onClick={() => handleQuickAdd(stage.id)}
                        className="flex-1 py-1.5 rounded-md bg-[var(--theme-primary)] text-xs font-bold text-gray-900 inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                      >
                        {quickAddingOpp ? <InlineSpinner className="w-3.5 h-3.5" /> : null}
                        {quickAddingOpp ? 'Adding…' : 'Add'}
                      </button>
                      <button
                        type="button"
                        title="Close"
                        onClick={() => setQuickAddStageId(null)}
                        className={GHOST_BTN}
                      >
                        <Icon name="edit" size={15} />
                      </button>
                      <button
                        type="button"
                        title="Discard"
                        onClick={() => {
                          setQuickAddStageId(null);
                          setQuickForm({
        contact_name: '',
        name: '',
        email: '',
        phone: '',
        expected_revenue: '',
        revenue: '',
        costing: '',
        costing_items: '',
      });
                        }}
                        className={GHOST_BTN}
                      >
                        <Icon name="trash" size={15} className="text-red-500" />
                      </button>
                    </div>
                  </div>
                )}

                <div
                  data-stage-lead-scroll
                  className={`${STAGE_LEAD_SCROLL} ${foldedStageIds.has(stage.id) ? 'hidden' : ''}`}
                >
                  {(() => {
                    const stageOpps = oppsByStage[stage.id] || [];
                    if (stageOpps.length === 0) return null;
                    const boardRows = buildGroupedBoardRows(stageOpps, boardGroupBy, stageNameById);
                    const visibleCap = stageLeadVisible[stage.id] ?? STAGE_LEAD_BATCH;
                    const visibleRows = boardRows.slice(0, visibleCap);
                    const hasMoreLeads = visibleCap < boardRows.length;
                    const stack = visibleRows.length > 1;
                    return (
                      <div
                        className={
                          stack
                            ? 'rounded-md overflow-hidden border border-slate-200/90 dark:border-slate-600/50 divide-y divide-slate-200/80 dark:divide-slate-600/50 shadow-sm'
                            : ''
                        }
                      >
                        {visibleRows.map((row) => {
                          if (row.kind === 'header') {
                            return (
                              <div
                                key={row.key}
                                className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500 bg-slate-50/95 dark:bg-slate-800/90 border-b border-slate-200/60 dark:border-slate-600/40"
                              >
                                {row.label}
                              </div>
                            );
                          }
                          const opp = row.opp;
                    const hasOutcomeRibbon = crmLeadHasOutcomeRibbon(opp.outcome);
                    const tags = parseTags(opp.tags);
                    const openAct = openActivities[opp.id];
                    const fuBucket = followUpBucket(openAct?.due_date);
                    const displayName = opp.contact_name || opp.company || '';
                    const initial = (displayName || opp.name || '?')[0]?.toUpperCase();
                    return (
                      <div
                        key={row.key}
                        draggable
                        onDragStart={(e) => {
                          setDragOppId(opp.id);
                          setDragStageId(null);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', opp.id);
                        }}
                        onDragEnd={() => {
                          setDragOppId(null);
                          setDragOverStageId(null);
                        }}
                        onClick={() => {
                          if (dragOppId) return;
                          setSelectedOpp(opp);
                        }}
                        className={`${LEAD_CARD} relative ${leadCardFollowUpSurface(fuBucket)} ${
                          stack ? 'border-0 rounded-none shadow-none hover:shadow-none' : ''
                        } ${dragOppId === opp.id ? 'opacity-50 ring-2 ring-[var(--theme-primary)]/40' : ''} ${
                          String(opp.outcome || '').toLowerCase() === 'won'
                            ? 'ring-1 ring-emerald-400/50'
                            : String(opp.outcome || '').toLowerCase() === 'lost'
                              ? 'ring-1 ring-red-400/45'
                              : ''
                        }`}
                      >
                        <CrmLeadOutcomeRibbon outcome={opp.outcome} />
                        {!hasOutcomeRibbon ? (
                          <div
                            aria-hidden
                            className={`pointer-events-none absolute -top-[4.25rem] -right-[4.25rem] w-[8.5rem] h-[8.5rem] rounded-full ${leadCardCornerBubbleClass(fuBucket)}`}
                          />
                        ) : null}
                        <div className="relative z-[1] flex items-start gap-1 mb-0.5">
                          <Briefcase
                            size={14}
                            strokeWidth={2.25}
                            className="shrink-0 mt-0.5 text-[var(--theme-primary)] dark:text-[var(--theme-primary)] opacity-90"
                            aria-hidden
                          />
                          <div className="flex-1 min-w-0 text-xs font-bold text-slate-800 dark:text-slate-100 line-clamp-2 leading-snug pr-1">
                            {opp.name}
                          </div>
                          <button
                            type="button"
                            data-lead-menu-trigger
                            title="Actions"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (leadMenuOppId === opp.id) {
                                closeLeadMenu();
                                return;
                              }
                              openLeadMenu(opp, e.currentTarget);
                            }}
                            className={`shrink-0 -mt-0.5 -mr-0.5 p-1.5 rounded-lg ${leadCardCornerMenuClass(fuBucket)}`}
                          >
                            <MoreVertical size={16} strokeWidth={2.25} />
                          </button>
                        </div>
                        {displayName && (
                          <div className="flex items-center gap-1.5 mt-1.5 text-[10px] text-slate-700">
                            <span
                              className={`w-5 h-5 rounded-sm ${avatarColor(displayName)} text-white flex items-center justify-center font-bold text-[10px]`}
                            >
                              {initial}
                            </span>
                            <span className="truncate font-medium">{opp.company || opp.contact_name}</span>
                          </div>
                        )}
                        <TagPills tags={tags} />
                        <div className="flex items-center justify-between mt-2 pt-1 border-t border-slate-100/80">
                          <Stars value={Number(opp.priority) || 0} readOnly size={18} />
                          <div className="flex items-center gap-1.5">
                            {openAct && (
                              <span
                                className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-400 max-w-[7rem]"
                                title={`${openAct.summary || 'Follow-up'}${openAct.due_date ? ` · ${formatCrmDisplayDate(openAct.due_date)}` : ''}${openAct.user_name ? ` · ${openAct.user_name}` : ''}`}
                              >
                                <Clock size={14} strokeWidth={2.25} className="shrink-0" />
                                {openAct.due_date && (
                                  <span className="text-xs font-bold truncate tabular-nums">
                                    {formatCrmDisplayDate(openAct.due_date)}
                                  </span>
                                )}
                              </span>
                            )}
                            <span className="w-6 h-6 rounded-sm bg-slate-700 text-white text-[10px] flex items-center justify-center font-bold">
                              {(opp.salesperson || 'U')[0]?.toUpperCase()}
                            </span>
                          </div>
                        </div>
                        {openAct?.due_date && (
                          <div
                            className="flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 mt-1 truncate"
                            title={openAct.user_name || ''}
                          >
                            <User size={13} strokeWidth={2.25} className="shrink-0 text-slate-500" aria-hidden />
                            <span className="truncate">
                              {openAct.user_name ? `By ${openAct.user_name}` : 'Scheduled'}
                            </span>
                          </div>
                        )}
                        {(crmRevenueOf(opp) > 0 || String(opp.costing ?? '').trim() !== '') && (
                          <div className="mt-1.5 flex items-center gap-3 flex-wrap text-[10px] font-bold">
                            {crmRevenueOf(opp) > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-400 tabular-nums">
                                <IndianRupee size={11} />
                                {formatInr(crmRevenueOf(opp)).replace('₹', '').trim()}
                              </span>
                            )}
                            {String(opp.costing ?? '').trim() !== '' && (
                              <span className="inline-flex items-center gap-0.5 text-amber-800 dark:text-amber-200 font-semibold tabular-nums">
                                <IndianRupee size={11} />
                                {Number(opp.costing) > 0
                                  ? `Cost ${formatInr(opp.costing).replace('₹', '').trim()}`
                                  : `Cost: ${opp.costing}`}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                        })}
                        <StageLeadScrollSentinel
                          stageId={stage.id}
                          hasMore={hasMoreLeads}
                          onLoadMore={loadMoreStageLeads}
                        />
                      </div>
                    );
                  })()}
                </div>
              </motion.div>
            ))}

            <div className="flex items-start flex-shrink-0 gap-2 pl-2 self-stretch min-h-[12rem]">
              <div className="w-9 shrink-0 rounded-md bg-slate-200/70 dark:bg-slate-700/50 flex items-start justify-center pt-3 min-h-full">
                <Icon name="plus" size={18} className="text-slate-500" />
              </div>
              <div className="w-52 flex flex-col pt-1">
                <form
                  className="flex items-center gap-1"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleAddStage();
                  }}
                >
                  <input
                    id="new-stage-input"
                    type="text"
                    placeholder="Stage…"
                    value={newStageName}
                    onChange={(e) => setNewStageName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setNewStageName('');
                    }}
                    className="flex-1 min-w-0 text-sm font-semibold text-slate-700 dark:text-slate-200 placeholder:text-slate-400 pb-1 outline-none ring-0 focus:outline-none focus:ring-0 shadow-none appearance-none bg-transparent border-0 border-b border-dashed border-slate-400/50 focus:border-[var(--theme-primary)] rounded-none"
                  />
                  <button
                    type="submit"
                    title="Add stage"
                    disabled={addingStage}
                    className="p-1.5 rounded-md bg-[var(--theme-primary)] text-gray-900 disabled:opacity-50 inline-flex items-center justify-center min-w-[2.25rem]"
                  >
                    {addingStage ? <InlineSpinner className="w-4 h-4" /> : <CheckCircle2 size={16} strokeWidth={2} />}
                  </button>
                  <button
                    type="button"
                    title="Clear"
                    onClick={() => setNewStageName('')}
                    className="p-1.5 rounded-md border border-red-200 text-red-600 bg-white/80 dark:bg-slate-800"
                  >
                    <XCircle size={16} strokeWidth={2} />
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
        )}
      </div>

      <AnimatePresence>
        {showNewPipeline && canCreatePipeline && (
          <Modal onClose={() => setShowNewPipeline(false)} title="New pipeline">
            <input
              className="w-full border rounded-lg px-3 py-2 text-sm mb-3"
              placeholder="Pipeline name"
              value={newPipelineName}
              onChange={(e) => setNewPipelineName(e.target.value)}
            />
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 mb-1">
              Users with access
            </label>
            {renderPipelineUserAccessPicker(newPipelineAccessUsernames, (username) =>
              toggleUsernameInAccessList(username, setNewPipelineAccessUsernames)
            )}
            <p className="text-[10px] text-slate-500 mb-3 -mt-1">Select one or more users who can use this pipeline.</p>
            <button
              type="button"
              disabled={creatingPipeline}
              onClick={() => void handleCreatePipeline()}
              className="w-full py-2 rounded-xl bg-[var(--theme-primary)] font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {creatingPipeline && <InlineSpinner />}
              {creatingPipeline ? 'Creating…' : 'Create'}
            </button>
          </Modal>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showEditPipeline && canManageSelectedPipeline && (
          <Modal
            onClose={() => setShowEditPipeline(false)}
            title="Pipeline settings"
          >
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 mb-1">
              Pipeline name
            </label>
            <input
              className="w-full border rounded-lg px-3 py-2 text-sm mb-3"
              value={editPipelineName}
              onChange={(e) => setEditPipelineName(e.target.value)}
            />
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 mb-1">
              Users with access
            </label>
            {renderPipelineUserAccessPicker(editPipelineAccessUsernames, (username) =>
              toggleUsernameInAccessList(username, setEditPipelineAccessUsernames)
            )}
            <p className="text-[10px] text-slate-500 mb-3 -mt-1">
              Saved in the sheet column <span className="font-mono">owner_username</span> as comma-separated
              login usernames (values in parentheses).
            </p>
            <button
              type="button"
              disabled={savingPipelineSettings}
              onClick={() => void handleSavePipelineSettings()}
              className="w-full py-2 rounded-xl bg-[var(--theme-primary)] font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {savingPipelineSettings && <InlineSpinner />}
              {savingPipelineSettings ? 'Saving…' : 'Save'}
            </button>
          </Modal>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {selectedOpp && (
          <>
            <motion.div
              key="opp-drawer-backdrop"
              initial={drawerMotionEntered ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 z-40"
              onClick={closeOpportunityDrawer}
            />
            <motion.div
              key={selectedOpp.id}
              ref={drawerRef}
              initial={drawerMotionEntered ? false : { x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 34 }}
              onAnimationComplete={() => setDrawerMotionEntered(true)}
              className="fixed top-0 right-0 bottom-0 w-full max-w-5xl z-50 bg-white dark:bg-slate-900 shadow-2xl flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-3 border-b gap-2">
                <div className="min-w-0 flex-1">
                  {oppDraft ? (
                    <>
                      <div className="text-[10px] uppercase tracking-widest text-slate-500 truncate">
                        Pipeline / {oppDraft.name || 'Opportunity'}
                      </div>
                      <label className="sr-only" htmlFor="opp-drawer-title">
                        Opportunity name
                      </label>
                      <input
                        id="opp-drawer-title"
                        className="mt-0.5 w-full min-w-0 text-lg font-bold bg-transparent text-slate-900 dark:text-slate-100 border-0 border-b border-transparent rounded-none pb-0.5 outline-none focus:border-[var(--theme-primary)] placeholder:text-slate-400"
                        placeholder="Opportunity name"
                        value={oppDraft.name}
                        onChange={(e) => setOppDraft((d) => d && { ...d, name: e.target.value })}
                      />
                    </>
                  ) : (
                    <>
                      <div className="text-[10px] uppercase tracking-widest text-slate-500">Pipeline / {selectedOpp.name}</div>
                      <h2 className="text-lg font-bold truncate">{selectedOpp.name}</h2>
                    </>
                  )}
                </div>
                <button type="button" onClick={closeOpportunityDrawer} className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg shrink-0">
                  <Icon name="close" size={20} />
                </button>
              </div>

              <div className="flex-1 grid min-h-0 overflow-hidden grid-cols-[minmax(0,1fr)_22rem] grid-rows-[auto_auto_minmax(0,1fr)] divide-x divide-slate-200 dark:divide-slate-700">
                <div className="col-start-1 row-start-1 px-4 py-2 flex flex-wrap gap-2 border-b bg-white dark:bg-slate-900">
                  <button
                    type="button"
                    disabled={settingOutcome !== null}
                    onClick={() => openWonO2dFlow()}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 shadow-sm"
                  >
                    {settingOutcome === 'won' ? (
                      <InlineSpinner className="w-3.5 h-3.5 text-white" />
                    ) : (
                      <CheckCircle2 size={15} strokeWidth={2.25} className="shrink-0" aria-hidden />
                    )}
                    Won
                  </button>
                  <button
                    type="button"
                    disabled={settingOutcome !== null}
                    onClick={() => void setOutcome('lost')}
                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 shadow-sm"
                  >
                    {settingOutcome === 'lost' ? (
                      <InlineSpinner className="w-3.5 h-3.5 text-white" />
                    ) : (
                      <XCircle size={15} strokeWidth={2.25} className="shrink-0" aria-hidden />
                    )}
                    Lost
                  </button>
                </div>

                <div className="col-start-1 row-start-2 px-4 py-3 border-b space-y-2 bg-slate-50/80 dark:bg-slate-800/40">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {stageProgressItems.map(({ stage: s }) => {
                      const cur = String(selectedOpp.stage_id || '');
                      const id = String(s.id);
                      const isCurrent = id === cur;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          title={s.name}
                          disabled={movingOppId === selectedOpp.id}
                          onClick={() => void moveToStage(selectedOpp.id, s.id)}
                          className={`max-w-[11rem] shrink-0 truncate rounded-full px-3 py-1.5 text-left text-[11px] font-bold transition-all border inline-flex items-center gap-1 disabled:opacity-60 ${
                            isCurrent
                              ? 'bg-[var(--theme-primary)] text-gray-900 border-[var(--theme-primary)] shadow-sm ring-2 ring-[var(--theme-primary)]/35'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-600 hover:border-slate-300 dark:hover:border-slate-500'
                          }`}
                        >
                          {movingOppId === selectedOpp.id && movingToStageId === s.id && (
                            <InlineSpinner className="w-3 h-3 shrink-0" />
                          )}
                          {s.name}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-slate-500">
                    Current:{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {stages.find((x) => String(x.id) === String(selectedOpp.stage_id))?.name || '—'}
                    </span>
                    {' · '}
                    Click a stage to move the lead.
                  </p>
                </div>

                <div className="col-start-1 row-start-3 overflow-y-auto p-4 bg-white dark:bg-slate-900 min-h-0">
                  {oppDraft && (
                    <>
                      <div className="mb-4 grid grid-cols-3 gap-2">
                        <div className="rounded-xl border border-sky-200/80 bg-sky-50/60 dark:bg-sky-950/25 dark:border-sky-800/50 px-3 py-2.5 shadow-sm">
                          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-sky-900/85 dark:text-sky-200/90">
                            <IndianRupee size={12} strokeWidth={2.5} />
                            Expected Revenue
                          </div>
                          <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                            {formatInr(oppDraft.expected_revenue)}
                          </p>
                        </div>
                        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 dark:bg-emerald-950/25 dark:border-emerald-800/50 px-3 py-2.5 shadow-sm">
                          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-emerald-800/85 dark:text-emerald-200/90">
                            <IndianRupee size={12} strokeWidth={2.5} />
                            Revenue
                          </div>
                          <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                            {formatInr(oppDraft.revenue)}
                          </p>
                        </div>
                        <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 dark:bg-amber-950/25 dark:border-amber-800/50 px-3 py-2.5 shadow-sm">
                          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-amber-900/85 dark:text-amber-200/90">
                            <IndianRupee size={12} strokeWidth={2.5} />
                            Costing
                          </div>
                          <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                            {oppDraft.costing !== ''
                              ? Number(oppDraft.costing) > 0
                                ? formatInr(oppDraft.costing)
                                : oppDraft.costing
                              : '—'}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-0 w-full">
                        <OdooFormRow label="Contact" icon={User}>
                          <input
                            className={`text-sm py-1 ${ODDO_INPUT}`}
                            value={oppDraft.contact_name}
                            onChange={(e) => setOppDraft((d) => d && { ...d, contact_name: e.target.value })}
                          />
                        </OdooFormRow>
                        <OdooFormSplitRow
                          left={{
                            label: 'Email',
                            icon: Mail,
                            children: (
                              <input
                                className={`text-sm py-1 w-full ${ODDO_INPUT}`}
                                type="email"
                                value={oppDraft.email}
                                onChange={(e) => setOppDraft((d) => d && { ...d, email: e.target.value })}
                              />
                            ),
                          }}
                          right={{
                            label: 'Phone',
                            icon: Phone,
                            children: (
                              <input
                                className={`text-sm py-1 w-full ${ODDO_INPUT}`}
                                value={oppDraft.phone}
                                onChange={(e) => setOppDraft((d) => d && { ...d, phone: e.target.value })}
                              />
                            ),
                          }}
                        />
                        <OdooFormRow label="Company" icon={Building2}>
                          <input
                            className={`text-sm py-1 ${ODDO_INPUT}`}
                            value={oppDraft.company}
                            onChange={(e) => setOppDraft((d) => d && { ...d, company: e.target.value })}
                          />
                        </OdooFormRow>
                        <OdooFormSplitRow
                          left={{
                            label: 'City',
                            icon: MapPin,
                            children: (
                              <input
                                className={`text-sm py-1 w-full ${ODDO_INPUT}`}
                                value={oppDraft.city}
                                onChange={(e) => setOppDraft((d) => d && { ...d, city: e.target.value })}
                              />
                            ),
                          }}
                          right={{
                            label: 'State',
                            icon: MapPin,
                            children: (
                              <input
                                className={`text-sm py-1 w-full ${ODDO_INPUT}`}
                                value={oppDraft.state}
                                onChange={(e) => setOppDraft((d) => d && { ...d, state: e.target.value })}
                              />
                            ),
                          }}
                        />
                        <OdooFormRow label="Country" icon={MapPin}>
                          <input
                            className={`text-sm py-1 ${ODDO_INPUT}`}
                            value={oppDraft.country}
                            onChange={(e) => setOppDraft((d) => d && { ...d, country: e.target.value })}
                          />
                        </OdooFormRow>
                        <OdooFormSplitRow
                          left={{
                            label: 'Expected revenue',
                            icon: IndianRupee,
                            children: (
                              <input
                                className={`text-sm py-1 w-full ${ODDO_INPUT}`}
                                value={oppDraft.expected_revenue}
                                onChange={(e) =>
                                  setOppDraft((d) => d && { ...d, expected_revenue: e.target.value })
                                }
                              />
                            ),
                          }}
                          right={{
                            label: 'Revenue',
                            icon: IndianRupee,
                            children: (
                              <input
                                className={`text-sm py-1 w-full ${ODDO_INPUT}`}
                                value={oppDraft.revenue}
                                onChange={(e) => setOppDraft((d) => d && { ...d, revenue: e.target.value })}
                              />
                            ),
                          }}
                        />
                        <OdooFormRow label="Costing" icon={IndianRupee}>
                          <CrmPipelineOpportunityCostingEditor
                            key={selectedOpp?.id ?? 'costing'}
                            costingItemsJson={oppDraft.costing_items}
                            costingTotal={oppDraft.costing}
                            onChange={({ costing_items, costing }) =>
                              setOppDraft((d) => d && { ...d, costing_items, costing })
                            }
                          />
                        </OdooFormRow>
                        <OdooFormRow label="Salesperson" icon={User}>
                          <input
                            className={`text-sm py-1 ${ODDO_INPUT}`}
                            value={oppDraft.salesperson}
                            onChange={(e) => setOppDraft((d) => d && { ...d, salesperson: e.target.value })}
                          />
                        </OdooFormRow>
                        <OdooFormRow label="Expected closing" icon={Calendar}>
                          <input
                            type="date"
                            className={`text-sm py-1 ${ODDO_INPUT}`}
                            value={oppDraft.expected_closing}
                            onChange={(e) => setOppDraft((d) => d && { ...d, expected_closing: e.target.value })}
                          />
                        </OdooFormRow>
                        <OdooFormRow label="Tags" icon={Tag}>
                          <div className="relative" ref={tagPickerRef}>
                            <div
                              className="flex flex-wrap gap-1 min-h-[2rem] items-center cursor-text py-0.5"
                              onClick={() => setTagDropdownOpen(true)}
                            >
                              {parseTags(oppDraft.tags).map((t) => (
                                <span
                                  key={t}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${getTagClassName(t)}`}
                                >
                                  {t}
                                  <button
                                    type="button"
                                    className="opacity-70 hover:opacity-100"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const next = parseTags(oppDraft.tags).filter((x) => x !== t);
                                      setOppDraft((d) => d && { ...d, tags: tagsToString(next) });
                                    }}
                                  >
                                    <Icon name="close" size={12} />
                                  </button>
                                </span>
                              ))}
                              {!parseTags(oppDraft.tags).length && (
                                <span className="text-xs text-slate-400">Add tags…</span>
                              )}
                            </div>
                            {tagDropdownOpen && (
                              <div className="absolute left-0 right-0 top-full mt-1 z-40 max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg py-1 text-sm">
                                {allTagNames
                                  .filter(
                                    (n) =>
                                      !parseTags(oppDraft.tags).some(
                                        (t) => t.toLowerCase() === n.toLowerCase()
                                      )
                                  )
                                  .slice(0, 12)
                                  .map((n) => (
                                    <button
                                      key={n}
                                      type="button"
                                      className="block w-full text-left px-3 py-1.5 hover:bg-slate-50"
                                      onClick={() => {
                                        applyLeadTag(n);
                                        setTagDropdownOpen(false);
                                      }}
                                    >
                                      {n}
                                    </button>
                                  ))}
                                <button
                                  type="button"
                                  className="block w-full text-left px-3 py-1.5 text-teal-700 font-medium border-t border-slate-100"
                                  onClick={() => {
                                    setTagDropdownOpen(false);
                                    setShowTagModal(true);
                                  }}
                                >
                                  Search more…
                                </button>
                              </div>
                            )}
                          </div>
                        </OdooFormRow>
                        <OdooFormRow label="Priority" icon={Star}>
                          <Stars
                            value={oppDraft.priority}
                            size={22}
                            onChange={(n) => setOppDraft((d) => d && { ...d, priority: n })}
                          />
                        </OdooFormRow>
                      </div>

                      <div className="mt-8 w-full border-t border-slate-100 dark:border-slate-800 pt-6">
                        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">
                          <StickyNote size={14} className="text-[var(--theme-primary)]" />
                          Notes
                        </h3>
                        <p className="text-xs text-slate-500 mb-2">Internal description (saved with Submit).</p>
                        <textarea
                          rows={2}
                          className={CRM_REMARK_TEXTAREA}
                          placeholder="Add a description…"
                          value={oppDraft.notes}
                          onChange={(e) => setOppDraft((d) => d && { ...d, notes: e.target.value })}
                        />
                      </div>

                      <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
                        <button
                          type="button"
                          disabled={submittingLead}
                          onClick={() => void submitLeadUpdates()}
                          className="px-6 py-2.5 rounded-lg bg-[var(--theme-primary)] text-sm font-bold text-gray-900 disabled:opacity-50 shadow-md inline-flex items-center gap-2"
                        >
                          {submittingLead && <InlineSpinner />}
                          {submittingLead ? 'Saving…' : 'Submit'}
                        </button>
                      </div>
                    </>
                  )}
                </div>

                <div className="col-start-2 row-start-1 row-span-3 flex flex-col min-h-0 overflow-hidden bg-slate-50/60 dark:bg-slate-900/95 shadow-[-6px_0_16px_-12px_rgba(15,23,42,0.2)]">
                  <div className="shrink-0 px-2 pt-2 pb-1 border-b border-slate-200/80 dark:border-slate-700 bg-white/70 dark:bg-slate-900/50">
                    <div className="flex p-1 gap-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700">
                    {(['note', 'activity'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setChatterTab(tab)}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-[11px] font-bold uppercase tracking-wide transition-all ${
                          chatterTab === tab
                            ? 'bg-[var(--theme-primary)] text-gray-900 shadow-md ring-2 ring-[var(--theme-primary)]/25'
                            : 'text-slate-500 hover:bg-white/90 dark:hover:bg-slate-700/80'
                        }`}
                      >
                        {tab === 'note' ? <MessageSquare size={15} strokeWidth={2.25} /> : <ListTodo size={15} strokeWidth={2.25} />}
                        {tab === 'note' ? 'Log note' : 'Activity'}
                      </button>
                    ))}
                    </div>
                  </div>
                  <div className="shrink-0 p-3 border-b border-slate-200/90 dark:border-slate-600 bg-white/50 dark:bg-slate-900/30">
                    {chatterTab === 'note' ? (
                      <div className="rounded-xl border border-violet-200/70 dark:border-violet-800/50 bg-white dark:bg-slate-900 p-3 shadow-sm ring-1 ring-violet-100/50 dark:ring-violet-900/30">
                        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-violet-700/90 dark:text-violet-300 mb-2">
                          <MessageSquare size={12} />
                          Internal note
                        </p>
                        <textarea
                          rows={2}
                          className={`${CRM_REMARK_TEXTAREA} border-0 bg-slate-50 dark:bg-slate-800`}
                          placeholder="Log an internal note…"
                          value={noteText}
                          onChange={(e) => setNoteText(e.target.value)}
                        />
                        <button
                          type="button"
                          disabled={submittingNote}
                          onClick={(e) => {
                            e.stopPropagation();
                            void submitNote();
                          }}
                          className="mt-2 w-full py-2 rounded-lg bg-[var(--theme-primary)] text-xs font-black text-gray-900 shadow-md hover:brightness-105 inline-flex items-center justify-center gap-2 disabled:opacity-60"
                        >
                          {submittingNote && <InlineSpinner className="w-4 h-4" />}
                          {submittingNote ? 'Adding…' : 'Add note'}
                        </button>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-amber-200/70 dark:border-amber-800/45 bg-white dark:bg-slate-900 p-3 shadow-sm space-y-2.5 ring-1 ring-amber-100/60 dark:ring-amber-900/25">
                        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-amber-800/90 dark:text-amber-200 mb-0.5">
                          <ListTodo size={12} />
                          Schedule activity
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {CRM_ACTIVITY_TYPES.map(({ key, label, icon: TypeIcon }) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setActivityForm({ ...activityForm, activity_type: key })}
                              className={crmActivityTypeButtonClass(key, activityForm.activity_type === key)}
                            >
                              <TypeIcon size={12} strokeWidth={2.25} />
                              {label}
                            </button>
                          ))}
                        </div>
                        <div className="relative">
                          <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                          <input
                            type="date"
                            className="w-full text-sm rounded-lg border border-slate-200 dark:border-slate-600 pl-8 pr-2 py-2 bg-slate-50/80 dark:bg-slate-800 focus:ring-2 focus:ring-[var(--theme-primary)]/30 outline-none"
                            value={activityForm.due_date}
                            onChange={(e) => setActivityForm({ ...activityForm, due_date: e.target.value })}
                          />
                        </div>
                        <textarea
                          rows={2}
                          className={CRM_REMARK_TEXTAREA}
                          placeholder="Details…"
                          value={activityForm.body}
                          onChange={(e) => setActivityForm({ ...activityForm, body: e.target.value })}
                        />
                        <button
                          type="button"
                          disabled={schedulingActivity}
                          onClick={(e) => {
                            e.stopPropagation();
                            void submitActivity();
                          }}
                          className="w-full py-2 rounded-lg bg-[var(--theme-primary)] text-xs font-black text-gray-900 shadow-md hover:brightness-105 inline-flex items-center justify-center gap-2 disabled:opacity-60"
                        >
                          {schedulingActivity && <InlineSpinner className="w-4 h-4" />}
                          {schedulingActivity ? 'Scheduling…' : 'Schedule'}
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 px-0.5">Timeline</div>
                    {timelineActivities.map((act) => {
                      const isNote = act.event_type === 'note';
                      const isActivity = act.event_type === 'activity';
                      const isStage = act.event_type === 'stage_change';
                      const accent = isNote
                        ? 'border-l-violet-500 bg-violet-50/40 dark:bg-violet-950/20'
                        : isActivity
                          ? 'border-l-amber-500 bg-amber-50/30 dark:bg-amber-950/15'
                          : isStage
                            ? 'border-l-sky-500 bg-sky-50/30 dark:bg-sky-950/15'
                            : 'border-l-slate-300 bg-white dark:bg-slate-800/80';
                      return (
                        <div
                          key={act.id}
                          className={`relative pl-3 border-l-2 rounded-r-xl border border-slate-200/80 dark:border-slate-600 p-2.5 text-xs shadow-sm ${accent}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-bold text-slate-800 dark:text-slate-100 truncate">{act.user_name || 'User'}</span>
                              <span className="text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-700/80 text-slate-500 shrink-0">
                                {act.event_type?.replace(/_/g, ' ') || 'event'}
                              </span>
                            </div>
                            <span className="text-[9px] text-slate-400 tabular-nums shrink-0">
                              {act.created_at ? formatCrmDisplayDate(act.created_at, true) : ''}
                            </span>
                          </div>
                          <div className="mt-1 font-semibold text-slate-800 dark:text-slate-100">{act.summary || act.event_type}</div>
                          {act.body &&
                            (() => {
                              const { title, lines } = formatActivityBodyDisplay(act);
                              if (!lines.length) return null;
                              return (
                                <div className="mt-1.5 text-slate-600 dark:text-slate-300 space-y-0.5 text-[11px]">
                                  {title && <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">{title}</p>}
                                  {lines.map((line, i) => (
                                    <p key={i} className="whitespace-pre-wrap break-words leading-snug">
                                      {formatActivityDetailLine(line)}
                                    </p>
                                  ))}
                                </div>
                              );
                            })()}
                          {act.event_type === 'field_change' && (
                            <p className="text-[10px] text-slate-500 mt-1.5 font-mono">
                              {act.old_value} → {act.new_value} ({act.field_name})
                            </p>
                          )}
                          {act.event_type === 'activity' && String(act.is_done).toUpperCase() !== 'Y' && (
                            <>
                              {activityMarkDoneId !== act.id && (
                                <div className="mt-2 flex flex-wrap gap-1">
                                  <button
                                    type="button"
                                    disabled={markingActivityId !== null || updatingActivityId !== null}
                                    onClick={() => openMarkDonePanel(act)}
                                    className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 px-2 py-1 rounded-md bg-emerald-100/80 dark:bg-emerald-900/40 hover:bg-emerald-200/80 inline-flex items-center gap-1 disabled:opacity-60"
                                  >
                                    Mark done
                                  </button>
                                  <button
                                    type="button"
                                    disabled={markingActivityId !== null || updatingActivityId !== null}
                                    onClick={() => openActivityInline(act, 'reschedule')}
                                    className="text-[10px] font-bold text-sky-700 dark:text-sky-300 px-2 py-1 rounded-md bg-sky-100/80 dark:bg-sky-900/40 hover:bg-sky-200/80 disabled:opacity-60"
                                  >
                                    Reschedule
                                  </button>
                                  <button
                                    type="button"
                                    disabled={markingActivityId !== null || updatingActivityId !== null}
                                    onClick={() => openActivityInline(act, 'edit')}
                                    className="text-[10px] font-bold text-violet-700 dark:text-violet-300 px-2 py-1 rounded-md bg-violet-100/80 dark:bg-violet-900/40 hover:bg-violet-200/80 disabled:opacity-60"
                                  >
                                    Edit
                                  </button>
                                </div>
                              )}
                              {activityMarkDoneId === act.id && (
                                <div className="mt-2 p-2 rounded-lg border border-emerald-200/90 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-2">
                                  {markDoneStep === 'choose' ? (
                                    <div className="flex flex-row flex-wrap gap-1">
                                      <button
                                        type="button"
                                        disabled={markingActivityId === act.id}
                                        onClick={() => beginMarkDoneForm(act, 'schedule_next')}
                                        className="flex-1 min-w-0 py-1.5 px-1 rounded-md bg-[var(--theme-primary)] text-[9px] font-black text-gray-900 disabled:opacity-60 inline-flex items-center justify-center gap-0.5 leading-tight text-center"
                                      >
                                        Done and Schedule next
                                      </button>
                                      <button
                                        type="button"
                                        disabled={markingActivityId === act.id}
                                        onClick={() => beginMarkDoneForm(act, 'done')}
                                        className="shrink-0 py-1.5 px-2.5 rounded-md bg-emerald-600 text-[10px] font-bold text-white disabled:opacity-60"
                                      >
                                        Done
                                      </button>
                                      <button
                                        type="button"
                                        disabled={markingActivityId === act.id}
                                        onClick={discardMarkDone}
                                        className="shrink-0 py-1.5 px-2 rounded-md text-[10px] font-bold text-slate-600 bg-slate-100 dark:bg-slate-700 dark:text-slate-200"
                                      >
                                        Discard
                                      </button>
                                    </div>
                                  ) : (
                                    <>
                                      <label className="block text-[10px] font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-200">
                                        {markDoneIntent === 'schedule_next'
                                          ? 'Completion remark (this follow-up)'
                                          : 'Completion remark'}
                                      </label>
                                      <textarea
                                        rows={2}
                                        className={`${CRM_REMARK_TEXTAREA} text-xs bg-white dark:bg-slate-900`}
                                        placeholder={
                                          markDoneIntent === 'schedule_next'
                                            ? 'What happened when you completed this follow-up…'
                                            : 'Add a note about what was done…'
                                        }
                                        value={markDoneRemark}
                                        onChange={(e) => setMarkDoneRemark(e.target.value)}
                                        autoFocus
                                      />
                                      {markDoneIntent === 'schedule_next' ? (
                                        <div className="space-y-2">
                                          <div>
                                            <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                              Next follow-up type
                                            </label>
                                            <div className="flex flex-wrap gap-1">
                                              {CRM_ACTIVITY_TYPES.map(({ key, label }) => (
                                                <button
                                                  key={key}
                                                  type="button"
                                                  onClick={() => setMarkDoneNextType(key)}
                                                  className={crmActivityTypeButtonClass(key, markDoneNextType === key)}
                                                >
                                                  {label}
                                                </button>
                                              ))}
                                            </div>
                                          </div>
                                          <div>
                                            <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                              Next follow-up date
                                            </label>
                                            <div className="relative">
                                              <Calendar className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                                              <input
                                                type="date"
                                                className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-600 pl-7 pr-2 py-1.5 bg-white dark:bg-slate-900"
                                                value={markDoneNextDate}
                                                onChange={(e) => setMarkDoneNextDate(e.target.value)}
                                              />
                                            </div>
                                          </div>
                                          <div>
                                            <label className="block text-[10px] font-bold uppercase tracking-wide text-sky-800 dark:text-sky-200 mb-1">
                                              Next follow-up comment
                                            </label>
                                            <textarea
                                              rows={2}
                                              className={`${CRM_REMARK_TEXTAREA} text-xs bg-white dark:bg-slate-900`}
                                              placeholder="Notes or agenda for the next follow-up…"
                                              value={markDoneNextRemark}
                                              onChange={(e) => setMarkDoneNextRemark(e.target.value)}
                                            />
                                          </div>
                                        </div>
                                      ) : null}
                                      <div className="flex flex-row flex-wrap gap-1">
                                        <button
                                          type="button"
                                          disabled={markingActivityId === act.id}
                                          onClick={() =>
                                            void markActivityDone(act.id, act, {
                                              scheduleNext: markDoneIntent === 'schedule_next',
                                            })
                                          }
                                          className="flex-1 min-w-0 py-1.5 px-2 rounded-md bg-emerald-600 text-[10px] font-bold text-white disabled:opacity-60 inline-flex items-center justify-center gap-1"
                                        >
                                          {markingActivityId === act.id && <InlineSpinner className="w-3 h-3" />}
                                          {markDoneIntent === 'schedule_next' ? 'Save & schedule next' : 'Save & mark done'}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={markingActivityId === act.id}
                                          onClick={() => {
                                            setMarkDoneStep('choose');
                                            setMarkDoneIntent(null);
                                            setMarkDoneRemark('');
                                            setMarkDoneNextRemark('');
                                            setMarkDoneNextDate('');
                                          }}
                                          className="shrink-0 py-1.5 px-2 rounded-md text-[10px] font-bold text-slate-600 bg-slate-100 dark:bg-slate-700 dark:text-slate-200"
                                        >
                                          Back
                                        </button>
                                      </div>
                                    </>
                                  )}
                                </div>
                              )}
                              {activityInlineId === act.id && (
                                <div className="mt-2 p-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-white/90 dark:bg-slate-800/90 space-y-2">
                                  <div>
                                    <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                      {activityInlineMode === 'reschedule' ? 'Follow-up type' : 'Activity type'}
                                    </label>
                                    <div className="flex flex-wrap gap-1">
                                      {CRM_ACTIVITY_TYPES.map(({ key, label }) => (
                                        <button
                                          key={key}
                                          type="button"
                                          onClick={() =>
                                            setActivityInlineDraft((d) => ({ ...d, activity_type: key }))
                                          }
                                          className={crmActivityTypeButtonClass(
                                            key,
                                            activityInlineDraft.activity_type === key
                                          )}
                                        >
                                          {label}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                  <div className="relative">
                                    <Calendar className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                                    <input
                                      type="date"
                                      className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-600 pl-7 pr-2 py-1.5 bg-slate-50 dark:bg-slate-900"
                                      value={activityInlineDraft.due_date}
                                      onChange={(e) =>
                                        setActivityInlineDraft((d) => ({ ...d, due_date: e.target.value }))
                                      }
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                      {activityInlineMode === 'reschedule' ? 'Reschedule comment' : 'Details'}
                                    </label>
                                    <textarea
                                      rows={2}
                                      className={`${CRM_REMARK_TEXTAREA} text-xs`}
                                      placeholder={
                                        activityInlineMode === 'reschedule'
                                          ? 'Note why you rescheduled or what changed…'
                                          : 'Details…'
                                      }
                                      value={activityInlineDraft.body}
                                      onChange={(e) =>
                                        setActivityInlineDraft((d) => ({ ...d, body: e.target.value }))
                                      }
                                    />
                                  </div>
                                  <div className="flex gap-1">
                                    <button
                                      type="button"
                                      disabled={updatingActivityId === act.id}
                                      onClick={() => void saveActivityInline()}
                                      className="flex-1 py-1.5 rounded-md bg-[var(--theme-primary)] text-[10px] font-black text-gray-900 disabled:opacity-60 inline-flex items-center justify-center gap-1"
                                    >
                                      {updatingActivityId === act.id && <InlineSpinner className="w-3 h-3" />}
                                      Save
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setActivityInlineId(null)}
                                      className="px-2 py-1.5 rounded-md text-[10px] font-bold text-slate-600 bg-slate-100 dark:bg-slate-700"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {leadMenuOpp && leadMenuAnchor && (
        <div
          ref={leadMenuRef}
          className="fixed z-[70]"
          style={{
            top: leadMenuAnchor.top,
            left: leadMenuAnchor.left,
            transform: 'translateX(-100%)',
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="relative w-[11.5rem] rounded-lg border border-slate-200 bg-white dark:bg-slate-900 shadow-2xl text-sm overflow-hidden">
            <div
              className="absolute -top-[7px] right-3 w-0 h-0 border-l-[7px] border-r-[7px] border-b-[7px] border-l-transparent border-r-transparent border-b-white dark:border-b-slate-900"
              aria-hidden
            />
            <button
              type="button"
              className="flex w-full px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
              onClick={() => {
                setSelectedOpp(leadMenuOpp);
                closeLeadMenu();
              }}
            >
              Edit
            </button>
            <button
              type="button"
              disabled={deletingOppId !== null}
              className="flex w-full px-4 py-2.5 text-left text-red-600 hover:bg-red-50 disabled:opacity-50"
              onClick={() => void deleteLead(leadMenuOpp)}
            >
              {deletingOppId === leadMenuOpp.id ? (
                <span className="inline-flex items-center gap-2">
                  <InlineSpinner className="w-4 h-4" />
                  Deleting…
                </span>
              ) : (
                'Delete'
              )}
            </button>
          </div>
        </div>
      )}

      {stageMenuStage && stageMenuId && stageMenuAnchor && (
        <>
          <div className="fixed inset-0 z-[64]" onClick={closeStageMenu} aria-hidden />
          <div
            className="fixed z-[65] min-w-[13rem]"
            style={{
              top: stageMenuAnchor.top,
              left: stageMenuAnchor.left,
              transform: 'translateX(-50%)',
            }}
            role="dialog"
            aria-label="Stage actions"
          >
            <div className="relative bg-white dark:bg-slate-900 rounded-lg shadow-2xl border border-slate-200 dark:border-slate-600 py-1 text-sm">
              <div
                className="absolute -top-[7px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[7px] border-r-[7px] border-b-[7px] border-l-transparent border-r-transparent border-b-white dark:border-b-slate-900 drop-shadow-sm"
                aria-hidden
              />
              <div className="absolute -top-[8px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[8px] border-r-[8px] border-b-[8px] border-l-transparent border-r-transparent border-b-slate-200 dark:border-b-slate-600 -z-10" aria-hidden />
            <button
              type="button"
              className="flex w-full items-center gap-2.5 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-left"
              onClick={() => {
                setFoldedStageIds((prev) => {
                  const next = new Set(prev);
                  if (next.has(stageMenuStage.id)) next.delete(stageMenuStage.id);
                  else next.add(stageMenuStage.id);
                  return next;
                });
                closeStageMenu();
              }}
            >
              <Minimize2 size={16} className="text-slate-500 shrink-0" /> Fold
            </button>
            <button
              type="button"
              className="flex w-full items-center gap-2.5 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-left"
              onClick={() => setStageEditInline(stageMenuStage.id)}
            >
              <Pencil size={16} className="text-slate-500 shrink-0" /> Edit
            </button>
            <button
              type="button"
              className="flex w-full items-center gap-2.5 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-left text-slate-500"
              onClick={() => {
                toast.error('Automations coming soon');
                closeStageMenu();
              }}
            >
              <Wand2 size={16} className="shrink-0" /> Automations
            </button>
            <button
              type="button"
              disabled={deletingStageId !== null || renamingStageId !== null}
              className="flex w-full items-center gap-2.5 px-4 py-2.5 hover:bg-red-50 text-red-600 text-left disabled:opacity-50"
              onClick={() => {
                closeStageMenu();
                void deleteStage(stageMenuStage.id);
              }}
            >
              <Trash2 size={16} className="shrink-0" />
              {deletingStageId === stageMenuStage.id ? 'Deleting…' : 'Delete'}
            </button>
            {stageEditInline === stageMenuStage.id && (
              <div className="px-4 pb-3 pt-2 border-t border-slate-100 space-y-2">
                <input
                  value={editStageName}
                  onChange={(e) => setEditStageName(e.target.value)}
                  className={`text-sm ${ODDO_INPUT}`}
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void renameStage(stageMenuStage.id);
                    if (e.key === 'Escape') setStageEditInline(null);
                  }}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={renamingStageId === stageMenuStage.id}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[var(--theme-primary)] text-xs font-bold text-gray-900 disabled:opacity-60"
                    onClick={() => void renameStage(stageMenuStage.id)}
                  >
                    {renamingStageId === stageMenuStage.id ? (
                      <InlineSpinner className="w-3.5 h-3.5" />
                    ) : (
                      <CheckCircle2 size={14} />
                    )}
                    {renamingStageId === stageMenuStage.id ? 'Saving…' : 'Save'}
                  </button>
                  <button
                    type="button"
                    className="text-xs text-slate-500"
                    onClick={() => setStageEditInline(null)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
            </div>
          </div>
        </>
      )}

      <CrmO2dWonModal
        open={o2dWonModalOpen}
        opportunity={
          selectedOpp
            ? {
                ...selectedOpp,
                costing_items: oppDraft?.costing_items || selectedOpp.costing_items || '',
              }
            : null
        }
        onClose={() => setO2dWonModalOpen(false)}
        onO2dCreated={completeWonAfterO2d}
      />

      {showTagModal && selectedOpp && oppDraft && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" onClick={() => setShowTagModal(false)}>
          <div
            className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b">
              <h3 className="font-bold text-slate-800">Search: Tags</h3>
              <button type="button" onClick={() => setShowTagModal(false)} className="p-1 rounded hover:bg-slate-100">
                <Icon name="close" size={18} />
              </button>
            </div>
            <div className="px-4 py-2 border-b">
              <label className={`flex items-center gap-2 px-3 py-2 rounded-lg ${LIGHT_SURFACE}`}>
                <Icon name="search" size={16} className="text-slate-400" />
                <input
                  value={tagSearch}
                  onChange={(e) => setTagSearch(e.target.value)}
                  placeholder="Search…"
                  className="flex-1 text-sm bg-transparent outline-none ring-0"
                />
              </label>
              <p className="text-[10px] text-slate-500 mt-1">
                1–{filteredCatalogTags.length} / {allTagNames.length}
              </p>
            </div>
            <div className="flex-1 overflow-y-auto min-h-[200px]">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-50 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2 font-semibold">Tag Name</th>
                    <th className="px-4 py-2 font-semibold w-16">Color</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCatalogTags.map((name) => {
                    const selected = parseTags(oppDraft.tags).some(
                      (t) => t.toLowerCase() === name.toLowerCase()
                    );
                    const isCustom = customTagNames.some((t) => t.toLowerCase() === name.toLowerCase());
                    return (
                      <tr
                        key={name}
                        className={`border-t border-slate-100 cursor-pointer transition-colors ${
                          selected
                            ? 'bg-violet-50/90 dark:bg-violet-950/30'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                        onClick={() => applyLeadTag(name, { closeModal: true })}
                      >
                        <td className="px-4 py-2">
                          <span className="inline-flex items-center gap-2">
                            {selected && (
                              <Check size={14} className="shrink-0 text-violet-600" strokeWidth={3} />
                            )}
                            <span className={selected ? 'font-semibold text-violet-900 dark:text-violet-100' : ''}>
                              {name}
                            </span>
                            {isCustom && (
                              <span className="text-[9px] font-bold uppercase text-slate-400">Custom</span>
                            )}
                          </span>
                        </td>
                        <td className="px-4 py-2">
                          <span className={`inline-block w-4 h-4 rounded-full border ${getTagClassName(name)}`} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3 border-t flex flex-wrap gap-2 items-center">
              <input
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                placeholder="New tag name"
                className={`flex-1 min-w-[120px] text-sm py-1.5 ${ODDO_INPUT}`}
              />
              <button
                type="button"
                className="px-3 py-1.5 rounded-lg bg-[var(--theme-primary)] text-xs font-bold text-gray-900"
                onClick={() => createLeadTag()}
              >
                Create New
              </button>
              <button
                type="button"
                className="px-3 py-1.5 rounded-lg border text-xs font-semibold"
                onClick={() => setShowTagModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            .crm-stage-lead-scroll {
              scrollbar-gutter: stable;
              scrollbar-width: thin;
              scrollbar-color: #c58f0a rgba(161, 98, 7, 0.14);
            }
            .crm-stage-lead-scroll::-webkit-scrollbar {
              width: 7px;
            }
            .crm-stage-lead-scroll::-webkit-scrollbar-track {
              background: rgba(161, 98, 7, 0.1);
              border-radius: 999px;
              margin: 4px 0;
            }
            .crm-stage-lead-scroll::-webkit-scrollbar-thumb {
              background: linear-gradient(
                180deg,
                color-mix(in srgb, var(--theme-secondary, #eab308) 55%, #b45309 45%),
                color-mix(in srgb, var(--theme-tertiary, #ca8a04) 50%, #92400e 50%)
              );
              border-radius: 999px;
              border: 1px solid rgba(146, 64, 14, 0.35);
              background-clip: padding-box;
              min-height: 3.5rem;
            }
            .crm-stage-lead-scroll::-webkit-scrollbar-thumb:hover {
              background: linear-gradient(
                180deg,
                color-mix(in srgb, var(--theme-secondary, #eab308) 40%, #92400e 60%),
                #78350f
              );
            }
            .dark .crm-stage-lead-scroll {
              scrollbar-color: #fbbf24 rgba(251, 191, 36, 0.12);
            }
            .dark .crm-stage-lead-scroll::-webkit-scrollbar-track {
              background: rgba(251, 191, 36, 0.08);
            }
            .dark .crm-stage-lead-scroll::-webkit-scrollbar-thumb {
              background: linear-gradient(
                180deg,
                color-mix(in srgb, var(--theme-primary, #facc15) 70%, #d97706 30%),
                color-mix(in srgb, var(--theme-primary, #facc15) 45%, #b45309 55%)
              );
              border-color: rgba(251, 191, 36, 0.25);
            }
            .dark .crm-stage-lead-scroll::-webkit-scrollbar-thumb:hover {
              background: linear-gradient(180deg, #fbbf24, #d97706);
            }
          `,
        }}
      />
    </CrmPipelinePageShell>
  );
}

export default function CrmPipelinePage() {
  return (
    <CrmPipelineHostProvider config={ERP_CRM_HOST_CONFIG}>
      <CrmPipelinePageContent />
    </CrmPipelineHostProvider>
  );
}

function OdooFormLabel({
  label,
  icon: IconComponent,
  wrap,
}: {
  label: string;
  icon?: LucideIcon;
  wrap?: boolean;
}) {
  return (
    <span
      className={`flex items-start gap-1.5 text-slate-600 dark:text-slate-400 pt-1 min-w-0 ${
        wrap ? 'text-xs leading-snug' : 'text-sm items-center'
      }`}
    >
      {IconComponent ? (
        <IconComponent
          size={14}
          strokeWidth={2}
          className={`shrink-0 text-[var(--theme-primary)] opacity-90 ${wrap ? 'mt-0.5' : ''}`}
          aria-hidden
        />
      ) : null}
      <span className={wrap ? 'whitespace-normal break-words' : 'truncate'}>{label}</span>
    </span>
  );
}

function OdooFormRow({
  label,
  icon: IconComponent,
  children,
}: {
  label: string;
  icon?: LucideIcon;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-x-3 items-start py-2 border-b border-slate-100 dark:border-slate-800">
      <OdooFormLabel label={label} icon={IconComponent} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function OdooFormSplitRow({
  left,
  right,
}: {
  left: { label: string; icon?: LucideIcon; children: ReactNode };
  right: { label: string; icon?: LucideIcon; children: ReactNode };
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-0 py-2 border-b border-slate-100 dark:border-slate-800">
      <div className="grid grid-cols-[minmax(4.75rem,6.5rem)_1fr] gap-x-2 items-start min-w-0">
        <OdooFormLabel label={left.label} icon={left.icon} wrap />
        <div className="min-w-0">{left.children}</div>
      </div>
      <div className="grid grid-cols-[minmax(4.75rem,6.5rem)_1fr] gap-x-2 items-start min-w-0 sm:border-l sm:border-slate-100 sm:dark:border-slate-800 sm:pl-4">
        <OdooFormLabel label={right.label} icon={right.icon} wrap />
        <div className="min-w-0">{right.children}</div>
      </div>
    </div>
  );
}

function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95 }}
        animate={{ scale: 1 }}
        exit={{ scale: 0.95 }}
        className="bg-white dark:bg-slate-900 rounded-2xl p-4 w-full max-w-sm shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-bold mb-3">{title}</h3>
        {children}
      </motion.div>
    </motion.div>
  );
}
