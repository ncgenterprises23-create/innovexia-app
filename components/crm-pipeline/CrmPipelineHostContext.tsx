'use client';

import { createContext, useContext, type ReactNode } from 'react';

export type CrmPipelineHostConfig = {
  apiBase: string;
  pageTitle: string;
  /** Wrap in ERP LayoutWrapper (sidebar + header). */
  useErpLayout: boolean;
  showPipelineDashboard: boolean;
  showSalesPerformance: boolean;
  showKitView: boolean;
  /** Who may create a new pipeline board. */
  pipelineCreatePolicy: 'admin_only' | 'any_authenticated';
  /** When true, pipeline list never uses admin “see all” bypass. */
  strictPipelineAccess: boolean;
  /** When true, only Outsource role may use this host (portal page). */
  requireOutsourceRole: boolean;
  /** Who may save Sales Performance Planned targets. */
  plannedEditPolicy: 'admin_only' | 'authenticated';
};

export const ERP_CRM_HOST_CONFIG: CrmPipelineHostConfig = {
  apiBase: '/api/crm-pipeline',
  pageTitle: 'CRM Pipeline',
  useErpLayout: true,
  showPipelineDashboard: true,
  showSalesPerformance: true,
  showKitView: true,
  pipelineCreatePolicy: 'admin_only',
  strictPipelineAccess: false,
  requireOutsourceRole: false,
  plannedEditPolicy: 'admin_only',
};

export const OUTSOURCE_CRM_HOST_CONFIG: CrmPipelineHostConfig = {
  apiBase: '/api/outsource-crm-pipeline',
  pageTitle: 'Outsource CRM',
  useErpLayout: false,
  showPipelineDashboard: false,
  showSalesPerformance: true,
  showKitView: false,
  pipelineCreatePolicy: 'any_authenticated',
  strictPipelineAccess: true,
  requireOutsourceRole: true,
  plannedEditPolicy: 'authenticated',
};

const CrmPipelineHostContext = createContext<CrmPipelineHostConfig>(ERP_CRM_HOST_CONFIG);

export function CrmPipelineHostProvider({
  config,
  children,
}: {
  config: CrmPipelineHostConfig;
  children: ReactNode;
}) {
  return <CrmPipelineHostContext.Provider value={config}>{children}</CrmPipelineHostContext.Provider>;
}

export function useCrmPipelineHost(): CrmPipelineHostConfig {
  return useContext(CrmPipelineHostContext);
}

export function crmApiUrl(host: CrmPipelineHostConfig, path: string): string {
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${host.apiBase}${p}`;
}