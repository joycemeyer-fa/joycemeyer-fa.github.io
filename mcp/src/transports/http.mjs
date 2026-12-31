import http from 'node:http';
import { createMcpHttpHandler } from './httpHandler.mjs';

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';

const handler = createMcpHttpHandler({
  serverName: 'joycemeyer-fa-mcp',
  version: '1.0.0',
});

const httpServer = http.createServer(handler);
httpServer.requestTimeout = 30000;
httpServer.headersTimeout = 10000;
httpServer.keepAliveTimeout = 5000;

httpServer.listen(PORT, HOST, () => {
  console.error(`[joycemeyer-fa-mcp] Streamable HTTP listening on http://${HOST}:${PORT}/mcp`);
});
