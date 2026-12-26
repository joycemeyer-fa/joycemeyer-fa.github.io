import { randomUUID } from 'node:crypto';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { registerJoyceMeyerTools } from '../core/tools.mjs';

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Mcp-Session-Id');
}

export function createMcpHttpHandler({ serverName, version = '1.0.0', stateless = false }) {
  return async (req, res) => {
    setCorsHeaders(res);

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const pathname = new URL(req.url || '/', 'http://localhost').pathname;
    const isHealthOrRoot = pathname === '/' || pathname === '/health';
    const isMcpRoute = pathname === '/mcp' || pathname === '/api/mcp';

    if (!isHealthOrRoot && !isMcpRoute) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Not found. Use /mcp' }));
      return;
    }

    const acceptsSse = String(req.headers?.accept || '').includes('text/event-stream');
    if (isHealthOrRoot || (req.method === 'GET' && !acceptsSse)) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, server: serverName, version, endpoint: '/mcp' }));
      return;
    }

    const bearerToken = process.env.MCP_BEARER_TOKEN || '';
    if (bearerToken) {
      const auth = req.headers?.authorization || '';
      if (auth !== `Bearer ${bearerToken}`) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Unauthorized' }));
        return;
      }
    }

    const server = new McpServer({ name: serverName, version });
    registerJoyceMeyerTools(server);

    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: stateless ? undefined : () => randomUUID(),
    });

    res.on('close', () => {
      transport.close().catch(() => {});
      server.close().catch(() => {});
    });

    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  };
}
