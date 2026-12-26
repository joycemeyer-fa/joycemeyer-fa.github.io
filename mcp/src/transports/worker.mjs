import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { registerJoyceMeyerTools } from '../core/tools.mjs';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id',
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

export function createWorkerHandler({ serverName, version = '1.0.0' }) {
  return {
    async fetch(request, env = {}) {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }

      const { pathname } = new URL(request.url);
      const isHealthOrRoot = pathname === '/' || pathname === '/health';
      const isMcpRoute = pathname === '/mcp' || pathname === '/api/mcp';

      if (!isHealthOrRoot && !isMcpRoute) {
        return jsonResponse({ error: 'Not found. Use /mcp' }, 404);
      }

      const acceptsSse = (request.headers.get('accept') || '').includes('text/event-stream');
      if (isHealthOrRoot || (request.method === 'GET' && !acceptsSse)) {
        return jsonResponse({ ok: true, server: serverName, version, endpoint: '/mcp' }, 200);
      }

      const bearerToken = env.MCP_BEARER_TOKEN || '';
      if (bearerToken) {
        const auth = request.headers.get('authorization') || '';
        if (auth !== `Bearer ${bearerToken}`) {
          return jsonResponse({ error: 'Unauthorized' }, 401);
        }
      }

      const server = new McpServer({ name: serverName, version });
      registerJoyceMeyerTools(server);

      const transport = new WebStandardStreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
      });

      await server.connect(transport);
      const response = await transport.handleRequest(request);
      const headers = new Headers(response.headers);
      for (const [k, v] of Object.entries(CORS_HEADERS)) {
        headers.set(k, v);
      }
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    },
  };
}

export default createWorkerHandler({
  serverName: 'joycemeyer-fa-mcp',
  version: '1.0.0',
});
