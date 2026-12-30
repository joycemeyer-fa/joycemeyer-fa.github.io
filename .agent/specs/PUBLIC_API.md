# Public Read-Only Static JSON API (`PUBLIC_API.md`)

> **API Version:** `v1` (`1.0.0`)  
> **Hosting:** GitHub Pages CDN (static JSON files, zero runtime server, automatic CORS `*`)  
> **Interactive Live Tester:** `/api/`  
> **Developer Docs (14 Languages):** `/docs/`  
> **OpenAPI Specification:** `/api/v1/openapi.json`

## 1. Overview
Every automated sync and build generates versioned, read-only JSON endpoints under `/api/v1/` so external developers, mobile apps, bots, and community tools can consume structured Persian content without requiring an API key or backend server.

## 2. Endpoints (`GET`)

| Endpoint | Description |
| :--- | :--- |
| `/api/v1/meta.json` | API version (`1.0.0`), `generatedAt`, timezone, counts, attribution policy, and endpoint list |
| `/api/v1/daily.json` | Today + 7-day rolling Daily Inspiration and Bible Verse of the Day (`آیه روز`) |
| `/api/v1/devotionals.json` | All published devotionals with Persian weekday+Jalali date, categories, and Bible references |
| `/api/v1/posts.json` | All published community posts |
| `/api/v1/videos.json` | All published YouTube videos & shorts (`youtubeVideoId`, `durationSeconds`, `viewCount`, `playlistTitle`, `youtube-nocookie.com` embed URL) |
| `/api/v1/categories.json` | Unified 9-category Persian/English taxonomy with item counts |
| `/api/v1/bible/translations.json` | Supported Persian translations (`NMV`, `PCB`, `TPV`), Bible.com version IDs, and license status |
| `/api/v1/bible/books.json` | 66 canonical Persian Bible books with chapter counts and linked reference counts |
| `/api/v1/resources.json` | Official Farsi resources synced from `tv.joycemeyer.org/farsi` (audiobooks, e-books, audio archive, and TV airing schedule) |
| `/api/v1/shortlinks.json` | Deterministic Base62 short links (`/s/<code>/`) mapping to content, category, resource, and static routes |
| `/api/v1/search-index.json` | Pre-normalized Persian search index for client-side search implementations |
| `/api/v1/openapi.json` | Standard OpenAPI 3.1 schema |
| `/mcp/manifest.json` | Static MCP discovery manifest (paired with `/mcp/` setup hub) |

## 3. Licensing & Governance
- **No Unlicensed Bible Text:** Bible endpoints only expose metadata, USFM references, and official `Bible.com` paths unless a translation's `bible_permissions.status === 'approved'`.
- **Attribution Required:** Consumers must attribute original teachings to Joyce Meyer Ministries Farsi, official YouTube videos to the official channel, and Bible translations to their respective publishers.
- **Standardized Live Tester & QR Exports:** `/api/` uses uniform English HTTP status badges (`Ready`, `Loading...`, `HTTP 200 OK` / `ERROR`, `Connection error`) and `/docs/` + MCP share tools generate `512×512` QR PNG URLs (`qzone=2`, `color=0b1324`, `bgcolor=ffffff`).

## 4. Interactive Explorer (`/api/`) & Developer Docs (`/docs/`)
- **Endpoint-Scoped Filters:** On `/api/`, Date Range (`preset`, `from`, `to`) + `limit` (`1–500`) + `offset` (`>= 0`) are active for `search-index.json`, `devotionals.json`, `posts.json`, and `videos.json`; `limit` + `offset` only are active for `shortlinks.json`, `categories.json`, and `bible/books.json`; metadata/singleton endpoints (`meta.json`, `daily.json`, `resources.json`, `bible/translations.json`, `openapi.json`, `/mcp/manifest.json`) hide filter controls.
- **Clean Browser URL:** Changing endpoint or filter controls on `/api/` updates the live request preview and generated `cURL`/URL copy targets without mutating the browser address bar query string.
- **`meta.json` Date Bounds & `search-index.json` Wrapper:** `meta.json` exposes `dateRange` (`earliest`, `latest`); `search-index.json` wraps entries in `{ items }` (clients handle both `{ items }` and array responses).
- **14-Language Docs (`/docs/`):** Covers 9 scenarios × 14 languages, including binary PNG handling (`isBinary`) for QR code examples and `daily.dailyBibleVerses[0].displayFa` in batch examples.
