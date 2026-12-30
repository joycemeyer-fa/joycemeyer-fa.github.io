# `joycemeyer-fa-mcp`

[![Protocol](https://img.shields.io/badge/PROTOCOL-MCP-6E40C9?style=for-the-badge)](https://joycemeyer-fa.github.io/mcp/)
[![Language](https://img.shields.io/badge/LANGUAGE-PERSIAN%20(FA)-0078D4?style=for-the-badge)](#)
[![Node.js](https://img.shields.io/badge/NODE.JS-22%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](#)
[![JavaScript](https://img.shields.io/badge/JAVASCRIPT-ESM-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](#)
[![Zod](https://img.shields.io/badge/ZOD-4.6.7-3E67B1?style=for-the-badge&logo=zod&logoColor=white)](#)
[![Transports](https://img.shields.io/badge/TRANSPORTS-STDIO%20%7C%20HTTP-0078D4?style=for-the-badge)](#transports)
[![Vercel](https://img.shields.io/badge/VERCEL-SERVERLESS-000000?style=for-the-badge&logo=vercel&logoColor=white)](#cloud-deployment-standalone)
[![Cloudflare Workers](https://img.shields.io/badge/CLOUDFLARE%20WORKERS-READY-F38020?style=for-the-badge&logo=cloudflareworkers&logoColor=white)](#cloud-deployment-standalone)
[![Fly.io](https://img.shields.io/badge/FLY.IO-READY-7B3FE4?style=for-the-badge&logo=flydotio&logoColor=white)](#cloud-deployment-standalone)
[![Render](https://img.shields.io/badge/RENDER-READY-46E3B7?style=for-the-badge&logo=render&logoColor=black)](#cloud-deployment-standalone)
[![Railway](https://img.shields.io/badge/RAILWAY-READY-0B0D0E?style=for-the-badge&logo=railway&logoColor=white)](#cloud-deployment-standalone)
[![DigitalOcean](https://img.shields.io/badge/DIGITALOCEAN-READY-0080FF?style=for-the-badge&logo=digitalocean&logoColor=white)](#cloud-deployment-standalone)
[![Heroku](https://img.shields.io/badge/HEROKU-PROCFILE-430098?style=for-the-badge&logo=heroku&logoColor=white)](#cloud-deployment-standalone)
[![Cloud PaaS](https://img.shields.io/badge/KOYEB%20%7C%20NORTHFLANK%20%7C%20ZEABUR%20%7C%20BACK4APP-HTTP-0EA5E9?style=for-the-badge)](#cloud-deployment-standalone)

Standalone **Model Context Protocol (MCP)** server for **Joyce Meyer Farsi** (`https://joycemeyer-fa.github.io`).

> [Live MCP Setup Hub](https://joycemeyer-fa.github.io/mcp/) · [Public API](https://joycemeyer-fa.github.io/api/) · [Developer Docs](https://joycemeyer-fa.github.io/docs/) · [Changelog](./CHANGELOG.md) · [Main README](../README.md)

---

## Quick Start

```bash
cd mcp
npm install
npm test
```

## Transports

| Mode | Command / Entrypoint | Details |
| :--- | :--- | :--- |
| **Local (`stdio`)** | `node src/transports/stdio.mjs` | Works directly with Antigravity, Claude Code, VS Code & GitHub Copilot, Cursor, Gemini CLI, Codex CLI, OpenCode, and T3 Code. |
| **Remote (`Streamable HTTP`)** | `npm run start:http` | Listens on `http://0.0.0.0:8787/mcp` (health check at `/health`, CORS enabled, optional `PORT`, `HOST`, and `MCP_BEARER_TOKEN` env vars). |
| **Vercel Serverless** | `api/mcp.mjs` + `vercel.json` | Stateless Streamable HTTP endpoint at `/mcp` and `/health`. |
| **Cloudflare Workers** | `src/transports/worker.mjs` + `wrangler.toml` | Web-Standard `fetch()` adapter (`WebStandardStreamableHTTPServerTransport`). |

<details>
<summary>Example Client Config (Local <code>stdio</code> &amp; Remote HTTPS)</summary>

```json
{
  "mcpServers": {
    "joycemeyer-fa": {
      "command": "node",
      "args": ["/path/to/joycemeyer-fa.github.io/mcp/src/transports/stdio.mjs"]
    }
  }
}
```

```json
{
  "mcpServers": {
    "joycemeyer-fa": {
      "url": "https://<your-deployment>.vercel.app/mcp"
    }
  }
}
```

</details>

---

## Cloud Deployment (Standalone)

Each project's `mcp/` directory can be deployed independently:

| Platform | Official Website | Adapter / Entrypoint | Root Directory |
| :--- | :--- | :--- | :--- |
| **Vercel** | [vercel.com](https://vercel.com/) | `api/mcp.mjs` + `vercel.json` | `mcp` |
| **Cloudflare Workers** | [workers.cloudflare.com](https://workers.cloudflare.com/) | `src/transports/worker.mjs` + `wrangler.toml` | `mcp` |
| **Fly.io** | [fly.io](https://fly.io/) | `npm run start:http` (`src/transports/http.mjs`) | `mcp` |
| **Render** | [render.com](https://render.com/) | `npm run start:http` (`Procfile`) | `mcp` |
| **Railway** | [railway.com](https://railway.com/) | `npm run start:http` (`Procfile`) | `mcp` |
| **Koyeb** | [koyeb.com](https://www.koyeb.com/) | `npm run start:http` (`Procfile`) | `mcp` |
| **Northflank** | [northflank.com](https://northflank.com/) | `npm run start:http` (`src/transports/http.mjs`) | `mcp` |
| **DigitalOcean App Platform** | [digitalocean.com](https://www.digitalocean.com/products/app-platform) | `npm run start:http` (`src/transports/http.mjs`) | `mcp` |
| **Heroku** | [heroku.com](https://www.heroku.com/) | `npm run start:http` (`Procfile`) | `mcp` |
| **Zeabur** | [zeabur.com](https://zeabur.com/) | `npm run start:http` (`src/transports/http.mjs`) | `mcp` |
| **Back4App Containers** | [back4app.com](https://www.back4app.com/containers) | `npm run start:http` (`Procfile`) | `mcp` |

- **Vercel (Hobby / Pro):** Import the repository, set **Root Directory** to `mcp`, and deploy (`api/mcp.mjs` + `vercel.json` expose `/mcp` and `/health` in stateless Streamable HTTP mode). Optionally set `MCP_BEARER_TOKEN`.
- **Node.js / Container PaaS:** Set **Root Directory** to `mcp`, start command `npm run start:http` (or use `Procfile`), and Node.js `>= 22`. The server binds to `0.0.0.0:$PORT` and exposes `/mcp` and `/health`.
- **Cloudflare Workers:** Ready out of the box via `src/transports/worker.mjs` (`WebStandardStreamableHTTPServerTransport`) and `wrangler.toml` (`npx wrangler deploy` inside `mcp/`). Optionally set `MCP_BEARER_TOKEN` via `wrangler secret put MCP_BEARER_TOKEN`.

---

## Tools (9)

| Tool | Purpose | Key Parameters |
| :--- | :--- | :--- |
| `search_content` | Full-text & date-range search across devotionals, posts, and videos | `query?`, `type?`, `preset?`, `from?`, `to?`, `compare?`, `limit?` (`1–500`), `offset?` |
| `get_daily_verse_and_inspiration` | Today's (`Asia/Tehran`) or specific date's Bible verse & daily devotional | `date?` (`YYYY-MM-DD`) |
| `get_latest_items` | Latest devotionals, posts, or videos | `kind`, `limit?` (`1–500`), `offset?` |
| `get_resources` | Books, audiobooks, podcasts, study guides, and airing schedule | `category?` |
| `lookup_shortlink` | Resolve `/s/<code>/` short links | `code` |
| `list_bible_books` | 66 Bible books with official Bible.com links | `—` |
| `get_archive_stats` | Archive counts, API version, and last sync metadata | `—` |
| `list_categories_and_filter` | List categories or filter content by category slug | `category?`, `limit?` (`1–500`), `offset?` |
| `get_share_and_qr_links` | Canonical/short URLs, Telegram/WhatsApp/X share links, and QR PNG URL | `input` |

> **REST Query Endpoint (`GET /api/v1/search`):** In HTTP/Vercel/Worker mode, `/api/v1/search` supports URL params (`?q=&type=&preset=&from=&to=&compare=&limit=1..500&offset=0+`). In `/api/`, date range + `limit`/`offset` apply to `search-index.json`, `devotionals.json`, `posts.json`, `videos.json`, and `limit`/`offset` only to `shortlinks.json`, `categories.json`, `bible/books.json`.

---

## Developer Notes

1. **Node.js >= 22** is required (`engines.node`).
2. **Local-first data loading:** Reads `../dist/api/v1/*.json` automatically if the static site is built locally; otherwise fetches `https://joycemeyer-fa.github.io/api/v1/*.json` with a 5-minute in-memory cache (safe in edge runtimes like Cloudflare Workers).
3. **Never write to `stdout` in `stdio` mode:** All diagnostic logs must use `console.error(...)` so JSON-RPC framing stays valid.
4. **Read-only & Rights:** No unlicensed Bible full text is served (references link to Bible.com); Joyce Meyer Ministries retains original content rights.
