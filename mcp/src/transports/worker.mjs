import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { registerJoyceMeyerTools, executeSearchContent } from '../core/tools.mjs';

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

function timingSafeEqualStr(a, b) {
  const enc = new TextEncoder();
  const ba = enc.encode(String(a));
  const bb = enc.encode(String(b));
  const len = Math.max(ba.length, bb.length);
  let diff = ba.length ^ bb.length;
  for (let i = 0; i < len; i += 1) {
    diff |= (ba[i] ?? 0) ^ (bb[i] ?? 0);
  }
  return diff === 0;
}

export function createWorkerHandler({ serverName, version = '1.0.0' }) {
  return {
    async fetch(request, env = {}) {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }

      let parsedUrl;
      try {
        parsedUrl = new URL(request.url);
      } catch {
        return jsonResponse({ error: 'Bad Request' }, 400);
      }
      const { pathname, searchParams: sp } = parsedUrl;
      const isHealthOrRoot = pathname === '/' || pathname === '/health';
      const isMcpRoute = pathname === '/mcp' || pathname === '/api/mcp';
      const isSearchApiRoute = pathname === '/api/v1/search' || pathname === '/api/v1/search-index.json';

      if (request.method === 'GET' && isSearchApiRoute) {
        try {
          const payload = await executeSearchContent({
            query: sp.get('q') ?? sp.get('query') ?? '',
            type: sp.get('type') ?? 'all',
            preset: sp.get('preset') ?? 'allTime',
            from: sp.get('from') ?? '',
            to: sp.get('to') ?? '',
            compare: sp.get('compare') ?? 'none',
            limit: sp.get('limit') ?? 10,
            offset: sp.get('offset') ?? 0,
          });
          return jsonResponse(payload, 200);
        } catch (err) {
          return jsonResponse({ error: err?.message || 'Search failed' }, err?.statusCode === 400 ? 400 : 500);
        }
      }

      if (!isHealthOrRoot && !isMcpRoute) {
        return jsonResponse({ error: 'Not found. Use /mcp or /api/v1/search' }, 404);
      }

      const acceptsSse = (request.headers.get('accept') || '').includes('text/event-stream');
      if (isHealthOrRoot || (request.method === 'GET' && !acceptsSse)) {
        return jsonResponse({ ok: true, server: serverName, version, endpoint: '/mcp' }, 200);
      }

      const bearerToken = env.MCP_BEARER_TOKEN || '';
      if (bearerToken) {
        const auth = request.headers.get('authorization') || '';
        if (!timingSafeEqualStr(auth, `Bearer ${bearerToken}`)) {
          return jsonResponse({ error: 'Unauthorized' }, 401);
        }
      }

      const server = new McpServer({ name: serverName, version });
      registerJoyceMeyerTools(server);

      const transport = new WebStandardStreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
      });

      try {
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
      } catch {
        return jsonResponse({ error: 'Internal MCP transport error' }, 500);
      }
    },
  };
}

export default createWorkerHandler({
  serverName: 'joycemeyer-fa-mcp',
  version: '1.0.0',
});
