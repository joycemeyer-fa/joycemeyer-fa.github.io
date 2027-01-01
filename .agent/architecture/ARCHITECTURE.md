# Technical Architecture — `joycemeyer-fa.github.io`

## 1. Architecture Choice: Zero-Bloat Build-Time SQLite Static Site Generator

| Criterion | Build-Time SQLite + Static HTML on GitHub Pages (Selected) | Hybrid Static + External API Proxy |
| :--- | :--- | :--- |
| **Hosting Cost** | $0/month (GitHub Pages + Actions) | $0 free tier / usage-based |
| **Attack Surface** | Minimal (no runtime DB, no login, no server) | Medium (API keys, CORS, rate limits) |
| **Build Speed** | < 2 seconds for 740+ content items & 850+ static pages | Similar + proxy deployment |
| **Dependencies** | Zero runtime npm bloat (Node 22/24/26 native `node:sqlite`, `node:test`, ESM) | Additional framework & proxy tooling |
| **SEO & Core Web Vitals** | Pre-rendered static HTML, JSON-LD, sitemap, minimal JS | Same for pages; latency on live API calls |

### Why Native Node.js (`node:sqlite` + ESM) Without Heavy Frameworks
- **Node.js 22.5+ / 24 / 26** ships with built-in **`node:sqlite` (`DatabaseSync`)** including **FTS5** and **prepared statements** — avoiding native `node-gyp` compilation failures across Node versions.
- Zero external runtime dependencies eliminates supply-chain vulnerabilities and guarantees fast, deterministic GitHub Actions builds.
- Matches the lightweight static philosophy of `amirargani.github.io` and `amirargani/JoyceMeyer`.

---

## 2. Directory Structure (All English Filenames)

```text
joycemeyer-fa.github.io/
├── .agent/                      # English planning & technical docs
├── .github/workflows/           # sync-and-deploy.yml, ci.yml, auto-changelog.yml, cleanup-runs.yml, quarterly-languagetool.yml, verify-docs-examples.yml
├── config/
│   ├── site.json                # Site metadata, timezone, basePath, feature flags
│   ├── categories.json          # Unified 9-category Persian/English taxonomy + keyword rules
│   ├── bible-books.json         # 66 canonical books (USFM code, Persian name, chapters)
│   ├── bible-permissions.json   # Explicit license status per translation (NMV, PCB, TPV)
│   ├── autocorrect-words.json   # Whole-word Persian dictionary fixes
│   └── languagetool-ignore.json # Protected proper names & translations for LanguageTool
├── db/
│   ├── migrations/              # Versioned SQL migrations (001_initial.sql, 002_video_ai_summary.sql)
│   └── database.mjs             # SQLite connection, migration runner, FTS5 helpers
├── scripts/
│   ├── sync/
│   │   ├── persianNormalizer.mjs    # Arabic/Persian char, diacritic, ZWNJ, digit & auto-correction normalizer
│   │   ├── bibleParser.mjs          # Persian Bible reference extractor + Bible.com deep links
│   │   ├── categorizer.mjs          # Metadata-first + weighted rule-based Persian categorizer
│   │   ├── sourceAdapter.mjs        # Ingests amirargani/JoyceMeyer JSON archives safely
│   │   ├── farsiDevotionalsSync.mjs # Fetches & caches full devotional texts from tv.joycemeyer.org/farsi
│   │   ├── farsiResourcesSync.mjs   # Syncs audiobooks, e-books, audio & airing schedule
│   │   ├── dailySelector.mjs        # Deterministic 7-day daily highlight & verse engine
│   │   ├── languageToolChecker.mjs  # Safe LanguageTool check (opt-in / quarterly Docker)
│   │   └── runSync.mjs              # CLI entry point for sync + SQLite update
│   ├── build/
│   │   ├── templates.mjs            # Layout, Header, Footer, Cards, Modals, ShareBar, CookieBanner
│   │   ├── icons.mjs                # Inline SVG icon library & brand icons
│   │   ├── shortLinks.mjs           # Deterministic Base62 short links (/s/<code>/) & OG/Twitter redirect pages
│   │   ├── docsExamples.mjs         # 9 API scenarios × 14 programming languages for /docs/
│   │   ├── syntaxHighlight.mjs      # Build-time syntax highlighter for /docs/ code panels
│   │   └── buildSite.mjs            # Main static site generator -> dist/
│   └── ops/                         # updateReadme.mjs, updateChangelog.mjs, quarterlyLanguageToolAudit.mjs, verifyDocsExamplesReal.mjs
├── public/
│   ├── assets/css/styles.css        # Persian RTL design system (Light & Dark Mode)
│   ├── assets/js/filterKit.js       # Shared reusable Date Range & Book/Chapter Picker components (`JoyceMeyerFilterKit`)
│   ├── assets/js/app.js             # Theme, Cookie Consent, Two-Click YouTube, Modals, Daily switcher
│   ├── assets/js/search.js          # Client-side Persian search, filters, sort, pagination
│   └── assets/js/apiExplorer.js     # Interactive Live API Explorer (/api/)
├── tests/                           # Native node:test suite (pipeline.test.mjs, docsExamples.test.mjs, videoEnrichment.test.mjs)
├── mcp/                             # Standalone 9-tool MCP server (stdio, Vercel, Cloudflare Workers & Cloud PaaS)
├── data/                            # Generated build-time SQLite DB, cached resources & VOTD history
└── dist/                            # GitHub Pages deploy artifact (gitignored)
```

---

## 3. Persian RTL Design System

- **HTML Root:** `<html lang="fa" dir="rtl" data-theme="light">` with inline head script to prevent Flash of Wrong Theme (FOUC).
- **Typography:** **Vazirmatn** (100% locally self-hosted via `public/assets/fonts/Vazirmatn-Variable.woff2` with `<link rel="preload">` and `font-display: swap`, zero Google Fonts network requests) with clean system fallback (`'Vazirmatn', 'Tahoma', system-ui, sans-serif`).
- **Logical CSS Properties:** Exclusively `margin-inline-start`, `padding-inline-end`, `inset-inline`, `border-inline-start`, `text-align: start` for flawless RTL rendering.
- **Color Palette:** Calm, high-contrast WCAG 2.1 AA palette:
  - Light Mode: Warm Alabaster background (`#faf8f5`), crisp white cards (`#ffffff`), deep slate text (`#182230`), serene teal-indigo primary (`#1d5b79`), warm amber/gold accent (`#a66c1e`).
  - Dark Mode: Deep midnight slate (`#0f1722`), elevated surface (`#172233`), soft ivory text (`#eef2f6`), luminous teal primary (`#59b4d8`), warm gold accent (`#e5b25d`).
- **Bidi Isolation:** `<bdi dir="ltr">` around translation codes (`NMV`, `PCB`, `TPV`), URLs, and Latin identifiers.

---

## 4. Unified Modal System + SEO Detail Pages

Every devotional, post, and video has its own **static SEO URL** (`/devotionals/[slug]/`, `/posts/[slug]/`, `/videos/[slug]/`). In addition, clicking quick-view triggers opens a unified, accessible modal (`role="dialog"`, `aria-modal="true"`):
- **Video Modal:** Two-click YouTube player (`youtube-nocookie.com`), title, description, category badges, date, original YouTube source link, and link to full detail page. Closing immediately unmounts the `<iframe>` to stop playback.
- **Devotional / Post Modal:** Full text, date, category, clickable Bible references, source link, copyright notice, and link to detail page.
- **Bible Modal:** Reference header, translation selector (`NMV`, `PCB`, `TPV`), licensed text (only if `approved`), publisher, copyright notice, and direct `Bible.com` link.
- **Accessibility:** Focus trap, focus restoration on close, `Escape` key handler, backdrop click, background scroll lock, and `history.pushState` / `popstate` support.

---

## 5. Cookie Consent & Two-Click Privacy Wall

Adapted directly from `amirargani.github.io` and localized to Persian (RTL):
- **Categories:** `necessary` (always on), `functional` (theme + preferred Bible translation), `analytics` (off by default, no trackers loaded), `external_media` (YouTube embeds & external Bible embeds).
- **Controls:** Accept All (`پذیرش همه`), Reject Optional (`رد غیرضروری‌ها`), Customize (`تنظیمات اختصاصی`), Save (`ذخیره تنظیمات`), Footer reopen button, and dedicated `/cookies/` page.
- **Event Bus:** Dispatches `CustomEvent('cookieConsentChanged', { detail })` so all YouTube placeholders and functional preferences update live without reloading.

---

## 6. Categorization, Bible Parsing & Series Tagging

- **Weighted Categorizer (`scripts/sync/categorizer.mjs`):** Scores `title` (`+3`), `playlistTitle` (`+2`), and `description` (`+2`) or `body` (`+1`, no excerpt/body double-counting). Secondary tags use a capped threshold `Math.max(3, Math.min(6, topScore * 0.5))` for consistent multi-part series tagging.
- **Series Chips (`scripts/build/buildSite.mjs`):** Video detail pages display a clickable `badge-accent` playlist/series chip linking to `/search/?q=<playlistTitle>`, with `playlist_title` indexed in `search-index.json`.
- **Bible Reference Parser (`scripts/sync/bibleParser.mjs`):** Extracts both chapter:verse citations (including RTL-reversed ASCII citations) and chapter-only citations (e.g., `اول قرنتیان ۱۲`).
