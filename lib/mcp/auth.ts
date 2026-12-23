const JSON_RPC_UNAUTHORIZED = {
  jsonrpc: '2.0' as const,
  error: { code: -32001, message: 'Unauthorized' },
  id: null,
};

/** Returns a 401 Response when auth fails; null when the request may proceed. */
export function verifyMcpBearerAuth(request: Request): Response | null {
  const expected = process.env.MCP_API_KEY?.trim();
  if (!expected) {
    return new Response(
      JSON.stringify({
        jsonrpc: '2.0',
        error: { code: -32603, message: 'MCP_API_KEY is not configured on the server.' },
        id: null,
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const header = request.headers.get('authorization')?.trim() ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match || match[1].trim() !== expected) {
    // Plain 401 (no resource_metadata): static API key, not OAuth — avoids clients starting OAuth discovery.
    return new Response(JSON.stringify(JSON_RPC_UNAUTHORIZED), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return null;
}