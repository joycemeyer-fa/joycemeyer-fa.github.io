# SEO & Performance Specification (`SEO_AND_PERFORMANCE.md`)

## 1. Persian SEO Architecture
- **Language & Direction:** `<html lang="fa" dir="rtl">` and `<meta property="og:locale" content="fa_IR">` on every page.
- **Search Snippet & Independent Framing:** Homepage `<meta name="description">` (`config/site.json`) is kept concise (~130–160 chars) with `"جویس مایر"` included, and the hero badge explicitly labels the site as an independent archive (`آرشیو مستقل جویس مایر فارسی`) rather than an official ministry website.
- **Canonical Static URLs:** Every devotional (`/devotionals/[slug]/`), post (`/posts/[slug]/`), video (`/videos/[slug]/`), category (`/categories/[slug]/`), and Bible book (`/bible/[usfm]/`) has a dedicated, crawlable static HTML page. Modals are progressive enhancements and never replace canonical URLs.
- **Structured Data (JSON-LD):**
  - `WebSite` with `SearchAction` on `/`
  - `Article` on devotional and post detail pages
  - `VideoObject` on video detail pages
- **Crawlability:** Automatically generated `dist/sitemap.xml` (900+ canonical URLs), `dist/robots.txt`, `dist/.nojekyll`, Google Search Console verification (`public/google9264623f3f192e0f.html`), root `/favicon.ico` (`48×48`) + `favicon-48x48.png`, and `noindex, follow` on `/s/<code>/` redirect pages, plus `noindex, nofollow` on `404.html`.

## 2. Core Web Vitals & Performance Budget
- **Zero Heavy Frameworks:** Pure static HTML + single compact stylesheet (`styles.css`) + lightweight deferred vanilla JS (`app.js`, and `search.js` only on `/search/`).
- **No Third-Party Blocking Requests:** No external font requests, no analytics scripts, and no YouTube iframes loaded on initial page paint.
- **Fast Static Search:** Pre-normalized `dist/data/search-index.json` is fetched lazily only when visiting `/search/`.
- **Build Speed:** Full sync (743 items) + static build (893 pages) completes in under 2 seconds on Node.js 22/24/26.
- **CLS Stability:** Explicit `width="1152" height="864"` on `joyce-meyer-editorial.jpg`, `html { scrollbar-gutter: stable; }`, matching native/custom `<select>` geometry (`line-height: 1.4; min-height: 44px`), and reserved `min-height` on `#search-summary` (`1.5rem`) and `#search-results` (`520px`).
