# Model Context Protocol (MCP) Architecture & Integration Plan

> **Status:** Implemented (`/mcp/` & `/mcp/manifest.json` live on GitHub Pages; standalone `joycemeyer-fa-mcp` server in `mcp/`)  
> **Applies to:** `joycemeyer-fa.github.io`, `joycemeyer-de.github.io`, `joycemeyer-en.github.io`

---

## 1. Hosting Constraint & Split Architecture

GitHub Pages (`*.github.io`) serves **purely static files** and cannot execute server processes (`stdio` or `POST /mcp` Streamable HTTP). Therefore, MCP support is split cleanly into two layers:

1. **Static Discovery & Setup Hub on `*.github.io/mcp/` (Static):**
   - Interactive `/mcp/` documentation & configuration generator page (copyable snippets for Antigravity, Claude Code, VS Code/Copilot, Cursor, Gemini CLI, Codex CLI).
   - Static `/mcp/manifest.json` describing available tools, language (`fa` / `de` / `en`), and `/api/v1/*.json` data endpoints.
2. **Executable MCP Server (`mcp/` — `joycemeyer-fa-mcp`, Local `stdio` + Optional Remote `Streamable HTTP`):**
   - Reads either local SQLite/repos (`stdio`) or public `https://joycemeyer-{fa,de,en}.github.io/api/v1/*.json` endpoints.
   - Local `stdio` works across **Google Antigravity, Claude Code, Claude Desktop, Codex CLI, Gemini CLI, Cursor, and VS Code (GitHub Copilot)**.
   - Remote `Streamable HTTP` (`/mcp` & `/health`, optional `MCP_BEARER_TOKEN` + CORS) supports **Vercel** (`mcp/api/mcp.mjs` + `mcp/vercel.json`), **Cloudflare Workers** (`mcp/src/transports/worker.mjs` + `mcp/wrangler.toml` via `WebStandardStreamableHTTPServerTransport`), and **Node.js/Container PaaS** (`mcp/src/transports/http.mjs` + `mcp/Procfile` on `0.0.0.0:$PORT`), enabling **ChatGPT Connectors**, **Claude Web Connectors**, and shared multi-agent access.

---

## 2. Planned Platform Configuration Matrix

| Platform | Config File / UI | Top-Level Key | Transports |
| :--- | :--- | :--- | :--- |
| **Google Antigravity** | `~/.gemini/config/mcp_config.json` / Plugin | `mcpServers` | `stdio`, `Streamable HTTP` |
| **Claude Code** | `~/.claude.json` / `.mcp.json` | `mcpServers` | `stdio`, `Streamable HTTP` |
| **Claude (Web / Desktop)** | Web Connectors UI / `claude_desktop_config.json` | `mcpServers` | Web: Remote HTTP; Desktop: `stdio` + HTTP |
| **ChatGPT (OpenAI)** | Settings → Connectors (Enterprise/Edu/Dev) | UI | Remote HTTPS (`Streamable HTTP`) |
| **Codex CLI (OpenAI)** | `~/.codex/config.toml` / `.codex/config.toml` | `[mcp_servers.<name>]` | `stdio`, `Streamable HTTP` |
| **Gemini CLI (Google)** | `~/.gemini/settings.json` / `.gemini/settings.json` | `mcpServers` | `stdio`, `Streamable HTTP` |
| **Cursor** | `~/.cursor/mcp.json` / `.cursor/mcp.json` | `mcpServers` | `stdio`, `Streamable HTTP` |
| **VS Code / GitHub Copilot** | `.vscode/mcp.json` / User `mcp.json` | `servers` | `stdio`, `Streamable HTTP` |
| **OpenCode** | `opencode.json` / `~/.config/opencode/opencode.json` | `mcp` | `stdio` (`local`), `Streamable HTTP` (`remote`) |
| **T3 Code** | Settings → MCP (`pingdotgg/t3code`) | UI / JSON | `stdio`, `Streamable HTTP` |

---

## 3. Shared MCP Tools (9)

1. `search_content(query?, type?, preset?, from?, to?, compare?, limit?, offset?)` — searches normalized `/api/v1/search-index.json` with date-range presets (`today`, `yesterday`, `last7`, `last30`, `last90`, `lastMonth`, `lastYear`, `weekToDate`, `monthToDate`, `yearToDate`, `allTime`), custom `from`/`to` dates, compare mode (`none` | `prev` | `yoy`), `limit` (`1–500`), and `offset` (`>= 0`). Implements 9 read-only Tools (no MCP Resources or Prompts).
2. `get_daily_verse_and_inspiration(date?)` — returns Verse of the Day & Daily Inspiration from `/api/v1/daily.json` (defaults to `Asia/Tehran` date when `date` is omitted).
3. `get_latest_items(kind, limit?, offset?)` — returns devotionals, posts, or videos (`/api/v1/*.json`, `limit`: `1–500`, `offset >= 0`).
4. `get_resources(category?)` — returns books, audiobooks, podcasts, study guides, or schedules (`/api/v1/resources.json`).
5. `lookup_shortlink(code)` — resolves `/s/<code>/` via `/api/v1/shortlinks.json`.
6. `list_bible_books()` — returns 66 Bible books & Bible.com links (`/api/v1/bible/books.json`).
7. `get_archive_stats()` — returns archive counts, API version, `dateRange`, and last sync timestamp (`/api/v1/meta.json`).
8. `list_categories_and_filter(category?, limit?, offset?)` — lists categories or filters content by category slug (`/api/v1/search-index.json`, `limit`: `1–500`, `offset >= 0`).
9. `get_share_and_qr_links(input)` — generates canonical/short URLs, Telegram/WhatsApp/X share links, and `512×512` QR PNG URL.

> **REST Query Endpoint (`GET /api/v1/search`):** In HTTP/Vercel/Worker mode, `/api/v1/search` supports URL query parameters (`?q=&type=&preset=&from=&to=&compare=&limit=1..500&offset=0+`).

---

## 4. Security & Engineering Rules

- **Strict `stdio` discipline:** Never write logs to `stdout`; all logs go to `stderr` with secret redaction.
- **No secrets in Git:** Inject tokens/keys only via `env` or OAuth 2.1 (RFC 9728 / RFC 8707 / PKCE for remote HTTP).
- **Least privilege:** Default all tools to **read-only**; validate inputs with `zod` and use parameterized SQLite queries.
