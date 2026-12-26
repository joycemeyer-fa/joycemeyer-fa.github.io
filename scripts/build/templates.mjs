import { escapeHtml } from '../sync/sourceAdapter.mjs';
import { toPersianDigits, formatDualDate } from '../sync/persianNormalizer.mjs';
import { renderIcon } from './icons.mjs';

const NAV_ITEMS = [
  { href: '/', label: 'خانه', key: 'home', icon: 'home' },
  { href: '/devotionals/', label: 'تأملات روزانه', key: 'devotionals', icon: 'devotional' },
  { href: '/videos/', label: 'ویدیوها', key: 'videos', icon: 'video' },
  { href: '/posts/', label: 'مطالب', key: 'posts', icon: 'post' },
  { href: '/bible/', label: 'کتاب مقدس', key: 'bible', icon: 'bible' },
  { href: '/resources/', label: 'منابع فارسی', key: 'resources', icon: 'folder' },
  { href: '/categories/', label: 'موضوعات', key: 'categories', icon: 'categories' },
  { href: '/about-joyce-meyer/', label: 'درباره جویس مایر', key: 'about-jm', icon: 'user' },
];

/**
 * Renders both Persian Jalali date and original Gregorian date cleanly.
 * @param {string} isoDate
 * @returns {string}
 */
export function renderDualDate(isoDate) {
  const { jalali, original } = formatDualDate(isoDate);
  return `<span class="dual-date">${renderIcon('calendar', 14)} <span>${escapeHtml(jalali)}</span> <bdi dir="ltr" class="date-original">${escapeHtml(original)}</bdi></span>`;
}

export const CONTENT_TYPE_LABELS = {
  devotional: 'تأمل روزانه',
  post: 'مطلب',
  article: 'مقاله',
  video: 'ویدیو',
  short: 'ویدیو کوتاه',
  impulse: 'پیام کوتاه',
};

/**
 * Prefixes an internal site path with the configured GitHub Pages basePath.
 * @param {string} basePath
 * @param {string} route
 * @returns {string}
 */
export function withBase(basePath, route) {
  const cleanBase = basePath ? `/${basePath.replace(/^\/+|\/+$/g, '')}` : '';
  const cleanRoute = route.startsWith('/') ? route : `/${route}`;
  return `${cleanBase}${cleanRoute}`;
}

/**
 * Returns the canonical public detail URL for any content row.
 * @param {string} basePath
 * @param {{ content_type: string, slug: string }} item
 * @returns {string}
 */
export function contentUrl(basePath, item) {
  if (item.content_type === 'devotional') return withBase(basePath, `/devotionals/${item.slug}/`);
  if (item.content_type === 'video' || item.content_type === 'short') {
    return withBase(basePath, `/videos/${item.slug}/`);
  }
  return withBase(basePath, `/posts/${item.slug}/`);
}

/**
 * Renders the full HTML5 RTL Persian document layout.
 */
export function renderLayout({
  siteConfig,
  title,
  description,
  canonicalPath,
  activeNav = '',
  jsonLd = null,
  extraScripts = [],
  ogImage = '',
  ogType = 'website',
  robots = '',
  bodyHtml,
}) {
  const basePath = siteConfig.basePath || '';
  const fullTitle = title ? `${title} | ${siteConfig.siteNameFa}` : siteConfig.siteNameFa;
  const metaDesc = description || siteConfig.siteDescriptionFa;
  const siteRoot = siteConfig.siteUrl.replace(/\/+$/, '');
  const canonicalUrl = `${siteRoot}${canonicalPath}`;
  const previewImage = ogImage || `${siteRoot}${withBase(basePath, '/assets/images/joyce-meyer-editorial.jpg')}`;

  const navLinksHtml = NAV_ITEMS.map(
    (item) =>
      `<a href="${withBase(basePath, item.href)}" ${
        activeNav === item.key ? 'aria-current="page"' : ''
      }>${renderIcon(item.icon, 16)} <span>${escapeHtml(item.label)}</span></a>`
  ).join('\n');

  const jsonLdScript = jsonLd
    ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>`
    : '';

  const scriptsHtml = [
    `<script src="${withBase(basePath, '/assets/js/app.js?v=20261225-mob1')}" defer></script>`,
    ...extraScripts.map((src) => `<script src="${withBase(basePath, src.includes('?') ? src : `${src}?v=20261225-api2`)}" defer></script>`),
  ].join('\n  ');

  return `<!DOCTYPE html>
<html lang="fa" dir="rtl" data-theme="light" data-base-path="${escapeHtml(basePath)}" data-timezone="${escapeHtml(siteConfig.timezone)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(fullTitle)}</title>
  <meta name="description" content="${escapeHtml(metaDesc)}">${robots ? `\n  <meta name="robots" content="${escapeHtml(robots)}">` : ''}
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
  <meta property="og:locale" content="fa_IR">
  <meta property="og:type" content="${escapeHtml(ogType)}">
  <meta property="og:title" content="${escapeHtml(fullTitle)}">
  <meta property="og:description" content="${escapeHtml(metaDesc)}">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta property="og:site_name" content="${escapeHtml(siteConfig.siteNameFa)}">
  <meta property="og:image" content="${escapeHtml(previewImage)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(fullTitle)}">
  <meta name="twitter:description" content="${escapeHtml(metaDesc)}">
  <meta name="twitter:image" content="${escapeHtml(previewImage)}">
  <link rel="icon" href="${withBase(basePath, '/favicon.ico')}" sizes="48x48">
  <link rel="icon" type="image/png" sizes="48x48" href="${withBase(basePath, '/assets/images/favicon-48x48.png')}">
  <link rel="icon" type="image/png" sizes="32x32" href="${withBase(basePath, '/assets/images/favicon-32x32.png')}">
  <link rel="icon" type="image/png" sizes="64x64" href="${withBase(basePath, '/assets/images/favicon-64x64.png')}">
  <link rel="apple-touch-icon" sizes="180x180" href="${withBase(basePath, '/assets/images/apple-touch-icon.png')}">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; frame-src https://www.youtube-nocookie.com; connect-src 'self'; base-uri 'self'; form-action 'self';">
  <link rel="preload" href="${withBase(basePath, '/assets/fonts/Vazirmatn-Variable.woff2')}" as="font" type="font/woff2" crossorigin>
  <script>
    (function () {
      try {
        var saved = localStorage.getItem('jmfa_theme_v1');
        var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.documentElement.dataset.theme = saved || (prefersDark ? 'dark' : 'light');
      } catch (e) {}
    })();
  </script>
  <link rel="stylesheet" href="${withBase(basePath, '/assets/css/styles.css?v=20261226-res1')}">
  ${jsonLdScript}
</head>
<body>
  <div id="reading-progress" class="reading-progress" aria-hidden="true"></div>
  <a class="skip-link" href="#main-content">پرش به محتوای اصلی</a>

  <header class="site-header">
    <div class="container header-inner">
      <a class="brand-link" href="${withBase(basePath, '/')}">
        <img class="brand-avatar" src="${withBase(basePath, '/assets/images/favicon-64x64.png')}" alt="${escapeHtml(siteConfig.siteNameFa)}" width="36" height="36">
        <span>${escapeHtml(siteConfig.siteNameFa)}</span>
      </a>

      <nav class="primary-nav" aria-label="منوی اصلی">
        ${navLinksHtml}
      </nav>

      <div class="header-actions">
        <form class="header-search-form" action="${withBase(basePath, '/search/')}" method="get" role="search">
          <label class="sr-only" for="header-search-input">جستجو در وب‌سایت</label>
          <input id="header-search-input" type="search" name="q" placeholder="جستجو..." autocomplete="off" data-live-search-input>
          <button type="submit" aria-label="جستجو">${renderIcon('search', 16)}</button>
          <div class="live-search-dropdown" data-live-search-dropdown role="listbox" hidden></div>
        </form>

        <a class="icon-btn" href="${withBase(basePath, '/search/')}" aria-label="صفحه جستجو">${renderIcon('search', 18)}</a>
        <button id="theme-toggle-btn" type="button" class="icon-btn" aria-label="تغییر حالت روشنایی">${renderIcon('moon', 18)}</button>
        <button id="mobile-menu-open" type="button" class="icon-btn mobile-menu-btn" aria-label="باز کردن منو" aria-expanded="false" aria-controls="mobile-drawer">${renderIcon('menu', 18)}</button>
      </div>
    </div>
  </header>

  <div id="mobile-drawer-backdrop" class="mobile-drawer-backdrop" aria-hidden="true"></div>
  <aside id="mobile-drawer" class="mobile-drawer" aria-label="منوی موبایل" aria-hidden="true">
    <div style="display:flex;align-items:center;justify-content:space-between;">
      <strong>${escapeHtml(siteConfig.siteNameFa)}</strong>
      <button id="mobile-menu-close" type="button" class="icon-btn" aria-label="بستن منو">${renderIcon('close', 18)}</button>
    </div>
    <form class="mobile-search-form" action="${withBase(basePath, '/search/')}" method="get" role="search">
      <label class="sr-only" for="mobile-search-input">جستجو در مطالب و ویدیوها</label>
      <input id="mobile-search-input" type="search" name="q" placeholder="جستجو در مطالب و ویدیوها..." autocomplete="off" data-live-search-input>
      <button type="submit" aria-label="جستجو">${renderIcon('search', 16)}</button>
      <div class="live-search-dropdown" data-live-search-dropdown role="listbox" hidden></div>
    </form>
    <nav class="mobile-drawer-nav" aria-label="لینک‌های موبایل">
      ${navLinksHtml}
    </nav>
  </aside>

  <main id="main-content">
    ${bodyHtml}
  </main>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div>
          <h3 class="footer-heading">${escapeHtml(siteConfig.siteNameFa)}</h3>
          <p style="margin:0;color:var(--text-secondary);font-size:0.9rem;">
            ${escapeHtml(siteConfig.siteTaglineFa)}
          </p>
          <div class="footer-lang-box" role="navigation" aria-label="انتخاب زبان وب‌سایت">
            <p class="footer-lang-label">${renderIcon('globe', 15)} <span>تغییر زبان وب‌سایت</span></p>
            <div class="footer-lang-switcher">
              <span class="footer-lang-pill is-active" aria-current="true" title="فارسی" aria-label="فارسی">FA</span>
              <a class="footer-lang-pill" href="https://joycemeyer-en.github.io/" hreflang="en" title="English" aria-label="English">EN</a>
              <a class="footer-lang-pill" href="https://joycemeyer-de.github.io/" hreflang="de" title="Deutsch" aria-label="Deutsch">DE</a>
            </div>
          </div>
        </div>
        <div>
          <h3 class="footer-heading">بخش‌های اصلی</h3>
          <ul class="footer-links">
            <li><a href="${withBase(basePath, '/devotionals/')}">${renderIcon('devotional', 15)} <span>تأملات روزانه</span></a></li>
            <li><a href="${withBase(basePath, '/posts/')}">${renderIcon('post', 15)} <span>مطالب و پیام‌ها</span></a></li>
            <li><a href="${withBase(basePath, '/videos/')}">${renderIcon('video', 15)} <span>ویدیوهای یوتیوب</span></a></li>
            <li><a href="${withBase(basePath, '/bible/')}">${renderIcon('bible', 15)} <span>کتاب مقدس فارسی</span></a></li>
            <li><a href="${withBase(basePath, '/resources/')}">${renderIcon('folder', 15)} <span>منابع فارسی (کتاب و صوت)</span></a></li>
            <li><a href="${withBase(basePath, '/audiobooks/')}">${renderIcon('headphones', 15)} <span>کتاب‌های صوتی</span></a></li>
            <li><a href="${withBase(basePath, '/ebooks/')}">${renderIcon('book-open', 15)} <span>کتاب‌های الکترونیکی</span></a></li>
            <li><a href="${withBase(basePath, '/audio/')}">${renderIcon('headphones', 15)} <span>آرشیو صوتی</span></a></li>
            <li><a href="${withBase(basePath, '/airing-schedule/')}">${renderIcon('tv', 15)} <span>جدول پخش برنامه‌ها</span></a></li>
            <li><a href="${withBase(basePath, '/categories/')}">${renderIcon('categories', 15)} <span>موضوعات</span></a></li>
          </ul>
        </div>
        <div>
          <h3 class="footer-heading">اطلاعات و قوانین</h3>
          <ul class="footer-links">
            <li><a href="${withBase(basePath, '/about-joyce-meyer/')}">${renderIcon('user', 15)} <span>درباره جویس مایر</span></a></li>
            <li><a href="${withBase(basePath, '/about/')}">${renderIcon('info', 15)} <span>درباره این وب‌سایت</span></a></li>
            <li><a href="${withBase(basePath, '/copyright/')}">${renderIcon('copyright', 15)} <span>حق نشر و مجوزها</span></a></li>
            <li><a href="${withBase(basePath, '/privacy/')}">${renderIcon('shield', 15)} <span>حریم خصوصی</span></a></li>
            <li><a href="${withBase(basePath, '/cookies/')}">${renderIcon('cookie', 15)} <span>تنظیمات کوکی‌ها</span></a></li>
            <li><a href="${withBase(basePath, '/api/')}">${renderIcon('code', 15)} <span>توسعه‌دهندگان و API</span></a></li>
            <li><a href="${withBase(basePath, '/mcp/')}">${renderIcon('mcp', 15)} <span>راهنمای MCP</span></a></li>
            <li><a href="${withBase(basePath, '/docs/')}">${renderIcon('book-open', 15)} <span>مستندات API و MCP</span></a></li>
            <li><a href="${withBase(basePath, '/imprint/')}">${renderIcon('fileText', 15)} <span>شناسنامه حقوقی</span></a></li>
            <li><a href="${withBase(basePath, '/contact/')}">${renderIcon('mail', 15)} <span>تماس با ما</span></a></li>
          </ul>
        </div>
      </div>

      <div class="footer-copyright-grid" aria-label="اطلاعیه حق نشر">
        <div>
          <strong>۱. حقوق وب‌سایت:</strong> کد و طراحی این پلتفرم متعلق به پروژه مستقل <bdi dir="ltr">joycemeyer-fa.github.io</bdi> است.
        </div>
        <div>
          <strong>۲. محتوای جویس مایر:</strong> تمامی حقوق تأملات و تعالیم اصلی متعلق به <bdi dir="ltr">Joyce Meyer Ministries</bdi> است؛ این وب‌سایت وابسته به سازمان رسمی نیست.
        </div>
        <div>
          <strong>۳. ترجمه‌های کتاب مقدس:</strong> حقوق ترجمه‌ها متعلق به ناشران رسمی (<bdi dir="ltr">Elam Ministries / NMV</bdi>، <bdi dir="ltr">Biblica / PCB</bdi>، <bdi dir="ltr">UBS / TPV</bdi>) است.
        </div>
        <div>
          <strong>۴. ویدیوهای یوتیوب:</strong> حقوق ویدیوها متعلق به کانال رسمی یوتیوب است و پخش تنها از طریق پخش‌کننده رسمی انجام می‌شود.
        </div>
      </div>

      <div class="footer-bottom">
        <span>پروژه مستقل و خودکار - <bdi dir="ltr">joycemeyer-fa.github.io</bdi></span>
        <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
          <button type="button" class="badge" data-open-dev-modal style="cursor:pointer;border:1px solid var(--border-subtle);">${renderIcon('layers', 14)} <bdi dir="ltr">API &amp; MCP &amp; DOC</bdi></button>
          <button type="button" class="btn btn-ghost btn-sm" data-cookie-action="open-settings">${renderIcon('sliders', 15)} تنظیمات کوکی‌ها</button>
        </div>
      </div>
    </div>
  </footer>

  <!-- Unified Accessible Modal Root -->
  <div id="site-modal-backdrop" class="modal-backdrop" hidden>
    <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="site-modal-title">
      <div class="modal-header">
        <h2 id="site-modal-title" class="modal-title"></h2>
        <button id="site-modal-close" type="button" class="icon-btn" aria-label="بستن پنجره">${renderIcon('close', 18)}</button>
      </div>
      <div id="site-modal-body" class="modal-body"></div>
      <div id="site-modal-footer" class="modal-footer"></div>
    </div>
  </div>

  <button id="back-to-top-btn" type="button" class="back-to-top" aria-label="بازگشت به بالای صفحه">${renderIcon('arrowUp', 20)}</button>

  <!-- Persian Cookie Consent Banner (Adapted from amirargani.github.io) -->
  <section id="cookie-banner" class="cookie-banner" role="region" aria-label="تنظیمات کوکی و حریم خصوصی" hidden>
    <div class="cookie-banner-inner">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;margin-bottom:0.4rem;">
      <h2 style="margin:0;font-size:1.05rem;display:flex;align-items:center;gap:0.45rem;">${renderIcon('cookie', 19)} <span>حریم خصوصی و مدیریت کوکی‌ها</span></h2>
    </div>
    <p style="margin:0;color:var(--text-secondary);font-size:0.88rem;">
      این وب‌سایت برای ذخیره تنظیمات ظاهری و نمایش ایمن ویدیوهای یوتیوب (روش دو کلیکی) از حافظه مرورگر استفاده می‌کند. شما می‌توانید انتخاب خود را هر زمان تغییر دهید.
    </p>
    <div id="cookie-options-panel" class="cookie-options-panel">
      <label class="cookie-option-row is-disabled">
        <span><strong>ضروری (همیشه فعال)</strong><br><small style="color:var(--text-muted);">ذخیره وضعیت رضایت کوکی شما.</small></span>
        <input type="checkbox" class="toggle-switch" role="switch" checked disabled>
      </label>
      <label class="cookie-option-row">
        <span><strong>عملکردی</strong><br><small style="color:var(--text-muted);">ذخیره حالت روشن/تاریک و ترجمه منتخب کتاب مقدس.</small></span>
        <input type="checkbox" class="toggle-switch" role="switch" data-consent-toggle="functional">
      </label>
      <label class="cookie-option-row is-disabled">
        <span><strong>آمار (غیرفعال)</strong><br><small style="color:var(--text-muted);">در حال حاضر هیچ ابزار ردیابی فعال نیست.</small></span>
        <input type="checkbox" class="toggle-switch" role="switch" data-consent-toggle="analytics" disabled>
      </label>
      <label class="cookie-option-row">
        <span><strong>رسانه‌های خارجی (یوتیوب)</strong><br><small style="color:var(--text-muted);">بارگذاری پخش‌کننده رسمی یوتیوب بدون نیاز به تأیید مجدد.</small></span>
        <input type="checkbox" class="toggle-switch" role="switch" data-consent-toggle="external_media">
      </label>
    </div>
    <div class="cookie-actions">
      <button type="button" class="btn btn-primary btn-sm" data-cookie-action="accept-all">${renderIcon('check', 15)} پذیرش همه</button>
      <button type="button" class="btn btn-secondary btn-sm" data-cookie-action="save-custom">${renderIcon('save', 15)} ذخیره تنظیمات انتخابی</button>
      <button type="button" class="btn btn-secondary btn-sm" data-cookie-action="reject-optional">${renderIcon('close', 15)} رد غیرضروری‌ها</button>
    </div>
    </div>
  </section>

  ${scriptsHtml}
</body>
</html>`;
}

/**
 * Renders a reusable card for Devotional, Post, Video, or Short items.
 */
export function renderContentCard(basePath, item) {
  const url = contentUrl(basePath, item);
  const typeLabel = CONTENT_TYPE_LABELS[item.content_type] || item.content_type;
  const isVideo = item.content_type === 'video' || item.content_type === 'short';
  const primaryCat = item.categories?.[0];

  const videoHeader = isVideo
    ? `
      <a class="video-thumb-placeholder" href="${escapeHtml(url)}" aria-label="مشاهده صفحه ویدیو: ${escapeHtml(item.title)}">
        <span class="play-circle" aria-hidden="true">${renderIcon('play', 22)}</span>
        <span style="font-size:0.82rem;font-weight:700;opacity:0.95;">صفحه ویدیو</span>
        ${item.duration_text ? `<span class="video-duration-pill">${escapeHtml(toPersianDigits(item.duration_text))}</span>` : ''}
      </a>
    `
    : '';

  const dualDateText = formatDualDate(item.published_at).combinedText;

  const modalButton = isVideo
    ? `<button type="button" class="btn btn-secondary btn-sm"
        data-open-video-modal
        data-video-id="${escapeHtml(item.youtube_video_id || '')}"
        data-title="${escapeHtml(item.title)}"
        data-description="${escapeHtml(item.description)}"
        data-date="${escapeHtml(dualDateText)}"
        data-category="${escapeHtml(primaryCat?.name_fa || '')}"
        data-source-url="${escapeHtml(item.external_url || '')}"
        data-detail-url="${escapeHtml(url)}">${renderIcon('play', 14)} پخش سریع</button>`
    : `<button type="button" class="btn btn-secondary btn-sm"
        data-open-content-modal
        data-title="${escapeHtml(item.title)}"
        data-body="${escapeHtml(item.body_markdown || item.description)}"
        data-date="${escapeHtml(dualDateText)}"
        data-category="${escapeHtml(primaryCat?.name_fa || '')}"
        data-source-url="${escapeHtml(item.devotional_url || item.external_url || '')}"
        data-detail-url="${escapeHtml(url)}">${renderIcon('eye', 14)} نمایش سریع</button>`;

  return `
    <article class="card">
      ${videoHeader}
      <div class="card-meta">
        <span class="badge">${escapeHtml(typeLabel)}</span>
        ${renderDualDate(item.published_at)}
        ${primaryCat ? `<a class="badge badge-neutral" href="${withBase(basePath, `/categories/${primaryCat.slug}/`)}">${escapeHtml(primaryCat.name_fa)}</a>` : ''}
      </div>
      <h3 class="card-title"><a href="${escapeHtml(url)}">${escapeHtml(item.title)}</a></h3>
      <p class="card-excerpt">${escapeHtml(item.description)}</p>
      <div class="card-actions">
        <a class="btn btn-primary btn-sm" href="${escapeHtml(url)}">${isVideo ? renderIcon('video', 14) : renderIcon('book-open', 14)} ${isVideo ? 'صفحه ویدیو' : 'مطالعه کامل'}</a>
        ${modalButton}
      </div>
    </article>
  `;
}

/**
 * Renders the modern Persian Bible translation selector cards (NMV, PCB, TPV).
 */
export function renderTranslationSelector(translations) {
  return `
    <div class="translation-grid" role="group" aria-label="انتخاب ترجمه فارسی کتاب مقدس">
      ${translations
        .map(
          (t) => `
          <button type="button" class="translation-card ${t.is_default ? 'is-selected' : ''}" data-translation-code="${escapeHtml(t.code)}" aria-pressed="${t.is_default ? 'true' : 'false'}">
            <div class="translation-header">
              <strong>${escapeHtml(t.name_fa)}</strong>
              <bdi dir="ltr" class="translation-code">${escapeHtml(t.code)}</bdi>
            </div>
            <span style="font-size:0.84rem;color:var(--text-secondary);">${escapeHtml(t.publisher)}</span>
            <span class="badge badge-neutral" style="align-self:flex-start;margin-top:0.25rem;">
              ${t.status === 'approved' && t.allow_full_text_display ? 'متن کامل مجاز' : 'ارجاع و لینک Bible.com'}
            </span>
          </button>
        `
        )
        .join('')}
    </div>
  `;
}

/**
 * Renders pagination controls for static paginated sections.
 */
export function renderPagination(basePath, sectionRoot, currentPage, totalPages) {
  if (totalPages <= 1) return '';
  const links = [];
  const pageHref = (p) => (p === 1 ? withBase(basePath, sectionRoot) : withBase(basePath, `${sectionRoot}page/${p}/`));

  if (currentPage > 1) {
    links.push(`<a class="page-link" href="${pageHref(currentPage - 1)}">${renderIcon('chevronRight', 15)} قبلی</a>`);
  }

  const start = Math.max(1, currentPage - 2);
  const end = Math.min(totalPages, currentPage + 2);
  for (let p = start; p <= end; p += 1) {
    links.push(
      `<a class="page-link" href="${pageHref(p)}" ${p === currentPage ? 'aria-current="page"' : ''}>${toPersianDigits(p)}</a>`
    );
  }

  if (currentPage < totalPages) {
    links.push(`<a class="page-link" href="${pageHref(currentPage + 1)}">بعدی ${renderIcon('chevronLeft', 15)}</a>`);
  }

  return `<nav class="pagination" aria-label="صفحه‌بندی">${links.join('')}</nav>`;
}

/**
 * Renders a localized social media share bar with deterministic ShortLink copy & platform intents.
 */
export function renderShareBar({ title, shortUrl }) {
  if (!shortUrl) return '';
  const encUrl = encodeURIComponent(shortUrl);
  const encTitle = encodeURIComponent(title || '');
  const encWa = encodeURIComponent(`${title || ''} ${shortUrl}`.trim());
  const encMailBody = encodeURIComponent(`${title || ''}\n\n${shortUrl}`.trim());

  return `
    <div class="share-cards-grid">
      <section class="share-bar" aria-label="لینک کوتاه">
        <div class="share-bar-header">
          <span class="share-bar-label">${renderIcon('copy', 16)} <span>لینک کوتاه</span></span>
        </div>
        <div class="share-shortlink-box">
          <code class="share-short-url" dir="ltr">${escapeHtml(shortUrl)}</code>
          <button type="button" class="btn btn-secondary btn-sm" data-copy-shortlink="${escapeHtml(shortUrl)}">${renderIcon('copy', 14)} کپی لینک</button>
        </div>
      </section>
      <section class="share-bar" aria-label="اشتراک‌گذاری در شبکه‌های اجتماعی">
        <div class="share-bar-header">
          <span class="share-bar-label">${renderIcon('share', 16)} <span>اشتراک‌گذاری</span></span>
          <button type="button" class="btn btn-primary btn-sm" data-native-share data-share-title="${escapeHtml(title || '')}" data-share-url="${escapeHtml(shortUrl)}" hidden>${renderIcon('share', 14)} اشتراک</button>
        </div>
        <div class="share-buttons">
          <a class="share-btn share-facebook" href="https://www.facebook.com/sharer/sharer.php?u=${encUrl}" target="_blank" rel="noopener noreferrer" aria-label="Facebook" title="Facebook">${renderIcon('facebook', 18)}</a>
          <a class="share-btn share-linkedin" href="https://www.linkedin.com/sharing/share-offsite/?url=${encUrl}" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" title="LinkedIn">${renderIcon('linkedin', 18)}</a>
          <a class="share-btn share-x" href="https://twitter.com/intent/tweet?url=${encUrl}&amp;text=${encTitle}" target="_blank" rel="noopener noreferrer" aria-label="X" title="X">${renderIcon('x', 18)}</a>
          <a class="share-btn share-whatsapp" href="https://wa.me/?text=${encWa}" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" title="WhatsApp">${renderIcon('whatsapp', 18)}</a>
          <a class="share-btn share-telegram" href="https://t.me/share/url?url=${encUrl}&amp;text=${encTitle}" target="_blank" rel="noopener noreferrer" aria-label="Telegram" title="Telegram">${renderIcon('telegram', 18)}</a>
          <a class="share-btn share-email" href="mailto:?subject=${encTitle}&amp;body=${encMailBody}" aria-label="ایمیل" title="ایمیل">${renderIcon('mail', 18)}</a>
          <button type="button" class="share-btn share-qr" style="cursor:pointer;" data-qr-shortlink="${escapeHtml(shortUrl)}" data-qr-title="${escapeHtml(title || '')}" aria-label="کد QR" title="کد QR">${renderIcon('qrcode', 18)}</button>
        </div>
      </section>
    </div>
  `;
}
