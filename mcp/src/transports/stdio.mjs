#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { registerJoyceMeyerTools } from '../core/tools.mjs';

const server = new McpServer({
  name: 'joycemeyer-fa-mcp',
  version: '1.0.0',
});

registerJoyceMeyerTools(server);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error('[joycemeyer-fa-mcp] stdio transport connected');
