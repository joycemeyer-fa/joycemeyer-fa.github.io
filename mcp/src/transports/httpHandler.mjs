import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { registerJoyceMeyerTools, executeSearchContent } from '../core/tools.mjs';

function setCorsHeaders(res, { isMcpRoute = false, bearerToken = '', corsOriginEnv = '' } = {}) {
  const allowedOrigin = isMcpRoute && bearerToken ? (corsOriginEnv || '') : (corsOriginEnv || '*');
  if (allowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    if (allowedOrigin !== '*') res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Mcp-Session-Id');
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

export function createMcpHttpHandler({ serverName, version = '1.0.0' }) {
  return async (req, res) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(req.url || '/', 'http://localhost');
    } catch {
      setCorsHeaders(res);
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Bad Request' }));
      return;
    }
    const pathname = parsedUrl.pathname;
    const isHealthOrRoot = pathname === '/' || pathname === '/health';
    const isMcpRoute = pathname === '/mcp' || pathname === '/api/mcp';
    const isSearchApiRoute = pathname === '/api/v1/search' || pathname === '/api/v1/search-index.json';
    const bearerToken = process.env.MCP_BEARER_TOKEN || '';
    const corsOriginEnv = process.env.MCP_CORS_ORIGIN || '';
    setCorsHeaders(res, { isMcpRoute, bearerToken, corsOriginEnv });

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === 'GET' && isSearchApiRoute) {
      try {
        const sp = parsedUrl.searchParams;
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
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(payload));
      } catch (err) {
        const status = err?.statusCode === 400 ? 400 : 500;
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err?.message || 'Search failed' }));
      }
      return;
    }

    if (!isHealthOrRoot && !isMcpRoute) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Not found. Use /mcp or /api/v1/search' }));
      return;
    }

    const acceptsSse = String(req.headers?.accept || '').includes('text/event-stream');
    if (isHealthOrRoot || (req.method === 'GET' && !acceptsSse)) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, server: serverName, version, endpoint: '/mcp' }));
      return;
    }

    if (bearerToken) {
      const auth = req.headers?.authorization || '';
      if (!timingSafeEqualStr(auth, `Bearer ${bearerToken}`)) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Unauthorized' }));
        return;
      }
    }

    const server = new McpServer({ name: serverName, version });
    registerJoyceMeyerTools(server);

    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    res.on('close', () => {
      transport.close().catch(() => {});
      server.close().catch(() => {});
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res);
    } catch {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Internal MCP transport error' }));
      }
    }
  };
}
