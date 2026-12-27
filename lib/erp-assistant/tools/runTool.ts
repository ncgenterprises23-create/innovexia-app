import type { SessionUser } from '../auth';
import { routeMcpTool, type ToolSource } from '@/lib/mcp/toolRouter';

export type { ToolSource };

export async function runTool(
  name: string,
  args: Record<string, unknown>,
  user: SessionUser
): Promise<{ result: unknown; sources?: ToolSource[] }> {
  return routeMcpTool(name, args, user);
}