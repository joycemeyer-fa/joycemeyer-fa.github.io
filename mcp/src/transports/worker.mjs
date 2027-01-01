import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { registerJoyceMeyerTools, executeSearchContent } from '../core/tools.mjs';

function buildCorsHeaders({ isMcpRoute = false, bearerToken = '', corsOriginEnv = '' } = {}) {
  const allowedOrigin = isMcpRoute && bearerToken ? (corsOriginEnv || '') : (corsOriginEnv || '*');
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id',
  };
  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
    if (allowedOrigin !== '*') headers.Vary = 'Origin';
  }
  return headers;
}

function jsonResponse(payload, status = 200, corsHeaders = buildCorsHeaders()) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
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
      const bearerToken = env.MCP_BEARER_TOKEN || '';
      const corsHeaders = buildCorsHeaders({
        isMcpRoute,
        bearerToken,
        corsOriginEnv: env.MCP_CORS_ORIGIN || '',
      });

      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: corsHeaders });
      }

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
          return jsonResponse(payload, 200, corsHeaders);
        } catch (err) {
          return jsonResponse({ error: err?.message || 'Search failed' }, err?.statusCode === 400 ? 400 : 500, corsHeaders);
        }
      }

      if (!isHealthOrRoot && !isMcpRoute) {
        return jsonResponse({ error: 'Not found. Use /mcp or /api/v1/search' }, 404, corsHeaders);
      }

      const acceptsSse = (request.headers.get('accept') || '').includes('text/event-stream');
      if (isHealthOrRoot || (request.method === 'GET' && !acceptsSse)) {
        return jsonResponse({ ok: true, server: serverName, version, endpoint: '/mcp' }, 200, corsHeaders);
      }

      if (bearerToken) {
        const auth = request.headers.get('authorization') || '';
        if (!timingSafeEqualStr(auth, `Bearer ${bearerToken}`)) {
          return jsonResponse({ error: 'Unauthorized' }, 401, corsHeaders);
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
        for (const [k, v] of Object.entries(corsHeaders)) {
          headers.set(k, v);
        }
        return new Response(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers,
        });
      } catch {
        await transport.close().catch(() => {});
        await server.close().catch(() => {});
        return jsonResponse({ error: 'Internal MCP transport error' }, 500, corsHeaders);
      }
    },
  };
}

export default createWorkerHandler({
  serverName: 'joycemeyer-fa-mcp',
  version: '1.0.0',
});
