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
   - `isAcceptableVotdDate(pageDateIso, todayIso)` in `scripts/sync/dailySelector.mjs` must require `Boolean(pageDateIso) && pageDateIso >= todayIso`.
   - In `scripts/build/buildSite.mjs`, `#daily-verse-card` `data-date` must use the actual `todayVerse.date` (or `""` when unavailable).
   - `syncDailyCardsForTimezone()` in `public/assets/js/app.js` must fetch `daily-verses.json` with `{ cache: 'no-store' }`, never display yesterday's verse on date mismatch, and refresh via `initDailyAutoRefresh()` (`visibilitychange` + 60s interval).

3. **Desktop-Only CSS Tooltips & RTL Edge Alignment**:
   - Keep `[data-tooltip]` rules scoped to `@media (hover: hover) and (pointer: fine) and (min-width: 1025px)`.
   - End-aligned controls inside `overflow: hidden` popovers, modals, code blocks, and header actions (`.drp-close-btn`, `.code-copy-btn`, `#site-modal-close`, `.header-actions [data-tooltip]`) must align inward via `inset-inline-end: 0; left: auto; right: auto;` so RTL/LTR tooltips are never clipped.
