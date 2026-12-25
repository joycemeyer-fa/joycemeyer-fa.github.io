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
   - Remote `Streamable HTTP` (`/mcp`, e.g., on Cloudflare Workers / Node host with HTTPS + OAuth 2.1) enables **ChatGPT Connectors** and **Claude Web Connectors** as well as shared multi-agent access.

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

---

## 3. Planned Shared MCP Tools (Cross-Platform)

1. `search_content(lang, query, category?, type?)` — searches normalized `/api/v1/search-index.json` (or local FTS5 SQLite).
2. `get_daily_verse_and_inspiration(lang, date?)` — returns Verse of the Day & Daily Inspiration from `/api/v1/daily.json`.
3. `get_latest_items(lang, type, limit)` — returns devotionals, posts, or videos (`/api/v1/*.json`).
4. `get_resources(lang, category)` — returns books, audiobooks, podcasts, study guides, or schedules (`/api/v1/resources.json`).
5. `lookup_shortlink(lang, code)` — resolves `/s/<code>/` via `/api/v1/shortlinks.json`.
6. `list_bible_books(lang)` — returns 66 Bible books & Bible.com links (`/api/v1/bible/books.json`).

---

## 4. Security & Engineering Rules

- **Strict `stdio` discipline:** Never write logs to `stdout`; all logs go to `stderr` with secret redaction.
- **No secrets in Git:** Inject tokens/keys only via `env` or OAuth 2.1 (RFC 9728 / RFC 8707 / PKCE for remote HTTP).
- **Least privilege:** Default all tools to **read-only**; validate inputs with `zod` and use parameterized SQLite queries.
