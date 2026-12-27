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
    clientInfo: { name: 'smoke', version: '1.3' },
  },
});
console.log('initialize', init.status, init.text.slice(0, 180));

const toolsList = await mcpCall({
  jsonrpc: '2.0',
  id: 2,
  method: 'tools/list',
  params: {},
});

const mustHave = [
  'get_pc_task_summary',
  'get_ims_summary',
  'get_crm_pipeline_sales_performance',
  'list_erp_pages',
  'preview_submit_ims_party_details',
  'preview_crm_pipeline_action',
  'list_nbd_records',
  'query_collection_ledger',
];
const found = mustHave.filter((n) => toolsList.text.includes(`"${n}"`) || toolsList.text.includes(n));
console.log(
  'tools/list',
  toolsList.status,
  `found ${found.length}/${mustHave.length}:`,
  found.join(', ')
);

const toolCountMatch = toolsList.text.match(/"name":/g);
const approxCount = toolCountMatch ? toolCountMatch.length : 0;
console.log('approx tool count', approxCount);
if (approxCount < 50) {
  console.warn('Expected at least ~50 tools after 1.3.0 expansion');
}

const pcSummary = await mcpCall({
  jsonrpc: '2.0',
  id: 3,
  method: 'tools/call',
  params: {
    name: 'list_erp_pages',
    arguments: {},
  },
});
console.log('list_erp_pages', pcSummary.status, pcSummary.text.slice(0, 350));

const ims = await mcpCall({
  jsonrpc: '2.0',
  id: 4,
  method: 'tools/call',
  params: { name: 'get_ims_summary', arguments: {} },
});
console.log('get_ims_summary', ims.status, ims.text.slice(0, 200));