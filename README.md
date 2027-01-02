# Joyce Meyer Farsi (`joycemeyer-fa.github.io`)

[![Platform](https://img.shields.io/badge/PLATFORM-GITHUB%20PAGES-222222?style=for-the-badge&logo=githubpages&logoColor=white)](https://joycemeyer-fa.github.io/)
[![Language](https://img.shields.io/badge/LANGUAGE-PERSIAN%20(FA%20·%20RTL)-0078D4?style=for-the-badge)](#)
[![Node.js](https://img.shields.io/badge/NODE.JS-22%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](#)
[![JavaScript](https://img.shields.io/badge/JAVASCRIPT-ESM-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](#)
[![HTML5](https://img.shields.io/badge/HTML5-STATIC-E34F26?style=for-the-badge&logo=html5&logoColor=white)](#)
[![CSS3](https://img.shields.io/badge/CSS3-RTL%20%26%20DARK-1572B6?style=for-the-badge&logo=css&logoColor=white)](#)
[![SQLite](https://img.shields.io/badge/SQLITE-FTS5-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](#)
[![OpenAPI](https://img.shields.io/badge/OPENAPI-3.1-6BA539?style=for-the-badge&logo=openapiinitiative&logoColor=white)](https://joycemeyer-fa.github.io/api/)
[![MCP](https://img.shields.io/badge/MCP-STDIO%20%7C%20HTTP-6E40C9?style=for-the-badge)](https://joycemeyer-fa.github.io/mcp/)
[![Vercel](https://img.shields.io/badge/VERCEL-SERVERLESS%20MCP-000000?style=for-the-badge&logo=vercel&logoColor=white)](./mcp/README.md#cloud-deployment-standalone)
[![Cloudflare Workers](https://img.shields.io/badge/CLOUDFLARE%20WORKERS-MCP-F38020?style=for-the-badge&logo=cloudflareworkers&logoColor=white)](./mcp/README.md#cloud-deployment-standalone)
[![Cloud PaaS](https://img.shields.io/badge/CLOUD%20PAAS-HTTP%20%2F%20PROCFILE-0EA5E9?style=for-the-badge)](./mcp/README.md#cloud-deployment-standalone)
[![LanguageTool Audit](https://img.shields.io/github/actions/workflow/status/joycemeyer-fa/joycemeyer-fa.github.io/quarterly-languagetool.yml?style=for-the-badge&logo=githubactions&logoColor=white&label=LANGUAGETOOL%20AUDIT)](https://github.com/joycemeyer-fa/joycemeyer-fa.github.io/actions/workflows/quarterly-languagetool.yml)

[Live Site](https://joycemeyer-fa.github.io/) · [Public API](https://joycemeyer-fa.github.io/api/) · [Developer Docs](https://joycemeyer-fa.github.io/docs/) · [MCP Setup Hub](https://joycemeyer-fa.github.io/mcp/) · [MCP Server (`mcp/`)](./mcp/README.md) · [Changelog](./CHANGELOG.md)

Automated, zero-dependency, Persian-language (`fa`, RTL) static web platform for GitHub Pages (`*.github.io`).  
All content is synchronized automatically from [`amirargani/JoyceMeyer`](https://github.com/amirargani/JoyceMeyer) into a build-time SQLite database (`node:sqlite` + FTS5) and compiled into fast static HTML pages — **with no admin dashboard and no always-on backend server**.

> **Disclaimer:** This is an independent, non-commercial Persian archive and web project. It is not officially affiliated with or endorsed by Joyce Meyer Ministries.

---

<!-- AUTO-README-SNAPSHOT-START -->
## Current Snapshot (`2027-01-02`)

| Metric | Value |
| :--- | ---: |
| **Static HTML Pages Generated** | **1704** |
| **Daily Devotionals** | **170** |
| **Community Posts** | **62** |
| **YouTube Videos & Shorts** | **531** (410 Videos + 121 Shorts) |
| **Unified Thematic Categories** | **9** |
| **Persian Bible Books Indexed** | **66** (`NMV`, `PCB`, `TPV` via Bible.com) |
| **Client Search Index Entries** | **763** |
| **Public API Endpoints (`v1`)** | **12** (`/api/v1/*.json` + OpenAPI 3.1 + Live Tester at `/api/`) |
| **Runtime npm Dependencies** | **0** (Node.js 22.5+/24/26 native `node:sqlite` & `node:test`) |
<!-- AUTO-README-SNAPSHOT-END -->

---

## Key Features

- **100% Persian RTL UI (`lang="fa" dir="rtl"`):** Warm Light, Dark & Reading Mode (pure `#000000` background) with circular View Transitions switching, smooth UI open/close animations (`JoyceMeyerUI`), CSS Logical Properties, inline SVG icon library, locally self-hosted `Vazirmatn-Variable.woff2` Persian font (zero Google Fonts API requests), KPI hero strip, reading progress bar, back-to-top button, Persian weekday + Jalali + Gregorian dual dates, responsive mobile/tablet drawer with live search, and footer language switcher (`FA` · `EN` · `DE`).
- **Automated Content Pipeline:** Ingests `posts_archive.json`, `videos_archive.json`, and `playlists_archive.json` from the private upstream archive, automatically enriches teaser devotionals with full texts from `tv.joycemeyer.org/farsi/` (`farsiDevotionalsSync.mjs`), strips YouTube social boilerplate in favor of clean icon-only channel cards, and syncs official Farsi resources (`audiobooks`, `ebooks`, `audio`, `airing-schedule`), with SHA-256 deduplication, XSS sanitization, automatic 9-category classification, and Persian Bible reference extraction (`bibleParser.mjs`, including RTL-reversed ASCII fixes, `فصل/آیه`, and comma lists).
- **AI Video Enrichment & Local Autocorrect:** Optional Persian AI video summaries (`video_metadata.ai_summary`) and extra Bible references via the private `amirargani/JoyceMeyerAPI` repository (`CONTENT_REPO_TOKEN`), plus offline Persian typography/ZWNJ rules (`persianNormalizer.mjs`, dynamic ASCII-to-Persian Bible citation fixes) and curated word replacements (`config/autocorrect-words.json`).
- **Daily Inspiration & Verse of the Day (`آیه روز`):** Rolling 7-day Daily Inspiration with anti-repeat protection (pinned per date in `data/archive/daily_highlights_history.json`) plus daily sync of the official **Bible.com Verse of the Day** (`syncBibleComVerseOfTheDay()` with `extractPrimaryVotdUsfmFromHtml()` hero-first parsing, same-chapter verse-link fallback, link-independent HTML hero scraping via `parseHeroReferenceToUsfm()`, 5-tier direct HTML / `r.jina.ai` full-HTML (`25s`) / Markdown / `bible.com/de` (`extractVotdDateFromHtml`) / cross-repo peer `votd_history.json` fallback, `X-No-Cache` & strict `isAcceptableVotdDate()` stale/undated rejection, persisted in `data/archive/votd_history.json`). Never falls back to random verses or yesterday's verse, and auto-refreshes at midnight / on tab visibility (`initDailyAutoRefresh()`).
- **Global Persian Search (`/search/` + Live Dropdown):** Instant shopping-style autocomplete dropdown under desktop, mobile/tablet drawer, and search inputs normalizing Arabic/Persian variants (`ي`/`ی`, `ك`/`ک`), diacritics, ZWNJ (`می‌شود`/`میشود`), and digits, plus collapsible section filters on `/devotionals/`, `/videos/`, and `/posts/` (`initSectionFilter()` with scoped `Videos` / `Shorts` types on `/videos/` and 12-per-page pagination), always-visible Bible book/chapter dropdowns on `/search/`, `/devotionals/`, `/videos/`, and `/posts/` (disabling books/chapters with zero matching items), filter-synced live-search dropdowns, and a **Date Range Picker** (11 Quick Select presets, dual-month Jalali RTL Custom Range calendar, and Compare Mode: Previous Period / Year over Year).
- **Bible.com Integration & License Gate (`/bible/`):** Translation Selector (`PCB` default, plus `NMV`, `TPV` — synchronized globally across `/bible/`, `#bible-book-filter` placeholder examples, Bible Modal, book popovers, tags, and Verse of the Day), all 66 Old and New Testament Persian Bible books with live book filter (inactive `.is-empty` state for books without cited verses) and chapter links, Bible Modal, and strict copyright gating (no unlicensed full Bible text is ever stored or rendered).
- **Official Persian Resources (`/resources/`):** Dedicated pages for **Audiobooks** (`/audiobooks/`), **E-Books** (`/ebooks/`), **Audio** (`/audio/`), and **Airing Schedule** (`/airing-schedule/`).
- **Privacy & Cookies:** Persian Cookie Consent Manager (adapted from `amirargani.github.io`) plus a **Two-Click YouTube privacy wall** (`youtube-nocookie.com` loaded only after user consent).
- **Public Read-Only JSON API, MCP & Docs (`/api/v1/`, `/api/`, `/mcp/`, `/docs/`):** Versioned static JSON endpoints (`meta`, `daily`, `devotionals`, `posts`, `videos`, `categories`, `resources`, `shortlinks`, `bible/translations`, `bible/books`, `search-index`, `openapi.json`) with a Live API Tester at `/api/`, 14-language Developer Docs at `/docs/` (compact icon-only language tabs powered by flat monochrome [Devicon](https://devicon.dev/) SVGs and inline code-block copy buttons), a static MCP Setup Hub at `/mcp/` (`/mcp/manifest.json`), and a standalone 9-tool MCP server in [`mcp/README.md`](./mcp/README.md) (`cd mcp && npm install && npm test`) with ready-to-deploy adapters for **Vercel**, **Cloudflare Workers**, and **Cloud PaaS** ([deployment guide](./mcp/README.md#cloud-deployment-standalone)) supporting Antigravity, Claude Code, VS Code/Copilot, Cursor, Gemini CLI, Codex CLI, OpenCode, T3 Code, ChatGPT, and Claude Web.
- **Accessible Modal System:** Video, Devotional, Post, and Bible modals with `dvh` mobile-safe scrollbars, `Escape` closing, focus trapping, and instant YouTube stop on close.
- **ShortLinks (`/s/<code>/`), QR Codes & Social Sharing:** Deterministic 5-character Base62 ShortLinks generated for all devotionals, posts, videos, categories, and resources with full Open Graph / Twitter Card previews, open-redirect protection, archived-content fallbacks, offline SVG/Canvas QR Code modal + PNG export, and native + one-click icon-only sharing (Facebook, LinkedIn, X, WhatsApp, Telegram, Email, QR Code, Copy Link).

---

## Quick Start (Local Testing)

Requires **Node.js >= 22.5** (built-in `node:sqlite` and `node:test`).

```bash
# 1. Run SQLite migrations, sync from ../JoyceMeyer, and generate dist/
npm run build:all

# 2. Run automated unit, integration, security, and static build tests
npm test

# 3. Start local preview server on http://127.0.0.1:4173
npm run preview
```

To point the sync at a custom local path for `amirargani/JoyceMeyer`:
```bash
CONTENT_SOURCE_DIR=/path/to/JoyceMeyer npm run sync
```

---

## GitHub & GitHub Pages Configuration

This repository is deployed automatically to **`https://joycemeyer-fa.github.io/`** using the following GitHub setup:

1. **Fine-Grained Personal Access Token (`CONTENT_REPO_TOKEN`):**
   - Created a Fine-Grained PAT scoped to the private upstream repositories (`amirargani/JoyceMeyer` and `amirargani/JoyceMeyerAPI`) with **Read-only `Contents`** (and required `Metadata: Read-only`) permissions.
   - Stored in **Settings → Secrets and variables → Actions → Repository secrets** as `CONTENT_REPO_TOKEN`, allowing `.github/workflows/sync-and-deploy.yml` to check out upstream archives without exposing credentials.
2. **GitHub Organization (`joycemeyer-fa`) & Ownership Transfer:**
   - Created the free GitHub Organization [`joycemeyer-fa`](https://github.com/joycemeyer-fa) and transferred `joycemeyer-fa.github.io` into it so GitHub Pages serves the site directly at the root URL `https://joycemeyer-fa.github.io/` (`BASE_PATH=""`).
3. **Pages Build and Deployment (`Source: GitHub Actions`):**
   - Configured **Settings → Pages → Build and deployment → Source** to **GitHub Actions** with **Enforce HTTPS** enabled.
   - `.github/workflows/sync-and-deploy.yml` runs automatically on schedule (`10 0,1,4,5,6,7,12,18,20,23 * * *` — across Tehran/Berlin/UTC midnight & morning rollover plus `12:10` and `18:10 UTC`, staggered before DE/EN), on `repository_dispatch` (`content-updated`), `workflow_dispatch`, and every `push` to `main` — running SQLite migrations, content & `tv.joycemeyer.org/farsi/` resource sync, static generation, `npm test`, and automatic `README.md` snapshot updates (`npm run readme`) before deploying the `dist/` artifact.

---

## SEO & Search Engine Configuration

- **Metadata & Social Previews:** Every generated HTML page outputs localized `<title>`, `<meta name="description">`, `canonical` URLs, Open Graph (`og:*`), Twitter Cards, `favicon.ico` (`48×48`), and Schema.org JSON-LD (`WebSite`, `Article`, `VideoObject`). See [`.agent/specs/SEO_AND_PERFORMANCE.md`](./.agent/specs/SEO_AND_PERFORMANCE.md).
- **Sitemaps & Crawling:** `dist/sitemap.xml` and `dist/robots.txt` are generated automatically on every build (`https://joycemeyer-fa.github.io/sitemap.xml`).
- **Google Search Console:** Property `https://joycemeyer-fa.github.io/` is configured with `sitemap.xml` submitted and homepage indexing requested. After major metadata updates, check **URL Inspection → View Crawled Page** and click **Request Indexing / Request Again** if Google still caches an older crawl.
- **LanguageTool Quality Audit (Quarterly Self-Hosted Docker + Manual Opt-In):** `.github/workflows/quarterly-languagetool.yml` runs every 3 months (`30 4 1 */3 *`) using a self-hosted [LanguageTool](https://github.com/languagetool-org/languagetool) (`erikvl87/languagetool`) Docker container (`http://127.0.0.1:8010/v2/check`, zero public API rate-limit issues) via `scripts/ops/quarterlyLanguageToolAudit.mjs` to audit the last 95 days of content and persist safe fixes in `data/archive/languagetool_cache.json`. Manual `https://api.languagetool.org/v2/check` checks remain opt-in (`ENABLE_LANGUATOOL_CHECK=1`, disabled in scheduled syncs); `config/languagetool-ignore.json` protects Bible translations and proper names.

---

## Project Documentation (`*.md`, `.agent/` &amp; `mcp/`)

All engineering, architecture, database, copyright, testing, and deployment docs live under [`CHANGELOG.md`](./CHANGELOG.md), [`.agent/`](./.agent/), and [`mcp/`](./mcp/README.md):

| Document | Scope |
| :--- | :--- |
| [`CHANGELOG.md`](./CHANGELOG.md) | Automated &amp; manual release/commit history |
| [`.agent/PLAN.md`](./.agent/PLAN.md) | Master development plan |
| [`.agent/TASKS.md`](./.agent/TASKS.md) | Phase-by-phase task checklist |
| [`.agent/architecture/ARCHITECTURE.md`](./.agent/architecture/ARCHITECTURE.md) | Static Site Generator architecture |
| [`.agent/architecture/DATABASE.md`](./.agent/architecture/DATABASE.md) | Build-time SQLite &amp; FTS5 schema |
| [`.agent/architecture/DESIGN_SYSTEM.md`](./.agent/architecture/DESIGN_SYSTEM.md) | Persian RTL design tokens &amp; components |
| [`.agent/specs/BIBLE_AND_COPYRIGHT.md`](./.agent/specs/BIBLE_AND_COPYRIGHT.md) | `NMV`/`PCB`/`TPV` licensing &amp; copyright governance |
| [`.agent/specs/SECURITY_AND_PRIVACY.md`](./.agent/specs/SECURITY_AND_PRIVACY.md) | CSP, XSS/SQLi protection, Cookie Consent |
| [`.agent/specs/SEO_AND_PERFORMANCE.md`](./.agent/specs/SEO_AND_PERFORMANCE.md) | Persian SEO, JSON-LD, Core Web Vitals |
| [`.agent/specs/PUBLIC_API.md`](./.agent/specs/PUBLIC_API.md) | Public static JSON API `v1` &amp; OpenAPI 3.1 specification |
| [`.agent/specs/MCP_INTEGRATION.md`](./.agent/specs/MCP_INTEGRATION.md) | Model Context Protocol (MCP) architecture &amp; client matrix |
| [`mcp/README.md`](./mcp/README.md) | Standalone 9-tool MCP server (`stdio`, Vercel, Cloudflare Workers &amp; Cloud PaaS) |
| [`mcp/CHANGELOG.md`](./mcp/CHANGELOG.md) | Standalone MCP server release/commit history |
| [`.agent/ops/AUTOMATION.md`](./.agent/ops/AUTOMATION.md) | Sync pipeline &amp; GitHub Actions workflows |
| [`.agent/ops/TESTING.md`](./.agent/ops/TESTING.md) | Automated (`22/22` site + `4/4` MCP) &amp; manual QA guide |
| [`.agent/ops/DEPLOYMENT.md`](./.agent/ops/DEPLOYMENT.md) | GitHub Pages &amp; standalone MCP cloud deployment |
| [`.agent/rules/bible-votd-and-tooltip-standards.md`](./.agent/rules/bible-votd-and-tooltip-standards.md) | Bible VOTD, default translation (`PCB`) &amp; tooltip standards |
| [`.agent/rules/content-locale-and-autocorrect.md`](./.agent/rules/content-locale-and-autocorrect.md) | Persian locale &amp; autocorrect rules |
| [`.agent/rules/security-and-code-quality.md`](./.agent/rules/security-and-code-quality.md) | Security, privacy &amp; code quality rules |
| [`.agent/rules/theme-and-ui-animations.md`](./.agent/rules/theme-and-ui-animations.md) | Light/Dark/Reading modes &amp; Lordicon-style UI animations |
