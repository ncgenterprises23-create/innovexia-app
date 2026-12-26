import dotenv from 'dotenv';

dotenv.config({ path: '.env.local', quiet: true });

const base = process.argv[2] || process.env.MCP_SMOKE_BASE || 'http://127.0.0.1:3000';
const key = process.env.MCP_API_KEY;

if (!key) {
  console.error('MCP_API_KEY missing (set in .env.local)');
  process.exit(1);
}

const headers = {
  Authorization: `Bearer ${key}`,
  'Content-Type': 'application/json',
  Accept: 'application/json, text/event-stream',
};

const prm = await fetch(`${base}/.well-known/oauth-protected-resource/api/mcp`);
console.log('prm', prm.status, (await prm.text()).slice(0, 200));

async function mcpCall(body) {
  const res = await fetch(`${base}/api/mcp`, { method: 'POST', headers, body: JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, text };
}

const init = await mcpCall({
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: {
    protocolVersion: '2024-11-05',
    capabilities: {},
    clientInfo: { name: 'smoke', version: '1.1' },
  },
});
console.log('initialize', init.status, init.text.slice(0, 180));

const toolsList = await mcpCall({
  jsonrpc: '2.0',
  id: 2,
  method: 'tools/list',
  params: {},
});
const toolNames = ['get_pc_task_summary', 'get_ims_summary', 'query_ims_inventory'];
const toolHints = toolNames.filter((n) => toolsList.text.includes(n));
console.log('tools/list', toolsList.status, toolHints.length ? `has ${toolHints.join(', ')}` : toolsList.text.slice(0, 300));

const pcSummary = await mcpCall({
  jsonrpc: '2.0',
  id: 3,
  method: 'tools/call',
  params: {
    name: 'get_pc_task_summary',
    arguments: { bucket: 'pending', includeByDoer: true },
  },
});
console.log('get_pc_task_summary', pcSummary.status, pcSummary.text.slice(0, 400));