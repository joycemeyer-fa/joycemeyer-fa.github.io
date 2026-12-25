# `joycemeyer-fa-mcp`

[![Protocol](https://img.shields.io/badge/PROTOCOL-MCP-6E40C9?style=for-the-badge)](https://joycemeyer-fa.github.io/mcp/)
[![Language](https://img.shields.io/badge/LANGUAGE-PERSIAN%20(FA)-0078D4?style=for-the-badge)](#)
[![Node.js](https://img.shields.io/badge/NODE.JS-22%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](#)
[![JavaScript](https://img.shields.io/badge/JAVASCRIPT-ESM-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](#)
[![Zod](https://img.shields.io/badge/ZOD-3.24-3E67B1?style=for-the-badge&logo=zod&logoColor=white)](#)
[![Transports](https://img.shields.io/badge/TRANSPORTS-STDIO%20%7C%20HTTP-0078D4?style=for-the-badge)](#)

Standalone **Model Context Protocol (MCP)** server for **Joyce Meyer Farsi** (`https://joycemeyer-fa.github.io`).

## Quick Start

```bash
cd mcp
npm install
npm test
```

## Transports

- **Local (`stdio`):** `node src/transports/stdio.mjs`
  Works with Google Antigravity, Claude Code, VS Code & GitHub Copilot, Cursor, Gemini CLI, and OpenAI Codex CLI.
- **Remote (`Streamable HTTP`):** `npm run start:http`
  Listens on `http://127.0.0.1:8787/mcp` (set `PORT` and `MCP_BEARER_TOKEN` when exposing behind HTTPS for ChatGPT / Claude Web).

## Developer Notes

1. **Node.js >= 22** is required (`engines.node`).
2. **Local-first data loading:** Reads `../dist/api/v1/*.json` automatically if the static site is built locally; otherwise fetches `https://joycemeyer-fa.github.io/api/v1/*.json` with a 5-minute in-memory cache.
3. **Never write to `stdout` in `stdio` mode:** All diagnostic logs must use `console.error(...)` so JSON-RPC framing stays valid.
4. **Read-only & Rights:** No unlicensed Bible full text is served (references link to Bible.com); Joyce Meyer Ministries retains original content rights.
