# Master Development Plan — Joyce Meyer Farsi Website (`joycemeyer-fa.github.io`)

> **Documentation & Code Language:** English (all `.agent/**/*.md`, source code, comments, identifiers, filenames, and git commits)  
> **Website & Content Language:** Persian / Farsi (`fa`, `dir="rtl"`)  
> **Hosting Target:** GitHub Pages (`*.github.io`)  
> **Content Source:** [`amirargani/JoyceMeyer`](https://github.com/amirargani/JoyceMeyer)  
> **Reference Design & Cookie System:** [`amirargani.github.io`](https://github.com/amirargani/amirargani.github.io)  
> **Architecture Constraint:** **No Admin Dashboard**, no login/user management, no always-on backend database. Fully automated static site generation via GitHub Actions and build-time SQLite.

---

## 1. Project Overview

`joycemeyer-fa.github.io` is a modern, fast, privacy-first, Persian-language (`fa`, RTL) static web platform aggregating Christian devotionals, community posts, YouTube videos/shorts, thematic categories, and Persian Bible references connected to Joyce Meyer Ministries Farsi.

### Core Principles
- **Single Source of Truth:** All content is automatically ingested from `amirargani/JoyceMeyer` (`data/posts_archive.json`, `data/videos_archive.json`, `data/playlists_archive.json`).
- **Zero Admin UI:** Content updates happen exclusively through the upstream source repository and automated GitHub Actions workflows.
- **GitHub Pages Native:** Outputs pure static HTML, CSS, vanilla ES modules, JSON search indexes, `sitemap.xml`, `robots.txt`, `.nojekyll`, and `404.html` into `dist/`.
- **Copyright & Licensing First:** Strict license-status gating for Persian Bible translations (`NMV`, `PCB`, `TPV`), clear independence notice regarding Joyce Meyer Ministries, and official `youtube-nocookie.com` embeds behind a two-click privacy consent wall.

---

## 2. Repository Analysis

### 2.1 Website Repository (`/Users/amirargani/Documents/GitHub/joycemeyer-fa.github.io`)
- **Initial State:** Greenfield workspace.
- **Target Hosting:** GitHub Pages (`*.github.io`), configurable via `SITE_URL` and `BASE_PATH`.

### 2.2 Central Content Repository (`amirargani/JoyceMeyer`)
- **`data/posts_archive.json` (214 entries):** Daily devotionals and YouTube community posts (`2026-07-07` to `2026-12-18`) with verified `tv.joycemeyer.org/farsi/devotional/...` links and embedded Persian Bible references.
- **`data/videos_archive.json` (529 entries):** 408 regular videos + 121 YouTube Shorts (`2017-02-23` to `2026-12-16`) with exact publish dates, durations, view counts, descriptions, and playlist memberships.
- **`data/playlists_archive.json` (15 seasons):** Official Farsi YouTube playlists (*فصل اول* through *فصل پانزدهم*).

### 2.3 Reference Repository (`amirargani.github.io`)
- Lightweight static architecture, client-side Cookie Consent Manager (`localStorage` + `cookieConsentChanged` custom event), Light/Dark theme persistence, and privacy-first typography.

---

## 3. Technical Documentation Index (`.agent/`)

| Folder | Document | Scope |
| :--- | :--- | :--- |
| `.agent/` | [PLAN.md](./PLAN.md) | Master project plan & repository analysis |
| `.agent/` | [TASKS.md](./TASKS.md) | 13-phase task checklist & live status |
| `.agent/architecture/` | [ARCHITECTURE.md](./architecture/ARCHITECTURE.md) | Static Site Generator, routing, modals, client search |
| `.agent/architecture/` | [DATABASE.md](./architecture/DATABASE.md) | Build-time SQLite (`node:sqlite` + FTS5) schema & migrations |
| `.agent/architecture/` | [DESIGN_SYSTEM.md](./architecture/DESIGN_SYSTEM.md) | Persian RTL CSS tokens, Vazirmatn, Light/Dark, components |
| `.agent/specs/` | [BIBLE_AND_COPYRIGHT.md](./specs/BIBLE_AND_COPYRIGHT.md) | `NMV`/`PCB`/`TPV` licensing, YouVersion API, copyright policy |
| `.agent/specs/` | [SECURITY_AND_PRIVACY.md](./specs/SECURITY_AND_PRIVACY.md) | CSP, XSS/SQLi defense, Cookie Banner, Two-Click YouTube |
| `.agent/specs/` | [SEO_AND_PERFORMANCE.md](./specs/SEO_AND_PERFORMANCE.md) | Persian SEO, JSON-LD, sitemap, Core Web Vitals |
| `.agent/specs/` | [PUBLIC_API.md](./specs/PUBLIC_API.md) | Read-only static JSON API `v1`, OpenAPI 3.1, and Live Tester (`/api/`) |
| `.agent/specs/` | [MCP_INTEGRATION.md](./specs/MCP_INTEGRATION.md) | Static `/mcp/` setup hub, `/mcp/manifest.json` & standalone `mcp/` server (`joycemeyer-fa-mcp`) |
| `.agent/ops/` | [AUTOMATION.md](./ops/AUTOMATION.md) | `amirargani/JoyceMeyer` sync, auto-categorizer, daily engine, CI/CD |
| `.agent/ops/` | [TESTING.md](./ops/TESTING.md) | Automated `node:test` suite & local browser verification checklist |
| `.agent/ops/` | [DEPLOYMENT.md](./ops/DEPLOYMENT.md) | Local preview server, GitHub Pages config, Secrets, rollback |
