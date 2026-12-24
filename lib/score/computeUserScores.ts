import {
  getAllUsers,
  getChecklists,
  getClientComplainConfig,
  getClientComplainData,
  getCRMData,
  getCRMStepConfig,
  getDelegations,
  getExportEnquiryConfig,
  getExportEnquiryData,
  getExportFMSConfig,
  getExportFMSData,
  getFactoryRequirementConfig,
  getFactoryRequirements,
  getJobWorkConfig,
  getJobWorkData,
  getO2DOrders,
  getO2DStepConfig,
  getPurchaseFMSConfig,
  getPurchaseFMSOrders,
  getRMDefectsConfig,
  getRMDefectsData,
} from '@/lib/sheets';
import { fetchCollectionDoer, fetchCollectionLedgerRows, fetchPayableDoer, fetchPayableLedgerRows } from '@/lib/pc-dashboard/ledgerData';
import { calculateUserScores } from './calculateUserScoresCore';
import type { ScoreComputeContext, UserScore, StepConfig } from './types';

export type { UserScore } from './types';

function formatDateLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Current calendar week (Mon–Sun) in local time. */
export function defaultScoreWeekRange(): { from: string; to: string } {
  const now = new Date();
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return { from: formatDateLocal(monday), to: formatDateLocal(sunday) };
}

function normalizeConfig(cfg: unknown): StepConfig[] {
  if (!cfg) return [];
  if (Array.isArray(cfg)) return cfg as StepConfig[];
  if (typeof cfg === 'object' && cfg !== null && 'config' in cfg) {
    const c = (cfg as { config?: unknown }).config;
    return Array.isArray(c) ? (c as StepConfig[]) : [];
  }
  return [];
}

function stripItems(score: UserScore): UserScore {
  const empty = { total: 0, completed: 0, onTime: 0, items: [] as unknown[] };
  return {
    ...score,
    delegationStats: { ...score.delegationStats, items: [] },
    checklistStats: { ...score.checklistStats, items: [] },
    o2dStats: { ...score.o2dStats, items: [] },
    crmStats: { ...score.crmStats, items: [] },
    complainStats: { ...score.complainStats, items: [] },
    purchaseStats: { ...score.purchaseStats, items: [] },
    factoryStats: { ...score.factoryStats, items: [] },
    jobWorkStats: { ...score.jobWorkStats, items: [] },
    rmDefectStats: { ...score.rmDefectStats, items: [] },
    exportFmsStats: { ...score.exportFmsStats, items: [] },
    salesExportEnquiryStats: { ...score.salesExportEnquiryStats, items: [] },
    collectionStats: { ...score.collectionStats, items: [] },
    payableStats: { ...score.payableStats, items: [] },
    trendData: score.trendData,
  };
}

export interface ComputeUserScoresOptions {
  dateFrom?: string;
  dateTo?: string;
  username?: string;
  includeItems?: boolean;
  chartFilterType?: ScoreComputeContext['chartFilterType'];
}

export async function computeUserScores(options: ComputeUserScoresOptions = {}) {
  const range = defaultScoreWeekRange();
  const dateFrom = options.dateFrom || range.from;
  const dateTo = options.dateTo || range.to;

  const ctx: ScoreComputeContext = {
    dateRange: { from: dateFrom, to: dateTo },
    searchQuery: options.username || '',
    chartFilterType: options.chartFilterType || 'week',
    includeItems: Boolean(options.includeItems),
  };

  const [
    usersRaw,
    delegations,
    checklists,
    o2dData,
    o2dConfig,
    crmData,
    crmConfig,
    complainData,
    complainConfig,
    purchaseData,
    purchaseConfig,
    factoryData,
    factoryConfig,
    jobWorkData,
    jobWorkConfig,
    rmData,
    rmConfig,
    exportData,
    exportConfig,
    salesData,
    salesConfig,
    collectionRows,
    collectionDoer,
    payableRows,
    payableDoer,
  ] = await Promise.all([
    getAllUsers(),
    getDelegations(0, 'admin'),
    getChecklists(),
    getO2DOrders(),
    getO2DStepConfig(),
    getCRMData(),
    getCRMStepConfig(),
    getClientComplainData(),
    getClientComplainConfig(),
    getPurchaseFMSOrders(),
    getPurchaseFMSConfig(),
    getFactoryRequirements(),
    getFactoryRequirementConfig(),
    getJobWorkData(),
    getJobWorkConfig(),
    getRMDefectsData(),
    getRMDefectsConfig(),
    getExportFMSData(),
    getExportFMSConfig(),
    getExportEnquiryData(),
    getExportEnquiryConfig(),
    fetchCollectionLedgerRows(),
    fetchCollectionDoer(),
    fetchPayableLedgerRows(),
    fetchPayableDoer(),
  ]);

  const users = (usersRaw as Record<string, unknown>[]).map((u) => ({
    id: String(u.id),
    username: String(u.username),
    email: String(u.email || ''),
    roleName: String(u.role_name || u.roleName || ''),
    imageUrl: u.image_url as string | undefined,
    image_url: u.image_url as string | undefined,
  }));

  const asRows = (v: unknown) =>
    (Array.isArray(v) ? v : (v as { data?: unknown })?.data ?? []) as Record<string, unknown>[];

  let scores = calculateUserScores(
    ctx,
    users,
    delegations as never[],
    checklists as never[],
    asRows(o2dData) as never[],
    normalizeConfig(o2dConfig),
    asRows(crmData) as never[],
    normalizeConfig(crmConfig),
    asRows(complainData) as never[],
    normalizeConfig(complainConfig),
    asRows(purchaseData) as never[],
    normalizeConfig(purchaseConfig),
    asRows(factoryData) as never[],
    normalizeConfig(factoryConfig),
    asRows(jobWorkData) as never[],
    normalizeConfig(jobWorkConfig),
    asRows(rmData) as never[],
    normalizeConfig(rmConfig),
    asRows(exportData) as never[],
    normalizeConfig(exportConfig),
    asRows(salesData) as never[],
    normalizeConfig(salesConfig),
    collectionRows,
    collectionDoer,
    payableRows,
    payableDoer
  );

  if (options.username) {
    const q = options.username.toLowerCase();
    scores = scores.filter((s) => s.user.username.toLowerCase().includes(q));
  }

  if (!ctx.includeItems) {
    scores = scores.map(stripItems);
  }

  return {
    route: '/score',
    dateFrom,
    dateTo,
    users: scores.length,
    scores,
  };
}