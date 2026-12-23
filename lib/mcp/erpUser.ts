import type { SessionUser } from '@/lib/erp-assistant/auth';

/**
 * ERP user context for MCP tool calls (no browser session).
 * Override via MCP_ERP_USER_ID, MCP_ERP_USERNAME, MCP_ERP_ROLE_NAME, MCP_ERP_FULL_NAME in .env.local.
 */
export function getMcpErpUser(): SessionUser {
  const idRaw = process.env.MCP_ERP_USER_ID?.trim();
  const parsedId = idRaw ? Number(idRaw) : 9;

  return {
    id: Number.isFinite(parsedId) ? parsedId : 9,
    username: process.env.MCP_ERP_USERNAME?.trim() || 'admin',
    full_name: process.env.MCP_ERP_FULL_NAME?.trim() || 'MCP connector',
    role_name: process.env.MCP_ERP_ROLE_NAME?.trim() || 'Admin',
  };
}