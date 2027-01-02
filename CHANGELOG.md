# Changelog

All notable changes to `joycemeyer-fa.github.io` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

<!-- AUTO-CHANGELOG-ABOVE -->
<!-- AUTO-SYNC-START -->
## [Auto-Sync 2027-01-02] - 2027-01-02

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1704** HTML pages, **763** search index entries).
- Content snapshot: **170** devotionals, **62** community posts, **531** videos & Shorts (**410** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2027-01-02`.

## [Auto-Sync 2027-01-01] - 2027-01-01

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1702** HTML pages, **762** search index entries).
- Content snapshot: **169** devotionals, **62** community posts, **531** videos & Shorts (**410** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2027-01-01`.

## [Auto-Sync 2026-12-31] - 2026-12-31

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1697** HTML pages, **760** search index entries).
- Content snapshot: **168** devotionals, **61** community posts, **531** videos & Shorts (**410** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-31`.

## [Auto-Sync 2026-12-30] - 2026-12-30

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1693** HTML pages, **758** search index entries).
- Content snapshot: **166** devotionals, **61** community posts, **531** videos & Shorts (**410** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-30`.

## [Auto-Sync 2026-12-29] - 2026-12-29

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1689** HTML pages, **756** search index entries).
- Content snapshot: **165** devotionals, **61** community posts, **530** videos & Shorts (**409** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-29`.

## [Auto-Sync 2026-12-28] - 2026-12-28

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1687** HTML pages, **755** search index entries).
- Content snapshot: **164** devotionals, **61** community posts, **530** videos & Shorts (**409** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-28`.

## [Auto-Sync 2026-12-27] - 2026-12-27

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1685** HTML pages, **754** search index entries).
- Content snapshot: **163** devotionals, **61** community posts, **530** videos & Shorts (**409** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-27`.

## [Auto-Sync 2026-12-26] - 2026-12-26

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1683** HTML pages, **753** search index entries).
- Content snapshot: **162** devotionals, **61** community posts, **530** videos & Shorts (**409** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-26`.

## [Auto-Sync 2026-12-25] - 2026-12-25

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1681** HTML pages, **752** search index entries).
- Content snapshot: **161** devotionals, **61** community posts, **530** videos & Shorts (**409** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-25`.

## [Auto-Sync 2026-12-24] - 2026-12-24

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1674** HTML pages, **750** search index entries).
- Content snapshot: **160** devotionals, **60** community posts, **530** videos & Shorts (**409** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-24`.

## [Auto-Sync 2026-12-23] - 2026-12-23

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1670** HTML pages, **748** search index entries).
- Content snapshot: **159** devotionals, **59** community posts, **530** videos & Shorts (**409** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-23`.

## [Auto-Sync 2026-12-22] - 2026-12-22

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1665** HTML pages, **746** search index entries).
- Content snapshot: **158** devotionals, **59** community posts, **529** videos & Shorts (**408** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-22`.

## [Auto-Sync 2026-12-21] - 2026-12-21

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1663** HTML pages, **745** search index entries).
- Content snapshot: **157** devotionals, **59** community posts, **529** videos & Shorts (**408** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-21`.
<!-- AUTO-SYNC-END -->

## [1.0.0] - 2026-12-20

### Added
- **Documentation Suite (`.agent/` & `README.md`):** Added comprehensive English `README.md` with automated snapshot metrics (`scripts/ops/updateReadme.mjs`) and technical `.agent/` documentation across `.agent/architecture/` (`ARCHITECTURE.md`, `DATABASE.md`, `DESIGN_SYSTEM.md`), `.agent/specs/` (`BIBLE_AND_COPYRIGHT.md`, `PUBLIC_API.md`, `SECURITY_AND_PRIVACY.md`, `SEO_AND_PERFORMANCE.md`), `.agent/ops/` (`AUTOMATION.md`, `TESTING.md`, `DEPLOYMENT.md`), `PLAN.md`, and `TASKS.md`.
- **Repository Standards:** Added `CHANGELOG.md`, `.gitattributes`, `.gitignore`, and `LICENSE` aligned with `amirargani/JoyceMeyer`.
- **Build-Time SQLite & FTS5 (`db/`):** Implemented 16-table normalized SQLite schema (`001_initial.sql`) with idempotent migrations, foreign keys, `content_fts`, and parameterized queries using Node.js native `node:sqlite`.
- **Automated Persian Content Sync (`scripts/sync/`):** Built source adapter (`sourceAdapter.mjs`) for `amirargani/JoyceMeyer` (`posts_archive.json`, `videos_archive.json`, `playlists_archive.json`), automated `tv.joycemeyer.org/farsi/` resource sync (`farsiResourcesSync.mjs` for `/audiobooks/`, `/ebooks/`, `/audio/`, `/airing-schedule/`), Persian Unicode/ZWNJ normalizer (`persianNormalizer.mjs`), Persian Bible reference extractor (`bibleParser.mjs`), weighted 9-category auto-categorizer, and 7-day rolling Daily Inspiration + official Bible.com Verse of the Day sync (`dailySelector.mjs`, `Europe/Berlin`).
- **Persian RTL Static Site Generator (`scripts/build/` & `public/`):** Generated **899** static RTL HTML pages (Landing with Hero Grid & KPI tiles, Devotionals, Posts, Videos, Resources, `/audiobooks/`, `/ebooks/`, `/audio/`, `/airing-schedule/`, Categories, 66 Bible books with live book filter and chapter links, Search, About Joyce Meyer, Legal/Copyright/Cookies, `404.html`, `sitemap.xml`, `robots.txt`, `.nojekyll`) with Light/Dark Mode, self-hosted `Vazirmatn-Variable.woff2` (`font-src 'self'`), inline SVG icon library (`icons.mjs`), accessible Modal System, Persian Cookie Consent Banner with RTL toggle switches and glassmorphic Toast, Two-Click YouTube privacy wall, Joyce Meyer portrait favicons/avatar, and dynamic `[data-live-stat]` counters.
- **Footer Language Switcher:** Added compact 3-column language switcher pills (`FA`, `EN`, `DE`) in `scripts/build/templates.mjs` and `public/assets/css/styles.css` linking between `joycemeyer-fa.github.io`, `joycemeyer-en.github.io`, and `joycemeyer-de.github.io`.
- **Drawer Live-Search Dropdown:** Enabled live-search autocomplete dropdown inside the mobile and tablet navigation drawer.
- **Public Read-Only Static JSON API (`v1.0.0`):** Added 11 versioned static JSON endpoints (`/api/v1/meta.json`, `daily.json`, `devotionals.json`, `posts.json`, `videos.json`, `categories.json`, `bible/translations.json`, `bible/books.json`, `resources.json`, `search-index.json`, `openapi.json`) and interactive Live API Explorer at `/api/`.
- **GitHub Actions CI/CD & Testing (`.github/workflows/`, `tests/`, `scripts/dev/`):** Added `sync-and-deploy.yml`, `ci.yml`, `auto-changelog.yml`, `scripts/ops/updateChangelog.mjs` (`npm run changelog`), `scripts/ops/updateReadme.mjs` (`npm run readme`), native `node:test` verification suite (`5/5` passing), and local preview server (`npm run preview`).

### Changed
- **Domain Standardization & Root Hosting:** Standardized site domain and references to `joycemeyer-fa.github.io` across all UI pages, footer, API metadata (`/api/v1/meta.json`, `/api/v1/openapi.json`), SQLite schema header, and documentation, with root `siteUrl` (`https://joycemeyer-fa.github.io`) and empty `basePath` in `config/site.json` and `.github/workflows/sync-and-deploy.yml`.
- **Responsive Header & Navigation Breakpoints:** Standardized header container width to `1400px`, equalized primary navigation link sizing, set tablet header switch to `1280px`, and raised inline desktop search breakpoint to `1500px`.
- **CI/CD Concurrency & Permissions:** Moved GitHub Actions concurrency to the job level and added `contents: write` in `.github/workflows/sync-and-deploy.yml` so the latest commit always builds, deploys, and persists `README.md` snapshot updates.

### Fixed
- **Mobile Modal & Cookie Banner Scrolling:** Fixed mobile modal and cookie banner scroll behavior using `dvh` viewport units and `touch-action: pan-y`.
- **Header Live-Search Dropdown Positioning:** Fixed desktop header `.live-search-dropdown` alignment so results stay anchored cleanly beneath the search bar.
- **Mobile & Safari Search Input Appearance:** Matched mobile and tablet search bar styling with desktop header search across Safari and Chrome.

### Updated
- **SQLite Migration & Linguist Config:** Updated `db/migrations/001_initial.sql` header comment for `joycemeyer-fa.github.io` and configured `.gitattributes` to mark `*.sql` migrations as detectable SQL in GitHub Linguist.
- **Deployment & Documentation (`.agent/` & `README.md`):** Documented GitHub `CONTENT_REPO_TOKEN` Fine-Grained PAT, `joycemeyer-fa` organization transfer, GitHub Pages (`Source: GitHub Actions`) setup, and updated `.agent/architecture/DESIGN_SYSTEM.md`, `.agent/ops/AUTOMATION.md`, and `.agent/TASKS.md`.

### Improved
- **Unified Custom Scrollbars:** Applied consistent custom thin scrollbars with rounded-corner track inset (`margin-block: 8px`, `scrollbar-gutter: stable`) and smooth touch scrolling (`touch-action: pan-y`) across `.live-search-dropdown`, `.mobile-drawer`, `.modal-body`, and `.cookie-banner`.

### Removed
- **Native Search Button Background:** Removed native browser button background artifacts on the mobile search submit button.

### Security
- **Zero-Tracking & Strict CSP Controls:** Enforced self-hosted fonts (`font-src 'self'`), XSS sanitization, parameterized SQLite queries, SHA-256 content deduplication, Bible publisher copyright gating (`NMV`, `PCB`, `TPV`), and Two-Click YouTube privacy wall (`youtube-nocookie.com` loaded only after consent).
