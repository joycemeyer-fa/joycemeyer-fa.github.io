---
description: Rules for joycemeyer-fa.github.io enforcing default Bible translation (PCB), global translation sync, strict Verse of the Day date/cache integrity, and unclipped RTL CSS tooltips.
---

# Bible Translation, Daily Verse & Tooltip Standards (`joycemeyer-fa.github.io`)

1. **Default Bible Translation (`PCB`) & Global Synchronization**:
   - The default Persian Bible translation is **`PCB`** (`کتاب مقدس، ترجمۀ معاصر`, `youversionVersionId: "1619"`), configured with `"isDefault": true` in `config/bible-permissions.json` and `DEFAULT_TRANSLATION_CODE = 'PCB'` in `public/assets/js/app.js`.
   - `initTranslationSelectors()` must initialize with `{ persist: false }` so `localStorage` is only written on explicit user selection.
   - `setSelectedTranslationCode()` and `updateDynamicBibleLinks()` must keep `/bible/`, the Bible modal (`[data-open-bible-modal]`), book popovers, `.bible-ref-chip` tags, `#daily-verse-card`, `search.js` (`bibleTranslationChanged`), and open tabs (`storage` event) synchronized.

2. **Bible Verse of the Day (No Random or Yesterday Fallback)**:
   - Never fall back to random verse pools or yesterday's verse (`dailyVerses[dailyVerses.length - 1]`).
   - `extractPrimaryVotdUsfmFromHtml(html)` must always parse the **first** `/bible/<id>/<USFM>` hero link on Bible.com (combining chapter-only hrefs like `ISA.43` with the `<title>` verse range `43:18-19`) and never skip it to match a secondary/past verse card further down the page.
   - `isAcceptableVotdDate(pageDateIso, todayIso)` in `scripts/sync/dailySelector.mjs` must require `Boolean(pageDateIso) && pageDateIso >= todayIso`.
   - In `scripts/build/buildSite.mjs`, `#daily-verse-card` `data-date` must use the actual `todayVerse.date` (or `""` when unavailable).
   - `syncDailyCardsForTimezone()` in `public/assets/js/app.js` must fetch `daily-verses.json` with `{ cache: 'no-store' }`, never display yesterday's verse on date mismatch, and refresh via `initDailyAutoRefresh()` (`visibilitychange` + 60s interval).

3. **Desktop-Only Centered CSS Tooltips (LTR & RTL)**:
   - Keep `[data-tooltip]` rules scoped to `@media (hover: hover) and (pointer: fine) and (min-width: 1025px)`.
   - All `[data-tooltip]::after` tooltips must remain horizontally centered on their trigger element (`left: 50%; transform: translateX(-50%)`).
   - Popover containers (`.drp-popover`, `.book-popover`) must use `overflow: visible;` (with inner corner radii on `.drp-sidebar` / `.book-popover-head`) so centered tooltips on edge buttons such as `.drp-close-btn` are never clipped.
