# Automation, Sync Pipeline & GitHub Actions

## 1. Upstream Content Synchronization (`amirargani/JoyceMeyer`)

The sync script (`scripts/sync/runSync.mjs`) reads directly from a checked-out copy of `amirargani/JoyceMeyer` (configurable via `CONTENT_SOURCE_DIR` env var; defaults to `../JoyceMeyer` locally or `.content-source` in GitHub Actions):

1. **Ingest `data/posts_archive.json`:**
   - Entries with `type === 'Andacht'` or a verified `devotionalUrl` (`devotionalStatus === 'ok'`) are imported as `content_type = 'devotional'`; pure community posts without devotional URLs are imported as `content_type = 'post'`.
   - Computes SHA-256 `source_hash` per entry for idempotent incremental updates.
   - Extracts Persian Bible references automatically from `contentText` via `bibleParser.mjs`.
   - Applies automatic categorization via `categorizer.mjs`.
2. **Ingest `data/videos_archive.json` & `data/playlists_archive.json`:**
   - Imports regular videos (`content_type = 'video'`) and Shorts (`content_type = 'short'`).
   - Deduplicates by `youtube_video_id`, maps season/playlist metadata, extracts Persian Bible references from `shortDescription`, and assigns categories.
3. **Fail-Safe Soft Deletion:**
   - Only when the upstream source directory is valid and non-empty are removed entries marked `status = 'archived'`.
   - If the upstream repository is unreachable or malformed, the sync exits with a non-zero code **before** deployment so existing live pages remain untouched.
4. **Audit Logging:**
   - Every run writes metrics (`items_added`, `items_updated`, `items_archived`, `warnings_count`, `status`) into `sync_history`.

---

## 2. Automatic Categorization (`scripts/sync/categorizer.mjs`)

Uses a single unified 9-category Persian taxonomy aligned with `amirargani/JoyceMeyer`:
1. `faith-trust` — ایمان و توکل (Faith & Trust)
2. `prayer-bible-spirit` — دعا، کلام و روح‌القدس (Prayer, Bible & Holy Spirit)
3. `forgiveness-healing` — بخشش، شفا و احساسات (Forgiveness, Healing & Emotions)
4. `peace-anxiety` — آرامش، ترس و استرس (Peace, Anxiety & Stress)
5. `identity-character` — هویت، ارزشمندی و شخصیت (Identity, Self-Worth & Character)
6. `relationships-family` — روابط، ازدواج و خانواده (Relationships, Marriage & Family)
7. `mind-words-attitude` — ذهن، کلام و نگرش (Mind, Words & Attitude)
8. `spiritual-warfare` — نبرد روحانی و آزمایش‌ها (Spiritual Warfare & Trials)
9. `daily-life-joy` — زندگی روزمره، شادی و هدف (Daily Life, Joy & Purpose)

**Classification Priority:**
1. Explicit metadata categories (normalized against `config/categories.json`).
2. Weighted rule-based Persian keyword matching (Title weight: `3`, Description/Tags weight: `2`, Body/Bible book weight: `1`) supporting multiple categories per item.
3. Fallback to `daily-life-joy` with a logged warning if no rule crosses the confidence threshold.

---

## 3. Daily Inspiration & Bible Verse of the Day Algorithm

Both features run independently (`daily_highlights` and `daily_bible_verses`) using a **7-day rolling pre-generation** strategy to eliminate GitHub Actions cron jitter:

1. Configured timezone (`Europe/Berlin` in `config/site.json` for build/sync; `Asia/Tehran` in client/MCP search date presets).
2. For each date in `[today - 1, today, ..., today + 5]`:
   - If already recorded in SQLite, keep the existing selection (guaranteeing all visitors see the same item all day).
   - Otherwise, select from eligible pool $P$ (`status = 'published'`, copyright approved/valid).
   - Exclude the most recent $K = \min(\lfloor |P| / 2 \rfloor, 30)$ items to avoid back-to-back repeats (safely handles small pools of 1–3 items).
   - Pick index deterministically via `SHA256(dateIso + ":" + salt) mod |C|`.
3. Export `dist/data/daily-highlights.json`, `dist/data/daily-verses.json`, and `dist/api/v1/daily.json`, render today's item directly into static HTML for SEO (excluding future-dated devotionals where `published_at > todayIso` from Featured Devotional), and let `public/assets/js/app.js` fetch daily JSON with `{ cache: 'no-store' }` at `00:00` in the configured timezone. Also snaps `#reading-progress` to `100%` at the bottom across all viewports.

---

## 4. GitHub Actions Workflows

- **`.github/workflows/sync-and-deploy.yml`**:
  - Triggers: `schedule` (`10 0,1,4,5,6,7,12,18,20,23 * * *` — across Tehran/Berlin/UTC midnight & morning rollover plus `12:10` and `18:10 UTC`, staggered before DE/EN), `repository_dispatch` (`content-updated`), `workflow_dispatch`, and `push` to `main`.
  - Steps: Checkout site repo → Checkout `amirargani/JoyceMeyer` (using `CONTENT_REPO_TOKEN` secret with retry) → Optional checkout of `amirargani/JoyceMeyerAPI` into `.enrichment-source` (`continue-on-error: true`, `ENRICHMENT_SOURCE_DIR` for `video_metadata.ai_summary` and `content_bible_references`) → `npm run sync` (including `syncBibleComVerseOfTheDay()` with 5-tier direct HTML / `r.jina.ai` full-HTML (`25s`) / Markdown / `bible.com/de` (`parseGermanMonthDate`) / cross-repo peer `votd_history.json` fallback from DE/EN, `?cb=` + `X-No-Cache: true`, `parseEnglishMonthDate()` & `isAcceptableVotdDate()` stale-date rejection, persistence in `data/archive/votd_history.json`, and `updateDailyBibleVerses()` syncing only verified entries from `votd_history.json` without future pre-calculation so at `00:00` before sync the site keeps yesterday's latest verse until live sync completes) → `npm run build` (including responsive `.error-404-*` layout) → `npm test` → `npm run readme` (stages `data/farsi_resources.json` + `data/farsi_devotionals_cache.json` + `data/archive/votd_history.json` + `data/archive/daily_highlights_history.json` + `README.md` and uses `git pull --rebase --autostash origin main` on scheduled/dispatch runs) → Upload & deploy to GitHub Pages (`actions/upload-pages-artifact` + `actions/deploy-pages`).
- **Quarterly LanguageTool Audit (`.github/workflows/quarterly-languagetool.yml`):** Runs every 3 months (`30 4 1 */3 *`) and via `workflow_dispatch`, starting a self-hosted [LanguageTool](https://github.com/languagetool-org/languagetool) (`erikvl87/languagetool@sha256:4010609d184061db012accb65526349cddc7c15166c150b8b6bf69e465ffd731`) Docker container on `127.0.0.1:8010/v2/check` to audit the last 95 days (`scripts/ops/quarterlyLanguageToolAudit.mjs`) and persist `data/archive/languagetool_cache.json` (`[skip ci]`).
- **LanguageTool New-Content Check (`scripts/sync/languageToolChecker.mjs`):** **Manual opt-in only** (`ENABLE_LANGUATOOL_CHECK=1` for public `api.languagetool.org/v2/check`; disabled in scheduled cron), or `LANGUATOOL_API_URL=http://127.0.0.1:8010/v2/check` in the quarterly Docker audit (`quarterlyLanguageToolAudit.mjs`, which logs `appliedFixes` and `properNameCandidates`), with SHA-256 caching, `config/languagetool-ignore.json`, and automatic 66-Bible-book protection from `bibleParser.mjs`.
  - Job-level concurrency: `build-and-verify` (`cancel-in-progress: false`) and `deploy` (`cancel-in-progress: false`).
  - Permissions: `contents: write`, `pages: write`, `id-token: write`.
- **`.github/workflows/auto-changelog.yml`**:
  - Automatically runs `npm run changelog` on `main` pushes and commits `CHANGELOG.md` and `mcp/CHANGELOG.md` (`[skip ci]`).
- **`.github/workflows/ci.yml`**:
  - Runs on pull requests: executes `npm run db:migrate && npm test && npm run build` (plus MCP `npm test`) so the SQLite schema is initialized before the static build check.
- **`.github/workflows/verify-docs-examples.yml`** (`runs-on: ubuntu-24.04` for `swift-actions/setup-swift@v2`):
  - Runs on changes to `scripts/build/docsExamples.mjs` / `scripts/ops/verifyDocsExamplesReal.mjs` (and `workflow_dispatch`) and executes `scripts/ops/verifyDocsExamplesReal.mjs --strict` against `dist/` across 13 real language runtimes (`curl`/`jq`, JS, TS, Python, Swift, Ruby, PHP, Go, Dart, Java, C#, Kotlin, Rust).
- **`.github/workflows/cleanup-runs.yml`**:
  - Runs daily (`10 3 * * *`) and via `workflow_dispatch`; deletes completed workflow runs older than 7 days while keeping at least 5 recent runs per workflow (`actions: write`).
- **Supply-Chain Hardening:** All GitHub Actions `uses:` references in `.github/workflows/*.yml` are pinned to verified 40-character commit SHAs and kept up to date monthly via `.github/dependabot.yml` (`github-actions`).
