import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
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

export function buildInnovexiaMcpServer(user: SessionUser): McpServer {
  const server = new McpServer({
    name: 'innovexia-erp',
    version: '1.0.0',
  });

  const fmsIds = listFmsModuleIds() as [FmsModuleId, ...FmsModuleId[]];

  server.registerTool(
    'list_delegations',
    {
      description:
        'List delegation tasks for the current user. Use for pending delegations, assigned work, or delegation status.',
      inputSchema: {
        status: z.string().optional(),
        limit: z.number().optional(),
      },
    },
    async (args) => invoke(user, 'list_delegations', args)
  );

  server.registerTool(
    'list_todos',
    {
      description: 'List todo items from the ERP todo module.',
      inputSchema: {
        limit: z.number().optional(),
      },
    },
    async (args) => invoke(user, 'list_todos', args)
  );

  server.registerTool(
    'list_checklists',
    {
      description: 'List checklist definitions from the checklist module.',
      inputSchema: {
        limit: z.number().optional(),
      },
    },
    async (args) => invoke(user, 'list_checklists', args)
  );

  server.registerTool(
    'list_helpdesk_tickets',
    {
      description: 'List helpdesk tickets related to the current user.',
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
      description:
        'Query FMS workflow items that are active (not completed/cancelled), optionally at a specific step, overdue, or matching search text.',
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

  return server;
}