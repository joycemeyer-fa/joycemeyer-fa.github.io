import { createMcpHttpHandler } from '../src/transports/httpHandler.mjs';

export default createMcpHttpHandler({
  serverName: 'joycemeyer-fa-mcp',
  version: '1.0.0',
  stateless: true,
});
