import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { registerJoyceMeyerTools } from '../core/tools.mjs';

const PORT = Number(process.env.PORT || 8787);
const BEARER_TOKEN = process.env.MCP_BEARER_TOKEN || '';

const httpServer = http.createServer(async (req, res) => {
  if (req.url !== '/mcp') {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found. Use /mcp' }));
    return;
  }

  if (BEARER_TOKEN) {
    const auth = req.headers.authorization || '';
    if (auth !== `Bearer ${BEARER_TOKEN}`) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unauthorized' }));
      return;
    }
  }

  const server = new McpServer({ name: 'joycemeyer-fa-mcp', version: '1.0.0' });
  registerJoyceMeyerTools(server);

  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: () => randomUUID(),
  });

  res.on('close', () => {
    transport.close().catch(() => {});
    server.close().catch(() => {});
  });

  await server.connect(transport);
  await transport.handleRequest(req, res);
});

httpServer.listen(PORT, '127.0.0.1', () => {
  console.error(`[joycemeyer-fa-mcp] Streamable HTTP listening on http://127.0.0.1:${PORT}/mcp`);
});
