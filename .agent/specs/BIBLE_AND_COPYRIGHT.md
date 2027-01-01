# Bible Integration, YouVersion API & Copyright Governance

## 1. Supported Persian Bible Translations

| Code | Persian Name | English Name | Publisher / Rights Holder | Bible.com Version ID | Default License Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **NMV** | هزارۀ نو | New Millennium Version | Elam Ministries | `118` | `permission_required` |
| **PCB** | کتاب مقدس، ترجمۀ معاصر | Biblica® Open Persian Contemporary Bible | Biblica, Inc. | `1619` | `under_review` (CC BY-SA 4.0) |
| **TPV** | مژده برای عصر جدید | Today's Persian Version | United Bible Societies (UBS) | `181` | `permission_required` |

### Strict Copyright Enforcement Rules
1. **No Unlicensed Text Storage or Display:** Full verse text is **never** stored in SQLite, indexed in search, or rendered in HTML unless `bible_permissions.status === 'approved'` AND the corresponding boolean flags (`allow_full_text_display`, `allow_sqlite_storage`, `allow_search_indexing`) are explicitly enabled.
2. **Safe Reference-Only Fallback:** Whenever a translation is not `approved`, the UI displays:
   - The Persian Bible reference (e.g., `یوحنا ۳:۱۶` / `رومیان ۸:۲۸`)
   - Translation name, publisher, and official copyright attribution
   - Direct deep link to `https://www.bible.com/fa/bible/{versionId}/{USFM_BOOK}.{CHAPTER}.{VERSE}`
   - Related devotionals/videos referencing the same passage
3. **Default Translation Selection:** `PCB` is pre-selected in the Translation Selector card UI as the default Persian translation for Bible.com links (synchronized globally across `/bible/`, Bible Modal, book popovers, tags, and Verse of the Day); user preference is persisted in `localStorage` under the `functional` cookie category.

---

## 2. Official Copyright Notices

- **NMV (Elam Ministries):**  
  `Scripture quotations are from The New Millennium Version, copyright © 2014 by Elam Ministries. Used by permission. All rights reserved.`  
  Permission contact: `contact@elam.com` / Bible Rights, Elam Ministries.
- **PCB (Biblica, Inc.):**  
  `کتاب مقدس، ترجمۀ معاصر رایگان Biblica®. © ۱۹۹۵، ۲۰۰۵، ۲۰۱۸، ۲۰۲۲ توسط Biblica, Inc.`  
  `Biblica® Open Persian Contemporary Bible™ — CC BY-SA 4.0 (Biblica® trademark remains protected).`
- **TPV (United Bible Societies):**  
  `Copyright © 2007 United Bible Societies, All Rights Reserved. حق چاپ و نشر منحصراً متعلق به انجمن‌های متحد کتاب مقدس است.`

---

## 3. YouVersion Platform API Evaluation

- **Official Platform:** `https://platform.youversion.com/terms` offers REST endpoints (`/v1/bibles`, `/v1/passages`) and official JS SDK (`@youversion/platform-core`).
- **Requirements:** App registration, `X-YVP-App-Key` header, per-translation digital publishing agreements, strict adherence to HTTP `Cache-Control` headers, rate-limit backoff (`429`), and **strict prohibition of bulk scraping or permanent local database storage**.
- **GitHub Pages Constraint:** An `X-YVP-App-Key` secret must never be embedded in public static frontend JS.
- **Recommended Path:**
  - **Phase 1 (Current):** Pure static GitHub Pages using verified Bible.com deep links, automatic Persian reference extraction, Bible Modal, and 66-book Bible browser linked to devotionals.
  - **Optional Future Upgrade:** If live passage rendering for `NMV`/`TPV` is later approved by YouVersion & publishers, deploy a thin stateless Cloudflare Worker proxy holding `X-YVP-App-Key` with strict CORS & `Cache-Control` caching while keeping the website 100% static on GitHub Pages.

---

## 4. Joyce Meyer Content & Website Copyright Policy

- **Independence Disclaimer:** This website is an **independent, non-commercial Persian information and archive project** and is **not** officially affiliated with or endorsed by Joyce Meyer Ministries.
- **Content Attribution:** Every devotional, community post, and video links clearly to its original source (`tv.joycemeyer.org/farsi` or official YouTube channel `@JoyceMeyerMinistriesFars-gg3gu`).
- **YouTube Policy:** Videos are never downloaded or re-hosted; only the official privacy-enhanced YouTube player (`youtube-nocookie.com`) is used behind a two-click consent gate.
- **Four-Part Footer Attribution (Persian):** Clearly separates rights for (1) Website code & design, (2) Joyce Meyer Ministries original content, (3) Bible translations (`NMV`, `PCB`, `TPV`), and (4) YouTube videos.
