---
description: Rules for joycemeyer-fa.github.io enforcing default Bible translation (PCB), global translation sync, strict Verse of the Day date/cache integrity, and unclipped RTL CSS tooltips.
---

# Bible Translation, Daily Verse & Tooltip Standards (`joycemeyer-fa.github.io`)

1. **Default Bible Translation (`PCB`) & Global Synchronization**:
   - The default Persian Bible translation is **`PCB`** (`کتاب مقدس، ترجمۀ معاصر`, `youversionVersionId: "1619"`), configured with `"isDefault": true` in `config/bible-permissions.json` and `DEFAULT_TRANSLATION_CODE = 'PCB'` in `public/assets/js/app.js`.
   - `initTranslationSelectors()` must initialize with `{ persist: false }` so `localStorage` is only written on explicit user selection.
   - `setSelectedTranslationCode()` and `updateDynamicBibleLinks()` must keep `/bible/`, the Bible modal (`[data-open-bible-modal]`), book popovers, `.bible-ref-chip` tags, `#daily-verse-card`, `search.js` (`bibleTranslationChanged`), and open tabs (`storage` event) synchronized.

2. **Bible Verse of the Day (No Random, Stale, or Secondary-Card Fallback)**:
   - Never fall back to random verse pools or yesterday's verse (`dailyVerses[dailyVerses.length - 1]`).
   - `extractPrimaryVotdUsfmFromHtml(html)` in `scripts/sync/dailySelector.mjs` must **always** parse the **first** `/bible/<id>/<USFM>` hero link on Bible.com. When the hero link is chapter-only (e.g., `/bible/111/ISA.43.NIV` or `/bible/111/2CO.4`), combine it with the chapter-matching verse range from `<title>`, the immediate hero card text, or a verse link for the **same** `bookCode` and `chapter` (e.g., `/bible/111/2CO.4.16` → `2CO.4.16`) — **never** skip a chapter-only hero link to match a later/past verse card from another book (such as `ROM.12.2`). If no `/bible/` link yields a verse, fall back to link-independent HTML hero scraping via `parseHeroReferenceToUsfm(html)` (`<p style="--reference-length: ...">` / `<time>...</time></div><p>...</p>`).
   - `extractVotdDateFromHtml(html)` prioritizes `<time datetime="YYYY-MM-DD">` before English/German month-name parsing, and `isAcceptableVotdDate(pageDateIso, todayIso)` requires an explicitly parsed date (`Boolean(pageDateIso) && pageDateIso >= todayIso`); never store undated or past-date pages under `todayIso`.
   - In `scripts/build/buildSite.mjs`, `#daily-verse-card` `data-date` must use the actual `todayVerse.date` (or `""` when unavailable).
   - `syncDailyCardsForTimezone()` in `public/assets/js/app.js` must fetch `daily-verses.json` with `{ cache: 'no-store' }`, never display yesterday's verse on date mismatch, and refresh via `initDailyAutoRefresh()` (`visibilitychange` + 60s interval).
   - Whenever modifying `dailySelector.mjs`, `buildSite.mjs`, or `votd_history.json`, keep regression tests in `tests/pipeline.test.mjs` for `extractPrimaryVotdUsfmFromHtml`, `isAcceptableVotdDate`, and `data-date=""`, and verify `votd_history.json`, SQLite (`runSync.mjs`), and `dist/data/daily-verses.json` match Bible.com's official verse for today.

3. **Desktop-Only Centered CSS Tooltips (LTR & RTL)**:
   - Keep `[data-tooltip]` rules scoped to `@media (hover: hover) and (pointer: fine) and (min-width: 1025px)`.
   - All `[data-tooltip]::after` tooltips must remain horizontally centered on their trigger element (`left: 50%; transform: translateX(-50%)`).
   - Popover containers (`.drp-popover`, `.book-popover`) must use `overflow: visible;` (with inner corner radii on `.drp-sidebar` / `.book-popover-head`) so centered tooltips on edge buttons such as `.drp-close-btn` are never clipped.
