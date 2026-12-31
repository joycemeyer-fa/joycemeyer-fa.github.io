import test from 'node:test';
import assert from 'node:assert/strict';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerJoyceMeyerTools } from '../src/core/tools.mjs';
import { fetchSiteJson } from '../src/core/dataClient.mjs';
import vercelHandler from '../api/mcp.mjs';
import workerHandler from '../src/transports/worker.mjs';

function createMockRes() {
  return {
    statusCode: 0,
    headers: {},
    body: '',
    setHeader(k, v) {
      this.headers[k] = v;
    },
    writeHead(code) {
      this.statusCode = code;
    },
    end(chunk = '') {
      this.body += chunk;
    },
  };
}

test('registerJoyceMeyerTools registers all 9 FA tools without throwing', () => {
  const server = new McpServer({ name: 'joycemeyer-fa-mcp-test', version: '1.0.0' });
  assert.doesNotThrow(() => registerJoyceMeyerTools(server));
});

test('fetchSiteJson reads local FA daily.json and meta.json cleanly', async () => {
  const daily = await fetchSiteJson('daily.json');
  const meta = await fetchSiteJson('meta.json');
  assert.ok(daily && typeof daily === 'object');
  assert.ok(meta && typeof meta.counts === 'object');
});

test('Vercel/HTTP handler serves health check and 404 on unknown paths', async () => {
  const healthRes = createMockRes();
  await vercelHandler({ method: 'GET', url: '/health', headers: {} }, healthRes);
  assert.equal(healthRes.statusCode, 200);
  assert.equal(JSON.parse(healthRes.body).server, 'joycemeyer-fa-mcp');

  const notFoundRes = createMockRes();
  await vercelHandler({ method: 'GET', url: '/unknown', headers: {} }, notFoundRes);
  assert.equal(notFoundRes.statusCode, 404);

  const badDateRes = createMockRes();
  await vercelHandler({ method: 'GET', url: '/api/v1/search?from=2026-02-31', headers: {} }, badDateRes);
  assert.equal(badDateRes.statusCode, 400);

  const authCorsRes = await workerHandler.fetch(
    new Request('https://example.com/mcp', { method: 'POST', headers: {} }),
    { MCP_BEARER_TOKEN: 'secret-token' }
  );
  assert.equal(authCorsRes.status, 401);
  assert.equal(authCorsRes.headers.get('Access-Control-Allow-Origin'), null);
});

test('Cloudflare Worker handler serves health check and 404 on unknown paths', async () => {
  const healthRes = await workerHandler.fetch(new Request('https://example.com/health'));
  assert.equal(healthRes.status, 200);
  const body = await healthRes.json();
  assert.equal(body.server, 'joycemeyer-fa-mcp');

  const notFoundRes = await workerHandler.fetch(new Request('https://example.com/unknown'));
  assert.equal(notFoundRes.status, 404);

  const initRes = await workerHandler.fetch(
    new Request('https://example.com/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } },
      }),
    })
  );
  assert.equal(initRes.status, 200);
  const initText = await initRes.text();
  assert.match(initText, /"joycemeyer-fa-mcp"/);
});
