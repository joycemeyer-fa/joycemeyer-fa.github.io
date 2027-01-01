# Testing & Quality Assurance (`TESTING.md`)

## 1. Test Runner
Uses Node.js's built-in test runner (`node --test tests/*.test.mjs`) with zero external test framework dependencies.

## 2. Automated Test Coverage (`tests/pipeline.test.mjs`)
1. **Persian Normalizer & Auto-Correction Unit Tests:** Arabic/Persian `ي`/`ی`, `ك`/`ک`, diacritics, ZWNJ (`می‌شود` → `می شود` + `میشود`), ASCII/Persian digit conversion, and `autoCorrectPersianText` (`به‌روز` while preserving `بهروز`/`روزبه‌روز`, shifted spaces like `م یدانیم` → `میدانیم`, `عیسای مسیح` → `عیسی مسیح`, `به واسطهٔ` → `به واسطه`, `اعتماد به نفس`, `خودباوری`).
2. **Bible Reference Parser Unit Tests:** Standard & RTL-reversed Persian Bible citations (`انجیل یوحنا 18:3`, `فیلیپیان 6:4`, `متی ۱۶ : ۲۶`, `افسسیان 4: 26 و 27`, `اول قرنتیان ۱۲:۱-۱۱`) and Bible.com URL generation.
3. **Auto-Categorizer Unit Tests:** Explicit metadata priority, weighted Persian keyword scoring, fallback detection.
4. **Security & XSS Sanitization Tests:** Ensures `<script>` and `<img onerror=...>` payloads are escaped in generated HTML.
5. **End-to-End Pipeline Integration Tests:**
   - Idempotent SQLite sync & deduplication
   - SQLite FTS5 Persian search query verification
   - License gate verification (`licensed_text_fa IS NULL` for unapproved translations)
   - 7-day rolling Daily Highlight & Verse of the Day generation
   - Fail-safe abort when upstream source directory is missing
   - Static build verification (`lang="fa" dir="rtl"`, `404.html`, `sitemap.xml`, `robots.txt`, `.nojekyll`, JSON bundles, zero `/admin` routes, zero unconsented `youtube.com/embed` iframes)
6. **14-Language Docs & MCP Verification (`tests/docsExamples.test.mjs`, `scripts/ops/verifyDocsExamplesReal.mjs`, `mcp/tests/tools.test.mjs`):**
   - Validates all 9 API scenarios × 14 programming languages (126 panels, plus `npm run test:docs-real` executing real runtimes locally (`curl`/`jq`, JS, TS, Python, Swift, C#/.NET, Ruby) and 13 runtimes with `--strict` in `.github/workflows/verify-docs-examples.yml`), `buildMultiEndpointCurlExamples`, `renderMultiLangExplorer`, `002_video_ai_summary.sql` / `loadVideoEnrichmentMap('fa')`, multi-verse & `فصل/آیه` `bibleParser.mjs`, ASCII-to-Persian Bible citation autocorrect, `daily_highlights_history.json` pinning, `autocorrect-words.json`, and `languageToolChecker.mjs`, and default `PCB` translation + strict VOTD non-fallback checks (`22/22` site tests passing).
   - Validates all 9 MCP tool registrations, local JSON reads, Vercel/HTTP handler, and Cloudflare Worker `initialize` flow (`npm --prefix mcp test`: `4/4` passing).

## 3. Local Manual & Browser Testing Checklist
Before pushing to GitHub Pages, run `npm run preview` and verify:
- [ ] Landing Page (`/`) renders RTL, Light, Dark & Reading Mode toggle works without FOUC
- [ ] Daily Inspiration & Verse of the Day (`آیه روز`) display cleanly
- [ ] Devotional, Video, and Bible Modals open, trap focus, close on `Escape`, and stop YouTube playback
- [ ] Cookie Banner appears on first visit, saves preferences, and Two-Click YouTube wall blocks iframes until consent
- [ ] `/search/` filters by type, category, sort order, and Persian variants (`ي`/`ی`, `ك`/`ک`)
- [ ] `/bible/` Translation Selector (`NMV`, `PCB`, `TPV`) persists selection and updates Bible.com links
- [ ] Mobile viewport (`375px`) has zero horizontal overflow and RTL drawer opens smoothly
