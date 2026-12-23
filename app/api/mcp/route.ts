import type { NextRequest } from 'next/server';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { verifyMcpBearerAuth } from '@/lib/mcp/auth';
import { buildInnovexiaMcpServer } from '@/lib/mcp/buildServer';
import { getMcpErpUser } from '@/lib/mcp/erpUser';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CORS_ALLOW_HEADERS =
  'Authorization, Content-Type, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID';

function corsHeaders(req: NextRequest): HeadersInit {
  const origin = req.headers.get('origin') || '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, GET, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': CORS_ALLOW_HEADERS,
    'Access-Control-Expose-Headers': 'Mcp-Session-Id',
    'Access-Control-Max-Age': '86400',
  };
}

export async function OPTIONS(req: NextRequest) {
  return new Response(null, { status: 204, headers: corsHeaders(req) });
}

export async function POST(req: NextRequest) {
  return handle(req);
}

export async function GET(req: NextRequest) {
  const accept = req.headers.get('accept') || '';
  if (!accept.includes('text/event-stream')) {
    return new Response(
      JSON.stringify({
        name: 'innovexia-erp',
        version: '1.0.0',
        transport: 'streamable-http',
        endpoint: '/api/mcp',
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json', ...corsHeaders(req) },
      }
    );
  }
  return handle(req);
}

export async function DELETE(req: NextRequest) {
  return handle(req);
}

function normalizeMcpRequest(req: NextRequest): Request {
  const headers = new Headers(req.headers);
  const accept = headers.get('accept') || '';
  if (!accept.includes('application/json') || !accept.includes('text/event-stream')) {
    headers.set('accept', 'application/json, text/event-stream');
  }
  const init: RequestInit & { duplex?: 'half' } = {
    method: req.method,
    headers,
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    init.body = req.body;
    init.duplex = 'half';
  }
  return new Request(req.url, init);
}

async function handle(req: NextRequest): Promise<Response> {
  const mcpReq = normalizeMcpRequest(req);

  const authFailure = verifyMcpBearerAuth(mcpReq);
  if (authFailure) {
    const merged = new Headers(authFailure.headers);
    for (const [k, v] of Object.entries(corsHeaders(req))) {
      merged.set(k, v as string);
    }
    return new Response(authFailure.body, {
      status: authFailure.status,
      statusText: authFailure.statusText,
      headers: merged,
    });
  }

  const user = getMcpErpUser();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  const server = buildInnovexiaMcpServer(user);

  await server.connect(transport);

  try {
    const response = await transport.handleRequest(mcpReq);
    const merged = new Headers(response.headers);
    for (const [k, v] of Object.entries(corsHeaders(req))) {
      merged.set(k, v as string);
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: merged,
    });
  } finally {
    await server.close().catch(() => undefined);
  }
}