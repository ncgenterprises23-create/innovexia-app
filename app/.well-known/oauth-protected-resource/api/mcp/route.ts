import type { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';

/** RFC 9728 metadata for static Bearer API key (no OAuth authorization server). */
export async function GET(req: NextRequest) {
  const proto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || 'https';
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || 'localhost:3000';
  const resource = `${proto}://${host}/api/mcp`;

  return Response.json({
    resource,
    bearer_methods_supported: ['header'],
    scopes_supported: ['mcp:tools'],
  });
}