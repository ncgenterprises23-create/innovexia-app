import dotenv from 'dotenv';

dotenv.config({ path: '.env.local', quiet: true });

const base = process.argv[2] || 'http://127.0.0.1:3000';
const key = process.env.MCP_API_KEY;

const prm = await fetch(`${base}/.well-known/oauth-protected-resource/api/mcp`);
console.log('prm', prm.status, await prm.text());

const initBody = JSON.stringify({
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: {
    protocolVersion: '2024-11-05',
    capabilities: {},
    clientInfo: { name: 'smoke', version: '1' },
  },
});

const init = await fetch(`${base}/api/mcp`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
  },
  body: initBody,
});
console.log('init-no-accept', init.status, (await init.text()).slice(0, 120));