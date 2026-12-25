# Task Checklist (`TASKS.md`) — Joyce Meyer Farsi Website

> **Documentation Language:** English  
> **Website & Content Language:** Persian (`fa`, RTL)  
> **Architecture:** Pure GitHub Pages (`*.github.io`), Build-Time SQLite (`node:sqlite`), Automated Sync from `amirargani/JoyceMeyer`, **No Admin Dashboard**.

---

## Phase 1: Analysis
- [x] **T1.1 – Analyze website repository (`joycemeyer-fa.github.io`)** — `P0` | **Status:** Done
- [x] **T1.2 – Inspect central content repository (`amirargani/JoyceMeyer`)** — `P0` | **Status:** Done (214 posts/devotionals, 529 videos/shorts, 15 playlists)
- [x] **T1.3 – Inspect reference repository (`amirargani.github.io`)** — `P1` | **Status:** Done
- [x] **T1.4 – Organize English `.agent/` documentation suite (`architecture/`, `specs/`, `ops/`)** — `P0` | **Status:** Done

## Phase 2: Architecture
- [x] **T2.1 – Initialize project scaffold, `package.json`, `README.md`, `CHANGELOG.md`, `.gitattributes`, and configs** — `P0` | **Status:** Done
- [x] **T2.2 – Configure GitHub Pages `BASE_PATH` and `SITE_URL` support** — `P0` | **Status:** Done

## Phase 3: Database
- [x] **T3.1 – Implement SQLite schema & idempotent migrations (`db/migrations/001_initial.sql`)** — `P0` | **Status:** Done
- [x] **T3.2 – Implement parameterized SQLite access & FTS5 helpers (`db/database.mjs`)** — `P0` | **Status:** Done

## Phase 4: Design
- [x] **T4.1 – Build Persian RTL design system & Light/Dark Mode CSS (`public/assets/css/styles.css`)** — `P0` | **Status:** Done
- [x] **T4.2 – Build reusable HTML template components (`scripts/build/templates.mjs`)** — `P1` | **Status:** Done

## Phase 5: Frontend
- [x] **T5.1 – Generate Landing Page (`/`)** — `P0` | **Status:** Done
- [x] **T5.2 – Generate Devotionals, Posts, Videos, and Category pages** — `P0` | **Status:** Done
- [x] **T5.3 – Implement unified accessible Modal System (`public/assets/js/app.js`)** — `P1` | **Status:** Done
- [x] **T5.4 – Generate Info, Legal, Copyright, Cookie Settings, Public API Explorer (`/api/`), and 404 pages** — `P1` | **Status:** Done
- [x] **T5.5 – Generate Public Read-Only Static JSON API (`/api/v1/*.json` + `openapi.json`)** — `P1` | **Status:** Done

## Phase 6: Search
- [x] **T6.1 – Implement Persian Unicode & ZWNJ normalizer (`scripts/sync/persianNormalizer.mjs`)** — `P0` | **Status:** Done
- [x] **T6.2 – Build SQLite FTS5 & static client search index + `/search/` page (`public/assets/js/search.js`)** — `P0` | **Status:** Done

## Phase 7: Bible
- [x] **T7.1 – Implement Persian Bible reference parser & Bible.com deep-link generator (`scripts/sync/bibleParser.mjs`)** — `P0` | **Status:** Done
- [x] **T7.2 – Implement Translation Selector (`NMV`, `PCB`, `TPV`), `/bible/` 66-book navigator & Bible Modal** — `P0` | **Status:** Done

## Phase 8: Daily Content
- [x] **T8.1 – Implement Daily Inspiration & Verse of the Day (`آیه روز`) 7-day engine (`scripts/sync/dailySelector.mjs`, `Europe/Berlin`)** — `P0` | **Status:** Done

## Phase 9: Automated Content Import
- [x] **T9.1 – Implement `amirargani/JoyceMeyer` source adapter & auto-categorizer (`sourceAdapter.mjs`, `categorizer.mjs`)** — `P0` | **Status:** Done

## Phase 10: GitHub Actions & Automation
- [x] **T10.1 – Create `.github/workflows/sync-and-deploy.yml` and `.github/workflows/ci.yml`** — `P0` | **Status:** Done

## Phase 11: Privacy & Copyright
- [x] **T11.1 – Implement Persian Cookie Banner & Two-Click YouTube wall** — `P0` | **Status:** Done

## Phase 12: Testing
- [x] **T12.1 – Write & run unit, integration, security, and static-build verification tests (`tests/pipeline.test.mjs`, `tests/docsExamples.test.mjs`)** — `P0` | **Status:** Done (10/10 site tests + 2/2 MCP tests passing)
- [x] **T12.2 – Add local preview server (`scripts/dev/previewServer.mjs`) for full local browser testing** — `P0` | **Status:** Done

## Phase 13: Deployment
- [x] **T13.1 – Verify full local sync & static build against real `amirargani/JoyceMeyer` archive** — `P0` | **Status:** Done (905 content/resource HTML pages; 1,670 total HTML files incl. ShortLinks)
- [x] **T13.2 – Push local Git repo to `joycemeyer-fa.github.io` & configure GitHub Pages + `CONTENT_REPO_TOKEN` secret** — `P0` | **Status:** Done (Live at `https://joycemeyer-fa.github.io/` with auto-changelog, auto-README snapshot, Bible.com VOTD sync, and footer language switcher)
- [x] **T13.3 – Add automatic ShortLinks (`/s/<code>/`), Open Graph / Twitter Cards, `/api/v1/shortlinks.json`, and Social Share Bar** — `P1` | **Status:** Done
- [x] **T13.4 – Auto-fetch & cache full Farsi devotional texts (`farsiDevotionalsSync.mjs`) and strip YouTube social boilerplate** — `P1` | **Status:** Done
- [x] **T13.5 – Add Google Search Console verification + `48×48` `/favicon.ico`, chapter-only Bible parsing (`bibleParser.mjs`), and playlist-aware tagging (`categorizer.mjs`)** — `P1` | **Status:** Done
- [x] **T13.6 – Fix Farsi `/ebooks/` PDF links (`farsiResourcesSync.mjs`) and give `/audio/` a distinct `mic` icon separate from `/audiobooks/`** — `P1` | **Status:** Done
- [x] **T13.7 – Add offline QR Code button/modal/PNG export (`app.js`), contextual video descriptions (`sourceAdapter.mjs`), persistent `votd_history.json` (`dailySelector.mjs`), RTL `<bdi dir="ltr">` URLs, live EN book count on `/about-joyce-meyer/`, and RTL parenthesis/punctuation auto-correction (`persianNormalizer.mjs`)** — `P1` | **Status:** Done

## Phase 14: MCP Integration (Done)
- [x] **T14.1 – Build static `/mcp/` setup hub & `/mcp/manifest.json` on `joycemeyer-fa.github.io` (with brand SVG icons, `API & MCP` footer modal, and inline JSON copy + contextual toast icons)** — `P1` | **Status:** Done
- [x] **T14.2 – Build standalone `mcp/` server (`joycemeyer-fa-mcp`, `stdio` + `Streamable HTTP`) with `mcp/CHANGELOG.md` auto-workflow & CI tests** — `P1` | **Status:** Done

## Phase 15: Developer Docs (`/docs/`), 9 MCP Tools & Mobile/UI Polish (Done)
- [x] **T15.1 – Build `/docs/` Developer Docs & 14-Language Code Explorer (`scripts/build/docsExamples.mjs`, 9 scenarios × 14 languages, Batch & Parallel reference, Data Schemas, Caching & Error Handling)** — `P1` | **Status:** Done
- [x] **T15.2 – Expand MCP to 9 tools (`get_archive_stats`, `list_categories_and_filter`, `get_share_and_qr_links`), add OpenCode & T3 Code configs + official SVG icons (`layers`, `windows`, `opencode`, `t3code`), and update `API & MCP & DOC` modal** — `P1` | **Status:** Done
- [x] **T15.3 – Standardize `/api/` status badges (`Ready`, `Loading...`, `HTTP ... OK`/`ERROR`, `Connection error`), `512×512` QR PNG URLs (`qzone=2`, `#0b1324`), mobile icon-only quick-test button, `.yt-embed-box` 16:9 fix, modal/cookie-banner scroll containment, and equal-width 2-col button grids** — `P1` | **Status:** Done
