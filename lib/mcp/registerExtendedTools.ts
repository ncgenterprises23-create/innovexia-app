import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { SessionUser } from '@/lib/erp-assistant/auth';
import type { FmsModuleId } from '@/lib/erp-assistant/fms/modules';
import { listFmsModuleIds } from '@/lib/erp-assistant/fms/modules';
import { runTool } from '@/lib/erp-assistant/tools/runTool';

function toolText(payload: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(payload, null, 2) }],
  };
}

async function invoke(user: SessionUser, name: string, args: Record<string, unknown>) {
  const { result, sources } = await runTool(name, args, user);
  return toolText({ result, sources });
}

const crmAction = z.enum([
  'create_pipeline',
  'update_pipeline',
  'add_stage',
  'update_stage',
  'delete_stage',
  'create_opportunity',
  'patch_opportunity',
  'create_note',
  'schedule_activity',
  'update_activity',
  'mark_activity_done',
  'add_kit',
  'rename_kit',
  'delete_kit',
  'save_performance_planned',
  'won_with_o2d',
]);

const imsDraft = z.object({
  kind: z.enum(['rm', 'fg']),
  data: z.record(z.string(), z.unknown()),
  confirmed: z.boolean().optional(),
});

export function registerExtendedMcpTools(server: McpServer, user: SessionUser) {
  const fmsIds = listFmsModuleIds() as [FmsModuleId, ...FmsModuleId[]];

  const tools: {
    name: string;
    description: string;
    inputSchema: Record<string, z.ZodTypeAny>;
  }[] = [
    {
      name: 'get_erp_dashboard_summary',
      description: 'Dashboard (/dashboard): open helpdesk, pending todos/delegations snapshot.',
      inputSchema: {},
    },
    {
      name: 'list_fms_records',
      description: 'List summarized rows for an FMS module page (route in response).',
      inputSchema: {
        module: z.enum(fmsIds),
        search: z.string().optional(),
        limit: z.number().optional(),
      },
    },
    {
      name: 'list_extended_fms_records',
      description:
        'Legacy list for modules without pending step engine: client_complain, rm_defects, igst_refund, diy_requirement, machine_breakdown.',
      inputSchema: {
        module: z.string(),
        search: z.string().optional(),
        limit: z.number().optional(),
      },
    },
    {
      name: 'query_collection_ledger',
      description: 'Collection ledger (/collection) with follow-ups embedded.',
      inputSchema: { search: z.string().optional(), limit: z.number().optional() },
    },
    {
      name: 'query_payable_ledger',
      description: 'Payable ledger (/payable).',
      inputSchema: { search: z.string().optional(), limit: z.number().optional() },
    },
    {
      name: 'list_nbd_records',
      description: 'NBD (/nbd) list with search.',
      inputSchema: { search: z.string().optional(), limit: z.number().optional() },
    },
    {
      name: 'list_nbd_incoming',
      description: 'NBD Incoming (/nbd-incoming).',
      inputSchema: { search: z.string().optional(), limit: z.number().optional() },
    },
    {
      name: 'list_crr_records',
      description: 'CRR (/crr) list.',
      inputSchema: { search: z.string().optional(), limit: z.number().optional() },
    },
    {
      name: 'list_o2d_orders',
      description: 'O2D orders (/o2d).',
      inputSchema: { search: z.string().optional(), status: z.string().optional(), limit: z.number().optional() },
    },
    {
      name: 'list_erp_users',
      description: 'ERP users (/users) Admin only.',
      inputSchema: {},
    },
    {
      name: 'query_client_interface',
      description: 'Client Interface tab data (/client-interface).',
      inputSchema: { tab: z.string().optional(), limit: z.number().optional() },
    },
    {
      name: 'get_crm_pipeline_five_for_three',
      description: 'CRM Pipeline Five-for-3 tab (/crm-pipeline).',
      inputSchema: {
        pipelineId: z.string().optional(),
        yearMonth: z.string().optional(),
        mine: z.string().optional(),
      },
    },
    {
      name: 'get_crm_pipeline_sales_performance',
      description:
        'CRM Pipeline Performance tab — full table. datePreset: month|today|yesterday|last3|lastWeek|currentWeek|custom. Example: today only, this month, last week.',
      inputSchema: {
        pipelineId: z.string().optional(),
        yearMonth: z.string().optional(),
        status: z.enum(['all', 'open', 'won', 'lost']).optional(),
        tag: z.string().optional(),
        mine: z.string().optional(),
        datePreset: z
          .enum(['month', 'today', 'yesterday', 'last3', 'lastWeek', 'currentWeek', 'custom'])
          .optional(),
        customFrom: z.string().optional(),
        customTo: z.string().optional(),
        weekKey: z.string().optional(),
        salesperson: z.string().optional(),
        detailLevel: z.enum(['full', 'compact']).optional(),
      },
    },
    {
      name: 'inspect_crm_pipeline_sales_performance_cell',
      description: 'Drill-down for a Performance table cell (/crm-pipeline).',
      inputSchema: {
        pipelineId: z.string().optional(),
        metric: z.string(),
        weekKey: z.string(),
        salesperson: z.string(),
        isTotal: z.boolean().optional(),
        yearMonth: z.string().optional(),
        status: z.enum(['all', 'open', 'won', 'lost']).optional(),
        tag: z.string().optional(),
        datePreset: z.string().optional(),
      },
    },
    {
      name: 'list_crm_pipeline_opportunities',
      description: 'CRM Pipeline board opportunities for one pipeline.',
      inputSchema: {
        pipelineId: z.string(),
        outcome: z.string().optional(),
        mine: z.string().optional(),
        search: z.string().optional(),
        limit: z.number().optional(),
      },
    },
    {
      name: 'get_crm_pipeline_catalog',
      description: 'Pipelines, stages, kits metadata (/crm-pipeline).',
      inputSchema: {},
    },
    {
      name: 'list_crm_pipeline_activities',
      description: 'Activity log for one opportunity.',
      inputSchema: { opportunityId: z.string() },
    },
    {
      name: 'get_crm_pipeline_opportunity',
      description: 'Single opportunity + activities.',
      inputSchema: { pipelineId: z.string(), opportunityId: z.string() },
    },
    {
      name: 'list_crm_pipeline_kits',
      description: 'Kit catalog (/crm-pipeline kits view).',
      inputSchema: {},
    },
    {
      name: 'get_ims_ui_actions',
      description:
        'IMS RM + IMS FG: list **all ERP UI write actions**, editable party fields, tool names, and workflows. Call before any IMS edit/confirm. Optional kind rm|fg.',
      inputSchema: { kind: z.enum(['rm', 'fg']).optional() },
    },
    {
      name: 'preview_submit_ims_party_details',
      description:
        'IMS RM/FG **Edit party details** — all modal fields: party_name, address, GSTIN, HSN, consumption, lead time, safety_factor, MOQ, max_level (or target_max_level). draft.kind rm|fg. Alias: preview_edit_ims_party_details.',
      inputSchema: { draft: imsDraft.omit({ confirmed: true }) },
    },
    {
      name: 'preview_edit_ims_party_details',
      description: 'Alias of preview_submit_ims_party_details.',
      inputSchema: { draft: imsDraft.omit({ confirmed: true }) },
    },
    {
      name: 'confirm_submit_ims_party_details',
      description:
        'IMS edit party after approval: append Submit Party Details (same as ERP; no master sheet write). Alias: confirm_edit_ims_party_details.',
      inputSchema: { draft: imsDraft.extend({ confirmed: z.literal(true) }) },
    },
    {
      name: 'confirm_edit_ims_party_details',
      description: 'Alias of confirm_submit_ims_party_details.',
      inputSchema: { draft: imsDraft.extend({ confirmed: z.literal(true) }) },
    },
    {
      name: 'preview_confirm_ims_order',
      description:
        'IMS RM/FG **Confirm order** on Ready To Order tab. draft.kind + full row from query_ims_inventory sheet Ready To Order.',
      inputSchema: { draft: imsDraft.omit({ confirmed: true }) },
    },
    {
      name: 'preview_confirm_ims_ready_to_order',
      description: 'Alias of preview_confirm_ims_order.',
      inputSchema: { draft: imsDraft.omit({ confirmed: true }) },
    },
    {
      name: 'confirm_confirm_ims_order',
      description: 'IMS confirm order after approval (Confirmed Order sheet).',
      inputSchema: { draft: imsDraft.extend({ confirmed: z.literal(true) }) },
    },
    {
      name: 'confirm_confirm_ims_ready_to_order',
      description: 'Alias of confirm_confirm_ims_order.',
      inputSchema: { draft: imsDraft.extend({ confirmed: z.literal(true) }) },
    },
    {
      name: 'preview_crm_pipeline_action',
      description: 'CRM Pipeline any write action — preview. See action enum.',
      inputSchema: { action: crmAction, payload: z.record(z.string(), z.unknown()) },
    },
    {
      name: 'confirm_crm_pipeline_action',
      description: 'CRM Pipeline write after approval. Pass confirmed: true on payload or top-level.',
      inputSchema: {
        action: crmAction,
        payload: z.record(z.string(), z.unknown()),
        confirmed: z.boolean().optional(),
      },
    },
    {
      name: 'get_helpdesk_ticket',
      description: 'Helpdesk ticket by id (/helpdesk).',
      inputSchema: { ticketId: z.union([z.string(), z.number()]) },
    },
    {
      name: 'preview_create_helpdesk',
      description: 'Preview helpdesk ticket create.',
      inputSchema: { draft: z.record(z.string(), z.unknown()) },
    },
    {
      name: 'confirm_create_helpdesk',
      description: 'Create helpdesk ticket (confirmed: true).',
      inputSchema: {
        draft: z.record(z.string(), z.unknown()).and(z.object({ confirmed: z.literal(true) })),
      },
    },
    {
      name: 'preview_create_nbd',
      description: 'Preview NBD create (/nbd).',
      inputSchema: { draft: z.record(z.string(), z.unknown()) },
    },
    {
      name: 'confirm_create_nbd',
      description: 'Create NBD (confirmed: true).',
      inputSchema: {
        draft: z.record(z.string(), z.unknown()).and(z.object({ confirmed: z.literal(true) })),
      },
    },
    {
      name: 'preview_create_nbd_incoming',
      description: 'Preview NBD incoming create.',
      inputSchema: { draft: z.record(z.string(), z.unknown()) },
    },
    {
      name: 'confirm_create_nbd_incoming',
      description: 'Create NBD incoming.',
      inputSchema: {
        draft: z.record(z.string(), z.unknown()).and(z.object({ confirmed: z.literal(true) })),
      },
    },
    {
      name: 'preview_create_crr',
      description: 'Preview CRR create.',
      inputSchema: { draft: z.record(z.string(), z.unknown()) },
    },
    {
      name: 'confirm_create_crr',
      description: 'Create CRR.',
      inputSchema: {
        draft: z.record(z.string(), z.unknown()).and(z.object({ confirmed: z.literal(true) })),
      },
    },
    {
      name: 'preview_create_fms_record',
      description: 'Preview create on FMS module row.',
      inputSchema: {
        draft: z.object({ module: z.enum(fmsIds), data: z.record(z.string(), z.unknown()) }),
      },
    },
    {
      name: 'confirm_create_fms_record',
      description: 'Confirm FMS create.',
      inputSchema: {
        draft: z
          .object({ module: z.enum(fmsIds), data: z.record(z.string(), z.unknown()) })
          .and(z.object({ confirmed: z.literal(true) })),
      },
    },
    {
      name: 'preview_create_o2d',
      description: 'Preview O2D order (/o2d).',
      inputSchema: { draft: z.record(z.string(), z.unknown()) },
    },
    {
      name: 'confirm_create_o2d',
      description: 'Create O2D order.',
      inputSchema: {
        draft: z.record(z.string(), z.unknown()).and(z.object({ confirmed: z.literal(true) })),
      },
    },
    {
      name: 'query_attendance',
      description: 'Attendance (/attendance) — requires userId like UI.',
      inputSchema: { userId: z.string().optional() },
    },
    {
      name: 'query_costing',
      description: 'Costing sheet rows (/costing).',
      inputSchema: { search: z.string().optional(), limit: z.number().optional() },
    },
    {
      name: 'query_dealer_kit',
      description: 'Dealer kit dealers (/Dealer_Kit).',
      inputSchema: {},
    },
    {
      name: 'query_scrap_sales',
      description: 'Scrap sales sheet (/scrap-sales).',
      inputSchema: { limit: z.number().optional() },
    },
    {
      name: 'query_production',
      description: 'Daily production (/production).',
      inputSchema: { limit: z.number().optional() },
    },
    {
      name: 'list_notifications',
      description: 'User notifications (/notifications).',
      inputSchema: { limit: z.number().optional() },
    },
    {
      name: 'get_fms_doer_alignment',
      description: 'FMS doer alignment hub (/fms-doer-alignment) — guidance + module links.',
      inputSchema: {},
    },
  ];

  for (const t of tools) {
    server.registerTool(
      t.name,
      { description: t.description, inputSchema: t.inputSchema },
      async (args) => invoke(user, t.name, args as Record<string, unknown>)
    );
  }
}