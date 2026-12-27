import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { SessionUser } from '@/lib/erp-assistant/auth';
import type { FmsModuleId } from '@/lib/erp-assistant/fms/modules';
import { listFmsModuleIds } from '@/lib/erp-assistant/fms/modules';
import { runTool } from '@/lib/erp-assistant/tools/runTool';
import { registerExtendedMcpTools } from '@/lib/mcp/registerExtendedTools';

function toolText(payload: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(payload, null, 2) }],
  };
}

async function invoke(user: SessionUser, name: string, args: Record<string, unknown>) {
  const { result, sources } = await runTool(name, args, user);
  return toolText({ result, sources });
}

const bucketEnum = z.enum(['today', 'overdue', 'pending', 'all']);

const delegationDraft = z.object({
  delegationName: z.string(),
  description: z.string().optional(),
  assignedTo: z.string(),
  doerName: z.string().optional(),
  department: z.string().optional(),
  priority: z.string().optional(),
  dueDate: z.string().optional(),
  confirmed: z.boolean().optional(),
});

const checklistDraft = z.object({
  question: z.string(),
  assignee: z.string(),
  doerName: z.string().optional(),
  department: z.string().optional(),
  frequency: z.string(),
  dueDate: z.string(),
  priority: z.string().optional(),
  confirmed: z.boolean().optional(),
});

const todoDraft = z.object({
  task: z.string(),
  assignedTo: z.string().optional(),
  dueDate: z.string().optional(),
  isImportant: z.boolean().optional(),
  confirmed: z.boolean().optional(),
});

export function buildInnovexiaMcpServer(user: SessionUser): McpServer {
  const server = new McpServer({
    name: 'innovexia-erp',
    version: '1.3.2',
  });

  const fmsIds = listFmsModuleIds() as [FmsModuleId, ...FmsModuleId[]];

  server.registerTool(
    'list_delegations',
    {
      description:
        'List delegation tasks (route /delegation). Each row includes taskRef delegation:id. Use get_task_details for full description.',
      inputSchema: {
        status: z.string().optional(),
        doerName: z.string().optional(),
        limit: z.number().optional(),
        includeDescription: z.boolean().optional(),
      },
    },
    async (args) => invoke(user, 'list_delegations', args)
  );

  server.registerTool(
    'list_todos',
    {
      description: 'List todo items from /todo.',
      inputSchema: {
        limit: z.number().optional(),
      },
    },
    async (args) => invoke(user, 'list_todos', args)
  );

  server.registerTool(
    'list_checklists',
    {
      description:
        'List checklist tasks (route /checklist). Rows include taskRef checklist:id. Use get_task_details for full question text.',
      inputSchema: {
        limit: z.number().optional(),
        includeDescription: z.boolean().optional(),
      },
    },
    async (args) => invoke(user, 'list_checklists', args)
  );

  server.registerTool(
    'list_helpdesk_tickets',
    {
      description: 'List helpdesk tickets (/helpdesk).',
      inputSchema: {
        status: z.string().optional(),
        limit: z.number().optional(),
      },
    },
    async (args) => invoke(user, 'list_helpdesk_tickets', args)
  );

  server.registerTool(
    'query_fms_pending',
    {
      description: 'Query pending FMS workflow rows by module (Export FMS, CRM, etc.).',
      inputSchema: {
        module: z.enum(fmsIds),
        step: z.number().optional(),
        overdueOnly: z.boolean().optional(),
        search: z.string().optional(),
        limit: z.number().optional(),
      },
    },
    async (args) => invoke(user, 'query_fms_pending', args)
  );

  server.registerTool(
    'get_pc_task_summary',
    {
      description:
        'PC Dashboard (/pc-dashboard) counts: today, overdue, pending. Optional groupBy doer or sourceModule, or includeByDoer/includeBySystem breakdown.',
      inputSchema: {
        bucket: bucketEnum.optional(),
        doerName: z.string().optional(),
        sourceModule: z.string().optional(),
        groupBy: z.enum(['none', 'doer', 'sourceModule']).optional(),
        includeByDoer: z.boolean().optional(),
        includeBySystem: z.boolean().optional(),
      },
    },
    async (args) => invoke(user, 'get_pc_task_summary', args)
  );

  server.registerTool(
    'list_pc_tasks',
    {
      description:
        'PC Dashboard task list with stable taskRef. Use compact first; detailLevel full only for one screen without a second call. Follow up with get_task_details for descriptions.',
      inputSchema: {
        bucket: bucketEnum.optional(),
        doerName: z.string().optional(),
        sourceModule: z.string().optional(),
        detailLevel: z.enum(['compact', 'full']).optional(),
        limit: z.number().optional(),
      },
    },
    async (args) => invoke(user, 'list_pc_tasks', args)
  );

  server.registerTool(
    'get_task_details',
    {
      description:
        'Full delegation/checklist/todo/FMS details for taskRefs from list_pc_tasks or list_delegations (max 25 refs).',
      inputSchema: {
        taskRefs: z.array(z.string()).min(1),
      },
    },
    async (args) => invoke(user, 'get_task_details', args)
  );

  server.registerTool(
    'get_fms_task_detail',
    {
      description: 'Single FMS record with current or specified step (planned/actual, step name).',
      inputSchema: {
        module: z.string(),
        recordId: z.union([z.string(), z.number()]),
        step: z.number().optional(),
      },
    },
    async (args) => invoke(user, 'get_fms_task_detail', args)
  );

  server.registerTool(
    'list_erp_pages',
    {
      description: 'Nav pages with example prompts — maps user questions to MCP tools.',
      inputSchema: {},
    },
    async (args) => invoke(user, 'list_erp_pages', args)
  );

  server.registerTool(
    'get_score_report',
    {
      description: 'Week-wise user scoring (/score). Defaults to current week. Aggregates only unless includeItems=true.',
      inputSchema: {
        dateFrom: z.string().optional(),
        dateTo: z.string().optional(),
        username: z.string().optional(),
        includeItems: z.boolean().optional(),
        chartFilterType: z.string().optional(),
      },
    },
    async (args) => invoke(user, 'get_score_report', args)
  );

  server.registerTool(
    'get_score_user_detail',
    {
      description: 'One user score breakdown by category (Delegation, Checklist, O2D, …) for /score.',
      inputSchema: {
        username: z.string(),
        dateFrom: z.string().optional(),
        dateTo: z.string().optional(),
        chartFilterType: z.string().optional(),
      },
    },
    async (args) => invoke(user, 'get_score_user_detail', args)
  );

  server.registerTool(
    'get_crm_pipeline_dashboard',
    {
      description: 'CRM Pipeline Five-for-5 dashboard tab (/crm-pipeline).',
      inputSchema: {
        granularity: z.enum(['month', 'quarter', 'year']).optional(),
        presetMonths: z.number().optional(),
      },
    },
    async (args) => invoke(user, 'get_crm_pipeline_dashboard', args)
  );

  const imsKind = z.enum(['rm', 'fg']);
  const imsSheetRm = z.enum([
    'Raw Material',
    'Live Stock',
    'Ready To Order',
    'Confirmed Order',
    'Submit Party Details',
  ]);
  const imsSheetFg = z.enum([
    'Finish Goods',
    'Live Stock',
    'Ready To Order',
    'Confirmed Order',
    'Submit Party Details',
  ]);

  server.registerTool(
    'get_ims_summary',
    {
      description:
        'IMS inventory overview: IMS RM (/ims-rm) and IMS FG (/ims-fg) sheet row counts, catalog size, and example questions. Start here for any stock/MOQ/party/order question.',
      inputSchema: {},
    },
    async (args) => invoke(user, 'get_ims_summary', args)
  );

  server.registerTool(
    'list_ims_item_catalog',
    {
      description:
        'Search master item catalog (names + SKU codes) across IMS RM and IMS FG. Use before get_ims_item_detail when the exact item name is unclear.',
      inputSchema: {
        kind: imsKind.optional(),
        search: z.string().optional(),
        limit: z.number().optional(),
      },
    },
    async (args) => invoke(user, 'list_ims_item_catalog', args)
  );

  server.registerTool(
    'query_ims_inventory',
    {
      description:
        'List IMS rows for one view (sheet): Raw Material/Finish Goods master, Live Stock, Ready To Order, Confirmed Order, or Submit Party Details. Filters: search, itemName, itemCode, partyName, belowMaxLevelOnly (live_stock < max_level). Default sheet Live Stock.',
      inputSchema: {
        kind: imsKind,
        sheet: z.union([imsSheetRm, imsSheetFg]).optional(),
        search: z.string().optional(),
        itemName: z.string().optional(),
        itemCode: z.string().optional(),
        partyName: z.string().optional(),
        belowMaxLevelOnly: z.boolean().optional(),
        limit: z.number().optional(),
        detailLevel: z.enum(['compact', 'full']).optional(),
      },
    },
    async (args) => invoke(user, 'query_ims_inventory', args)
  );

  server.registerTool(
    'get_ims_item_detail',
    {
      description:
        'Full IMS picture for one item across all sheets (master, live stock, ready to order, confirmed, party submit) for RM or FG. Requires itemName and/or itemCode.',
      inputSchema: {
        kind: imsKind,
        itemName: z.string().optional(),
        itemCode: z.string().optional(),
      },
    },
    async (args) => invoke(user, 'get_ims_item_detail', args)
  );

  server.registerTool(
    'query_ims_live_stock_compare',
    {
      description:
        'Side-by-side Live Stock for IMS RM and IMS FG (same search/filters). Use for “compare RM vs FG stock” or low-stock across both.',
      inputSchema: {
        search: z.string().optional(),
        belowMaxLevelOnly: z.boolean().optional(),
        limit: z.number().optional(),
      },
    },
    async (args) => invoke(user, 'query_ims_live_stock_compare', args)
  );

  server.registerTool(
    'preview_create_delegation',
    {
      description: 'Preview creating a delegation (/delegation). No write. Show summary to user before confirm_create_delegation.',
      inputSchema: { draft: delegationDraft },
    },
    async (args) => invoke(user, 'preview_create_delegation', args)
  );

  server.registerTool(
    'confirm_create_delegation',
    {
      description: 'Create delegation after user approved preview. draft must match preview and include confirmed: true.',
      inputSchema: { draft: delegationDraft.extend({ confirmed: z.literal(true) }) },
    },
    async (args) => invoke(user, 'confirm_create_delegation', args)
  );

  server.registerTool(
    'preview_create_checklist',
    {
      description: 'Preview checklist create (/checklist).',
      inputSchema: { draft: checklistDraft },
    },
    async (args) => invoke(user, 'preview_create_checklist', args)
  );

  server.registerTool(
    'confirm_create_checklist',
    {
      description: 'Create checklist after approval (confirmed: true).',
      inputSchema: { draft: checklistDraft.extend({ confirmed: z.literal(true) }) },
    },
    async (args) => invoke(user, 'confirm_create_checklist', args)
  );

  server.registerTool(
    'preview_create_todo',
    {
      description: 'Preview todo create (/todo).',
      inputSchema: { draft: todoDraft },
    },
    async (args) => invoke(user, 'preview_create_todo', args)
  );

  server.registerTool(
    'confirm_create_todo',
    {
      description: 'Create todo after approval (confirmed: true).',
      inputSchema: { draft: todoDraft.extend({ confirmed: z.literal(true) }) },
    },
    async (args) => invoke(user, 'confirm_create_todo', args)
  );

  registerExtendedMcpTools(server, user);

  return server;
}