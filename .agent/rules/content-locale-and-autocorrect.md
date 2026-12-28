---
description: Rules for joycemeyer-fa.github.io to enforce Persian source normalization and strict Persian autocorrect/ZWNJ rules.
---

# Persian Content Locale & Autocorrect Rules (`joycemeyer-fa.github.io`)

1. **Normalize All Farsi Content Sources**:
   - Run `autoCorrectPersianText()` (`scripts/sync/persianNormalizer.mjs`) across all ingested `posts`, `devotionals`, `videos`, and `farsi_resources.json` (`scripts/sync/farsiResourcesSync.mjs`).

2. **Persian Autocorrect & Typography Safeguards**:
   - Normalize Arabic characters (`ي` → `ی`, `ك` → `ک`, `أزاد` → `آزاد`).
   - Maintain ZWNJ rules: `می‌`/`نمی‌` + verb stems sorted longest-first (with or without space, e.g. `می‌دهد`, `می‌گوید`, `می‌بخشد`, `می‌کشد`, `می‌آورد`, `می‌آموزد`, `می‌افتد`, `می‌رود`, `می‌دهم`, `می‌دانستید`, `می‌گزیند`), participle `ه` + `ام/ای/ایم/اید/اند` (e.g. `یافته‌ایم`, `آموخته‌ایم`), `خویشتن‌داری است`, safe `ها`/`های`/`هایی` plurals (`درس‌هایی`, `آزمایش‌ها`, `راه‌های`), superlatives `ترین` (`بزرگ‌ترین`, `بیش‌ترین`, `مهم‌ترین`, `سخت‌ترین`), and `نه‌گانه`.
   - Maintain spacing rules (`سلسله تعالیم`, `کتاب مقدس`, `خوشا به حال`, `به وجود`, `امیدوارکننده`, `بی انداز*`, space after `)`) and verified reversed Bible reference fixes (`رومیان ۵:۲`, `رومیان ۱۰:۱۱`, `لوقا ۲:۵۲`).

3. **Verification Before Merging**:
   - After modifying `persianNormalizer.mjs` or `farsiResourcesSync.mjs`, run `npm run sync`, `npm run build`, and `npm test`, and grep `dist/*.html` to confirm zero residual typos.
