import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase, runMigrations } from '../../db/database.mjs';
import { escapeHtml, cleanFarsiVideoDescription, sanitizeTextToHtml } from '../sync/sourceAdapter.mjs';
import { normalizePersian, toPersianDigits, formatDualDate } from '../sync/persianNormalizer.mjs';
import { formatDateInTimezone } from '../sync/dailySelector.mjs';
import { loadCachedFarsiResources, RESOURCE_SOURCES } from '../sync/farsiResourcesSync.mjs';
import { renderIcon } from './icons.mjs';
import { highlightCode } from './syntaxHighlight.mjs';
import { buildMultiLangExamples, buildMultiEndpointCurlExamples, renderMultiLangExplorer } from './docsExamples.mjs';
import {
  renderLayout,
  renderContentCard,
  renderTranslationSelector,
  renderPagination,
  renderDualDate,
  renderShareBar,
  withBase,
  contentUrl,
  CONTENT_TYPE_LABELS,
} from './templates.mjs';
import {
  syncShortLinks,
  renderShortLinkRedirectHtml,
  resolvePreviewImage,
} from './shortLinks.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function sanitizeSafeUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '#';
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  try {
    const u = new URL(s);
    if (u.protocol === 'https:' || u.protocol === 'http:') return s;
  } catch {
    return '#';
  }
  return '#';
}
const ROOT_DIR = path.resolve(__dirname, '../..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

/**
 * Writes a UTF-8 file after ensuring all parent directories exist.
 * @param {string} filePath
 * @param {string} content
 */
function writeFileEnsuringDir(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

/**
 * Recursively copies static public assets (CSS, JS, images, fonts) into dist/.
 * @param {string} src
 * @param {string} dest
 */
function copyDirectoryRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === '.DS_Store') continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirectoryRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

/**
 * Loads all published content enriched with categories, Bible references, and video metadata.
 */
function loadEnrichedContents(db) {
  const rows = db
    .prepare(`
      SELECT
        c.*,
        vm.youtube_video_id,
        vm.kind AS video_kind,
        vm.duration_seconds,
        vm.duration_text,
        vm.view_count,
        vm.playlist_title,
        vm.ai_summary,
        cp.copyright_notice_fa
      FROM contents c
      LEFT JOIN video_metadata vm ON vm.content_id = c.id
      LEFT JOIN copyright_permissions cp ON cp.id = c.copyright_permission_id
      WHERE c.status = 'published'
      ORDER BY c.published_at DESC, c.id DESC
    `)
    .all();

  const catLinks = db
    .prepare(`
      SELECT cc.content_id, cat.slug, cat.name_fa, cat.name_en
      FROM content_categories cc
      INNER JOIN categories cat ON cat.id = cc.category_id
      ORDER BY cat.sort_order ASC
    `)
    .all();

  const refLinks = db
    .prepare(`
      SELECT cbr.content_id, br.id, br.ref_key, br.book_code, br.book_name_fa,
             br.chapter, br.verse_start, br.verse_end, br.display_fa, br.bible_com_path
      FROM content_bible_references cbr
      INNER JOIN bible_references br ON br.id = cbr.bible_reference_id
    `)
    .all();

  const catsByContent = new Map();
  for (const r of catLinks) {
    if (!catsByContent.has(r.content_id)) catsByContent.set(r.content_id, []);
    catsByContent.get(r.content_id).push(r);
  }

  const refsByContent = new Map();
  for (const r of refLinks) {
    if (!refsByContent.has(r.content_id)) refsByContent.set(r.content_id, []);
    refsByContent.get(r.content_id).push(r);
  }

  return rows.map((row) => ({
    ...row,
    categories: catsByContent.get(row.id) || [],
    bibleReferences: refsByContent.get(row.id) || [],
  }));
}

/**
 * Builds the entire static website into dist/ from the build-time SQLite database.
 * @param {{ dbPath?: string, distDir?: string, basePath?: string, siteUrl?: string }} [options]
 */
export function buildStaticSite(options = {}) {
  const siteConfig = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'config', 'site.json'), 'utf8')
  );
  if (process.env.SITE_URL || options.siteUrl) {
    siteConfig.siteUrl = options.siteUrl || process.env.SITE_URL;
  }
  if (process.env.BASE_PATH !== undefined || options.basePath !== undefined) {
    siteConfig.basePath = options.basePath ?? process.env.BASE_PATH;
  }

  const outDir = options.distDir || DIST_DIR;
  const basePath = siteConfig.basePath || '';
  const bibleBooks = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'config', 'bible-books.json'), 'utf8')
  );
  const farsiResources = loadCachedFarsiResources();

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  copyDirectoryRecursive(PUBLIC_DIR, outDir);

  // Prevent GitHub Pages Jekyll processing so _files or JSON stay intact
  writeFileEnsuringDir(path.join(outDir, '.nojekyll'), '');

  const db = openDatabase(options.dbPath);
  try {
    runMigrations(db);

    const allContents = loadEnrichedContents(db);
    const contentById = new Map(allContents.map((c) => [c.id, c]));
    const seasonCountRow = db
      .prepare(`SELECT COUNT(DISTINCT playlist_title) AS cnt FROM video_metadata WHERE playlist_title != ''`)
      .get();
    const seasonsCount = seasonCountRow?.cnt || 15;

    const categories = db
      .prepare(`
        SELECT cat.*, COUNT(DISTINCT c.id) AS item_count
        FROM categories cat
        LEFT JOIN content_categories cc ON cc.category_id = cat.id
        LEFT JOIN contents c ON c.id = cc.content_id AND c.status = 'published'
        GROUP BY cat.id
        ORDER BY cat.sort_order ASC
      `)
      .all();

    const translations = db
      .prepare(`
        SELECT bt.*, bp.rights_holder, bp.license_type, bp.status,
               bp.allow_full_text_display, bp.allow_sqlite_storage,
               bp.allow_search_indexing, bp.required_copyright_text, bp.copyright_text_fa
        FROM bible_translations bt
        INNER JOIN bible_permissions bp ON bp.translation_code = bt.code
        WHERE bt.is_active = 1
        ORDER BY bt.is_default DESC, bt.code ASC
      `)
      .all();

    const defaultTranslation = translations.find((t) => t.is_default) || translations[0];
    const todayIso = formatDateInTimezone(new Date(), siteConfig.timezone);

    // Load 7-day rolling daily highlights & daily Bible verses
    const dailyHighlightsRows = db
      .prepare(`SELECT highlight_date, content_id FROM daily_highlights ORDER BY highlight_date ASC`)
      .all();
    const dailyHighlights = dailyHighlightsRows
      .map((row) => {
        const item = contentById.get(row.content_id);
        if (!item) return null;
        return {
          date: row.highlight_date,
          publishedAt: item.published_at,
          publishedAtJalali: formatDualDate(item.published_at).jalali,
          id: item.id,
          type: item.content_type,
          title: item.title,
          description: item.description,
          url: contentUrl(basePath, item),
      durationText: item.duration_text ? toPersianDigits(item.duration_text) : '',
      youtubeId: item.youtube_video_id || '',
      sourceUrl: item.devotional_url || item.external_url || '',
        };
      })
      .filter(Boolean);

    const dailyVersesRows = db
      .prepare(`
        SELECT dv.verse_date, br.*
        FROM daily_bible_verses dv
        INNER JOIN bible_references br ON br.id = dv.bible_reference_id
        ORDER BY dv.verse_date ASC
      `)
      .all();

    const dailyVerses = dailyVersesRows.map((v) => ({
      date: v.verse_date,
      refKey: v.ref_key,
      bookCode: v.book_code,
      bookNameFa: v.book_name_fa,
      chapter: v.chapter,
      verseStart: v.verse_start,
      verseEnd: v.verse_end,
      displayFa: v.display_fa,
      bibleComPath: v.bible_com_path,
    }));

    const todayHighlight =
      dailyHighlights.find((h) => h.date === todayIso) || dailyHighlights[dailyHighlights.length - 1] || null;
    const todayVerse =
      dailyVerses.find((v) => v.date === todayIso) || null;

    // Export static JSON bundles
    writeFileEnsuringDir(
      path.join(outDir, 'data', 'daily-highlights.json'),
      JSON.stringify(dailyHighlights, null, 2)
    );
    writeFileEnsuringDir(
      path.join(outDir, 'data', 'daily-verses.json'),
      JSON.stringify(dailyVerses, null, 2)
    );
    writeFileEnsuringDir(
      path.join(outDir, 'data', 'bible-translations.json'),
      JSON.stringify(translations, null, 2)
    );

    // Static client search index (strictly published content; never unlicensed Bible text)
    const searchIndex = allContents.map((item) => ({
      id: item.id,
      type: item.content_type,
      title: item.title,
      description: item.description,
      date: item.published_at,
      dateJalali: formatDualDate(item.published_at).jalali,
      url: contentUrl(basePath, item),
      durationText: item.duration_text ? toPersianDigits(item.duration_text) : '',
      youtubeId: item.youtube_video_id || '',
      sourceUrl: item.devotional_url || item.external_url || '',
      categories: item.categories.map((c) => c.slug),
      categoryNames: item.categories.map((c) => c.name_fa),
      tNorm: normalizePersian(item.title),
      dNorm: normalizePersian(`${item.description} ${item.playlist_title || ''} ${(item.body_markdown || '').slice(0, 600)} ${item.ai_summary || ''}`),
      cNorm: normalizePersian(item.categories.map((c) => c.name_fa).join(' ')),
      rNorm: normalizePersian(item.bibleReferences.map((r) => r.display_fa).join(' ')),
      bibleBooks: Array.from(new Set(item.bibleReferences.map((r) => r.book_code).filter(Boolean))),
      bibleChapters: Array.from(new Set(item.bibleReferences.filter((r) => r.book_code && r.chapter).map((r) => `${r.book_code}.${r.chapter}`))),
    }));
    writeFileEnsuringDir(
      path.join(outDir, 'data', 'search-index.json'),
      JSON.stringify(searchIndex)
    );

    const devotionals = allContents.filter((c) => c.content_type === 'devotional');
    const posts = allContents.filter((c) => c.content_type === 'post' || c.content_type === 'article');
    const videos = allContents.filter((c) => c.content_type === 'video' || c.content_type === 'short');
    const sitemapRoutes = [];

    /** Writes a static HTML page to dist/ and registers its canonical route in sitemap.xml. */
    function writePage(route, html) {
      sitemapRoutes.push(route);
      const target =
        route === '/'
          ? path.join(outDir, 'index.html')
          : route.endsWith('.html')
            ? path.join(outDir, route.replace(/^\/+/, ''))
            : path.join(outDir, route.replace(/^\/+/, ''), 'index.html');
      writeFileEnsuringDir(target, html);
    }

    const { map: shortLinkMap, allLinks: shortLinksAll } = syncShortLinks(db, {
      siteConfig,
      basePath,
      contents: allContents,
      categories,
      resourcePages: [
        { key: 'resources', route: '/resources/', title: 'منابع رسمی فارسی', description: 'کتاب‌های صوتی، کتاب‌های الکترونیکی، فایل‌های صوتی و جدول پخش فارسی' },
        { key: 'audiobooks', route: '/audiobooks/', title: 'کتاب‌های صوتی فارسی', description: 'فهرست کتاب‌های صوتی رسمی جویس مایر به زبان فارسی' },
        { key: 'ebooks', route: '/ebooks/', title: 'کتاب‌های الکترونیکی (E-Books)', description: 'فهرست کتاب‌های الکترونیکی رسمی جویس مایر به زبان فارسی' },
        { key: 'audio', route: '/audio/', title: 'آرشیو صوتی برنامه‌ها', description: 'فهرست فایل‌های صوتی رسمی جویس مایر به زبان فارسی' },
        { key: 'airing-schedule', route: '/airing-schedule/', title: 'جدول پخش برنامه‌های فارسی', description: 'زمان‌بندی پخش برنامه‌های تلویزیونی جویس مایر به زبان فارسی' },
      ],
      staticPages: [
        { key: 'bible', route: '/bible/', title: 'کتاب مقدس فارسی', description: 'نمایه ۶۶ کتاب کتاب مقدس فارسی با پیوند مستقیم به Bible.com' },
        { key: 'about-jm', route: '/about-joyce-meyer/', title: 'درباره جویس مایر', description: 'معرفی جویس مایر و شبکه‌های رسمی فارسی' },
      ],
    });

    const siteRootUrl = siteConfig.siteUrl.replace(/\/+$/, '');
    function shortInfoForKey(entityKey) {
      const link = shortLinkMap.get(entityKey);
      if (!link) return { shortCode: null, shortUrl: null };
      return {
        shortCode: link.code,
        shortUrl: `${siteRootUrl}${withBase(basePath, `/s/${link.code}/`)}`,
      };
    }

    for (const link of shortLinksAll) {
      writeFileEnsuringDir(
        path.join(outDir, 's', link.code, 'index.html'),
        renderShortLinkRedirectHtml({ siteConfig, basePath, link })
      );
    }

    // ------------------------------------------------------------------------
    // 1. Landing Page (/)
    // ------------------------------------------------------------------------
    const currentDevotionals = devotionals.filter(
      (d) => String(d.published_at || '').slice(0, 10) <= todayIso
    );
    const featuredDevotional = currentDevotionals[0] || devotionals[0] || allContents[0] || null;
    const homeBody = `
      <section class="hero-section">
        <div class="container hero-grid">
          <div>
            <span class="badge badge-accent">${renderIcon('sparkles', 14)} آرشیو مستقل جویس مایر فارسی</span>
            <h1 class="hero-title"><span class="gradient-text">تأملات روزانه، ویدیوها</span> و کلام کتاب مقدس به زبان فارسی</h1>
            <p class="hero-lead">${escapeHtml(siteConfig.siteDescriptionFa)}</p>
            <div class="hero-actions">
              <a class="btn btn-primary" href="${withBase(basePath, '/devotionals/')}">${renderIcon('devotional', 16)} مطالعه تأملات روزانه</a>
              <a class="btn btn-secondary" href="${withBase(basePath, '/videos/')}">${renderIcon('video', 16)} مشاهده ویدیوها</a>
              <a class="btn btn-ghost" href="${withBase(basePath, '/bible/')}">${renderIcon('bible', 16)} کتاب مقدس فارسی</a>
            </div>
            <div class="hero-kpis" aria-label="آمار محتوای وب‌سایت">
              <div class="kpi-tile">
                <span class="kpi-value" data-live-stat="devotionals">${toPersianDigits(devotionals.length)}</span>
                <span class="kpi-label">تأمل روزانه فارسی</span>
              </div>
              <div class="kpi-tile">
                <span class="kpi-value" data-live-stat="videos">${toPersianDigits(videos.length)}</span>
                <span class="kpi-label">ویدیو و شورت</span>
              </div>
              <div class="kpi-tile">
                <span class="kpi-value" data-live-stat="categories">${toPersianDigits(categories.length)}</span>
                <span class="kpi-label">موضوع یکپارچه</span>
              </div>
              <div class="kpi-tile">
                <span class="kpi-value" data-live-stat="bibleBooks">${toPersianDigits(bibleBooks.length)}</span>
                <span class="kpi-label">کتاب کتاب مقدس</span>
              </div>
            </div>
          </div>
          ${
            featuredDevotional
              ? `
            <article class="hero-featured-card">
              <div class="card-meta" style="margin-bottom:0.5rem;">
                <span class="badge">تأمل برگزیده</span>
                ${renderDualDate(featuredDevotional.published_at)}
              </div>
              <h2 style="margin:0 0 0.6rem;font-size:1.25rem;">
                <a href="${escapeHtml(contentUrl(basePath, featuredDevotional))}" style="color:var(--text-primary);">${escapeHtml(featuredDevotional.title)}</a>
              </h2>
              <p style="margin:0 0 1.1rem;color:var(--text-secondary);font-size:0.95rem;">${escapeHtml(featuredDevotional.description)}</p>
              <a class="btn btn-primary btn-sm" href="${escapeHtml(contentUrl(basePath, featuredDevotional))}">${renderIcon('book-open', 15)} ادامه مطالعه</a>
            </article>
          `
              : ''
          }
        </div>
      </section>

      <section class="section">
        <div class="container">
          <div class="daily-grid">
            ${
              todayHighlight
                ? `
              <article id="daily-highlight-card" class="daily-card daily-card-primary" data-date="${escapeHtml(todayHighlight.date)}">
                <div class="card-meta">
                  <span class="badge">${renderIcon('sparkles', 14)} الهام روزانه</span>
                  ${renderDualDate(todayHighlight.publishedAt)}
                  <span class="badge badge-neutral">${escapeHtml(CONTENT_TYPE_LABELS[todayHighlight.type] || todayHighlight.type)}</span>
                </div>
                <h2 style="margin:0;font-size:1.25rem;">
                  <a data-daily-title href="${escapeHtml(sanitizeSafeUrl(todayHighlight.url))}" style="color:var(--text-primary);">${escapeHtml(todayHighlight.title)}</a>
                </h2>
                <p class="text-justify" data-daily-excerpt style="margin:0;color:var(--text-secondary);">${escapeHtml(todayHighlight.description)}</p>
                <div style="margin-top:auto;">
                  <a data-daily-cta class="btn btn-primary btn-sm" href="${escapeHtml(sanitizeSafeUrl(todayHighlight.url))}">${renderIcon('sparkles', 15)} مشاهده الهام امروز</a>
                </div>
              </article>
            `
                : ''
            }

              <article id="daily-verse-card" class="daily-card daily-card-accent" data-date="${todayVerse ? escapeHtml(todayVerse.date) : ''}">
                <div class="card-meta">
                  <span class="badge badge-accent">آیه روز</span>
                  <span data-active-translation-label>${escapeHtml(defaultTranslation.name_fa)} (<bdi dir="ltr">${escapeHtml(defaultTranslation.code)}</bdi>)</span>
                </div>
                <h2 data-verse-display style="margin:0;font-size:1.35rem;color:var(--brand-accent);">${todayVerse ? escapeHtml(todayVerse.displayFa) : 'در حال حاضر در دسترس نیست'}</h2>
                <p style="margin:0;font-size:0.88rem;color:var(--text-secondary);">
                  به احترام حق نشر ترجمه‌های فارسی، متن کامل آیه از طریق لینک رسمی Bible.com قابل مطالعه است.
                </p>
                <div class="verse-actions" style="display:flex;flex-wrap:wrap;gap:0.5rem;margin-top:auto;">
                  <button type="button" class="btn btn-primary btn-sm"
                    ${todayVerse ? '' : 'hidden '}data-open-bible-modal
                    data-default-ref-display="${todayVerse ? escapeHtml(todayVerse.displayFa) : ''}"
                    data-ref-display="${todayVerse ? escapeHtml(todayVerse.displayFa) : ''}"
                    data-ref-path="${todayVerse ? escapeHtml(todayVerse.bibleComPath) : ''}">${renderIcon('bible', 15)} باز کردن در پنجره کتاب مقدس</button>
                  <a class="btn btn-secondary btn-sm"
                    ${todayVerse ? '' : 'hidden '}data-bible-path="${todayVerse ? escapeHtml(todayVerse.bibleComPath) : ''}"
                    href="${todayVerse ? `https://www.bible.com/fa/bible/${escapeHtml(defaultTranslation.youversion_version_id)}/${escapeHtml(todayVerse.bibleComPath)}` : '#'}"
                    target="_blank" rel="noopener noreferrer">${renderIcon('external', 14)} مطالعه در Bible.com</a>
                </div>
              </article>
          </div>
        </div>
      </section>

      <section class="section section-alt">
        <div class="container">
          <div class="section-header">
            <div>
              <h2 class="section-title">جدیدترین تأملات روزانه</h2>
              <p class="section-subtitle">تأملات فارسی همگام‌سازی‌شده به صورت خودکار</p>
            </div>
            <a class="btn btn-ghost btn-sm" href="${withBase(basePath, '/devotionals/')}">مشاهده همه (${toPersianDigits(devotionals.length)}) ${renderIcon('arrowLeft', 15)}</a>
          </div>
          <div class="cards-grid">
            ${devotionals.slice(0, 6).map((item) => renderContentCard(basePath, item)).join('')}
          </div>
        </div>
      </section>

      <section class="section">
        <div class="container">
          <div class="section-header">
            <div>
              <h2 class="section-title">جدیدترین ویدیوهای یوتیوب</h2>
              <p class="section-subtitle">برنامه‌های «زندگی شاد روزانه» و ویدیوهای کوتاه با پخش ایمن دو کلیکی</p>
            </div>
            <a class="btn btn-ghost btn-sm" href="${withBase(basePath, '/videos/')}">مشاهده همه (${toPersianDigits(videos.length)}) ${renderIcon('arrowLeft', 15)}</a>
          </div>
          <div class="cards-grid">
            ${videos.slice(0, 6).map((item) => renderContentCard(basePath, item)).join('')}
          </div>
        </div>
      </section>

      <section class="section section-alt">
        <div class="container">
          <div class="section-header">
            <div>
              <h2 class="section-title">موضوعات محبوب</h2>
              <p class="section-subtitle">دسته‌بندی یکپارچه برای تمام تأملات، مطالب و ویدیوها</p>
            </div>
            <a class="btn btn-ghost btn-sm" href="${withBase(basePath, '/categories/')}">همه موضوعات ${renderIcon('arrowLeft', 15)}</a>
          </div>
          <div class="categories-grid">
            ${categories
              .map(
                (cat) => `
              <a class="card" href="${withBase(basePath, `/categories/${cat.slug}/`)}" style="text-decoration:none;">
                <div class="card-meta" style="justify-content:space-between;">
                  <span class="cat-icon-box">${renderIcon(cat.icon, 19)}</span>
                  <span class="badge">${toPersianDigits(cat.item_count)} محتوا</span>
                </div>
                <h3 class="card-title">${escapeHtml(cat.name_fa)}</h3>
                <p class="card-excerpt" style="font-size:0.86rem;">${escapeHtml(cat.description_fa)}</p>
              </a>
            `
              )
              .join('')}
          </div>
        </div>
      </section>

      <section class="section">
        <div class="container">
          <div class="section-header">
            <div>
              <h2 class="section-title">آخرین مطالب و پیام‌ها</h2>
              <p class="section-subtitle">پیام‌های تشویقی و مطالب کوتاه فارسی</p>
            </div>
            <a class="btn btn-ghost btn-sm" href="${withBase(basePath, '/posts/')}">مشاهده همه (${toPersianDigits(posts.length)}) ${renderIcon('arrowLeft', 15)}</a>
          </div>
          <div class="cards-grid">
            ${posts.slice(0, 3).map((item) => renderContentCard(basePath, item)).join('')}
          </div>
        </div>
      </section>
    `;

    writePage(
      '/',
      renderLayout({
        siteConfig,
        title: '',
        canonicalPath: '/',
        activeNav: 'home',
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: siteConfig.siteNameFa,
          url: siteConfig.siteUrl,
          inLanguage: 'fa',
          potentialAction: {
            '@type': 'SearchAction',
            target: `${siteConfig.siteUrl}/search/?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        },
        bodyHtml: homeBody,
      })
    );

    // ------------------------------------------------------------------------
    // 2. Paginated Lists (Devotionals, Posts, Videos)
    // ------------------------------------------------------------------------
    function generatePaginatedSection({ items, routeRoot, title, subtitle, navKey, perPage }) {
      const totalPages = Math.max(1, Math.ceil(items.length / perPage));
      const filterPanelHtml = `
        <div id="section-filter-panel" class="section-filter-collapse" data-section-filter-root data-section-scope="${escapeHtml(navKey)}" data-section-total="${items.length}" data-count-tpl="{n} از ${toPersianDigits(items.length)} مورد" hidden>
          <div class="section-filter-top">
            <span class="badge" data-section-count hidden></span>
            <div class="drp-wrap" data-section-book-picker>
              <button type="button" class="drp-trigger" data-section-book-trigger aria-haspopup="dialog" aria-expanded="false">
                ${renderIcon('bible', 16)}
                <span class="drp-trigger-text">
                  <span class="drp-trigger-preset" data-section-book-label>همه کتاب‌های مقدس</span>
                </span>
                <span class="drp-trigger-chevron" aria-hidden="true">${renderIcon('chevronDown', 14)}</span>
              </button>
              <button type="button" class="drp-clear" data-section-book-clear aria-label="پاک کردن فیلتر کتاب" title="پاک کردن فیلتر کتاب" hidden>${renderIcon('x', 14)}</button>
              <div class="drp-popover book-popover" data-section-book-popover role="dialog" aria-label="انتخاب کتاب مقدس" hidden>
                <div class="book-popover-head">
                  <div class="book-popover-search-wrap">
                    ${renderIcon('search', 15)}
                    <input type="search" class="book-popover-search" data-section-book-search placeholder="جستجوی کتاب مقدس..." aria-label="جستجوی کتاب مقدس" autocomplete="off">
                  </div>
                  <button type="button" class="drp-close-btn" data-section-book-close aria-label="بستن" data-tooltip="بستن">${renderIcon('x', 14)}</button>
                </div>
                <div class="book-popover-translations" role="group" aria-label="انتخاب ترجمه">
                  ${translations.map((t) => `<button type="button" class="book-tr-btn" data-translation-code="${escapeHtml(t.code)}" aria-pressed="false">${escapeHtml(t.code)}</button>`).join('')}
                </div>
                <div class="book-popover-list" data-section-book-list>
                  <button type="button" class="drp-preset-btn is-active" data-book="all" data-book-label="همه کتاب‌های مقدس">همه کتاب‌های مقدس</button>
                  <div class="book-group-heading" data-book-group="OT"><span>عهد عتیق</span><span class="book-group-count">${toPersianDigits(39)}</span></div>
                  ${bibleBooks.filter((b) => b.testament === 'OT').map((b) => `<button type="button" class="drp-preset-btn" data-book="${escapeHtml(b.usfm)}" data-default-book-name="${escapeHtml(b.nameFa)}" data-book-testament="OT" data-book-label="${escapeHtml(b.nameFa)}" data-book-chapters="${escapeHtml(String(b.chapters))}" data-book-search="${escapeHtml([b.nameFa, b.usfm, ...(b.aliases || [])].join(' ').toLowerCase())}">${escapeHtml(b.nameFa)}</button>`).join('')}
                  <div class="book-group-heading book-group-nt" data-book-group="NT"><span>عهد جدید</span><span class="book-group-count">${toPersianDigits(27)}</span></div>
                  ${bibleBooks.filter((b) => b.testament === 'NT').map((b) => `<button type="button" class="drp-preset-btn" data-book="${escapeHtml(b.usfm)}" data-default-book-name="${escapeHtml(b.nameFa)}" data-book-testament="NT" data-book-label="${escapeHtml(b.nameFa)}" data-book-chapters="${escapeHtml(String(b.chapters))}" data-book-search="${escapeHtml([b.nameFa, b.usfm, ...(b.aliases || [])].join(' ').toLowerCase())}">${escapeHtml(b.nameFa)}</button>`).join('')}
                  <p class="book-popover-empty" data-section-book-empty hidden>کتابی یافت نشد.</p>
                </div>
                <div class="book-popover-chapters" data-section-book-chapters></div>
              </div>
            </div>
            <div class="drp-wrap" data-section-date-picker>
              <button type="button" class="drp-trigger" data-section-date-trigger aria-haspopup="dialog" aria-expanded="false">
                ${renderIcon('calendar', 16)}
                <span class="drp-trigger-text">
                  <span class="drp-trigger-preset" data-section-date-label>همه زمان‌ها</span>
                  <span class="drp-trigger-range" data-section-date-range hidden></span>
                </span>
                <span class="drp-trigger-chevron" aria-hidden="true">${renderIcon('chevronDown', 14)}</span>
              </button>
              <button type="button" class="drp-clear" data-section-date-clear aria-label="پاک کردن فیلتر تاریخ" title="پاک کردن فیلتر تاریخ" hidden>${renderIcon('x', 14)}</button>
              <div class="drp-popover" data-section-date-popover role="dialog" aria-label="انتخاب بازه زمانی" hidden></div>
            </div>
          </div>
          <div class="filter-bar bible-filter-bar" role="region" aria-label="فیلتر محتوا">
            <div class="search-input-wrap">
              ${renderIcon('search', 16)}
              <input type="search" data-section-q data-live-search-input placeholder="جستجو در عنوان یا کلیدواژه..." aria-label="جستجو" autocomplete="off">
              <div class="live-search-dropdown" data-live-search-dropdown role="listbox" hidden></div>
            </div>
            ${
              navKey === 'videos'
                ? `<div class="select-icon-wrap">
              ${renderIcon('layers', 15)}
              <select data-section-type aria-label="نوع ویدیو">
                <option value="">همه ویدیوها و شورتس</option>
                <option value="video" data-icon="video">ویدیوها</option>
                <option value="short" data-icon="short">شورتس</option>
              </select>
            </div>`
                : ''
            }
            <div class="select-icon-wrap">
              ${renderIcon('tag', 15)}
              <select data-section-category aria-label="موضوع">
                <option value="" data-icon="categories">همه موضوعات</option>
                ${categories.map((c) => `<option value="${escapeHtml(c.slug)}" data-icon="${escapeHtml(c.icon || 'tag')}">${escapeHtml(c.name_fa)}</option>`).join('')}
              </select>
            </div>
            <div class="select-icon-wrap">
              ${renderIcon('sliders', 15)}
              <select data-section-sort aria-label="مرتب‌سازی">
                <option value="relevance">مرتبط‌ترین</option>
                <option value="date_desc">جدیدترین</option>
                <option value="date_asc">قدیمی‌ترین</option>
                <option value="title_asc">عنوان الف–ی</option>
                <option value="title_desc">عنوان ی–الف</option>
              </select>
            </div>
            <div class="filter-bar-actions">
              <button type="button" class="btn btn-primary" data-section-submit>${renderIcon('search', 15)} جستجو</button>
              <button type="button" class="btn btn-icon-reset" data-section-reset aria-label="پاک کردن" data-tooltip="پاک کردن" hidden>${renderIcon('trash', 15)}</button>
            </div>
          </div>
          <div class="search-compare-banner" data-section-compare-banner hidden></div>
        </div>
      `;
      for (let page = 1; page <= totalPages; page += 1) {
        const slice = items.slice((page - 1) * perPage, page * perPage);
        const route = page === 1 ? routeRoot : `${routeRoot}page/${page}/`;
        const body = `
          <section class="section">
            <div class="container">
              <div class="section-header">
                <div>
                  <h1 class="section-title">${escapeHtml(title)}</h1>
                  <p class="section-subtitle">${escapeHtml(subtitle)} - مجموعاً ${toPersianDigits(items.length)} مورد (صفحه ${toPersianDigits(page)} از ${toPersianDigits(totalPages)})</p>
                </div>
                <button type="button" class="btn btn-secondary btn-sm section-filter-toggle" data-section-filter-toggle aria-expanded="false" aria-controls="section-filter-panel">
                  ${renderIcon('sliders', 15)} <span>فیلترها</span>
                </button>
              </div>
              ${filterPanelHtml}
              ${
                slice.length > 0
                  ? `<div class="cards-grid" data-section-grid>${slice.map((item) => renderContentCard(basePath, item)).join('')}</div>`
                  : `<div class="empty-state" data-section-grid>هنوز محتوایی در این بخش ثبت نشده است.</div>`
              }
              <div class="empty-state" data-section-empty hidden>
                <p style="margin:0 0 0.75rem;">موردی با این فیلترها پیدا نشد.</p>
                <button type="button" class="btn btn-secondary btn-sm" data-section-reset>${renderIcon('trash', 14)} پاک کردن فیلتر</button>
              </div>
              <div data-section-pagination>${renderPagination(basePath, routeRoot, page, totalPages)}</div>
            </div>
          </section>
        `;
        writePage(
          route,
          renderLayout({
            siteConfig,
            title: page === 1 ? title : `${title} - صفحه ${toPersianDigits(page)}`,
            description: subtitle,
            canonicalPath: route,
            activeNav: navKey,
            bodyHtml: body,
          })
        );
      }
    }

    generatePaginatedSection({
      items: devotionals,
      routeRoot: '/devotionals/',
      title: 'تأملات روزانه',
      subtitle: 'آرشیو تأملات فارسی با ارجاعات کتاب مقدس',
      navKey: 'devotionals',
      perPage: siteConfig.pagination.devotionalsPerPage,
    });

    generatePaginatedSection({
      items: posts,
      routeRoot: '/posts/',
      title: 'مطالب و پیام‌ها',
      subtitle: 'پیام‌های کوتاه و مطالب تشویقی فارسی',
      navKey: 'posts',
      perPage: siteConfig.pagination.postsPerPage,
    });

    generatePaginatedSection({
      items: videos,
      routeRoot: '/videos/',
      title: 'ویدیوها و شورت‌های یوتیوب',
      subtitle: 'آرشیو کامل ویدیوهای فارسی با پخش ایمن دو کلیکی',
      navKey: 'videos',
      perPage: siteConfig.pagination.videosPerPage,
    });

    // ------------------------------------------------------------------------
    // 3. Individual SEO Detail Pages (Devotionals, Posts, Videos)
    // ------------------------------------------------------------------------
    for (const item of allContents) {
      const route =
        item.content_type === 'devotional'
          ? `/devotionals/${item.slug}/`
          : item.content_type === 'video' || item.content_type === 'short'
            ? `/videos/${item.slug}/`
            : `/posts/${item.slug}/`;
      const isVideo = item.content_type === 'video' || item.content_type === 'short';
      const navKey =
        item.content_type === 'devotional' ? 'devotionals' : isVideo ? 'videos' : 'posts';

      const refsHtml =
        item.bibleReferences.length > 0
          ? `
            <div style="margin-top:1.5rem;">
              <h2 style="font-size:1rem;margin:0 0 0.6rem;">ارجاعات کتاب مقدس در این مطلب:</h2>
              <div class="bible-ref-chips">
                ${item.bibleReferences
                  .map(
                    (ref) => `
                  <button type="button" class="bible-ref-chip"
                    data-open-bible-modal
                    data-ref-display="${escapeHtml(ref.display_fa)}"
                    data-ref-path="${escapeHtml(ref.bible_com_path)}">
                    ${renderIcon('bible', 14)} ${escapeHtml(ref.display_fa)}
                  </button>
                `
                  )
                  .join('')}
              </div>
            </div>
          `
          : '';

      const sectionLabel =
        item.content_type === 'devotional'
          ? 'تأملات روزانه'
          : isVideo
            ? 'ویدیوها'
            : 'مطالب و پیام‌ها';
      const sectionHref =
        item.content_type === 'devotional'
          ? '/devotionals/'
          : isVideo
            ? '/videos/'
            : '/posts/';
      const primaryCatSlug = item.categories?.[0]?.slug;
      const relatedItems = primaryCatSlug
        ? allContents
            .filter(
              (other) =>
                other.id !== item.id && other.categories.some((c) => c.slug === primaryCatSlug)
            )
            .slice(0, 3)
        : [];

      const itemShort = shortInfoForKey(
        item.source_id ? `content:${item.source_id}` : `content:slug:${item.slug}`
      );
      const detailBody = `
        <section class="section">
          <div class="container prose-container">
            <nav class="breadcrumb" aria-label="مسیر صفحه">
              <a href="${withBase(basePath, '/')}">خانه</a>
              <span class="breadcrumb-sep" aria-hidden="true">/</span>
              <a href="${withBase(basePath, sectionHref)}">${escapeHtml(sectionLabel)}</a>
              <span class="breadcrumb-sep" aria-hidden="true">/</span>
              <span aria-current="page">${escapeHtml(item.title)}</span>
            </nav>

            <article class="prose-card">
              <div class="card-meta" style="margin-bottom:0.8rem;">
                <span class="badge">${escapeHtml(CONTENT_TYPE_LABELS[item.content_type] || item.content_type)}</span>
                ${renderDualDate(item.published_at)}
                ${item.categories
                  .map(
                    (cat) =>
                      `<a class="badge badge-neutral" href="${withBase(basePath, `/categories/${cat.slug}/`)}">${escapeHtml(cat.name_fa)}</a>`
                  )
                  .join('')}
              </div>
              ${
                isVideo && item.playlist_title
                  ? `<div style="margin:-0.25rem 0 0.9rem;display:flex;flex-wrap:wrap;gap:0.45rem;"><a class="badge badge-accent" href="${withBase(basePath, `/search/?q=${encodeURIComponent(item.playlist_title)}`)}" title="مجموعه / فهرست پخش">${renderIcon('video', 13)} ${escapeHtml(item.playlist_title)}</a></div>`
                  : ''
              }

              <h1 style="margin:0 0 1.2rem;font-size:clamp(1.45rem,2.5vw,1.95rem);line-height:1.4;">${escapeHtml(item.title)}</h1>

              ${
                isVideo && item.youtube_video_id
                  ? `<div class="yt-embed-box" data-yt-embed="${escapeHtml(item.youtube_video_id)}" data-yt-title="${escapeHtml(item.title)}" style="margin-bottom:1.35rem;"></div>`
                  : ''
              }

              <div class="prose-body text-justify">
                ${
                  isVideo && item.body_markdown
                    ? sanitizeTextToHtml(cleanFarsiVideoDescription(item.body_markdown))
                    : item.body_html || `<p>${escapeHtml(item.description)}</p>`
                }
              </div>

              ${
                isVideo && item.ai_summary
                  ? `<div class="notice-box" style="margin:1.25rem 0;">
                      <strong>خلاصه هوش مصنوعی (ویدیو):</strong>
                      <p class="text-justify" style="margin:0.35rem 0 0;">${escapeHtml(item.ai_summary)}</p>
                    </div>`
                  : ''
              }

              ${
                isVideo
                  ? `
                <section class="share-bar" aria-label="کانال‌های رسمی">
                  <div class="share-bar-header">
                    <span class="share-bar-label">${renderIcon('globe', 16)} <span>کانال‌های رسمی</span></span>
                  </div>
                  <div class="share-buttons">
                    <a class="share-btn" href="${escapeHtml(siteConfig.officialFarsiUrl)}" target="_blank" rel="noopener noreferrer" aria-label="وب‌سایت رسمی فارسی (tv.joycemeyer.org)" title="وب‌سایت رسمی فارسی (tv.joycemeyer.org)">${renderIcon('globe', 18)}</a>
                    <a class="share-btn" href="${escapeHtml(siteConfig.facebookUrl)}" target="_blank" rel="noopener noreferrer" aria-label="فیسبوک فارسی" title="فیسبوک فارسی">${renderIcon('facebook', 18)}</a>
                    <a class="share-btn" href="${escapeHtml(siteConfig.instagramUrl)}" target="_blank" rel="noopener noreferrer" aria-label="اینستاگرام فارسی" title="اینستاگرام فارسی">${renderIcon('instagram', 18)}</a>
                    <a class="share-btn" href="${escapeHtml(siteConfig.youtubeChannelUrl)}" target="_blank" rel="noopener noreferrer" aria-label="یوتیوب رسمی فارسی" title="یوتیوب رسمی فارسی">${renderIcon('video', 18)}</a>
                  </div>
                </section>
              `
                  : ''
              }

              ${refsHtml}

              ${renderShareBar({ title: item.title, shortUrl: itemShort.shortUrl })}

              <div class="notice-box" style="margin-top:1.75rem;">
                <strong>منبع و حق نشر:</strong>
                <p style="margin:0.35rem 0 0.65rem;">${escapeHtml(item.copyright_notice_fa || 'منبع اصلی: Joyce Meyer Ministries Farsi')}</p>
                <div class="source-actions">
                  ${item.devotional_url && item.devotional_url.trim() !== (item.external_url || '').trim() ? `<a class="btn btn-secondary btn-sm" href="${escapeHtml(sanitizeSafeUrl(item.devotional_url))}" target="_blank" rel="noopener noreferrer">${renderIcon('external', 14)} مشاهده تأمل در وب‌سایت اصلی</a>` : ''}
                  ${item.external_url ? `<a class="btn btn-secondary btn-sm" href="${escapeHtml(sanitizeSafeUrl(item.external_url))}" target="_blank" rel="noopener noreferrer">${renderIcon('external', 14)} ${isVideo ? 'مشاهده در یوتیوب' : 'مشاهده منبع اصلی'}</a>` : item.devotional_url ? `<a class="btn btn-secondary btn-sm" href="${escapeHtml(sanitizeSafeUrl(item.devotional_url))}" target="_blank" rel="noopener noreferrer">${renderIcon('external', 14)} مشاهده منبع اصلی</a>` : ''}
                </div>
              </div>
            </article>
          </div>
          ${
            relatedItems.length > 0
              ? `
            <div class="container" style="margin-top:2.5rem;">
              <div class="section-header">
                <h2 class="section-title" style="font-size:1.22rem;">مطالب و ویدیوهای مرتبط</h2>
              </div>
              <div class="cards-grid">
                ${relatedItems.map((rel) => renderContentCard(basePath, rel)).join('')}
              </div>
            </div>
          `
              : ''
          }
        </section>
      `;

      writePage(
        route,
        renderLayout({
          siteConfig,
          title: item.title,
          description: item.description,
          canonicalPath: route,
          activeNav: navKey,
          ogImage: resolvePreviewImage(siteConfig, basePath, item),
          ogType: isVideo ? 'video.other' : 'article',
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': isVideo ? 'VideoObject' : 'Article',
            headline: item.title,
            name: item.title,
            description: item.description,
            datePublished: item.published_at,
            inLanguage: 'fa',
            author: { '@type': 'Person', name: item.author },
          },
          bodyHtml: detailBody,
        })
      );
    }

    // ------------------------------------------------------------------------
    // 4. Categories Overview & Category Detail Pages
    // ------------------------------------------------------------------------
    const categoriesBody = `
      <section class="section">
        <div class="container">
          <div class="section-header">
            <div>
              <h1 class="section-title">موضوعات و دسته‌بندی‌ها</h1>
              <p class="section-subtitle">دسته‌بندی یکپارچه برای تأملات، مطالب و ویدیوهای فارسی</p>
            </div>
          </div>
          <div class="categories-grid">
            ${categories
              .map(
                (cat) => `
              <a class="card" href="${withBase(basePath, `/categories/${cat.slug}/`)}" style="text-decoration:none;">
                <div class="card-meta" style="justify-content:space-between;">
                  <span class="cat-icon-box">${renderIcon(cat.icon, 19)}</span>
                  <span class="badge">${toPersianDigits(cat.item_count)} محتوا</span>
                </div>
                <h2 class="card-title">${escapeHtml(cat.name_fa)}</h2>
                <p class="card-excerpt">${escapeHtml(cat.description_fa)}</p>
              </a>
            `
              )
              .join('')}
          </div>
        </div>
      </section>
    `;
    writePage(
      '/categories/',
      renderLayout({
        siteConfig,
        title: 'موضوعات',
        canonicalPath: '/categories/',
        activeNav: 'categories',
        bodyHtml: categoriesBody,
      })
    );

    for (const cat of categories) {
      const catItems = allContents.filter((c) => c.categories.some((cc) => cc.slug === cat.slug));
      const route = `/categories/${cat.slug}/`;
      const catShort = shortInfoForKey(`category:${cat.slug}`);
      const body = `
        <section class="section">
          <div class="container">
            <div class="section-header">
              <div>
                <h1 class="section-title">${escapeHtml(cat.name_fa)}</h1>
                <p class="section-subtitle">${escapeHtml(cat.description_fa)} (${toPersianDigits(catItems.length)} محتوا)</p>
              </div>
              <a class="btn btn-secondary btn-sm" href="${withBase(basePath, `/search/?category=${cat.slug}`)}">${renderIcon('search', 14)} فیلتر پیشرفته در جستجو</a>
            </div>
            ${renderShareBar({ title: cat.name_fa, shortUrl: catShort.shortUrl })}
            <div class="cards-grid">
              ${catItems.slice(0, 36).map((item) => renderContentCard(basePath, item)).join('')}
            </div>
          </div>
        </section>
      `;
      writePage(
        route,
        renderLayout({
          siteConfig,
          title: cat.name_fa,
          description: cat.description_fa,
          canonicalPath: route,
          activeNav: 'categories',
          bodyHtml: body,
        })
      );
    }

    // ------------------------------------------------------------------------
    // 5. Bible Section (/bible/ & /bible/[usfm]/)
    // ------------------------------------------------------------------------
    const refsByBook = new Map();
    const allRefs = db
      .prepare(`
        SELECT br.*, COUNT(cbr.content_id) AS linked_count
        FROM bible_references br
        LEFT JOIN content_bible_references cbr ON cbr.bible_reference_id = br.id
        GROUP BY br.id
        ORDER BY br.chapter ASC, br.verse_start ASC
      `)
      .all();

    for (const r of allRefs) {
      if (!refsByBook.has(r.book_code)) refsByBook.set(r.book_code, []);
      refsByBook.get(r.book_code).push(r);
    }

    const otBooks = bibleBooks.filter((b) => b.testament === 'OT');
    const ntBooks = bibleBooks.filter((b) => b.testament === 'NT');

    const bibleBody = `
      <section class="section">
        <div class="container">
          <div class="section-header">
            <div>
              <h1 class="section-title">کتاب مقدس فارسی و یکپارچه‌سازی Bible.com</h1>
              <p class="section-subtitle">انتخاب ترجمه فارسی، مرور ۶۶ کتاب کتاب مقدس و مشاهده تأملات مرتبط با هر آیه</p>
            </div>
          </div>

          <div style="margin-bottom:1.75rem;">
            <h2 style="font-size:1.1rem;margin:0 0 0.75rem;">انتخاب ترجمه فارسی (<bdi dir="ltr">NMV · PCB · TPV</bdi>)</h2>
            ${renderTranslationSelector(translations)}
          </div>

          <div class="notice-box notice-box-warning" style="margin-bottom:1.5rem;">
            <strong>احترام به حق نشر کتاب مقدس:</strong>
            متن کامل هیچ ترجمه‌ای بدون مجوز رسمی ناشر در پایگاه داده ذخیره یا نمایش داده نمی‌شود. با انتخاب هر کتاب یا آیه، لینک مستقیم به نسخه منتخب در <a href="https://www.bible.com/fa/bible/" target="_blank" rel="noopener noreferrer">Bible.com</a> همراه با تأملات مرتبط نمایش داده می‌شود.
          </div>

          <div class="filter-bar" style="margin-bottom:1.75rem;">
            <label class="sr-only" for="bible-book-filter">جستجوی سریع نام کتاب مقدس</label>
            <input id="bible-book-filter" type="search" placeholder="جستجوی سریع نام کتاب (مثلاً: یوحنا، مزامیر، رومیان، فیلیپیان)..." autocomplete="off" style="width:100%;">
          </div>

          <h2 style="font-size:1.2rem;margin:0 0 0.9rem;">عهد جدید (۲۷ کتاب)</h2>
          <div class="books-grid" style="margin-bottom:2rem;">
            ${ntBooks
              .map((b) => {
                const count = (refsByBook.get(b.usfm) || []).length;
                const tag = count > 0 ? 'a' : 'span';
                const attrs = count > 0
                  ? `href="${withBase(basePath, `/bible/${b.usfm.toLowerCase()}/`)}"`
                  : 'aria-disabled="true"';
                return `<${tag} class="book-tile${count === 0 ? ' is-empty' : ''}" data-book-usfm="${escapeHtml(b.usfm)}" data-default-book-name="${escapeHtml(b.nameFa)}" data-book-name="${escapeHtml(b.nameFa)}" ${attrs}>
                  <span>${escapeHtml(b.nameFa)}</span>
                  <span class="badge ${count > 0 ? 'badge-accent' : 'badge-neutral'}">${toPersianDigits(count > 0 ? count : b.chapters)}</span>
                </${tag}>`;
              })
              .join('')}
          </div>

          <h2 style="font-size:1.2rem;margin:0 0 0.9rem;">عهد عتیق (۳۹ کتاب)</h2>
          <div class="books-grid">
            ${otBooks
              .map((b) => {
                const count = (refsByBook.get(b.usfm) || []).length;
                const tag = count > 0 ? 'a' : 'span';
                const attrs = count > 0
                  ? `href="${withBase(basePath, `/bible/${b.usfm.toLowerCase()}/`)}"`
                  : 'aria-disabled="true"';
                return `<${tag} class="book-tile${count === 0 ? ' is-empty' : ''}" data-book-usfm="${escapeHtml(b.usfm)}" data-default-book-name="${escapeHtml(b.nameFa)}" data-book-name="${escapeHtml(b.nameFa)}" ${attrs}>
                  <span>${escapeHtml(b.nameFa)}</span>
                  <span class="badge ${count > 0 ? 'badge-accent' : 'badge-neutral'}">${toPersianDigits(count > 0 ? count : b.chapters)}</span>
                </${tag}>`;
              })
              .join('')}
          </div>
        </div>
      </section>
    `;
    writePage(
      '/bible/',
      renderLayout({
        siteConfig,
        title: 'کتاب مقدس فارسی',
        canonicalPath: '/bible/',
        activeNav: 'bible',
        bodyHtml: bibleBody,
      })
    );

    for (const book of bibleBooks) {
      const bookRefs = refsByBook.get(book.usfm) || [];
      const linkedContents = allContents.filter((c) =>
        c.bibleReferences.some((r) => r.book_code === book.usfm)
      );
      const route = `/bible/${book.usfm.toLowerCase()}/`;

      const chaptersHtml = Array.from({ length: book.chapters }, (_, i) => i + 1)
        .map(
          (ch) => `
          <a class="page-link"
            data-bible-path="${escapeHtml(book.usfm)}.${ch}"
            href="https://www.bible.com/fa/bible/${escapeHtml(defaultTranslation.youversion_version_id)}/${escapeHtml(book.usfm)}.${ch}"
            target="_blank" rel="noopener noreferrer"
            title="مطالعه فصل ${toPersianDigits(ch)} در Bible.com">${toPersianDigits(ch)}</a>
        `
        )
        .join('');

      const bookBody = `
        <section class="section">
          <div class="container">
            <div class="section-header">
              <div>
                <h1 class="section-title">کتاب ${escapeHtml(book.nameFa)}</h1>
                <p class="section-subtitle">${toPersianDigits(book.chapters)} فصل · ${toPersianDigits(bookRefs.length)} ارجاع ثبت‌شده در تأملات و ویدیوها</p>
              </div>
              <a class="btn btn-secondary btn-sm" href="${withBase(basePath, '/bible/')}">${renderIcon('arrowRight', 14)} بازگشت به فهرست کتاب‌ها</a>
            </div>

            <div style="margin-bottom:1.5rem;">
              ${renderTranslationSelector(translations)}
            </div>

            <h2 style="font-size:1.1rem;margin:0 0 0.75rem;">مطالعه فصل‌ها در Bible.com</h2>
            <div style="display:flex;flex-wrap:wrap;gap:0.45rem;margin-bottom:2rem;">
              ${chaptersHtml}
            </div>

            ${
              bookRefs.length > 0
                ? `
              <h2 style="font-size:1.1rem;margin:0 0 0.75rem;">آیات ارجاع‌شده از کتاب ${escapeHtml(book.nameFa)}</h2>
              <div class="bible-ref-chips" style="margin-bottom:2rem;">
                ${bookRefs
                  .map(
                    (ref) => `
                  <button type="button" class="bible-ref-chip"
                    data-open-bible-modal
                    data-ref-display="${escapeHtml(ref.display_fa)}"
                    data-ref-path="${escapeHtml(ref.bible_com_path)}">
                    ${renderIcon('bible', 14)} ${escapeHtml(ref.display_fa)}
                  </button>
                `
                  )
                  .join('')}
              </div>
            `
                : ''
            }

            ${
              linkedContents.length > 0
                ? (() => {
                    const sortedRefs = [...bookRefs].sort(
                      (a, b) =>
                        (a.chapter - b.chapter) ||
                        ((a.verse_start || 0) - (b.verse_start || 0)) ||
                        ((a.verse_end || 0) - (b.verse_end || 0))
                    );
                    const refCounts = new Map();
                    const chapterCounts = new Map();
                    for (const item of linkedContents) {
                      const seen = new Set();
                      const seenCh = new Set();
                      for (const r of item.bibleReferences) {
                        if (r.book_code === book.usfm && r.ref_key && !seen.has(r.ref_key)) {
                          seen.add(r.ref_key);
                          refCounts.set(r.ref_key, (refCounts.get(r.ref_key) || 0) + 1);
                        }
                        if (r.book_code === book.usfm && r.chapter && !seenCh.has(r.chapter)) {
                          seenCh.add(r.chapter);
                          chapterCounts.set(r.chapter, (chapterCounts.get(r.chapter) || 0) + 1);
                        }
                      }
                    }
                    const chaptersTotal = Number(book.chapters || 0);
                    return `
              <div data-bible-filter-root data-book-usfm="${escapeHtml(book.usfm)}" data-total="${linkedContents.length}" data-count-tpl="{n} از ${toPersianDigits(linkedContents.length)} مورد" data-fa-digits="1">
                <div class="bible-results-header">
                  <h2 style="font-size:1.15rem;margin:0;">تأملات و ویدیوهای مرتبط با ${escapeHtml(book.nameFa)}</h2>
                  <span class="badge" data-bible-count>${toPersianDigits(linkedContents.length)} از ${toPersianDigits(linkedContents.length)} مورد</span>
                </div>
                <div class="search-date-bar">
                  <div class="drp-wrap" data-bible-verse-picker>
                    <button type="button" class="drp-trigger" data-verse-trigger aria-haspopup="dialog" aria-expanded="false">
                      ${renderIcon('bible', 16)}
                      <span class="drp-trigger-text">
                        <span class="drp-trigger-preset" data-verse-label>همه باب‌ها</span>
                      </span>
                      <span class="drp-trigger-chevron" aria-hidden="true">${renderIcon('chevronDown', 14)}</span>
                    </button>
                    <button type="button" class="drp-clear" data-verse-clear aria-label="پاک کردن فیلتر باب" title="پاک کردن فیلتر باب" hidden>${renderIcon('x', 14)}</button>
                    <div class="drp-popover book-popover" data-verse-popover role="dialog" aria-label="انتخاب باب" hidden>
                      <div class="book-popover-head">
                        <div class="book-popover-search-wrap">
                          ${renderIcon('search', 15)}
                          <input type="search" class="book-popover-search" data-verse-search placeholder="جستجوی باب..." aria-label="جستجوی باب" autocomplete="off">
                        </div>
                        <button type="button" class="drp-close-btn" data-verse-close aria-label="بستن" data-tooltip="بستن">${renderIcon('x', 14)}</button>
                      </div>
                      <div class="book-popover-translations" role="group" aria-label="انتخاب ترجمه">
                        ${translations.map((t) => `<button type="button" class="book-tr-btn" data-translation-code="${escapeHtml(t.code)}" aria-pressed="false">${escapeHtml(t.code)}</button>`).join('')}
                      </div>
                      <div class="book-popover-list">
                        <div class="book-group-heading"><span>عهد عتیق</span><span class="book-group-count">۳۹</span></div>
                        ${otBooks.map((b) => b.usfm === book.usfm
                          ? `<button type="button" class="drp-preset-btn is-active" data-book-active="1" data-book-usfm="${escapeHtml(b.usfm)}" data-default-book-name="${escapeHtml(b.nameFa)}">${escapeHtml(b.nameFa)}</button>`
                          : `<button type="button" class="drp-preset-btn is-disabled" data-book-usfm="${escapeHtml(b.usfm)}" data-default-book-name="${escapeHtml(b.nameFa)}" disabled aria-disabled="true">${escapeHtml(b.nameFa)}</button>`).join('')}
                        <div class="book-group-heading book-group-nt"><span>عهد جدید</span><span class="book-group-count">۲۷</span></div>
                        ${ntBooks.map((b) => b.usfm === book.usfm
                          ? `<button type="button" class="drp-preset-btn is-active" data-book-active="1" data-book-usfm="${escapeHtml(b.usfm)}" data-default-book-name="${escapeHtml(b.nameFa)}">${escapeHtml(b.nameFa)}</button>`
                          : `<button type="button" class="drp-preset-btn is-disabled" data-book-usfm="${escapeHtml(b.usfm)}" data-default-book-name="${escapeHtml(b.nameFa)}" disabled aria-disabled="true">${escapeHtml(b.nameFa)}</button>`).join('')}
                      </div>
                      <div class="book-popover-chapters" data-verse-list>
                        <div class="book-chapters-head">
                          <h4 class="book-chapters-title">${escapeHtml(book.nameFa)} · ${toPersianDigits(chaptersTotal)} باب</h4>
                          <button type="button" class="book-chapters-all is-active" data-verse-value="" data-verse-text="همه باب‌ها">همه باب‌ها</button>
                        </div>
                        <div class="book-chapters-grid">
                          ${Array.from({ length: chaptersTotal }, (_, i) => {
                            const ch = i + 1;
                            const cnt = chapterCounts.get(ch) || 0;
                            const badgeHtml = cnt > 0 ? `<span class="book-chapter-badge">${toPersianDigits(cnt)}</span>` : '';
                            return `<button type="button" class="book-chapter-btn${cnt === 0 ? ' is-empty' : ''}" data-verse-value="${ch}" data-verse-text="${escapeHtml(book.nameFa)} ${toPersianDigits(ch)}${cnt ? ` (${toPersianDigits(cnt)})` : ''}" data-verse-search="${ch} ${toPersianDigits(ch)}">${toPersianDigits(ch)}${badgeHtml}</button>`;
                          }).join('')}
                        </div>
                        <p class="book-popover-empty" data-verse-empty hidden>بابی یافت نشد.</p>
                      </div>
                    </div>
                  </div>
                  <div class="drp-wrap" data-bible-date-picker>
                    <button type="button" class="drp-trigger" data-bible-date-trigger aria-haspopup="dialog" aria-expanded="false">
                      ${renderIcon('calendar', 16)}
                      <span class="drp-trigger-text">
                        <span class="drp-trigger-preset" data-bible-date-label>همه زمان‌ها</span>
                        <span class="drp-trigger-range" data-bible-date-range hidden></span>
                      </span>
                      <span class="drp-trigger-chevron" aria-hidden="true">${renderIcon('chevronDown', 14)}</span>
                    </button>
                    <button type="button" class="drp-clear" data-bible-date-clear aria-label="پاک کردن فیلتر تاریخ" title="پاک کردن فیلتر تاریخ" hidden>${renderIcon('x', 14)}</button>
                    <div class="drp-popover" data-bible-date-popover role="dialog" aria-label="انتخاب بازه زمانی" hidden></div>
                  </div>
                </div>
                <div class="filter-bar bible-filter-bar" role="region" aria-label="فیلتر بر اساس آیه، نوع محتوا و مرتب‌سازی">
                  <div class="search-input-wrap">
                    ${renderIcon('search', 16)}
                    <input type="search" data-bible-q placeholder="فیلتر بر اساس عنوان یا کلمه کلیدی..." aria-label="جستجو در نتایج" autocomplete="off" data-live-search-input>
                    <div class="live-search-dropdown" data-live-search-dropdown role="listbox" hidden></div>
                  </div>
                  <div class="select-icon-wrap">
                    ${renderIcon('layers', 15)}
                    <select data-bible-type aria-label="نوع محتوا">
                      <option value="">همه انواع</option>
                      <option value="devotional">تأملات روزانه</option>
                      <option value="video">ویدیوها</option>
                      <option value="short">کوتاه (Shorts)</option>
                      <option value="post">مطالب</option>
                    </select>
                  </div>
                  <div class="select-icon-wrap">
                    ${renderIcon('tag', 15)}
                    <select data-bible-category aria-label="فیلتر موضوع">
                      <option value="" data-icon="categories">همه موضوعات</option>
                      ${categories.map((c) => `<option value="${escapeHtml(c.slug)}" data-icon="${escapeHtml(c.icon || 'tag')}">${escapeHtml(c.name_fa)}</option>`).join('')}
                    </select>
                  </div>
                  <div class="select-icon-wrap">
                    ${renderIcon('sliders', 15)}
                    <select data-bible-sort aria-label="مرتب‌سازی">
                      <option value="relevance">مرتبط‌ترین</option>
                      <option value="date_desc">جدیدترین</option>
                      <option value="date_asc">قدیمی‌ترین</option>
                      <option value="title_asc">عنوان (الف–ی)</option>
                      <option value="title_desc">عنوان (ی–الف)</option>
                    </select>
                  </div>
                  <div class="filter-bar-actions">
                    <button type="button" class="btn btn-primary" data-bible-submit>${renderIcon('search', 16)} جستجو</button>
                    <button type="button" class="btn btn-icon-reset" data-bible-reset aria-label="پاک کردن فیلترها" data-tooltip="پاک کردن فیلترها" hidden>${renderIcon('trash', 16)}</button>
                  </div>
                </div>
                <div class="search-compare-banner" data-bible-compare-banner hidden></div>
                <div class="cards-grid" data-bible-grid>
                  ${linkedContents
                    .map((item, idx) => {
                      const refKeys = Array.from(
                        new Set(item.bibleReferences.filter((r) => r.book_code === book.usfm && r.ref_key).map((r) => r.ref_key))
                      );
                      const refTexts = item.bibleReferences.filter((r) => r.book_code === book.usfm).map((r) => r.display_fa).join(' ');
                      const catSlugs = (item.categories || []).map((c) => c.slug).filter(Boolean);
                      const searchHay = normalizePersian(
                        `${item.title || ''} ${item.description || ''} ${item.playlist_title || ''} ${(item.body_markdown || '').slice(0, 600)} ${item.ai_summary || ''} ${refTexts}`
                      );
                      return `<div class="bible-card-slot" data-bible-card data-type="${escapeHtml(item.content_type || '')}" data-date="${escapeHtml(item.published_at || '')}" data-title="${escapeHtml((item.title || '').toLowerCase())}" data-refs="|${escapeHtml(refKeys.join('|'))}|" data-categories="|${escapeHtml(catSlugs.join('|'))}|" data-search="${escapeHtml(searchHay)}"${idx >= 12 ? ' hidden' : ''}>${renderContentCard(basePath, item)}</div>`;
                    })
                    .join('')}
                </div>
                <div class="empty-state" data-bible-empty hidden>
                  <p style="margin:0 0 0.75rem;">موردی با این فیلترها پیدا نشد.</p>
                  <button type="button" class="btn btn-secondary btn-sm" data-bible-reset>${renderIcon('trash', 14)} پاک کردن فیلتر</button>
                </div>
                <nav class="pagination" data-bible-pagination aria-label="صفحه‌بندی"></nav>
              </div>
            `;
                  })()
                : `<div class="empty-state">هنوز تأملی با ارجاع مستقیم به کتاب ${escapeHtml(book.nameFa)} ثبت نشده است.</div>`
            }
          </div>
        </section>
      `;

      writePage(
        route,
        renderLayout({
          siteConfig,
          title: `کتاب مقدس: ${book.nameFa}`,
          canonicalPath: route,
          activeNav: 'bible',
          bodyHtml: bookBody,
        })
      );
    }

    // ------------------------------------------------------------------------
    // 6. Global Search Page (/search/)
    // ------------------------------------------------------------------------
    const searchBody = `
      <section class="section">
        <div class="container">
          <div class="section-header">
            <div>
              <h1 class="section-title">جستجوی سراسری</h1>
              <p class="section-subtitle">جستجوی هوشمند فارسی در تأملات، مطالب، ویدیوها، موضوعات و ارجاعات کتاب مقدس</p>
            </div>
          </div>

          <div class="search-date-bar">
            <div id="bible-book-picker" class="drp-wrap">
              <button type="button" id="book-trigger" class="drp-trigger" aria-haspopup="dialog" aria-expanded="false">
                ${renderIcon('bible', 16)}
                <span class="drp-trigger-text">
                  <span class="drp-trigger-preset" id="book-trigger-label">همه کتاب‌های کتاب مقدس</span>
                </span>
                <span class="drp-trigger-chevron" aria-hidden="true">${renderIcon('chevronDown', 14)}</span>
              </button>
              <button type="button" id="book-clear" class="drp-clear" aria-label="پاک کردن فیلتر کتاب" title="پاک کردن فیلتر کتاب" hidden>${renderIcon('x', 14)}</button>
              <div id="book-popover" class="drp-popover book-popover" role="dialog" aria-label="انتخاب کتاب کتاب مقدس" hidden>
                <div class="book-popover-head">
                  <div class="book-popover-search-wrap">
                    ${renderIcon('search', 15)}
                    <input id="book-popover-search" type="search" class="book-popover-search" placeholder="جستجوی نام کتاب..." aria-label="جستجوی نام کتاب" autocomplete="off">
                  </div>
                  <button type="button" id="book-popover-close" class="drp-close-btn" aria-label="بستن" data-tooltip="بستن">${renderIcon('x', 14)}</button>
                </div>
                <div class="book-popover-translations" role="group" aria-label="انتخاب ترجمه">
                  ${translations.map((t) => `<button type="button" class="book-tr-btn" data-translation-code="${escapeHtml(t.code)}" aria-pressed="false">${escapeHtml(t.code)}</button>`).join('')}
                </div>
                <div id="book-popover-list" class="book-popover-list">
                  <button type="button" class="drp-preset-btn is-active" data-book="all" data-book-label="همه کتاب‌های کتاب مقدس">همه کتاب‌های کتاب مقدس</button>
                  <div class="book-group-heading" data-book-group="OT"><span>عهد عتیق</span><span class="book-group-count">۳۹</span></div>
                  ${bibleBooks.filter((b) => b.testament === 'OT').map((b) => `<button type="button" class="drp-preset-btn" data-book="${escapeHtml(b.usfm)}" data-default-book-name="${escapeHtml(b.nameFa)}" data-book-testament="OT" data-book-label="${escapeHtml(b.nameFa)}" data-book-chapters="${escapeHtml(String(b.chapters))}" data-book-search="${escapeHtml([b.nameFa, b.usfm, ...(b.aliases || [])].join(' ').toLowerCase())}">${escapeHtml(b.nameFa)}</button>`).join('')}
                  <div class="book-group-heading book-group-nt" data-book-group="NT"><span>عهد جدید</span><span class="book-group-count">۲۷</span></div>
                  ${bibleBooks.filter((b) => b.testament === 'NT').map((b) => `<button type="button" class="drp-preset-btn" data-book="${escapeHtml(b.usfm)}" data-default-book-name="${escapeHtml(b.nameFa)}" data-book-testament="NT" data-book-label="${escapeHtml(b.nameFa)}" data-book-chapters="${escapeHtml(String(b.chapters))}" data-book-search="${escapeHtml([b.nameFa, b.usfm, ...(b.aliases || [])].join(' ').toLowerCase())}">${escapeHtml(b.nameFa)}</button>`).join('')}
                  <p id="book-popover-empty" class="book-popover-empty" hidden>کتابی یافت نشد.</p>
                </div>
                <div id="book-popover-chapters" class="book-popover-chapters"></div>
              </div>
            </div>
            <div id="date-range-picker" class="drp-wrap">
              <button type="button" id="drp-trigger" class="drp-trigger" aria-haspopup="dialog" aria-expanded="false">
                ${renderIcon('calendar', 16)}
                <span class="drp-trigger-text">
                  <span class="drp-trigger-preset" id="drp-preset-label">همه زمان‌ها</span>
                  <span class="drp-trigger-range" id="drp-range-label" hidden></span>
                </span>
                <span class="drp-trigger-chevron" aria-hidden="true">${renderIcon('chevronDown', 14)}</span>
              </button>
              <button type="button" id="drp-clear" class="drp-clear" aria-label="پاک کردن فیلتر تاریخ" title="پاک کردن فیلتر تاریخ" hidden>${renderIcon('x', 14)}</button>
              <div id="drp-popover" class="drp-popover" role="dialog" aria-label="انتخاب بازه زمانی" hidden></div>
            </div>
          </div>

          <form id="global-search-form" class="filter-bar" role="search">
            <label class="sr-only" for="search-q">عبارت جستجو</label>
            <div class="search-input-wrap">
              ${renderIcon('search', 16)}
              <input id="search-q" type="search" name="q" placeholder="مثلاً: آرامش، بخشش، یوحنا، ایمان..." autocomplete="off" data-live-search-input>
              <div class="live-search-dropdown" data-live-search-dropdown role="listbox" hidden></div>
            </div>
            <div class="select-icon-wrap">
              ${renderIcon('layers', 15)}
              <select id="search-type" name="type" aria-label="فیلتر نوع محتوا">
                <option value="all">همه نوع محتوا</option>
                <option value="devotional">تأملات روزانه</option>
                <option value="post">مطالب و پیام‌ها</option>
                <option value="video">ویدیوها</option>
                <option value="short">ویدیوهای کوتاه</option>
              </select>
            </div>
            <div class="select-icon-wrap">
              ${renderIcon('tag', 15)}
              <select id="search-category" name="category" aria-label="فیلتر موضوع">
                <option value="all" data-icon="categories">همه موضوعات</option>
                ${categories.map((c) => `<option value="${escapeHtml(c.slug)}" data-icon="${escapeHtml(c.icon || 'tag')}">${escapeHtml(c.name_fa)}</option>`).join('')}
              </select>
            </div>
            <div class="select-icon-wrap">
              ${renderIcon('sliders', 15)}
              <select id="search-sort" name="sort" aria-label="مرتب‌سازی">
                <option value="relevance">مرتبط‌ترین</option>
                <option value="date_desc">جدیدترین</option>
                <option value="date_asc">قدیمی‌ترین</option>
                <option value="title_asc">عنوان (الف–ی)</option>
                <option value="title_desc">عنوان (ی–الف)</option>
              </select>
            </div>
            <div class="filter-bar-actions">
              <button type="submit" class="btn btn-primary">${renderIcon('search', 16)} جستجو</button>
              <button type="button" id="search-reset" class="btn btn-icon-reset" aria-label="پاک کردن فیلترها" data-tooltip="پاک کردن فیلترها" hidden>${renderIcon('trash', 16)}</button>
            </div>
          </form>

          <p id="search-summary" style="color:var(--text-secondary);margin-bottom:1rem;font-weight:600;"></p>
          <div id="search-compare-banner" class="search-compare-banner" hidden></div>
          <div id="search-results"></div>
          <div id="search-pagination" class="pagination"></div>
        </div>
      </section>
    `;
    writePage(
      '/search/',
      renderLayout({
        siteConfig,
        title: 'جستجو',
        canonicalPath: '/search/',
        extraScripts: ['/assets/js/search.js'],
        bodyHtml: searchBody,
      })
    );

    // ------------------------------------------------------------------------
    // 6b. Official Farsi Resources (/resources/, /audiobooks/, /ebooks/, /audio/, /airing-schedule/)
    // ------------------------------------------------------------------------
    const resourceSections = [
      {
        route: '/audiobooks/',
        title: 'کتاب‌های صوتی فارسی',
        subtitle: 'فهرست کتاب‌های صوتی رسمی از tv.joycemeyer.org/farsi/audiobooks/',
        sourceUrl: RESOURCE_SOURCES.audiobooks,
        icon: 'headphones',
        items: farsiResources.audiobooks || [],
      },
      {
        route: '/ebooks/',
        title: 'کتاب‌های الکترونیکی (E-Books)',
        subtitle: 'فهرست کتاب‌های الکترونیکی رسمی از tv.joycemeyer.org/farsi/ebooks/',
        sourceUrl: RESOURCE_SOURCES.ebooks,
        icon: 'book-open',
        items: farsiResources.ebooks || [],
      },
      {
        route: '/audio/',
        title: 'آرشیو صوتی برنامه‌ها',
        subtitle: 'فهرست فایل‌های صوتی رسمی از tv.joycemeyer.org/farsi/audio/',
        sourceUrl: RESOURCE_SOURCES.audio,
        icon: 'mic',
        items: farsiResources.audio || [],
      },
    ];

    const resourcesHubBody = `
      <section class="section">
        <div class="container">
          <div class="section-header">
            <div>
              <h1 class="section-title">منابع رسمی فارسی (کتاب، صوت و جدول پخش)</h1>
              <p class="section-subtitle">همگام‌سازی خودکار فهرست کتاب‌های صوتی، کتاب‌های الکترونیکی، آرشیو صوتی و جدول پخش شبکه‌ها از وب‌سایت رسمی</p>
            </div>
          </div>

          <div class="categories-grid" style="margin-bottom:2rem;">
            ${resourceSections
              .map(
                (sec) => `
              <a class="card" href="${withBase(basePath, sec.route)}" style="text-decoration:none;">
                <div class="card-meta" style="justify-content:space-between;">
                  <span class="cat-icon-box">${renderIcon(sec.icon, 19)}</span>
                  <span class="badge">${toPersianDigits(sec.items.length)} مورد</span>
                </div>
                <h2 class="card-title">${escapeHtml(sec.title)}</h2>
                <p class="card-excerpt" style="font-size:0.86rem;">${escapeHtml(sec.subtitle).replace(/(tv\.joycemeyer\.org\/[^\s<]+)/g, '<bdi dir="ltr">$1</bdi>')}</p>
              </a>
            `
              )
              .join('')}
            <a class="card" href="${withBase(basePath, '/airing-schedule/')}" style="text-decoration:none;">
              <div class="card-meta" style="justify-content:space-between;">
                <span class="cat-icon-box">${renderIcon('tv', 19)}</span>
                <span class="badge">${toPersianDigits((farsiResources.airingSchedule?.channels || []).length)} شبکه</span>
              </div>
              <h2 class="card-title">جدول زمان پخش برنامه‌ها</h2>
              <p class="card-excerpt" style="font-size:0.86rem;">ساعات پخش برنامه‌های فارسی جویس مایر از شبکه‌های ماهواره‌ای</p>
            </a>
          </div>

          <div class="notice-box notice-box-warning">
            <strong>احترام به حق نشر:</strong>
            هیچ فایل صوتی یا کتابی روی این وب‌سایت بازمیزبانی نمی‌شود؛ تمامی دکمه‌ها مستقیماً به صفحات و منابع رسمی <bdi dir="ltr">tv.joycemeyer.org/farsi</bdi> متصل هستند.
          </div>
        </div>
      </section>
    `;

    writePage(
      '/resources/',
      renderLayout({
        siteConfig,
        title: 'منابع رسمی فارسی',
        canonicalPath: '/resources/',
        activeNav: 'resources',
        bodyHtml: resourcesHubBody,
      })
    );

    for (const sec of resourceSections) {
      const secBody = `
        <section class="section">
          <div class="container">
            <nav class="breadcrumb" aria-label="مسیر صفحه">
              <a href="${withBase(basePath, '/')}">خانه</a>
              <span class="breadcrumb-sep" aria-hidden="true">/</span>
              <a href="${withBase(basePath, '/resources/')}">منابع فارسی</a>
              <span class="breadcrumb-sep" aria-hidden="true">/</span>
              <span aria-current="page">${escapeHtml(sec.title)}</span>
            </nav>

            <div class="section-header">
              <div>
                <h1 class="section-title">${escapeHtml(sec.title)}</h1>
                <p class="section-subtitle">${escapeHtml(sec.subtitle).replace(/(tv\.joycemeyer\.org\/[^\s<]+)/g, '<bdi dir="ltr">$1</bdi>')} (${toPersianDigits(sec.items.length)} مورد)</p>
              </div>
              <a class="btn btn-secondary btn-sm" href="${escapeHtml(sec.sourceUrl)}" target="_blank" rel="noopener noreferrer">${renderIcon('external', 14)} صفحه رسمی در tv.joycemeyer.org</a>
            </div>

            ${
              sec.items.length > 0
                ? `<div class="cards-grid">${sec.items
                    .map(
                      (item) => `
                  <article class="card">
                    <div class="card-meta">
                      <span class="cat-icon-box">${renderIcon(sec.icon, 17)}</span>
                      <span class="badge">${/\.pdf(\?|$)/i.test(item.url) ? 'PDF' : /\.mp3(\?|$)/i.test(item.url) ? 'MP3' : 'منبع رسمی'}</span>
                    </div>
                    <h2 class="card-title">${escapeHtml(item.title)}</h2>
                    <div class="card-actions">
                      <a class="btn btn-primary btn-sm" href="${escapeHtml(sanitizeSafeUrl(item.url))}" target="_blank" rel="noopener noreferrer">${renderIcon('external', 14)} مشاهده / دریافت از منبع رسمی</a>
                    </div>
                  </article>
                `
                    )
                    .join('')}</div>`
                : `<div class="empty-state">فهرست در همگام‌سازی بعدی از <a href="${escapeHtml(sec.sourceUrl)}" target="_blank" rel="noopener noreferrer">صفحه رسمی</a> دریافت می‌شود.</div>`
            }
          </div>
        </section>
      `;

      writePage(
        sec.route,
        renderLayout({
          siteConfig,
          title: sec.title,
          description: sec.subtitle,
          canonicalPath: sec.route,
          activeNav: 'resources',
          bodyHtml: secBody,
        })
      );
    }

    const scheduleChannels = farsiResources.airingSchedule?.channels || [];
    const scheduleBody = `
      <section class="section">
        <div class="container prose-container">
          <nav class="breadcrumb" aria-label="مسیر صفحه">
            <a href="${withBase(basePath, '/')}">خانه</a>
            <span class="breadcrumb-sep" aria-hidden="true">/</span>
            <a href="${withBase(basePath, '/resources/')}">منابع فارسی</a>
            <span class="breadcrumb-sep" aria-hidden="true">/</span>
            <span aria-current="page">جدول زمان پخش برنامه‌ها</span>
          </nav>

          <article class="prose-card">
            <div class="section-header" style="margin-bottom:1rem;">
              <div>
                <h1 class="section-title">${renderIcon('tv', 22)} جدول زمان پخش برنامه‌ها</h1>
                <p class="section-subtitle">${escapeHtml(farsiResources.airingSchedule?.intro || 'برنامه پخش تلویزیونی تعالیم جویس مایر به زبان فارسی')}</p>
              </div>
              <a class="btn btn-secondary btn-sm" href="${escapeHtml(RESOURCE_SOURCES.airingSchedule)}" target="_blank" rel="noopener noreferrer">${renderIcon('external', 14)} منبع رسمی</a>
            </div>

            ${
              scheduleChannels.length > 0
                ? `<div class="info-pillars-grid">${scheduleChannels
                    .map(
                      (ch) => `
                  <div class="pillar-card">
                    <h3>${renderIcon('tv', 17)} <bdi dir="ltr">${escapeHtml(ch.name)}</bdi></h3>
                    <p style="margin:0 0 0.5rem;font-size:0.88rem;color:var(--text-primary);direction:ltr;text-align:left;">${escapeHtml(ch.schedule)}</p>
                    ${ch.satellite ? `<p style="margin:0;font-size:0.8rem;color:var(--text-muted);direction:ltr;text-align:left;">${escapeHtml(ch.satellite)}</p>` : ''}
                  </div>
                `
                    )
                    .join('')}</div>`
                : `<div class="empty-state">اطلاعات جدول پخش در همگام‌سازی بعدی بروزرسانی می‌شود.</div>`
            }

            <div class="notice-box" style="margin-top:1rem;">
              ساعات پخش به صورت خودکار از <a href="${escapeHtml(RESOURCE_SOURCES.airingSchedule)}" target="_blank" rel="noopener noreferrer"><bdi dir="ltr">tv.joycemeyer.org/farsi/airing-schedule/</bdi></a> همگام‌سازی می‌شوند.
            </div>
          </article>
        </div>
      </section>
    `;

    writePage(
      '/airing-schedule/',
      renderLayout({
        siteConfig,
        title: 'جدول زمان پخش برنامه‌ها',
        canonicalPath: '/airing-schedule/',
        activeNav: 'resources',
        bodyHtml: scheduleBody,
      })
    );

    // ------------------------------------------------------------------------
    // 7. Static Info, Legal, Copyright, Cookie Settings, and 404 Pages
    // ------------------------------------------------------------------------
    const staticPages = [
      {
        route: '/about-joyce-meyer/',
        nav: 'about-jm',
        title: 'درباره جویس مایر',
        html: `
          <div class="about-jm-hero">
            <figure class="about-jm-portrait" style="margin:0;">
              <img src="${withBase(basePath, '/assets/images/joyce-meyer-editorial.jpg')}" alt="تصویر هنری از جویس مایر در حال مطالعه کتاب مقدس" width="1152" height="864" loading="eager">
            </figure>
            <div>
              <span class="badge badge-accent">${renderIcon('user', 14)} معلم کتاب مقدس و نویسنده مسیحی</span>
              <h1 style="margin:0.6rem 0 0.75rem;font-size:clamp(1.45rem,2.6vw,1.95rem);line-height:1.4;">درباره جویس مایر <bdi dir="ltr" style="display:inline-block;white-space:nowrap;font-weight:700;font-size:0.85em;color:var(--text-secondary);">(Joyce Meyer)</bdi></h1>
              <p style="margin:0;color:var(--text-secondary);">
                جویس مایر (متولد ۴ ژوئن ۱۹۴۳ در سنت لوئیس، میسوری) یکی از شناخته‌شده‌ترین معلمان کاربردی کتاب مقدس، سخنرانان و نویسندگان مسیحی در جهان است. تعالیم او به زبان ساده، شفاف و ملموس به مردم کمک می‌کند تا اصول کلام خدا را در چالش‌های واقعی زندگی روزمره به کار بگیرند.
              </p>
            </div>
          </div>

          <h2>داستان زندگی و مسیر خدمت</h2>
          <p>
            جویس مایر دوران کودکی بسیار دشواری را پشت سر گذاشت و سال‌ها با زخم‌های عاطفی، ترس و احساس ناارزشمندی دست‌وپنجه نرم کرد. تجربهٔ عمیق او از فیض، شفا و آزادی در عیسی مسیح، پایهٔ اصلی پیام‌های او شد: این‌که گذشتهٔ هیچ انسانی نمی‌تواند آینده‌ای را که خدا برای او در نظر دارد محدود کند.
          </p>
          <p>
            او در سال ۱۹۸۵ سازمان <strong>Joyce Meyer Ministries</strong> را بنیان‌گذاری کرد و امروز تعالیم او از طریق تلویزیون، رادیو، یوتیوب و تأملات روزانه به ده‌ها زبان از جمله <strong>زبان فارسی</strong> در دسترس میلیون‌ها نفر در سراسر جهان است.
          </p>

          <div class="info-pillars-grid">
            <div class="pillar-card">
              <h3>${renderIcon('video', 18)} زندگی شاد روزانه</h3>
              <p style="margin:0;font-size:0.88rem;color:var(--text-secondary);">
                برنامهٔ بین‌المللی <bdi dir="ltr">Enjoying Everyday Life</bdi> که با دوبله و ترجمه فارسی در <span data-live-stat="seasons">${toPersianDigits(seasonsCount)}</span> فصل و <span data-live-stat="videos">${toPersianDigits(videos.length)}</span> قسمت و ویدیوی کوتاه، تعالیم کاربردی درباره ایمان، آرامش و رشد روحانی ارائه می‌دهد.
              </p>
            </div>
            <div class="pillar-card">
              <h3>${renderIcon('heart', 18)} سازمان دست امید</h3>
              <p style="margin:0;font-size:0.88rem;color:var(--text-secondary);">
                بازوی بشردوستانه <bdi dir="ltr">Hand of Hope</bdi> که در زمینهٔ تأمین غذا برای کودکان گرسنه، آب آشامیدنی سالم، خدمات پزشکی و حمایت از آسیب‌دیدگان بحران‌ها فعالیت می‌کند.
              </p>
            </div>
            <div class="pillar-card">
              <h3>${renderIcon('devotional', 18)} کتاب‌ها و تأملات روزانه</h3>
              <p style="margin:0;font-size:0.88rem;color:var(--text-secondary);">
                <span data-live-stat="en-books">${toPersianDigits(farsiResources.englishBooksCount || 184)}</span> عنوان کتاب (در فهرست رسمی انگلیسی <bdi dir="ltr">joycemeyer.org/Shop</bdi>) از جمله «میدان نبرد ذهن» (<bdi dir="ltr">Battlefield of the Mind</bdi>) که به ده‌ها زبان ترجمه شده و میلیون‌ها نسخه از آن منتشر شده است.
              </p>
            </div>
          </div>

          <h2>محورهای اصلی تعالیم جویس مایر</h2>
          <ul>
            <li><strong>تجدید ذهن و قدرت افکار:</strong> غلبه بر نگرانی، ناامیدی و الگوهای فکری منفی با حقیقت کلام خدا.</li>
            <li><strong>بخشش و شفای درونی:</strong> رهایی از تلخی، شرمساری و زخم‌های گذشته از طریق فیض الهی.</li>
            <li><strong>هویت در مسیح:</strong> شناخت ارزش حقیقی انسان در چشمان خداوند و رشد اعتمادبه‌نفس سالم.</li>
            <li><strong>ایمان کاربردی در زندگی روزمره:</strong> دعا، شکرگزاری، خویشتن‌داری و ساختن روابط سالم در خانواده و جامعه.</li>
          </ul>

          <h2>شبکه‌ها و صفحات رسمی فارسی جویس مایر</h2>
          <div class="social-icon-row" role="group" aria-label="شبکه‌ها و صفحات رسمی فارسی جویس مایر">
            <a class="social-icon-btn" href="${escapeHtml(siteConfig.officialFarsiUrl)}" target="_blank" rel="noopener noreferrer" aria-label="وب‌سایت رسمی فارسی" title="وب‌سایت رسمی فارسی">${renderIcon('globe', 20)}</a>
            <a class="social-icon-btn" href="${escapeHtml(siteConfig.youtubeChannelUrl)}" target="_blank" rel="noopener noreferrer" aria-label="یوتیوب رسمی فارسی" title="یوتیوب رسمی فارسی">${renderIcon('video', 20)}</a>
            <a class="social-icon-btn" href="${escapeHtml(siteConfig.instagramUrl)}" target="_blank" rel="noopener noreferrer" aria-label="اینستاگرام فارسی" title="اینستاگرام فارسی">${renderIcon('instagram', 20)}</a>
            <a class="social-icon-btn" href="${escapeHtml(siteConfig.facebookUrl)}" target="_blank" rel="noopener noreferrer" aria-label="فیسبوک فارسی" title="فیسبوک فارسی">${renderIcon('facebook', 20)}</a>
          </div>

          <div class="notice-box notice-box-warning" style="margin-top:1.5rem;">
            <strong>اطلاعیه شفافیت و استقلال:</strong> این وب‌سایت یک پروژه مستقل و غیرتجاری برای دسترس‌پذیر کردن آرشیو فارسی است و به صورت رسمی وابسته به <bdi dir="ltr">Joyce Meyer Ministries</bdi> نیست.
          </div>
        `,
      },
      {
        route: '/about/',
        nav: '',
        title: 'درباره این وب‌سایت',
        html: `
          <h1>درباره وب‌سایت <bdi dir="ltr" style="display:inline-block;white-space:nowrap;">joycemeyer-fa.github.io</bdi></h1>
          <p>این وب‌سایت یک پلتفرم استاتیک، سریع و کاملاً خودکار بر بستر <bdi dir="ltr">GitHub Pages</bdi> است که آرشیو فارسی تأملات روزانه، مطالب، ویدیوهای یوتیوب و ارجاعات کتاب مقدس را به صورت منظم و قابل جستجو در اختیار فارسی‌زبانان قرار می‌دهد.</p>
          <div class="info-pillars-grid">
            <div class="pillar-card">
              <h3>${renderIcon('sparkles', 18)} همگام‌سازی خودکار</h3>
              <p style="margin:0;font-size:0.88rem;color:var(--text-secondary);">محتوا به صورت منظم و خودکار از آرشیو ساختاریافته فارسی خوانده، اعتبارسنجی و دسته‌بندی می‌شود.</p>
            </div>
            <div class="pillar-card">
              <h3>${renderIcon('bible', 18)} کتاب مقدس و جستجوی فارسی</h3>
              <p style="margin:0;font-size:0.88rem;color:var(--text-secondary);">پشتیبانی از ۶۶ کتاب کتاب مقدس با لینک مستقیم به <bdi dir="ltr">Bible.com</bdi> و جستجوی هوشمند سازگار با نگارش فارسی.</p>
            </div>
            <div class="pillar-card">
              <h3>${renderIcon('shield', 18)} حریم خصوصی و شفافیت</h3>
              <p style="margin:0;font-size:0.88rem;color:var(--text-secondary);">بدون تبلیغات، بدون ردیاب کاربری، بدون پنل مدیریت و با روش دو کلیکی برای پخش ویدیوهای یوتیوب.</p>
            </div>
          </div>
          <p>در حال حاضر این آرشیو به صورت خودکار شامل <strong data-live-stat="devotionals">${toPersianDigits(devotionals.length)}</strong> تأمل روزانه، <strong data-live-stat="posts">${toPersianDigits(posts.length)}</strong> مطلب و <strong data-live-stat="videos">${toPersianDigits(videos.length)}</strong> ویدیو و شورت فارسی است (مجموعاً <strong data-live-stat="total">${toPersianDigits(allContents.length)}</strong> محتوا).</p>
          <h2>کانال‌ها و منابع رسمی</h2>
          <div class="social-icon-row" role="group" aria-label="کانال‌ها و منابع رسمی">
            <a class="social-icon-btn" href="${escapeHtml(siteConfig.officialFarsiUrl)}" target="_blank" rel="noopener noreferrer" aria-label="وب‌سایت رسمی فارسی" title="وب‌سایت رسمی فارسی">${renderIcon('globe', 20)}</a>
            <a class="social-icon-btn" href="${escapeHtml(siteConfig.youtubeChannelUrl)}" target="_blank" rel="noopener noreferrer" aria-label="یوتیوب رسمی فارسی" title="یوتیوب رسمی فارسی">${renderIcon('video', 20)}</a>
            <a class="social-icon-btn" href="${escapeHtml(siteConfig.instagramUrl)}" target="_blank" rel="noopener noreferrer" aria-label="اینستاگرام فارسی" title="اینستاگرام فارسی">${renderIcon('instagram', 20)}</a>
            <a class="social-icon-btn" href="${escapeHtml(siteConfig.facebookUrl)}" target="_blank" rel="noopener noreferrer" aria-label="فیسبوک فارسی" title="فیسبوک فارسی">${renderIcon('facebook', 20)}</a>
          </div>
        `,
      },
      {
        route: '/copyright/',
        nav: '',
        title: 'حق نشر و مجوزها',
        html: `
          <h1>حق نشر، منابع و مجوزها</h1>
          <div class="notice-box notice-box-warning" style="margin-bottom:1.25rem;">
            <strong>اطلاعیه استقلال:</strong> این وب‌سایت یک پروژه مستقل و غیرتجاری است و هیچ وابستگی رسمی به <bdi dir="ltr">Joyce Meyer Ministries</bdi> ندارد.
          </div>
          <h2>۱. حقوق وب‌سایت و کد منبع</h2>
          <p>کد، ساختار فنی و طراحی این پلتفرم متعلق به پروژه <bdi dir="ltr">joycemeyer-fa.github.io</bdi> است. بررسی خودکار کیفیت متون در زمان ساخت نیز با کمک پروژه متن‌باز <a href="https://github.com/languagetool-org/languagetool" target="_blank" rel="noopener noreferrer"><bdi dir="ltr">LanguageTool</bdi></a> (مجوز LGPL-2.1) انجام می‌شود.</p>
          <h2>۲. محتوای جویس مایر</h2>
          <p>تمامی حقوق معنوی تأملات، تعالیم و پیام‌های اصلی متعلق به <bdi dir="ltr">Joyce Meyer Ministries</bdi> است. در هر صفحه لینک مستقیم به منبع اصلی (<bdi dir="ltr">tv.joycemeyer.org/farsi</bdi>) ذکر شده است.</p>
          <h2>۳. ویدیوهای یوتیوب</h2>
          <p>هیچ ویدیویی دانلود یا بازمیزبانی نمی‌شود. تمامی ویدیوها منحصراً از طریق پخش‌کننده رسمی یوتیوب (<bdi dir="ltr">youtube-nocookie.com</bdi>) و پس از رضایت کاربر پخش می‌شوند.</p>
          <h2>۴. ترجمه‌های فارسی کتاب مقدس</h2>
          <div class="info-pillars-grid">
            ${translations
              .map(
                (t) => `
              <div class="pillar-card">
                <h3 style="justify-content:space-between;">
                  <span>${escapeHtml(t.name_fa)}</span>
                  <bdi dir="ltr" class="badge">${escapeHtml(t.code)}</bdi>
                </h3>
                <p style="margin:0 0 0.45rem;font-size:0.84rem;color:var(--text-secondary);"><strong>ناشر:</strong> ${escapeHtml(t.publisher)}</p>
                <p style="margin:0 0 0.45rem;font-size:0.82rem;color:var(--text-secondary);">${escapeHtml(t.copyright_text_fa)}</p>
                <p dir="ltr" style="margin:0;font-size:0.76rem;color:var(--text-muted);text-align:left;">${escapeHtml(t.required_copyright_text)}</p>
              </div>
            `
              )
              .join('')}
          </div>
          <h2>۵. تماس برای درخواست‌های حقوقی و حذف محتوا</h2>
          <p>در صورت وجود هرگونه پرسش یا درخواست اصلاح/حذف مربوط به حق نشر، لطفاً از طریق صفحه <a href="${withBase(basePath, '/contact/')}">تماس با ما</a> اقدام کنید تا در کوتاه‌ترین زمان بررسی شود.</p>
        `,
      },
      {
        route: '/privacy/',
        nav: '',
        title: 'حریم خصوصی',
        html: `
          <h1>سیاست حریم خصوصی</h1>
          <p>این وب‌سایت با رویکرد «حریم خصوصی در طراحی» (Privacy by Design) و بدون پنل مدیریت، سیستم ورود کاربر یا ردیاب تبلیغاتی ساخته شده است:</p>
          <ul>
            <li><strong>میزبانی استاتیک (GitHub Pages):</strong> تمامی صفحات به صورت استاتیک میزبانی می‌شوند و هیچ پایگاه داده کاربری یا ثبت‌نامی وجود ندارد.</li>
            <li>
              <strong>روش دو کلیکی یوتیوب (حفاظت از حریم خصوصی در ویدیوها):</strong>
              برای جلوگیری از انتقال ناخواسته آدرس IP یا تنظیم کوکی توسط یوتیوب/گوگل، هنگام باز کردن صفحه هیچ پخش‌کننده‌ای به صورت خودکار بارگذاری نمی‌شود. پخش‌کننده رسمی با حالت حریم خصوصی پیشرفته (<bdi dir="ltr">youtube-nocookie.com</bdi>) تنها زمانی بارگذاری می‌شود که شما به صورت آگاهانه روی <strong>«نمایش این ویدیو»</strong> (بارگذاری یک‌باره) کلیک کنید یا گزینه <strong>«رسانه‌های خارجی (یوتیوب)»</strong> را در تنظیمات کوکی فعال نمایید. این رضایت در هر زمان قابل لغو است.
            </li>
            <li><strong>فونت فارسی (<bdi dir="ltr">Vazirmatn</bdi>):</strong> فونت وزیرمتن به صورت کامل و محلی (<bdi dir="ltr">Self-Hosted WOFF2</bdi>) در همین وب‌سایت میزبانی می‌شود و هیچ درخواستی به سرورهای خارجی گوگل (<bdi dir="ltr">Google Fonts</bdi>) ارسال نمی‌گردد.</li>
            <li><strong>حافظه مرورگر (<bdi dir="ltr">localStorage</bdi>):</strong> وضعیت رضایت کوکی شما (ضروری) و در صورت موافقت با دسته «عملکردی»، حالت روشن/تاریک و ترجمه منتخب کتاب مقدس تنها در مرورگر خودتان ذخیره می‌شود.</li>
            <li><strong>لینک‌های <bdi dir="ltr">Bible.com</bdi>:</strong> ارجاعات کتاب مقدس به صورت لینک مستقیم هستند و پیش از کلیک شما هیچ داده‌ای به سرورهای خارجی ارسال نمی‌شود.</li>
          </ul>
          <p style="margin-top:1.25rem;"><a class="btn btn-primary btn-sm" href="${withBase(basePath, '/cookies/')}">${renderIcon('shield', 14)} مدیریت و تغییر تنظیمات کوکی‌ها</a></p>
        `,
      },
      {
        route: '/cookies/',
        nav: '',
        title: 'تنظیمات کوکی‌ها',
        html: `
          <h1>مدیریت کوکی‌ها و رضایت حریم خصوصی</h1>
          <p>در این بخش می‌توانید تنظیمات کوکی و بارگذاری رسانه‌های خارجی را در هر زمان تغییر دهید.</p>
          <div id="cookie-page-form" class="cookie-options-panel" style="border:0;margin-top:1rem;">
            <label class="cookie-option-row is-disabled">
              <span><strong>ضروری (همیشه فعال)</strong><br><small>ذخیره وضعیت انتخاب حریم خصوصی شما.</small></span>
              <input type="checkbox" class="toggle-switch" role="switch" checked disabled>
            </label>
            <label class="cookie-option-row">
              <span><strong>عملکردی</strong><br><small>ذخیره حالت روشن/تاریک و ترجمه منتخب کتاب مقدس.</small></span>
              <input type="checkbox" class="toggle-switch" role="switch" data-consent-toggle="functional">
            </label>
            <label class="cookie-option-row is-disabled">
              <span><strong>آمار (غیرفعال)</strong><br><small>در حال حاضر هیچ ابزار ردیابی فعال نیست.</small></span>
              <input type="checkbox" class="toggle-switch" role="switch" data-consent-toggle="analytics" disabled>
            </label>
            <label class="cookie-option-row">
              <span><strong>رسانه‌های خارجی (یوتیوب)</strong><br><small>اجازه بارگذاری خودکار پخش‌کننده رسمی یوتیوب.</small></span>
              <input type="checkbox" class="toggle-switch" role="switch" data-consent-toggle="external_media">
            </label>
            <div class="cookie-actions">
              <button type="button" class="btn btn-primary btn-sm" data-cookie-action="accept-all">پذیرش همه</button>
              <button type="button" class="btn btn-secondary btn-sm" data-cookie-action="save-custom">ذخیره تنظیمات انتخابی</button>
              <button type="button" class="btn btn-secondary btn-sm" data-cookie-action="reject-optional">رد غیرضروری‌ها</button>
            </div>
          </div>
        `,
      },
      {
        route: '/imprint/',
        nav: '',
        title: 'شناسنامه و اطلاعات حقوقی',
        html: `
          <h1>شناسنامه و اطلاعات حقوقی</h1>
          <p>وب‌سایت <bdi dir="ltr">joycemeyer-fa.github.io</bdi> یک پروژه غیرتجاری، اطلاعاتی و مستقل به زبان فارسی است که به صورت استاتیک بر بستر <bdi dir="ltr">GitHub Pages</bdi> ارائه می‌شود.</p>
          <h2>منبع داده‌ها و استقلال پروژه</h2>
          <ul>
            <li>تمامی مطالب و ویدیوها به صورت خودکار از آرشیو فارسی بروزرسانی و اعتبارسنجی می‌شوند.</li>
            <li>این وب‌سایت وابستگی رسمی به <bdi dir="ltr">Joyce Meyer Ministries</bdi>، یوتیوب یا ناشران کتاب مقدس ندارد.</li>
          </ul>
          <h2>مسئولیت لینک‌های خارجی</h2>
          <p>صفحات این وب‌سایت شامل لینک‌هایی به منابع خارجی (<bdi dir="ltr">tv.joycemeyer.org</bdi>، <bdi dir="ltr">youtube.com</bdi> و <bdi dir="ltr">bible.com</bdi>) هستند که مسئولیت محتوای آن‌ها بر عهدهٔ ارائه‌دهندگان اصلی آن‌هاست.</p>
          <p>برای ارتباط مستقیم یا درخواست‌های حقوقی، از صفحه <a href="${withBase(basePath, '/contact/')}">تماس با ما</a> استفاده کنید.</p>
        `,
      },
      {
        route: '/contact/',
        nav: '',
        title: 'تماس با ما و درباره سازنده',
        html: `
          <h1>تماس با ما و درباره سازنده</h1>

          <div class="notice-box" style="margin-bottom:1.5rem;">
            <h2 style="margin:0 0 0.5rem;font-size:1.1rem;color:var(--text-primary);">درباره من و هدف از ساخت این وب‌سایت</h2>
            <p style="margin:0 0 0.65rem;">
              من <strong>امیر ارگانی</strong> (<bdi dir="ltr">Amir Argani</bdi>)، مهندس نرم‌افزار و متخصص علوم داده (<bdi dir="ltr">Data Science &amp; AI</bdi>) مقیم آلمان هستم. علاقه من به ساخت سیستم‌های خودکار، تمیز و قابل اعتماد باعث شد این پلتفرم را به صورت کاملاً مستقل و غیرتجاری طراحی کنم.
            </p>
            <p style="margin:0 0 0.85rem;">
              <strong>هدف من از این وب‌سایت</strong> این است که تأملات روزانه، ویدیوها، کتاب‌های صوتی و الکترونیکی و ارجاعات کتاب مقدس به زبان فارسی در فضایی مدرن، سریع، بدون تبلیغات و با احترام کامل به حریم خصوصی و حق نشر، به‌صورت خودکار و همیشگی در دسترس فارسی‌زبانان سراسر جهان قرار بگیرد.
            </p>
            <div style="display:flex;flex-wrap:wrap;gap:0.6rem;">
              <a class="btn btn-primary btn-sm" href="https://linkedin.com/in/amir-argani" target="_blank" rel="noopener noreferrer">${renderIcon('linkedin', 15)} ارتباط در لینکدین</a>
              <a class="btn btn-secondary btn-sm" href="https://github.com/amirargani" target="_blank" rel="noopener noreferrer">${renderIcon('github', 15)} گیت‌هاب (<bdi dir="ltr">GitHub</bdi>)</a>
              <a class="btn btn-secondary btn-sm" href="https://amirargani.github.io/" target="_blank" rel="noopener noreferrer">${renderIcon('globe', 15)} وب‌سایت شخصی (<bdi dir="ltr">amirargani.github.io</bdi>)</a>
            </div>
          </div>

          <p>برای ارسال پیشنهادها، گزارش خطای فنی یا پرسش‌های مربوط به حق نشر و درخواست حذف محتوا می‌توانید از طریق راه‌های زیر در ارتباط باشید:</p>
          <div class="info-pillars-grid">
            <div class="pillar-card">
              <h3>${renderIcon('code', 18)} گیت‌هاب وب‌سایت</h3>
              <p style="margin:0 0 0.75rem;font-size:0.88rem;color:var(--text-secondary);">ثبت گزارش خطا، پیشنهاد بهبود یا پیگیری مسائل حقوقی از طریق مخزن عمومی وب‌سایت.</p>
              <a class="btn btn-primary btn-sm" href="${escapeHtml(siteConfig.websiteRepo)}/issues" target="_blank" rel="noopener noreferrer">ثبت پیام در گیت‌هاب ${renderIcon('external', 13)}</a>
            </div>
            <div class="pillar-card">
              <h3>${renderIcon('shield', 18)} منابع رسمی</h3>
              <p style="margin:0 0 0.75rem;font-size:0.88rem;color:var(--text-secondary);">برای ارتباط مستقیم با سازمان رسمی جویس مایر به وب‌سایت رسمی مراجعه کنید.</p>
              <a class="btn btn-secondary btn-sm" href="${escapeHtml(siteConfig.officialFarsiUrl)}" target="_blank" rel="noopener noreferrer">وب‌سایت رسمی فارسی ${renderIcon('external', 13)}</a>
            </div>
          </div>
        `,
      },
    ];

    for (const p of staticPages) {
      writePage(
        p.route,
        renderLayout({
          siteConfig,
          title: p.title,
          canonicalPath: p.route,
          activeNav: p.nav,
          bodyHtml: `<section class="section"><div class="container prose-container"><article class="prose-card prose-body text-justify">${p.html}</article></div></section>`,
        })
      );
    }

    // 404 page (excluded from sitemap)
    writeFileEnsuringDir(
      path.join(outDir, '404.html'),
      renderLayout({
        siteConfig,
        title: 'صفحه یافت نشد (۴۰۴)',
        canonicalPath: '/404.html',
        robots: 'noindex, nofollow',
        bodyHtml: `
          <section class="section">
            <div class="container prose-container">
              <div class="empty-state error-404-state">
                <h1 class="error-404-title">۴۰۴ - صفحه مورد نظر یافت نشد</h1>
                <p class="error-404-desc">ممکن است آدرس تغییر کرده باشد یا صفحه حذف شده باشد.</p>
                <div class="error-404-actions">
                  <a class="btn btn-primary" href="${withBase(basePath, '/')}">${renderIcon('home', 15)} بازگشت به صفحه اصلی</a>
                  <a class="btn btn-secondary" href="${withBase(basePath, '/search/')}">${renderIcon('search', 15)} جستجو در وب‌سایت</a>
                </div>
              </div>
            </div>
          </section>
        `,
      })
    );

    // ------------------------------------------------------------------------
    // 8. Public Read-Only Static JSON API (/api/v1/*.json) & Live Tester (/api/)
    // ------------------------------------------------------------------------
    const apiVersion = '1.0.0';
    const generatedAt = new Date().toISOString();
    const apiBaseUrl = `${siteConfig.siteUrl.replace(/\/+$/, '')}/api/v1`;

    const serializeItem = (item) => ({
      id: item.id,
      type: item.content_type,
      slug: item.slug,
      title: item.title,
      description: item.description,
      author: item.author,
      publishedAt: item.published_at,
      publishedAtJalali: formatDualDate(item.published_at).jalali,
      url: `${siteConfig.siteUrl.replace(/\/+$/, '')}${contentUrl('', item)}`,
      ...shortInfoForKey(item.source_id ? `content:${item.source_id}` : `content:slug:${item.slug}`),
      externalUrl: item.external_url || null,
      devotionalUrl: item.devotional_url || null,
      categories: item.categories.map((c) => ({ slug: c.slug, nameFa: c.name_fa, nameEn: c.name_en })),
      bibleReferences: item.bibleReferences.map((r) => ({
        refKey: r.ref_key,
        bookCode: r.book_code,
        displayFa: r.display_fa,
        bibleComPath: r.bible_com_path,
      })),
      ...(item.youtube_video_id
        ? {
            video: {
              youtubeVideoId: item.youtube_video_id,
              kind: item.video_kind,
              durationSeconds: item.duration_seconds,
              durationText: item.duration_text,
              viewCount: item.view_count,
              playlistTitle: item.playlist_title || null,
              embedUrl: `https://www.youtube-nocookie.com/embed/${item.youtube_video_id}`,
            },
          }
        : {}),
    });

    const apiEndpoints = [
      { path: '/api/v1/meta.json', label: 'اطلاعات نسخه، آمار و فهرست Endpointها', filters: '—' },
      { path: '/api/v1/daily.json', label: 'الهام روزانه و آیه روز (پنجره ۷ روزه)', filters: '—' },
      { path: '/api/v1/devotionals.json', label: `فهرست همه تأملات روزانه (${toPersianDigits(devotionals.length)})`, filters: 'تاریخ + تعداد/شروع' },
      { path: '/api/v1/posts.json', label: `فهرست همه مطالب و پیام‌ها (${toPersianDigits(posts.length)})`, filters: 'تاریخ + تعداد/شروع' },
      { path: '/api/v1/videos.json', label: `فهرست همه ویدیوها و شورت‌ها (${toPersianDigits(videos.length)})`, filters: 'تاریخ + تعداد/شروع' },
      { path: '/api/v1/categories.json', label: `موضوعات و دسته‌بندی‌ها (${toPersianDigits(categories.length)})`, filters: 'تعداد/شروع' },
      { path: '/api/v1/bible/translations.json', label: 'ترجمه‌های فارسی کتاب مقدس و وضعیت مجوز (NMV, PCB, TPV)', filters: '—' },
      { path: '/api/v1/bible/books.json', label: 'فهرست ۶۶ کتاب کتاب مقدس فارسی و تعداد ارجاعات', filters: 'تعداد/شروع' },
      { path: '/api/v1/resources.json', label: 'منابع رسمی فارسی (کتاب صوتی، کتاب الکترونیکی، صوت، جدول پخش)', filters: '—' },
      { path: '/api/v1/shortlinks.json', label: `فهرست لینک‌های کوتاه (/s/...) (${toPersianDigits(shortLinksAll.length)})`, filters: 'تعداد/شروع' },
      { path: '/api/v1/search-index.json', label: `فهرست جستجوی نرمال‌سازی‌شده فارسی (${toPersianDigits(searchIndex.length)})`, filters: 'تاریخ + تعداد/شروع' },
      { path: '/api/v1/openapi.json', label: 'مشخصات استاندارد OpenAPI 3.1', filters: '—' },
    ];

    writeFileEnsuringDir(
      path.join(outDir, 'api', 'v1', 'meta.json'),
      JSON.stringify(
        {
          name: 'joycemeyer-fa.github.io Public Static API',
          version: apiVersion,
          apiPrefix: '/api/v1',
          baseUrl: apiBaseUrl,
          generatedAt,
          timezone: siteConfig.timezone,
          readOnly: true,
          cors: '*',
          counts: {
            total: allContents.length,
            devotionals: devotionals.length,
            posts: posts.length,
            videos: videos.length,
            seasons: seasonsCount,
            categories: categories.length,
            bibleBooks: bibleBooks.length,
          },
          dateRange: (() => {
            const dates = allContents.map((c) => String(c.published_at || '').slice(0, 10)).filter(Boolean).sort();
            return { earliest: dates[0] || null, latest: dates[dates.length - 1] || null };
          })(),
          limits: {
            min: 1,
            max: 500,
            default: 10,
            offsetMin: 0,
            note: 'MCP tools and /api/v1/search enforce limit 1–500 with offset (0+); static JSON arrays can be filtered by date and sliced client-side.',
          },
          attribution: {
            independentProject: true,
            joyceMeyerRights: 'All original devotional and teaching rights belong to Joyce Meyer Ministries.',
            bibleRights: 'No unlicensed Bible full text is served; references link to official Bible.com pages.',
          },
          endpoints: apiEndpoints.map((e) => `${siteConfig.siteUrl.replace(/\/+$/, '')}${e.path}`),
        },
        null,
        2
      )
    );

    writeFileEnsuringDir(
      path.join(outDir, 'api', 'v1', 'devotionals.json'),
      JSON.stringify({ version: apiVersion, generatedAt, count: devotionals.length, items: devotionals.map(serializeItem) })
    );
    writeFileEnsuringDir(
      path.join(outDir, 'api', 'v1', 'posts.json'),
      JSON.stringify({ version: apiVersion, generatedAt, count: posts.length, items: posts.map(serializeItem) })
    );
    writeFileEnsuringDir(
      path.join(outDir, 'api', 'v1', 'videos.json'),
      JSON.stringify({ version: apiVersion, generatedAt, count: videos.length, items: videos.map(serializeItem) })
    );
    writeFileEnsuringDir(
      path.join(outDir, 'api', 'v1', 'categories.json'),
      JSON.stringify(
        {
          version: apiVersion,
          generatedAt,
          count: categories.length,
          items: categories.map((c) => ({
            slug: c.slug,
            nameFa: c.name_fa,
            nameEn: c.name_en,
            descriptionFa: c.description_fa,
            itemCount: c.item_count,
            ...shortInfoForKey(`category:${c.slug}`),
            url: `${siteConfig.siteUrl.replace(/\/+$/, '')}/categories/${c.slug}/`,
          })),
        },
        null,
        2
      )
    );
    writeFileEnsuringDir(
      path.join(outDir, 'api', 'v1', 'daily.json'),
      JSON.stringify(
        {
          version: apiVersion,
          generatedAt,
          timezone: siteConfig.timezone,
          today: todayIso,
          dailyHighlights,
          dailyBibleVerses: dailyVerses,
        },
        null,
        2
      )
    );
    writeFileEnsuringDir(
      path.join(outDir, 'api', 'v1', 'bible', 'translations.json'),
      JSON.stringify(
        {
          version: apiVersion,
          generatedAt,
          note: 'Full Scripture text is never served unless license status is explicitly approved.',
          items: translations.map((t) => ({
            code: t.code,
            nameFa: t.name_fa,
            nameEn: t.name_en,
            publisher: t.publisher,
            youversionVersionId: t.youversion_version_id,
            bibleComUrl: t.bible_com_url,
            licenseStatus: t.status,
            allowFullTextDisplay: Boolean(t.allow_full_text_display),
            requiredCopyrightText: t.required_copyright_text,
          })),
        },
        null,
        2
      )
    );
    writeFileEnsuringDir(
      path.join(outDir, 'api', 'v1', 'bible', 'books.json'),
      JSON.stringify(
        {
          version: apiVersion,
          generatedAt,
          count: bibleBooks.length,
          items: bibleBooks.map((b) => ({
            usfm: b.usfm,
            nameFa: b.nameFa,
            testament: b.testament,
            chapters: b.chapters,
            linkedReferencesCount: (refsByBook.get(b.usfm) || []).length,
            url: `${siteConfig.siteUrl.replace(/\/+$/, '')}/bible/${b.usfm.toLowerCase()}/`,
          })),
        },
        null,
        2
      )
    );
    writeFileEnsuringDir(
      path.join(outDir, 'api', 'v1', 'resources.json'),
      JSON.stringify({ version: apiVersion, generatedAt, ...farsiResources }, null, 2)
    );
    writeFileEnsuringDir(
      path.join(outDir, 'api', 'v1', 'shortlinks.json'),
      JSON.stringify(
        {
          version: apiVersion,
          generatedAt,
          count: shortLinksAll.length,
          items: shortLinksAll.map((l) => ({
            code: l.code,
            shortUrl: `${siteRootUrl}${withBase(basePath, `/s/${l.code}/`)}`,
            targetUrl: `${siteRootUrl}${withBase(basePath, l.target_path)}`,
            entityType: l.entity_type,
            title: l.title,
            status: l.status,
          })),
        },
        null,
        2
      )
    );
    writeFileEnsuringDir(
      path.join(outDir, 'api', 'v1', 'search-index.json'),
      JSON.stringify({ version: apiVersion, generatedAt, count: searchIndex.length, items: searchIndex })
    );
    writeFileEnsuringDir(
      path.join(outDir, 'api', 'v1', 'openapi.json'),
      JSON.stringify(
        {
          openapi: '3.1.0',
          info: {
            title: 'joycemeyer-fa.github.io Public Static API',
            version: apiVersion,
            description:
              'Read-only static JSON API hosted on GitHub Pages for Persian devotionals, posts, YouTube videos, categories, daily highlights, and licensed Bible reference metadata.',
          },
          servers: [{ url: siteConfig.siteUrl.replace(/\/+$/, '') }],
          paths: Object.fromEntries(
            apiEndpoints
              .filter((e) => !e.path.endsWith('openapi.json'))
              .map((e) => [
                e.path,
                {
                  get: {
                    summary: e.label,
                    responses: {
                      200: {
                        description: 'Successful JSON response',
                        content: { 'application/json': { schema: { type: 'object' } } },
                      },
                    },
                  },
                },
              ])
          ),
        },
        null,
        2
      )
    );

    const renderDevPortalNav = (activeKey, crumbLabel) => `
      <nav class="dev-breadcrumbs" aria-label="مسیر صفحه">
        <ol>
          <li><a href="${withBase(basePath, '/')}">خانه</a></li>
          <li><a href="${withBase(basePath, '/docs/')}">پورتال توسعه‌دهندگان</a></li>
          <li aria-current="page">${escapeHtml(crumbLabel)}</li>
        </ol>
      </nav>
      <div class="dev-portal-tabs" role="navigation" aria-label="پورتال توسعه‌دهندگان">
        <div class="dev-portal-tab-group">
          <a class="dev-portal-tab${activeKey === 'api' ? ' is-active' : ''}" href="${withBase(basePath, '/api/')}"${activeKey === 'api' ? ' aria-current="page"' : ''}>${renderIcon('plugZap', 15)} <bdi dir="ltr">API v1</bdi></a>
          <a class="dev-portal-tab${activeKey === 'mcp' ? ' is-active' : ''}" href="${withBase(basePath, '/mcp/')}"${activeKey === 'mcp' ? ' aria-current="page"' : ''}>${renderIcon('mcp', 15)} <bdi dir="ltr">MCP</bdi></a>
          <a class="dev-portal-tab${activeKey === 'docs' ? ' is-active' : ''}" href="${withBase(basePath, '/docs/')}"${activeKey === 'docs' ? ' aria-current="page"' : ''}>${renderIcon('library', 15)} <bdi dir="ltr">Docs</bdi></a>
        </div>
        <div class="dev-portal-tab-group">
          <a class="btn btn-secondary btn-sm" href="${withBase(basePath, '/api/v1/openapi.json')}" target="_blank" rel="noopener noreferrer">${renderIcon('external', 14)} <bdi dir="ltr">OpenAPI 3.1 JSON</bdi></a>
          <a class="btn btn-secondary btn-sm" href="${withBase(basePath, '/mcp/manifest.json')}" target="_blank" rel="noopener noreferrer">${renderIcon('external', 14)} <bdi dir="ltr">MCP Manifest JSON</bdi></a>
        </div>
      </div>
    `;

    const apiPageBody = `
      <section class="section">
        <div class="container">
          ${renderDevPortalNav('api', 'API v1')}
          <div class="section-header">
            <div>
              <span class="badge"><bdi dir="ltr">REST JSON API · v${escapeHtml(apiVersion)}</bdi></span>
              <h1 class="section-title" style="margin-top:0.5rem;">رابط برنامه‌نویسی عمومی (Public API) و تست زنده</h1>
              <p class="section-subtitle">دسترسی رایگان، فقط-خواندنی (Read-Only) و بدون نیاز به API Key برای توسعه‌دهندگان روی GitHub Pages CDN</p>
            </div>
          </div>

          <div class="api-console" style="margin-bottom:2rem;">
            <div class="filter-bar" style="margin:0;padding:0.75rem;">
              <label class="sr-only" for="api-endpoint-select">انتخاب Endpoint</label>
              <div class="select-icon-wrap" style="flex:1 1 100%;min-width:240px;">
                ${renderIcon('braces', 15)}
                <select id="api-endpoint-select">
                  ${apiEndpoints
                    .map(
                      (e) =>
                        `<option value="${escapeHtml(e.path)}">${escapeHtml(e.path)} - ${escapeHtml(e.label)}</option>`
                    )
                    .join('')}
                </select>
              </div>
            </div>

            <div id="api-filter-bar" class="filter-bar api-actions-bar" style="margin:0.5rem 0 0;padding:0.65rem 0.75rem;gap:0.6rem;align-items:center;">
              <div id="api-filter-controls" class="api-filter-controls">
                <input id="api-filter-from" type="hidden">
                <input id="api-filter-to" type="hidden">
                <div id="api-drp" class="drp-wrap">
                  <button type="button" id="api-drp-trigger" class="drp-trigger" aria-haspopup="dialog" aria-expanded="false">
                    ${renderIcon('calendar', 16)}
                    <span class="drp-trigger-text">
                      <span class="drp-trigger-preset" id="api-drp-preset-label">همه زمان‌ها</span>
                      <span class="drp-trigger-range" id="api-drp-range-label" hidden></span>
                    </span>
                    <span class="drp-trigger-chevron" aria-hidden="true">${renderIcon('chevronDown', 14)}</span>
                  </button>
                  <button type="button" id="api-drp-clear" class="drp-clear" aria-label="پاک کردن فیلتر تاریخ" title="پاک کردن فیلتر تاریخ" hidden>${renderIcon('x', 14)}</button>
                  <div id="api-drp-popover" class="drp-popover" role="dialog" aria-label="انتخاب بازه زمانی" hidden></div>
                </div>
                <span class="api-stepper">
                  <label class="api-stepper-label" for="api-filter-limit">تعداد (Limit)</label>
                  <input id="api-filter-limit" type="number" min="1" max="500" placeholder="۱–۵۰۰" style="width:62px;">
                  <span class="api-stepper-btns">
                    <button type="button" class="api-step-btn" data-step-target="api-filter-limit" data-step-delta="1" aria-label="افزایش تعداد">▲</button>
                    <button type="button" class="api-step-btn" data-step-target="api-filter-limit" data-step-delta="-1" aria-label="کاهش تعداد">▼</button>
                  </span>
                </span>
                <span class="api-stepper">
                  <label class="api-stepper-label" for="api-filter-offset">شروع (Offset)</label>
                  <input id="api-filter-offset" type="number" min="0" placeholder="0" style="width:54px;">
                  <span class="api-stepper-btns">
                    <button type="button" class="api-step-btn" data-step-target="api-filter-offset" data-step-delta="10" aria-label="افزایش شروع">▲</button>
                    <button type="button" class="api-step-btn" data-step-target="api-filter-offset" data-step-delta="-10" aria-label="کاهش شروع">▼</button>
                  </span>
                </span>
              </div>
              <div class="api-action-btns">
                <button id="api-run-btn" type="button" class="btn btn-primary btn-sm">${renderIcon('send', 14)} ارسال درخواست زنده</button>
                <button id="api-copy-url-btn" type="button" class="btn btn-secondary btn-sm">${renderIcon('copy', 14)} کپی URL</button>
                <button id="api-copy-curl-btn" type="button" class="btn btn-secondary btn-sm">${renderIcon('code', 14)} کپی cURL</button>
                <button id="api-copy-json-btn" type="button" class="btn btn-secondary btn-sm">${renderIcon('copy', 14)} کپی JSON</button>
              </div>
            </div>

            <div class="api-url-bar" dir="ltr">
              <span class="api-method-pill">GET</span>
              <span id="api-url-preview"></span>
            </div>

            <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.5rem;">
              <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.5rem;">
                <span id="api-status-badge" class="badge badge-neutral" aria-live="polite">Ready</span>
                <span id="api-response-meta" style="font-size:0.82rem;color:var(--text-muted);"></span>
              </div>

            </div>

            <pre id="api-response-output" class="api-output-pre">Loading...</pre>
          </div>

          <div class="cards-grid" style="grid-template-columns:1fr;margin-bottom:1.75rem;">
            <div class="card" style="padding:0.95rem;">
              <div class="card-meta"><span class="badge">تاریخ · <bdi dir="ltr">from / to</bdi></span></div>
              <p class="card-excerpt" style="font-size:0.84rem;margin:0;">فیلتر <bdi dir="ltr"><code>search-index.json</code></bdi>، <bdi dir="ltr"><code>devotionals.json</code></bdi>، <bdi dir="ltr"><code>posts.json</code></bdi> و <bdi dir="ltr"><code>videos.json</code></bdi> بر اساس <bdi dir="ltr"><code>YYYY-MM-DD</code></bdi> (انتخابگر شمسی).</p>
            </div>
            <div class="card" style="padding:0.95rem;">
              <div class="card-meta"><span class="badge">تعداد (<bdi dir="ltr">1–500</bdi>) و شروع (<bdi dir="ltr">0+</bdi>)</span></div>
              <p class="card-excerpt" style="font-size:0.84rem;margin:0;"><strong>Limit</strong> حداکثر تعداد و <strong>Offset</strong> جابه‌جایی صفحه است (مثلاً صفحه ۲: <bdi dir="ltr"><code>limit=50, offset=50</code></bdi>).</p>
            </div>
            <div class="card" style="padding:0.95rem;">
              <div class="card-meta"><span class="badge">استاتیک در برابر <bdi dir="ltr">REST</bdi></span></div>
              <p class="card-excerpt" style="font-size:0.84rem;margin:0;">تستر زنده در مرورگر فیلتر می‌کند و دستور <bdi dir="ltr"><code>jq</code></bdi> می‌سازد؛ پارامتر URL در <bdi dir="ltr"><code>GET /api/v1/search</code></bdi> فعال است (<a href="${withBase(basePath, '/docs/#date-limit-offset')}">مستندات</a>).</p>
            </div>
          </div>

          <div class="prose-card" style="margin-bottom:2rem;overflow-x:auto;">
            <h2 style="margin:0 0 1rem;font-size:1.2rem;">فهرست Endpointهای نسخه <bdi dir="ltr">v1</bdi></h2>
            <table class="api-endpoint-table">
              <thead>
                <tr>
                  <th>متد</th>
                  <th>مسیر (Endpoint)</th>
                  <th>توضیحات</th>
                  <th>فیلترها</th>
                  <th>تست</th>
                </tr>
              </thead>
              <tbody>
                ${apiEndpoints
                  .map(
                    (e) => `
                  <tr>
                    <td><span class="api-method-pill">GET</span></td>
                    <td><bdi dir="ltr"><code>${escapeHtml(e.path)}</code></bdi></td>
                    <td>${escapeHtml(e.label)}</td>
                    <td><span class="badge badge-neutral" style="white-space:nowrap;">${escapeHtml(e.filters)}</span></td>
                    <td><button type="button" class="btn btn-secondary btn-sm" data-api-quick-endpoint="${escapeHtml(e.path)}" aria-label="تست زنده">${renderIcon('play', 13)} <span class="api-quick-label">تست زنده</span></button></td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <div class="prose-card" style="margin-bottom:2rem;">
            <h2 style="margin:0 0 0.75rem;font-size:1.15rem;">احراز هویت، کش و نسخه‌بندی</h2>
            <div class="cards-grid" style="grid-template-columns:1fr;">
              <div class="card" style="padding:0.95rem;">
                <div class="card-meta"><span class="badge">دسترسی و مجوز</span></div>
                <p class="card-excerpt" style="font-size:0.85rem;margin:0;"><strong>فقط-خواندنی بدون API Key:</strong> همه مسیرهای <bdi dir="ltr"><code>/api/v1/*.json</code></bdi> با متد <bdi dir="ltr"><code>GET</code></bdi> در دسترس هستند (<bdi dir="ltr"><code>CORS: *</code></bdi>).</p>
              </div>
              <div class="card" style="padding:0.95rem;">
                <div class="card-meta"><span class="badge">محدودیت و کش</span></div>
                <p class="card-excerpt" style="font-size:0.85rem;margin:0;">ارائه روی CDN گیت‌هاب‌پیجز با کش <bdi dir="ltr"><code>ETag</code>/<code>304</code></bdi>. فایل‌های بزرگ را در کلاینت کش کنید.</p>
              </div>
              <div class="card" style="padding:0.95rem;">
                <div class="card-meta"><span class="badge">نسخه‌بندی</span></div>
                <p class="card-excerpt" style="font-size:0.85rem;margin:0;">نسخه پایدار <bdi dir="ltr"><code>v1</code> (<code>1.0.0</code>)</bdi> مطابق <bdi dir="ltr">OpenAPI 3.1.0</bdi>؛ فیلدهای جدید سازگار با قبل اضافه می‌شوند.</p>
              </div>
              <div class="card" style="padding:0.95rem;">
                <div class="card-meta"><span class="badge">کدهای وضعیت</span></div>
                <p class="card-excerpt" style="font-size:0.85rem;margin:0;"><bdi dir="ltr"><code>200 OK</code></bdi> برای JSON معتبر، <bdi dir="ltr"><code>404</code></bdi> برای مسیر نامعتبر؛ خطای شبکه به صورت <bdi dir="ltr"><code>Connection error</code></bdi> نمایش داده می‌شود.</p>
              </div>
            </div>
          </div>

          ${renderMultiLangExplorer({
            title: 'نمونه‌کدهای فراخوانی API به ۱۴ زبان برنامه‌نویسی',
            subtitle: 'زبان مورد نظر را انتخاب کنید و کد آماده را کپی نمایید',
            copyLabel: 'کپی کد',
            copyMsg: 'کد نمونه در حافظه کپی شد.',
            copyErr: 'کپی کد انجام نشد.',
            examples: buildMultiLangExamples('https://joycemeyer-fa.github.io'),
          })}

          ${renderMcpBlock('<bdi dir="ltr">cURL</bdi> - نمونه دستور برای همه Endpointها', 'meta · daily · devotionals · posts · videos · search · resources · shortlinks · bible', 'code', buildMultiEndpointCurlExamples('https://joycemeyer-fa.github.io'), 'bash')}

              <div class="prose-card" style="margin-bottom:1.5rem;">
                <h2 style="margin:0 0 0.75rem;font-size:1.15rem;">دریافت چند آیتم یا چند <bdi dir="ltr">Endpoint</bdi> همزمان</h2>
                <div class="cards-grid" style="grid-template-columns:1fr;margin-bottom:1rem;">
                  <div class="card" style="padding:1rem;">
                    <div class="card-meta"><span class="badge"><bdi dir="ltr">Slice &amp; Filter</bdi></span></div>
                    <h3 class="card-title" style="font-size:1rem;margin-bottom:0.45rem;">چند آیتم از یک <bdi dir="ltr">Endpoint</bdi></h3>
                    <ul style="margin:0;padding-inline-start:1.15rem;display:grid;gap:0.3rem;font-size:0.85rem;color:var(--text-secondary);">
                      <li><strong><bdi dir="ltr">jq / Python / Go</bdi>:</strong> به‌جای <bdi dir="ltr"><code>[0]</code></bdi> از <bdi dir="ltr"><code>[:5]</code></bdi> یا <bdi dir="ltr"><code>[]</code></bdi> استفاده کنید.</li>
                      <li><strong><bdi dir="ltr">JS / Mobile / Rust / C#</bdi>:</strong> متدهای <bdi dir="ltr"><code>slice(0, 5)</code></bdi>، <bdi dir="ltr"><code>take(5)</code></bdi> یا <bdi dir="ltr"><code>first(5)</code></bdi>.</li>
                    </ul>
                  </div>
                  <div class="card" style="padding:1rem;">
                    <div class="card-meta"><span class="badge"><bdi dir="ltr">Parallel Requests</bdi></span></div>
                    <h3 class="card-title" style="font-size:1rem;margin-bottom:0.45rem;">چند <bdi dir="ltr">Endpoint</bdi> همزمان در ۱۴ زبان</h3>
                    <ul style="margin:0;padding-inline-start:1.15rem;display:grid;gap:0.3rem;font-size:0.85rem;color:var(--text-secondary);">
                      <li><strong>وب و اسکریپت:</strong> <bdi dir="ltr"><code>curl ... | jq -s</code></bdi>، <bdi dir="ltr"><code>Promise.all</code></bdi> یا <bdi dir="ltr"><code>ThreadPoolExecutor</code></bdi>.</li>
                      <li><strong>موبایل و بک‌اند:</strong> <bdi dir="ltr"><code>async let</code></bdi>، <bdi dir="ltr"><code>Future.wait</code></bdi>، <bdi dir="ltr"><code>tokio::join!</code></bdi> یا <bdi dir="ltr"><code>Task.WhenAll</code></bdi>.</li>
                    </ul>
                  </div>
                </div>
                <div style="overflow-x:auto;">
                  <table class="api-endpoint-table">
                    <thead>
                      <tr>
                        <th>زبان</th>
                        <th>چند آیتم (<bdi dir="ltr">Slice</bdi>)</th>
                        <th>چند <bdi dir="ltr">Endpoint</bdi> همزمان</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr><td><bdi dir="ltr">cURL + jq</bdi></td><td><bdi dir="ltr"><code>.items[:5]</code> / <code>.items[]</code></bdi></td><td><bdi dir="ltr"><code>curl url1 url2 | jq -s '.'</code></bdi></td></tr>
                      <tr><td><bdi dir="ltr">JavaScript / TS</bdi></td><td><bdi dir="ltr"><code>items.slice(0, 5)</code></bdi></td><td><bdi dir="ltr"><code>await Promise.all([fetch(u1), fetch(u2)])</code></bdi></td></tr>
                      <tr><td><bdi dir="ltr">Python 3</bdi></td><td><bdi dir="ltr"><code>data['items'][:5]</code></bdi></td><td><bdi dir="ltr"><code>ThreadPoolExecutor().map(load, urls)</code></bdi></td></tr>
                      <tr><td><bdi dir="ltr">Swift</bdi></td><td><bdi dir="ltr"><code>items.prefix(5)</code></bdi></td><td><bdi dir="ltr"><code>async let a = ...; async let b = ...</code></bdi></td></tr>
                      <tr><td><bdi dir="ltr">Kotlin / Java</bdi></td><td><bdi dir="ltr"><code>items.take(5)</code> / <code>subList(0, 5)</code></bdi></td><td><bdi dir="ltr"><code>async { ... }.await()</code> / <code>CompletableFuture.allOf(...)</code></bdi></td></tr>
                      <tr><td><bdi dir="ltr">Dart</bdi></td><td><bdi dir="ltr"><code>items.take(5).toList()</code></bdi></td><td><bdi dir="ltr"><code>await Future.wait([get(u1), get(u2)])</code></bdi></td></tr>
                      <tr><td><bdi dir="ltr">Rust</bdi></td><td><bdi dir="ltr"><code>items.iter().take(5)</code></bdi></td><td><bdi dir="ltr"><code>tokio::join!(get(u1), get(u2))</code></bdi></td></tr>
                      <tr><td><bdi dir="ltr">Go</bdi></td><td><bdi dir="ltr"><code>items[:5]</code></bdi></td><td><bdi dir="ltr"><code>sync.WaitGroup</code> + goroutines</bdi></td></tr>
                      <tr><td><bdi dir="ltr">C#</bdi></td><td><bdi dir="ltr"><code>items.EnumerateArray().Take(5)</code></bdi></td><td><bdi dir="ltr"><code>await Task.WhenAll(t1, t2)</code></bdi></td></tr>
                      <tr><td><bdi dir="ltr">PHP / Ruby / C++</bdi></td><td><bdi dir="ltr"><code>array_slice($a,0,5)</code> / <code>first(5)</code> / <code>std::min</code></bdi></td><td><bdi dir="ltr"><code>curl_multi_exec</code> / <code>Threads</code> / <code>std::async</code></bdi></td></tr>
                    </tbody>
                  </table>
                </div>
              </div>

          ${renderMcpBlock('<bdi dir="ltr">Batch &amp; Parallel</bdi> - دریافت همزمان در <bdi dir="ltr">cURL</bdi> و <bdi dir="ltr">JavaScript</bdi>', 'meta + daily + shortlinks[:5]', 'code', '# Fetch multiple endpoints and slice items in parallel\ncurl -s \\\n  "https://joycemeyer-fa.github.io/api/v1/meta.json" \\\n  "https://joycemeyer-fa.github.io/api/v1/daily.json" \\\n  "https://joycemeyer-fa.github.io/api/v1/shortlinks.json" \\\n| jq -s \'{counts: .[0].counts, today: .[1].dailyBibleVerses[0].displayFa, links: .[2].items[:5]}\'', 'bash')}

          <div class="prose-card" style="margin-bottom:1.5rem;">
            <h2 style="margin:0 0 0.75rem;font-size:1.15rem;">الگوهای کاربردی در کلاینت (<bdi dir="ltr">Search, Daily &amp; Caching</bdi>)</h2>
            <div class="cards-grid" style="grid-template-columns:1fr;">
              <div class="card" style="padding:1rem;">
                <div class="card-meta"><span class="badge"><bdi dir="ltr">search-index.json</bdi></span></div>
                <h3 class="card-title" style="font-size:1rem;margin-bottom:0.45rem;">جستجو و فیلتر در کلاینت</h3>
                <ul style="margin:0;padding-inline-start:1.15rem;display:grid;gap:0.3rem;font-size:0.85rem;color:var(--text-secondary);">
                  <li><strong>دریافت یک‌باره:</strong> فایل <bdi dir="ltr"><code>search-index.json</code></bdi> را در کلاینت بارگذاری کنید.</li>
                  <li><strong>پشتیبانی Endpointها:</strong> بازه تاریخ (<bdi dir="ltr"><code>from</code>–<code>to</code></bdi>) و <bdi dir="ltr"><code>limit</code>/<code>offset</code></bdi> برای <bdi dir="ltr"><code>search-index</code>, <code>devotionals</code>, <code>posts</code>, <code>videos</code></bdi>؛ و فقط <bdi dir="ltr"><code>limit</code>/<code>offset</code></bdi> برای <bdi dir="ltr"><code>shortlinks</code>, <code>categories</code>, <code>bible/books</code></bdi>.</li>
                </ul>
              </div>
              <div class="card" style="padding:1rem;">
                <div class="card-meta"><span class="badge"><bdi dir="ltr">daily.json · ETag</bdi></span></div>
                <h3 class="card-title" style="font-size:1rem;margin-bottom:0.45rem;">تاریخ روز (<bdi dir="ltr">dailyBibleVerses</bdi>) و کش</h3>
                <ul style="margin:0;padding-inline-start:1.15rem;display:grid;gap:0.3rem;font-size:0.85rem;color:var(--text-secondary);">
                  <li><strong>بدون خطای <bdi dir="ltr"><code>null</code></bdi>:</strong> همیشه <bdi dir="ltr"><code>dailyBibleVerses.find(v =&gt; v.dateIso === today) ?? dailyBibleVerses[0]</code></bdi> را بخوانید.</li>
                  <li><strong>کش محلی:</strong> فایل‌های بزرگ را در <bdi dir="ltr"><code>localStorage</code></bdi> یا با هدر <bdi dir="ltr"><code>ETag</code></bdi> ذخیره کنید.</li>
                </ul>
              </div>
            </div>
          </div>

          <div class="notice-box notice-box-warning">
            <strong>شرایط استفاده و حق نشر API:</strong>
            استفاده از این API برای پروژه‌های غیرتجاری با ذکر منبع اصلی (<bdi dir="ltr">Joyce Meyer Ministries Farsi</bdi> و ناشران کتاب مقدس) آزاد است. هیچ متن کامل بدون مجوز کتاب مقدس در خروجی API قرار نمی‌گیرد و ویدیوها تنها با شناسه رسمی یوتیوب ارائه می‌شوند.
          </div>
        </div>
      </section>
    `;

    writePage(
      '/api/',
      renderLayout({
        siteConfig,
        title: 'رابط برنامه‌نویسی عمومی (API v1)',
        description: 'مستندات و تست زنده API استاتیک JSON برای توسعه‌دهندگان.',
        canonicalPath: '/api/',
        extraScripts: ['/assets/js/apiExplorer.js'],
        bodyHtml: apiPageBody,
      })
    );

    const mcpManifest = {
      name: 'joycemeyer-mcp',
      version: '1.0.0',
      language: 'fa',
      siteUrl: siteConfig.siteUrl.replace(/\/+$/, ''),
      apiBaseUrl: `${siteConfig.siteUrl.replace(/\/+$/, '')}/api/v1`,
      transports: ['stdio', 'streamable-http'],
      tools: [
        { name: 'search_content', description: 'Search devotionals, posts, and videos across FA' },
        { name: 'get_daily_verse_and_inspiration', description: 'Get Verse of the Day & Daily Inspiration' },
        { name: 'get_latest_items', description: 'List latest devotionals, posts, or videos' },
        { name: 'get_resources', description: 'List official books, audiobooks, audio, and TV schedules' },
        { name: 'lookup_shortlink', description: 'Resolve /s/<code>/ ShortLink metadata' },
        { name: 'list_bible_books', description: 'List all 66 Bible books with Bible.com links' },
        { name: 'get_archive_stats', description: 'Get archive statistics (devotionals, posts, videos, categories)' },
        { name: 'list_categories_and_filter', description: 'List all categories with counts and filter content by category' },
        { name: 'get_share_and_qr_links', description: 'Generate social share links (Telegram/WhatsApp/X/...) and QR PNG URL' },
      ],
    };
    writeFileEnsuringDir(path.join(outDir, 'mcp/manifest.json'), JSON.stringify(mcpManifest, null, 2));

    const mcpToolParams = {
      search_content: 'query?, type?, preset?, from?, to?, compare?, limit? (1–500), offset? (0+)',
      get_daily_verse_and_inspiration: 'date? (YYYY-MM-DD, Asia/Tehran)',
      get_latest_items: 'kind, limit? (1–500), offset? (0+)',
      get_resources: 'category?',
      lookup_shortlink: 'code',
      list_bible_books: '—',
      get_archive_stats: '—',
      list_categories_and_filter: 'category?, limit? (1–500), offset? (0+)',
      get_share_and_qr_links: 'input',
    };
    const mcpStdioConfig = JSON.stringify(
      {
        mcpServers: {
          'joycemeyer-fa': {
            command: 'node',
            args: ['/path/to/joycemeyer-fa.github.io/mcp/src/transports/stdio.mjs'],
          },
        },
      },
      null,
      2
    );
    const mcpVsCodeConfig = JSON.stringify(
      {
        servers: {
          'joycemeyer-fa': {
            command: 'node',
            args: ['/path/to/joycemeyer-fa.github.io/mcp/src/transports/stdio.mjs'],
          },
        },
      },
      null,
      2
    );
    const mcpCodexConfig = `[mcp_servers.joycemeyer-fa]\ncommand = "node"\nargs = ["/path/to/joycemeyer-fa.github.io/mcp/src/transports/stdio.mjs"]`;
    const mcpOpenCodeConfig = JSON.stringify(
      {
        $schema: 'https://opencode.ai/config.json',
        mcp: {
          'joycemeyer-fa': {
            type: 'local',
            command: ['node', '/path/to/joycemeyer-fa.github.io/mcp/src/transports/stdio.mjs'],
            enabled: true,
          },
        },
      },
      null,
      2
    );

    const mcpClients = [
      { name: 'Google Antigravity', file: '~/.gemini/config/mcp_config.json', icon: 'antigravity', transport: 'stdio / HTTP' },
      { name: 'Claude Code', file: '.mcp.json / ~/.claude.json', icon: 'claude', transport: 'stdio / HTTP' },
      { name: 'VS Code & Copilot', file: '.vscode/mcp.json', icon: 'vscode', transport: 'stdio / HTTP' },
      { name: 'Cursor', file: '.cursor/mcp.json', icon: 'cursor', transport: 'stdio / HTTP' },
      { name: 'Gemini CLI', file: '.gemini/settings.json', icon: 'gemini', transport: 'stdio / HTTP' },
      { name: 'OpenAI Codex CLI', file: '.codex/config.toml', icon: 'openai', transport: 'stdio / HTTP' },
      { name: 'OpenCode', file: 'opencode.json / ~/.config/opencode/opencode.json', icon: 'opencode', transport: 'stdio / HTTP' },
      { name: 'T3 Code', file: '~/.t3/userdata/settings.json', icon: 't3code', transport: 'stdio / HTTP' },
      { name: 'ChatGPT & Claude Web', file: 'Remote Connectors', icons: ['openai', 'claude'], transport: 'Streamable HTTP' },
    ];
    function renderMcpBlock(title, fileLabel, icons, codeText, lang = 'json') {
      const iconList = Array.isArray(icons) ? icons : [icons];
      const copyText =
        lang === 'bash'
          ? String(codeText)
              .split('\n')
              .filter((line) => !line.trimStart().startsWith('#'))
              .join('\n')
              .replace(/\n{3,}/g, '\n\n')
              .trim()
          : codeText;
      return `
      <div class="api-console" style="margin-bottom:1.25rem;">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.75rem;">
          <div style="display:flex;align-items:center;gap:0.6rem;flex-wrap:wrap;">
            <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
              ${iconList.map((ic) => `<span class="cat-icon-box">${renderIcon(ic, 18)}</span>`).join('')}
            </div>
            <div>
              <strong style="display:block;font-size:0.98rem;">${title}</strong>
              <code dir="ltr" style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(fileLabel)}</code>
            </div>
          </div>
        </div>
        <div class="code-block-wrap" dir="ltr">
          <button type="button" class="code-copy-btn" data-copy-shortlink="${escapeHtml(copyText)}" data-copy-message="تنظیمات در حافظه کپی شد." data-copy-error="کپی تنظیمات انجام نشد." aria-label="کپی کد" title="کپی کد">${renderIcon('copy', 15)}</button>
          <pre class="api-output-pre" dir="ltr"><code>${highlightCode(codeText, lang)}</code></pre>
        </div>
      </div>
    `;
    };

    writePage(
      '/mcp/',
      renderLayout({
        siteConfig,
        title: 'راهنمای اتصال MCP (Model Context Protocol)',
        description: 'مستندات و تنظیمات آماده اتصال دستیارهای هوش مصنوعی به داده‌های جویس مایر فارسی از طریق MCP.',
        canonicalPath: '/mcp/',
        bodyHtml: `
          <section class="section">
            <div class="container">
              ${renderDevPortalNav('mcp', 'MCP')}
              <div class="section-header">
                <div>
                  <span class="badge"><bdi dir="ltr">MCP · Model Context Protocol</bdi></span>
                  <h1 class="section-title" style="margin-top:0.5rem;">اتصال هوش مصنوعی از طریق <bdi dir="ltr">MCP</bdi></h1>
                  <p class="section-subtitle">تنظیمات استاندارد برای اتصال <bdi dir="ltr">Antigravity</bdi>، <bdi dir="ltr">Claude Code</bdi>، <bdi dir="ltr">VS Code / Copilot</bdi>، <bdi dir="ltr">Cursor</bdi>، <bdi dir="ltr">Gemini CLI</bdi> و <bdi dir="ltr">Codex CLI</bdi></p>
                </div>
              </div>

              <div class="categories-grid" style="margin-bottom:1.75rem;">
                ${mcpClients.map((c) => `
                  <div class="card">
                    <div class="card-meta" style="justify-content:space-between;">
                      ${c.icons ? `<div style="display:flex;gap:0.4rem;">${c.icons.map((ic) => `<span class="cat-icon-box">${renderIcon(ic, 18)}</span>`).join('')}</div>` : `<span class="cat-icon-box">${renderIcon(c.icon, 19)}</span>`}
                      <span class="badge"><bdi dir="ltr">${escapeHtml(c.transport)}</bdi></span>
                    </div>
                    <h2 class="card-title" style="font-size:1rem;"><bdi dir="ltr">${escapeHtml(c.name)}</bdi></h2>
                    <p class="card-excerpt" style="font-size:0.82rem;"><code dir="ltr">${escapeHtml(c.file)}</code></p>
                  </div>
                `).join('')}
              </div>

              <div class="prose-card" style="margin-bottom:1.75rem;overflow-x:auto;">
                <h2 style="margin:0 0 1rem;font-size:1.15rem;">ابزارهای آماده (<bdi dir="ltr">MCP Tools</bdi>)</h2>
                <table class="api-endpoint-table">
                  <thead><tr><th>نام ابزار</th><th>پارامترها (<bdi dir="ltr">Parameters</bdi>)</th><th>کاربرد</th></tr></thead>
                  <tbody>
                    ${mcpManifest.tools.map((t) => `<tr><td><bdi dir="ltr"><code>${escapeHtml(t.name)}</code></bdi></td><td><bdi dir="ltr"><code>${escapeHtml(mcpToolParams[t.name] || '—')}</code></bdi></td><td>${escapeHtml(t.description)}</td></tr>`).join('')}
                  </tbody>
                </table>
                <div class="cards-grid" style="grid-template-columns:1fr;margin-top:1rem;">
                  <div class="card" style="padding:0.95rem;">
                    <div class="card-meta"><span class="badge">تاریخ و مقایسه</span></div>
                    <p class="card-excerpt" style="font-size:0.84rem;margin:0;"><bdi dir="ltr"><code>search_content</code></bdi> از <bdi dir="ltr"><code>from</code>/<code>to</code></bdi> (<bdi dir="ltr"><code>YYYY-MM-DD</code></bdi>)، بازه‌های آماده (<bdi dir="ltr"><code>today</code>, <code>last7</code>, <code>last30</code>, ...</bdi>) و <bdi dir="ltr"><code>compare</code></bdi> (<bdi dir="ltr"><code>none</code> | <code>prev</code> | <code>yoy</code></bdi>) پشتیبانی می‌کند. پیش‌فرض آیه روز: <bdi dir="ltr"><code>Asia/Tehran</code></bdi>.</p>
                  </div>
                  <div class="card" style="padding:0.95rem;">
                    <div class="card-meta"><span class="badge"><bdi dir="ltr">Limit (1–500) &amp; Offset</bdi></span></div>
                    <p class="card-excerpt" style="font-size:0.84rem;margin:0;"><bdi dir="ltr"><code>search_content</code></bdi>، <bdi dir="ltr"><code>get_latest_items</code></bdi> و <bdi dir="ltr"><code>list_categories_and_filter</code></bdi> از <bdi dir="ltr"><code>limit</code></bdi> (۱–۵۰۰) و <bdi dir="ltr"><code>offset</code></bdi> (۰+) پشتیبانی می‌کنند، و نیز <bdi dir="ltr"><code>GET /api/v1/search</code></bdi> (<a href="${withBase(basePath, '/docs/#date-limit-offset')}">مستندات</a>).</p>
                  </div>
                  <div class="card" style="padding:0.95rem;">
                    <div class="card-meta"><span class="badge">پروتکل و محدوده</span></div>
                    <p class="card-excerpt" style="font-size:0.84rem;margin:0;">شامل <strong>۹ ابزار فقط-خواندنی (Tools)</strong> با اعتبارسنجی Zod است (بدون Resources یا Prompts). بر پایه <bdi dir="ltr"><code>@modelcontextprotocol/sdk</code></bdi> روی <bdi dir="ltr"><code>stdio</code></bdi> و <bdi dir="ltr"><code>Streamable HTTP</code></bdi>.</p>
                  </div>
                  <div class="card" style="padding:0.95rem;">
                    <div class="card-meta"><span class="badge">امنیت و خطاها</span></div>
                    <p class="card-excerpt" style="font-size:0.84rem;margin:0;">توکن اختیاری <bdi dir="ltr"><code>MCP_BEARER_TOKEN</code></bdi> در HTTP (<bdi dir="ltr"><code>401 Unauthorized</code></bdi> در صورت خطا). پارامتر نامعتبر <bdi dir="ltr"><code>isError: true</code></bdi> برمی‌گرداند؛ در <bdi dir="ltr"><code>stdio</code></bdi> هرگز روی <bdi dir="ltr"><code>stdout</code></bdi> لاگ ننویسید.</p>
                  </div>
                </div>
              </div>

              ${renderMcpBlock('<bdi dir="ltr">Antigravity · Claude Code · Cursor · Gemini CLI · T3 Code</bdi>', 'mcp_config.json / .mcp.json / .cursor/mcp.json / .gemini/settings.json / settings.json', ['antigravity', 'claude', 'cursor', 'gemini', 't3code'], mcpStdioConfig)}
              ${renderMcpBlock('<bdi dir="ltr">VS Code &amp; GitHub Copilot</bdi>', '.vscode/mcp.json', 'vscode', mcpVsCodeConfig)}
              ${renderMcpBlock('<bdi dir="ltr">OpenCode (opencode.ai)</bdi>', 'opencode.json / ~/.config/opencode/opencode.json', 'opencode', mcpOpenCodeConfig)}
              ${renderMcpBlock('<bdi dir="ltr">OpenAI Codex CLI</bdi>', '.codex/config.toml', 'openai', mcpCodexConfig, 'toml')}
              ${renderMcpBlock('<bdi dir="ltr">MCP Quickstart</bdi> - نصب و تست محلی سرور', 'cd mcp && npm install && npm test', ['antigravity', 'claude', 'cursor', 'gemini'], '# Clone repository, install MCP dependencies, run tests, and start server\ngit clone https://github.com/joycemeyer-fa/joycemeyer-fa.github.io.git\ncd joycemeyer-fa.github.io/mcp\nnpm install\nnpm test\nnpm start', 'bash')}
              ${renderMcpBlock('<bdi dir="ltr">Streamable HTTP</bdi> - اجرای ریموت برای <bdi dir="ltr">ChatGPT / Claude Web</bdi>', 'mcp/src/transports/http.mjs', 'openai', 'PORT=8787 MCP_BEARER_TOKEN="your-secret-token" npm --prefix mcp run start:http\n\n# Endpoint: http://127.0.0.1:8787/mcp\n# Header:   Authorization: Bearer your-secret-token', 'bash')}

              <div class="notice-box" style="margin-bottom:1.25rem;">
                <strong>نمونه پرامپت برای هوش مصنوعی:</strong> «با ابزار <bdi dir="ltr"><code>get_daily_verse_and_inspiration</code></bdi> آیه امروز جویس مایر فارسی را بگیر و با <bdi dir="ltr"><code>search_content</code></bdi> سه تعالیم مرتبط با آرامش پیدا کن.»
              </div>

              <div class="prose-card" style="margin-bottom:1.25rem;">
                <h2 style="margin:0 0 0.75rem;font-size:1.1rem;">راهنمای سیستم‌عامل‌ها (<bdi dir="ltr">macOS · Linux · Windows</bdi>)</h2>
                <div class="cards-grid" style="grid-template-columns:1fr;">
                  <div class="card" style="padding:1rem;">
                    <div class="card-meta"><span class="badge"><bdi dir="ltr">macOS &amp; Linux</bdi></span></div>
                    <h3 class="card-title" style="font-size:0.98rem;margin-bottom:0.45rem;">ترمینال (<bdi dir="ltr">bash / zsh</bdi>)</h3>
                    <ul style="margin:0;padding-inline-start:1.15rem;display:grid;gap:0.35rem;font-size:0.85rem;color:var(--text-secondary);">
                      <li><strong>پوشه خانه:</strong> <bdi dir="ltr"><code>~/</code></bdi> معادل <bdi dir="ltr"><code>/Users/&lt;Name&gt;/</code></bdi> یا <bdi dir="ltr"><code>/home/&lt;Name&gt;/</code></bdi> است.</li>
                      <li><strong>مسیر در <bdi dir="ltr"><code>args</code></bdi>:</strong> <bdi dir="ltr"><code>"/Users/&lt;Name&gt;/.../mcp/src/transports/stdio.mjs"</code></bdi></li>
                      <li><strong>اجرای HTTP:</strong> مستقیماً با <bdi dir="ltr"><code>PORT=8787 MCP_BEARER_TOKEN="..."</code></bdi> اجرا می‌شود.</li>
                    </ul>
                  </div>
                  <div class="card" style="padding:1rem;">
                    <div class="card-meta"><span class="badge"><bdi dir="ltr">Windows · PowerShell</bdi></span></div>
                    <h3 class="card-title" style="font-size:0.98rem;margin-bottom:0.45rem;">ویندوز (<bdi dir="ltr">PowerShell</bdi>)</h3>
                    <ul style="margin:0;padding-inline-start:1.15rem;display:grid;gap:0.35rem;font-size:0.85rem;color:var(--text-secondary);">
                      <li><strong>پوشه خانه:</strong> <bdi dir="ltr"><code>~/</code></bdi> معادل <bdi dir="ltr"><code>C:\\Users\\&lt;Name&gt;\\</code></bdi> (<bdi dir="ltr"><code>%USERPROFILE%\\</code></bdi>) است.</li>
                      <li><strong>مسیر در <bdi dir="ltr"><code>args</code></bdi>:</strong> از <bdi dir="ltr"><code>/</code></bdi> استفاده کنید: <bdi dir="ltr"><code>"C:/Users/&lt;Name&gt;/.../stdio.mjs"</code></bdi></li>
                      <li><strong>اجرای HTTP:</strong> در PowerShell از <bdi dir="ltr"><code>$env:PORT</code></bdi> و <bdi dir="ltr"><code>$env:MCP_BEARER_TOKEN</code></bdi> استفاده کنید (کادر زیر).</li>
                    </ul>
                  </div>
                </div>
              </div>
              ${renderMcpBlock('<bdi dir="ltr">Windows PowerShell · Streamable HTTP</bdi>', 'mcp/src/transports/http.mjs', 'windows', '# Start MCP Streamable HTTP server in Windows PowerShell\n$env:PORT="8787"; $env:MCP_BEARER_TOKEN="your-secret-token"; npm --prefix mcp run start:http', 'bash')}

              <div class="notice-box notice-box-warning">
                <strong>نکته درباره GitHub Pages:</strong>
                صفحات <bdi dir="ltr">*.github.io</bdi> استاتیک هستند و فایل‌های <bdi dir="ltr">/api/v1/*.json</bdi> و <bdi dir="ltr">/mcp/manifest.json</bdi> را ارائه می‌دهند؛ سرور اجرایی <bdi dir="ltr">joycemeyer-mcp</bdi> به صورت محلی (<bdi dir="ltr">stdio</bdi>) یا روی یک میزبان ابری (<bdi dir="ltr">Streamable HTTP</bdi> برای ChatGPT/Claude Web) اجرا می‌شود.
              </div>
            </div>
          </section>
        `,
      })
    );

    const docExamples = buildMultiLangExamples('https://joycemeyer-fa.github.io');
    const docMcpHttpExample = `PORT=8787 MCP_BEARER_TOKEN="your-secret-token" npm --prefix mcp run start:http\n\n# Endpoint: http://127.0.0.1:8787/mcp\n# Header:   Authorization: Bearer your-secret-token`;
    const docMcpToolExample = JSON.stringify(
      {
        tool: 'search_content',
        arguments: {
          query: 'امید',
          type: 'all',
          from: '2026-01-01',
          to: '2026-12-31',
          compare: 'prev',
          limit: 10,
          offset: 0,
        },
      },
      null,
      2
    );

    writePage(
      '/docs/',
      renderLayout({
        siteConfig,
        title: 'مستندات و راهنمای استفاده API و MCP',
        description: 'مستندات کامل و مثال‌های عملی استفاده از REST JSON API v1 و سرور MCP برای جویس مایر فارسی.',
        canonicalPath: '/docs/',
        bodyHtml: `
          <section class="section">
            <div class="container">
              ${renderDevPortalNav('docs', 'Docs')}
              <div class="section-header">
                <div>
                  <span class="badge"><bdi dir="ltr">Docs · API v1 &amp; MCP</bdi></span>
                  <h1 class="section-title" style="margin-top:0.5rem;">مستندات جامع <bdi dir="ltr">API</bdi> و <bdi dir="ltr">MCP</bdi></h1>
                  <p class="section-subtitle">راهنمای گام‌به‌گام، مثال‌های کدنویسی در ۱۴ زبان (وب، موبایل <bdi dir="ltr">iOS/Android</bdi> و دسکتاپ) و سناریوهای استفاده برای دستیارهای هوش مصنوعی</p>
                </div>
              </div>

              <div class="docs-layout" data-docs-portal>
                <aside class="docs-sidebar" aria-label="ناوبری مستندات">
                  <div class="docs-search-box">
                    <label class="sr-only" for="docs-search-input">جستجو در مستندات</label>
                    <input id="docs-search-input" type="search" placeholder="جستجو در مستندات..." data-count-label="{n} از {total} بخش">
                    <div id="docs-search-status" class="docs-search-status" aria-live="polite"></div>
                  </div>
                  <nav aria-label="فهرست مطالب">
                    <ul class="docs-toc-list">
                      <li><a class="docs-toc-link" data-docs-toc-link href="#api-quickstart"><span class="docs-toc-icon">${renderIcon('zap', 15)}</span><span class="docs-toc-text"><span class="docs-toc-title">۱. شروع سریع API</span><span class="docs-toc-sub">شروع سریع و آسان</span></span></a></li>
                      <li><a class="docs-toc-link" data-docs-toc-link href="#date-limit-offset"><span class="docs-toc-icon">${renderIcon('calendarRange', 15)}</span><span class="docs-toc-text"><span class="docs-toc-title">۲. تاریخ، Limit و Offset</span><span class="docs-toc-sub">بازه زمانی و صفحه‌بندی</span></span></a></li>
                      <li><a class="docs-toc-link" data-docs-toc-link href="#code-examples"><span class="docs-toc-icon">${renderIcon('globe', 15)}</span><span class="docs-toc-text"><span class="docs-toc-title">۳. ۱۴ زبان برنامه‌نویسی</span><span class="docs-toc-sub">پشتیبانی چندزبانه</span></span></a></li>
                      <li><a class="docs-toc-link" data-docs-toc-link href="#batch-parallel"><span class="docs-toc-icon">${renderIcon('batchCards', 15)}</span><span class="docs-toc-text"><span class="docs-toc-title">۴. دریافت موازی</span><span class="docs-toc-sub">چند درخواست هم‌زمان</span></span></a></li>
                      <li><a class="docs-toc-link" data-docs-toc-link href="#mcp-usage"><span class="docs-toc-icon">${renderIcon('mcp', 15)}</span><span class="docs-toc-text"><span class="docs-toc-title">۵. سرور MCP</span><span class="docs-toc-sub">اتصال و یکپارچه‌سازی</span></span></a></li>
                      <li><a class="docs-toc-link" data-docs-toc-link href="#schemas-caching"><span class="docs-toc-icon">${renderIcon('database', 15)}</span><span class="docs-toc-text"><span class="docs-toc-title">۶. ساختار و کش</span><span class="docs-toc-sub">ساختار داده و ذخیره</span></span></a></li>
                      <li><a class="docs-toc-link" data-docs-toc-link href="#mcp-tools-tests"><span class="docs-toc-icon">${renderIcon('flaskConical', 15)}</span><span class="docs-toc-text"><span class="docs-toc-title">۷. ابزارها و تست‌ها</span><span class="docs-toc-sub">آزمایش و اعتبارسنجی</span></span></a></li>
                      <li><a class="docs-toc-link" data-docs-toc-link href="#dev-notes"><span class="docs-toc-icon">${renderIcon('shieldCheck', 15)}</span><span class="docs-toc-text"><span class="docs-toc-title">۸. معماری، امنیت و سوالات متداول</span><span class="docs-toc-sub">امنیت و پایداری</span></span></a></li>
                    </ul>
                  </nav>
                </aside>
                <div class="docs-main">

              <div id="api-quickstart" data-docs-section data-docs-title="۱. شروع سریع با REST JSON API v1" class="prose-card" style="margin-bottom:1.75rem;">
                <h2 style="margin:0 0 0.75rem;font-size:1.15rem;">۱. شروع سریع با <bdi dir="ltr">REST JSON API v1</bdi></h2>
                <div class="api-url-bar" dir="ltr" style="margin-bottom:0.85rem;justify-content:space-between;">
                  <div style="display:flex;align-items:center;gap:0.6rem;flex-wrap:wrap;">
                    <span class="api-method-pill">GET</span>
                    <code>https://joycemeyer-fa.github.io/api/v1/</code>
                  </div>
                  <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                    <span class="badge">Read-Only</span>
                    <span class="badge badge-neutral">No API Key</span>
                    <span class="badge badge-neutral">CORS: *</span>
                  </div>
                </div>
                <div class="cards-grid" style="grid-template-columns:1fr;">
                  <div class="card" style="padding:0.9rem;">
                    <div class="card-meta"><span class="badge"><bdi dir="ltr">daily.json</bdi></span></div>
                    <p class="card-excerpt" style="font-size:0.85rem;margin:0;">آیه روز (<bdi dir="ltr">Bible.com</bdi>) و پیام برگزیده روز.</p>
                  </div>
                  <div class="card" style="padding:0.9rem;">
                    <div class="card-meta"><span class="badge"><bdi dir="ltr">devotionals · posts · videos</bdi></span></div>
                    <p class="card-excerpt" style="font-size:0.85rem;margin:0;">فهرست کامل تأملات، مقالات و ویدیوهای رسمی یوتیوب.</p>
                  </div>
                  <div class="card" style="padding:0.9rem;">
                    <div class="card-meta"><span class="badge"><bdi dir="ltr">search-index.json</bdi></span></div>
                    <p class="card-excerpt" style="font-size:0.85rem;margin:0;">ایندکس یکپارچه برای جستجوی سریع و فیلتر در کلاینت.</p>
                  </div>
                  <div class="card" style="padding:0.9rem;">
                    <div class="card-meta"><span class="badge"><bdi dir="ltr">resources · shortlinks · bible</bdi></span></div>
                    <p class="card-excerpt" style="font-size:0.85rem;margin:0;">منابع رسمی، لینک‌های کوتاه و فهرست ۶۶ کتاب کتاب مقدس.</p>
                  </div>
                </div>
              </div>

              <div id="date-limit-offset" data-docs-section data-docs-title="۲. تاریخ، تعداد (Limit) و شروع (Offset)" class="prose-card" style="margin-bottom:1.75rem;">
                <h2 style="margin:0 0 0.75rem;font-size:1.15rem;">۲. تاریخ، تعداد (<bdi dir="ltr">Limit</bdi>) و شروع (<bdi dir="ltr">Offset</bdi>)</h2>
                <div class="cards-grid" style="grid-template-columns:1fr;margin-bottom:1rem;">
                  <div class="card" style="padding:1rem;">
                    <div class="card-meta"><span class="badge"><bdi dir="ltr">Date · from / to / preset</bdi></span></div>
                    <h3 class="card-title" style="font-size:1rem;margin-bottom:0.45rem;">فیلتر تاریخ و حالت مقایسه</h3>
                    <ul style="margin:0;padding-inline-start:1.15rem;display:grid;gap:0.35rem;font-size:0.85rem;color:var(--text-secondary);">
                      <li><strong>فرمت:</strong> تاریخ استاندارد <bdi dir="ltr"><code>YYYY-MM-DD</code></bdi> (در UI سایت تقویم شمسی نمایش داده می‌شود و به API تاریخ میلادی ارسال می‌گردد).</li>
                      <li><strong>۱۱ بازه آماده (<bdi dir="ltr">MCP &amp; REST</bdi>):</strong> <bdi dir="ltr"><code>today</code>, <code>yesterday</code>, <code>last7</code>, <code>last30</code>, <code>last90</code>, <code>lastMonth</code>, <code>lastYear</code>, <code>weekToDate</code>, <code>monthToDate</code>, <code>yearToDate</code>, <code>allTime</code></bdi>.</li>
                      <li><strong>مقایسه (<bdi dir="ltr"><code>compare</code></bdi>):</strong> <bdi dir="ltr"><code>none</code></bdi>، <bdi dir="ltr"><code>prev</code></bdi> (دوره قبل) یا <bdi dir="ltr"><code>yoy</code></bdi> (سال گذشته) در صفحه <bdi dir="ltr"><code>/search/</code></bdi> و ابزار <bdi dir="ltr"><code>search_content</code></bdi>.</li>
                      <li><strong>بازه موجود (<bdi dir="ltr"><code>meta.json</code></bdi>):</strong> فیلدهای <bdi dir="ltr"><code>dateRange.earliest</code></bdi> و <bdi dir="ltr"><code>dateRange.latest</code></bdi> قدیمی‌ترین و جدیدترین تاریخ آرشیو را نشان می‌دهند.</li>
                    </ul>
                  </div>
                  <div class="card" style="padding:1rem;">
                    <div class="card-meta"><span class="badge"><bdi dir="ltr">Pagination · limit &amp; offset</bdi></span></div>
                    <h3 class="card-title" style="font-size:1rem;margin-bottom:0.45rem;"><bdi dir="ltr">Limit</bdi> (۱–۵۰۰) و <bdi dir="ltr">Offset</bdi> (۰+)</h3>
                    <ul style="margin:0;padding-inline-start:1.15rem;display:grid;gap:0.35rem;font-size:0.85rem;color:var(--text-secondary);">
                      <li><strong><bdi dir="ltr"><code>limit</code> (1–500)</bdi>:</strong> حداکثر تعداد آیتم در هر پاسخ.</li>
                      <li><strong><bdi dir="ltr"><code>offset</code> (0+)</bdi>:</strong> تعداد آیتم‌هایی که از ابتدای فهرست رد می‌شوند.</li>
                      <li><strong>فرمول صفحه‌بندی:</strong> <bdi dir="ltr"><code>offset = (page - 1) × limit</code></bdi> (صفحه ۱: <bdi dir="ltr"><code>limit=50, offset=0</code></bdi> · صفحه ۲: <bdi dir="ltr"><code>limit=50, offset=50</code></bdi>).</li>
                      <li><strong>فایل استاتیک در برابر REST:</strong> GitHub Pages فایل‌های JSON را استاتیک سرو می‌کند (برش در کلاینت یا <bdi dir="ltr"><code>jq</code></bdi>)؛ سرور MCP HTTP مسیر <bdi dir="ltr"><code>GET /api/v1/search</code></bdi> را با پارامتر مستقیم URL ارائه می‌دهد.</li>
                    </ul>
                  </div>
                </div>
                <div style="overflow-x:auto;">
                  <table class="api-endpoint-table">
                    <thead>
                      <tr>
                        <th>بخش / Endpoint</th>
                        <th>تاریخ (<bdi dir="ltr"><code>preset</code>, <code>from</code>, <code>to</code></bdi>)</th>
                        <th><bdi dir="ltr"><code>limit</code> (1–500) &amp; <code>offset</code> (0+)</bdi></th>
                        <th>توضیح</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr><td><bdi dir="ltr"><code>search-index.json</code>, <code>devotionals.json</code>, <code>posts.json</code>, <code>videos.json</code></bdi></td><td>بله</td><td>بله</td><td>فیلتر و صفحه‌بندی در تستر <bdi dir="ltr"><code>/api/</code></bdi> و با <bdi dir="ltr"><code>jq</code></bdi> / کلاینت</td></tr>
                      <tr><td><bdi dir="ltr"><code>shortlinks.json</code>, <code>categories.json</code>, <code>bible/books.json</code></bdi></td><td>خیر</td><td>بله</td><td>فقط صفحه‌بندی با <bdi dir="ltr"><code>limit</code></bdi> و <bdi dir="ltr"><code>offset</code></bdi> (بدون فیلد تاریخ)</td></tr>
                      <tr><td><bdi dir="ltr"><code>meta.json</code>, <code>daily.json</code>, <code>resources.json</code>, <code>bible/translations.json</code></bdi></td><td>خیر</td><td>خیر</td><td>اشیای تکی یا متادیتا بدون صفحه‌بندی لیستی</td></tr>
                      <tr><td><bdi dir="ltr">MCP: <code>search_content</code> &amp; <code>GET /api/v1/search</code></bdi></td><td>بله (+ <bdi dir="ltr"><code>compare</code></bdi>)</td><td>بله</td><td>فیلتر و صفحه‌بندی سمت سرور در MCP / HTTP / Vercel / Worker</td></tr>
                      <tr><td><bdi dir="ltr">MCP: <code>get_latest_items</code> &amp; <code>list_categories_and_filter</code></bdi></td><td>خیر</td><td>بله</td><td>برش مستقیم با <bdi dir="ltr"><code>limit</code></bdi> و <bdi dir="ltr"><code>offset</code></bdi></td></tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div id="code-examples" data-docs-section data-docs-title="۳. نمونه‌کدها به ۱۴ زبان برنامه‌نویسی">
              ${renderMultiLangExplorer({
                title: '۳. نمونه‌کدها به ۱۴ زبان برنامه‌نویسی (وب، موبایل iOS/Android و دسکتاپ)',
                subtitle: 'زبان مورد نظر را انتخاب کنید و کد آماده را با یک کلیک کپی نمایید',
                copyLabel: 'کپی کد',
                copyMsg: 'کد نمونه در حافظه کپی شد.',
                copyErr: 'کپی کد انجام نشد.',
                examples: docExamples,
              })}
              ${renderMcpBlock('<bdi dir="ltr">cURL</bdi> - نمونه دستور برای همه Endpointها', 'meta · daily · devotionals · posts · videos · search · resources · shortlinks · bible', 'code', buildMultiEndpointCurlExamples('https://joycemeyer-fa.github.io'), 'bash')}
              </div>

              <div id="batch-parallel" data-docs-section data-docs-title="۴. دریافت چند آیتم یا چند Endpoint همزمان" class="prose-card" style="margin-bottom:1.5rem;">
                <h2 style="margin:0 0 0.75rem;font-size:1.15rem;">دریافت چند آیتم یا چند <bdi dir="ltr">Endpoint</bdi> همزمان</h2>
                <div class="cards-grid" style="grid-template-columns:1fr;margin-bottom:1rem;">
                  <div class="card" style="padding:1rem;">
                    <div class="card-meta"><span class="badge"><bdi dir="ltr">Slice &amp; Filter</bdi></span></div>
                    <h3 class="card-title" style="font-size:1rem;margin-bottom:0.45rem;">چند آیتم از یک <bdi dir="ltr">Endpoint</bdi></h3>
                    <ul style="margin:0;padding-inline-start:1.15rem;display:grid;gap:0.3rem;font-size:0.85rem;color:var(--text-secondary);">
                      <li><strong><bdi dir="ltr">jq / Python / Go</bdi>:</strong> به‌جای <bdi dir="ltr"><code>[0]</code></bdi> از <bdi dir="ltr"><code>[:5]</code></bdi> یا <bdi dir="ltr"><code>[]</code></bdi> استفاده کنید.</li>
                      <li><strong><bdi dir="ltr">JS / Mobile / Rust / C#</bdi>:</strong> متدهای <bdi dir="ltr"><code>slice(0, 5)</code></bdi>، <bdi dir="ltr"><code>take(5)</code></bdi> یا <bdi dir="ltr"><code>first(5)</code></bdi>.</li>
                    </ul>
                  </div>
                  <div class="card" style="padding:1rem;">
                    <div class="card-meta"><span class="badge"><bdi dir="ltr">Parallel Requests</bdi></span></div>
                    <h3 class="card-title" style="font-size:1rem;margin-bottom:0.45rem;">چند <bdi dir="ltr">Endpoint</bdi> همزمان در ۱۴ زبان</h3>
                    <ul style="margin:0;padding-inline-start:1.15rem;display:grid;gap:0.3rem;font-size:0.85rem;color:var(--text-secondary);">
                      <li><strong>وب و اسکریپت:</strong> <bdi dir="ltr"><code>curl ... | jq -s</code></bdi>، <bdi dir="ltr"><code>Promise.all</code></bdi> یا <bdi dir="ltr"><code>ThreadPoolExecutor</code></bdi>.</li>
                      <li><strong>موبایل و بک‌اند:</strong> <bdi dir="ltr"><code>async let</code></bdi>، <bdi dir="ltr"><code>Future.wait</code></bdi>، <bdi dir="ltr"><code>tokio::join!</code></bdi> یا <bdi dir="ltr"><code>Task.WhenAll</code></bdi>.</li>
                    </ul>
                  </div>
                </div>
                <div style="overflow-x:auto;">
                  <table class="api-endpoint-table">
                    <thead>
                      <tr>
                        <th>زبان</th>
                        <th>چند آیتم (<bdi dir="ltr">Slice</bdi>)</th>
                        <th>چند <bdi dir="ltr">Endpoint</bdi> همزمان</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr><td><bdi dir="ltr">cURL + jq</bdi></td><td><bdi dir="ltr"><code>.items[:5]</code> / <code>.items[]</code></bdi></td><td><bdi dir="ltr"><code>curl url1 url2 | jq -s '.'</code></bdi></td></tr>
                      <tr><td><bdi dir="ltr">JavaScript / TS</bdi></td><td><bdi dir="ltr"><code>items.slice(0, 5)</code></bdi></td><td><bdi dir="ltr"><code>await Promise.all([fetch(u1), fetch(u2)])</code></bdi></td></tr>
                      <tr><td><bdi dir="ltr">Python 3</bdi></td><td><bdi dir="ltr"><code>data['items'][:5]</code></bdi></td><td><bdi dir="ltr"><code>ThreadPoolExecutor().map(load, urls)</code></bdi></td></tr>
                      <tr><td><bdi dir="ltr">Swift</bdi></td><td><bdi dir="ltr"><code>items.prefix(5)</code></bdi></td><td><bdi dir="ltr"><code>async let a = ...; async let b = ...</code></bdi></td></tr>
                      <tr><td><bdi dir="ltr">Kotlin / Java</bdi></td><td><bdi dir="ltr"><code>items.take(5)</code> / <code>subList(0, 5)</code></bdi></td><td><bdi dir="ltr"><code>async { ... }.await()</code> / <code>CompletableFuture.allOf(...)</code></bdi></td></tr>
                      <tr><td><bdi dir="ltr">Dart</bdi></td><td><bdi dir="ltr"><code>items.take(5).toList()</code></bdi></td><td><bdi dir="ltr"><code>await Future.wait([get(u1), get(u2)])</code></bdi></td></tr>
                      <tr><td><bdi dir="ltr">Rust</bdi></td><td><bdi dir="ltr"><code>items.iter().take(5)</code></bdi></td><td><bdi dir="ltr"><code>tokio::join!(get(u1), get(u2))</code></bdi></td></tr>
                      <tr><td><bdi dir="ltr">Go</bdi></td><td><bdi dir="ltr"><code>items[:5]</code></bdi></td><td><bdi dir="ltr"><code>sync.WaitGroup</code> + goroutines</bdi></td></tr>
                      <tr><td><bdi dir="ltr">C#</bdi></td><td><bdi dir="ltr"><code>items.EnumerateArray().Take(5)</code></bdi></td><td><bdi dir="ltr"><code>await Task.WhenAll(t1, t2)</code></bdi></td></tr>
                      <tr><td><bdi dir="ltr">PHP / Ruby / C++</bdi></td><td><bdi dir="ltr"><code>array_slice($a,0,5)</code> / <code>first(5)</code> / <code>std::min</code></bdi></td><td><bdi dir="ltr"><code>curl_multi_exec</code> / <code>Threads</code> / <code>std::async</code></bdi></td></tr>
                    </tbody>
                  </table>
                </div>
              </div>

              ${renderMcpBlock('<bdi dir="ltr">Batch &amp; Parallel</bdi> - دریافت همزمان در <bdi dir="ltr">cURL</bdi> و <bdi dir="ltr">JavaScript</bdi>', 'meta + daily + shortlinks[:5]', 'code', '# Fetch multiple endpoints and slice items in parallel\ncurl -s \\\n  "https://joycemeyer-fa.github.io/api/v1/meta.json" \\\n  "https://joycemeyer-fa.github.io/api/v1/daily.json" \\\n  "https://joycemeyer-fa.github.io/api/v1/shortlinks.json" \\\n| jq -s \'{counts: .[0].counts, today: .[1].dailyBibleVerses[0].displayFa, links: .[2].items[:5]}\'', 'bash')}

          <div class="prose-card" style="margin-bottom:1.5rem;">
            <h2 style="margin:0 0 0.75rem;font-size:1.15rem;">الگوهای کاربردی در کلاینت (<bdi dir="ltr">Search, Daily &amp; Caching</bdi>)</h2>
            <div class="cards-grid" style="grid-template-columns:1fr;">
              <div class="card" style="padding:1rem;">
                <div class="card-meta"><span class="badge"><bdi dir="ltr">search-index.json</bdi></span></div>
                <h3 class="card-title" style="font-size:1rem;margin-bottom:0.45rem;">جستجو و فیلتر در کلاینت</h3>
                <ul style="margin:0;padding-inline-start:1.15rem;display:grid;gap:0.3rem;font-size:0.85rem;color:var(--text-secondary);">
                  <li><strong>دریافت یک‌باره:</strong> فایل <bdi dir="ltr"><code>search-index.json</code></bdi> را در کلاینت بارگذاری کنید.</li>
                  <li><strong>پشتیبانی Endpointها:</strong> بازه تاریخ (<bdi dir="ltr"><code>from</code>–<code>to</code></bdi>) و <bdi dir="ltr"><code>limit</code>/<code>offset</code></bdi> برای <bdi dir="ltr"><code>search-index</code>, <code>devotionals</code>, <code>posts</code>, <code>videos</code></bdi>؛ و فقط <bdi dir="ltr"><code>limit</code>/<code>offset</code></bdi> برای <bdi dir="ltr"><code>shortlinks</code>, <code>categories</code>, <code>bible/books</code></bdi>.</li>
                </ul>
              </div>
              <div class="card" style="padding:1rem;">
                <div class="card-meta"><span class="badge"><bdi dir="ltr">daily.json · ETag</bdi></span></div>
                <h3 class="card-title" style="font-size:1rem;margin-bottom:0.45rem;">تاریخ روز (<bdi dir="ltr">dailyBibleVerses</bdi>) و کش</h3>
                <ul style="margin:0;padding-inline-start:1.15rem;display:grid;gap:0.3rem;font-size:0.85rem;color:var(--text-secondary);">
                  <li><strong>بدون خطای <bdi dir="ltr"><code>null</code></bdi>:</strong> همیشه <bdi dir="ltr"><code>dailyBibleVerses.find(v =&gt; v.dateIso === today) ?? dailyBibleVerses[0]</code></bdi> را بخوانید.</li>
                  <li><strong>کش محلی:</strong> فایل‌های بزرگ را در <bdi dir="ltr"><code>localStorage</code></bdi> یا با هدر <bdi dir="ltr"><code>ETag</code></bdi> ذخیره کنید.</li>
                </ul>
              </div>
            </div>
          </div>

              <div id="mcp-usage" data-docs-section data-docs-title="۵. استفاده از سرور MCP (joycemeyer-fa-mcp)" class="prose-card" style="margin-bottom:1.5rem;">
                <h2 style="margin:0 0 0.75rem;font-size:1.15rem;">۵. استفاده از سرور <bdi dir="ltr">MCP (joycemeyer-fa-mcp)</bdi></h2>
                <div class="cards-grid" style="grid-template-columns:1fr;margin-bottom:1rem;">
                  <div class="card" style="padding:1rem;">
                    <div class="card-meta"><span class="badge"><bdi dir="ltr">Local · stdio</bdi></span></div>
                    <h3 class="card-title" style="font-size:1rem;margin-bottom:0.45rem;">اجرای محلی در IDE و CLI</h3>
                    <ul style="margin:0;padding-inline-start:1.15rem;display:grid;gap:0.3rem;font-size:0.85rem;color:var(--text-secondary);">
                      <li><strong>ابزارهای سازگار:</strong> <bdi dir="ltr">Antigravity</bdi>، <bdi dir="ltr">Claude Code</bdi>، <bdi dir="ltr">Cursor</bdi> و <bdi dir="ltr">VS Code</bdi>.</li>
                      <li><strong>فایل اجرا:</strong> <bdi dir="ltr"><code>node mcp/src/transports/stdio.mjs</code></bdi></li>
                    </ul>
                  </div>
                  <div class="card" style="padding:1rem;">
                    <div class="card-meta"><span class="badge"><bdi dir="ltr">Remote · Streamable HTTP</bdi></span></div>
                    <h3 class="card-title" style="font-size:1rem;margin-bottom:0.45rem;">اجرای ریموت با احراز هویت</h3>
                    <ul style="margin:0;padding-inline-start:1.15rem;display:grid;gap:0.3rem;font-size:0.85rem;color:var(--text-secondary);">
                      <li><strong>امنیت:</strong> تنظیم <bdi dir="ltr"><code>MCP_BEARER_TOKEN</code></bdi> پشت HTTPS.</li>
                      <li><strong>آدرس:</strong> مسیر <bdi dir="ltr"><code>/mcp</code></bdi> و <bdi dir="ltr"><code>/health</code></bdi> (۹ ابزار، بدون Resources/Prompts).</li>
                    </ul>
                  </div>
                </div>
                <div class="notice-box" style="margin:0 0 1rem;"><strong>نمونه پرامپت برای هوش مصنوعی:</strong> «با ابزار <bdi dir="ltr"><code>get_daily_verse_and_inspiration</code></bdi> آیه امروز جویس مایر فارسی را بگیر و با <bdi dir="ltr"><code>search_content</code></bdi> سه تعالیم مرتبط با آرامش پیدا کن.»</div>
              ${renderMcpBlock('<bdi dir="ltr">MCP Quickstart</bdi> - نصب و تست محلی سرور', 'cd mcp && npm install && npm test', ['antigravity', 'claude', 'cursor', 'gemini'], '# Clone repository, install MCP dependencies, run tests, and start server\ngit clone https://github.com/joycemeyer-fa/joycemeyer-fa.github.io.git\ncd joycemeyer-fa.github.io/mcp\nnpm install\nnpm test\nnpm start', 'bash')}
              ${renderMcpBlock('<bdi dir="ltr">Client Setup · Antigravity · Claude Code · Cursor · Gemini CLI · T3 Code</bdi>', 'mcp_config.json / .mcp.json / .cursor/mcp.json / settings.json', ['antigravity', 'claude', 'cursor', 'gemini', 't3code'], mcpStdioConfig)}
              ${renderMcpBlock('<bdi dir="ltr">Client Setup · OpenCode (opencode.ai)</bdi>', 'opencode.json', 'opencode', mcpOpenCodeConfig)}
              ${renderMcpBlock('<bdi dir="ltr">Client Setup · VS Code &amp; GitHub Copilot</bdi>', '.vscode/mcp.json', 'vscode', mcpVsCodeConfig)}
              ${renderMcpBlock('<bdi dir="ltr">MCP Tool Payload</bdi> - نمونه فراخوانی ابزار', 'search_content', ['antigravity', 'claude', 'cursor', 'gemini'], docMcpToolExample, 'json')}
              ${renderMcpBlock('<bdi dir="ltr">Streamable HTTP</bdi> - اجرای ریموت با توکن امنیتی', 'mcp/src/transports/http.mjs', 'openai', docMcpHttpExample, 'bash')}
              ${renderMcpBlock('درخواست با پارامتر URL (سرور MCP HTTP / Vercel / Cloudflare Workers)', 'GET /api/v1/search?from=YYYY-MM-DD&to=YYYY-MM-DD&limit=50&offset=0', 'code', 'curl -s "http://127.0.0.1:8787/api/v1/search?q=%D8%A7%D9%85%DB%8C%D8%AF&from=2026-01-01&to=2026-12-31&limit=50&offset=0" | jq \'.\'\n# Pagination (Page 2: offset=50, limit=50):\ncurl -s "http://127.0.0.1:8787/api/v1/search?from=2026-01-01&to=2026-12-31&limit=50&offset=50" | jq \'.\'\n# Static JSON (GitHub Pages) filter & slice with jq:\ncurl -s "https://joycemeyer-fa.github.io/api/v1/search-index.json" | jq \'[(.items // .)[] | select(.date >= "2026-01-01" and .date <= "2026-12-31")][0:50]\'', 'bash')}
              </div>

              <div id="schemas-caching" data-docs-section data-docs-title="۶. ساختار داده‌ها، کش و کدهای وضعیت" class="prose-card" style="margin-bottom:1.5rem;overflow-x:auto;">
                <h2 style="margin:0 0 0.75rem;font-size:1.15rem;">۶. ساختار داده‌ها (<bdi dir="ltr">Schemas</bdi>)، کش و کدهای وضعیت</h2>
                <table class="api-endpoint-table" style="margin-bottom:1rem;">
                  <thead>
                    <tr>
                      <th>Endpoint</th>
                      <th>ساختار اصلی</th>
                      <th>فیلدهای کلیدی</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td><bdi dir="ltr"><code>/api/v1/meta.json</code></bdi></td><td>Metadata Object</td><td><bdi dir="ltr"><code>version</code>, <code>language</code>, <code>generatedAt</code>, <code>counts</code>, <code>dateRange</code></bdi></td></tr>
                    <tr><td><bdi dir="ltr"><code>/api/v1/daily.json</code></bdi></td><td><bdi dir="ltr"><code>dailyBibleVerses[]</code>, <code>dailyHighlights[]</code></bdi></td><td><bdi dir="ltr"><code>refKey</code>, <code>displayFa</code>, <code>bibleComUrl</code></bdi></td></tr>
                    <tr><td><bdi dir="ltr"><code>/api/v1/devotionals.json</code></bdi></td><td><bdi dir="ltr"><code>{ version, count, items[] }</code></bdi></td><td><bdi dir="ltr"><code>id</code>, <code>title</code>, <code>publishedAt</code>, <code>categories</code>, <code>url</code>, <code>shortUrl</code></bdi></td></tr>
                    <tr><td><bdi dir="ltr"><code>/api/v1/posts.json</code> &amp; <code>videos.json</code></bdi></td><td><bdi dir="ltr"><code>{ version, count, items[] }</code></bdi></td><td><bdi dir="ltr"><code>id</code>, <code>title</code>, <code>publishedAt</code>, <code>youtubeVideoId</code>, <code>shortUrl</code></bdi></td></tr>
                    <tr><td><bdi dir="ltr"><code>/api/v1/search-index.json</code></bdi></td><td><bdi dir="ltr"><code>items[]</code> (FA) · Array (DE/EN)</bdi></td><td><bdi dir="ltr"><code>id</code>, <code>type</code>, <code>title</code>, <code>date</code>, <code>categories</code>, <code>url</code></bdi></td></tr>
                    <tr><td><bdi dir="ltr"><code>/api/v1/categories.json</code> &amp; <code>resources.json</code></bdi></td><td><bdi dir="ltr"><code>{ items[] }</code> / Object</bdi></td><td><bdi dir="ltr"><code>slug</code>, <code>nameFa</code>, <code>itemCount</code>, <code>shortUrl</code></bdi></td></tr>
                    <tr><td><bdi dir="ltr"><code>/api/v1/shortlinks.json</code></bdi></td><td><bdi dir="ltr"><code>items[]</code></bdi></td><td><bdi dir="ltr"><code>code</code>, <code>shortUrl</code>, <code>targetUrl</code></bdi></td></tr>
                    <tr><td><bdi dir="ltr"><code>/api/v1/bible/books.json</code> &amp; <code>translations.json</code></bdi></td><td><bdi dir="ltr"><code>{ items[] }</code></bdi></td><td><bdi dir="ltr"><code>usfm</code>, <code>nameFa</code>, <code>chapters</code>, <code>status</code>, <code>bibleComUrl</code></bdi></td></tr>
                    <tr><td><bdi dir="ltr">QR PNG Helper (<code>api.qrserver.com</code>)</bdi></td><td>Binary PNG (<bdi dir="ltr"><code>512×512</code></bdi>)</td><td><bdi dir="ltr"><code>qzone=2</code>, <code>color=0b1324</code>, <code>bgcolor=ffffff</code></bdi> (فایل باینری، نه JSON)</td></tr>
                  </tbody>
                </table>
                <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
                  <span class="badge"><bdi dir="ltr">200 OK</bdi> · داده معتبر</span>
                  <span class="badge badge-neutral"><bdi dir="ltr">304 / ETag</bdi> · کش CDN ۵ تا ۱۵ دقیقه</span>
                  <span class="badge badge-neutral">بدون API Key · رایگان روی CDN</span>
                  <span class="badge badge-neutral"><bdi dir="ltr">404 Not Found</bdi> · مسیر نامعتبر</span>
                  <span class="badge badge-accent"><bdi dir="ltr">401 Unauthorized</bdi> · توکن MCP نامعتبر</span>
                </div>
              </div>

              ${renderMcpBlock('<bdi dir="ltr">Response Schema</bdi> - نمونه ساختار <bdi dir="ltr">daily.json</bdi>', '/api/v1/daily.json', 'code', '{\n  "dailyBibleVerses": [\n    {\n      "refKey": "JHN.3.16",\n      "displayFa": "یوحنا ۳:۱۶",\n      "bibleComUrl": "https://www.bible.com/fa/bible/..."\n    }\n  ]\n}', 'json')}

              <div id="mcp-tools-tests" data-docs-section data-docs-title="۷. ابزارهای MCP و اجرای تست‌ها" class="prose-card" style="margin-bottom:1.5rem;overflow-x:auto;">
                <h2 style="margin:0 0 0.75rem;font-size:1.15rem;">۷. ابزارهای <bdi dir="ltr">MCP</bdi> و اجرای تست‌ها</h2>
                <table class="api-endpoint-table">
                  <thead>
                    <tr>
                      <th>نام ابزار (<bdi dir="ltr">Tool</bdi>)</th>
                      <th>پارامترها (<bdi dir="ltr">Parameters</bdi>)</th>
                      <th>کاربرد</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${mcpManifest.tools.map((t) => `<tr><td><bdi dir="ltr"><code>${escapeHtml(t.name)}</code></bdi></td><td><bdi dir="ltr"><code>${escapeHtml(mcpToolParams[t.name] || '—')}</code></bdi></td><td>${escapeHtml(t.description)}</td></tr>`).join('')}
                  </tbody>
                </table>
              ${renderMcpBlock('<bdi dir="ltr">Tests &amp; Build</bdi> - اجرای تست‌های ۱۴ زبان و سرور MCP', 'npm test && npm run test:docs-real', 'code', '# Run full test suite including 126 code examples (14 languages x 9 scenarios)\nnpm test\n\n# Execute docs examples in real locally installed runtimes\nnpm run test:docs-real\n\n# Test MCP server and rebuild static site\ncd mcp && npm test && cd .. && npm run build', 'bash')}
              </div>

              <div id="dev-notes" data-docs-section data-docs-title="۸. معماری، امنیت، رفع خطا و مشارکت" class="prose-card" style="margin-bottom:1.25rem;">
                <h2 style="margin:0 0 0.75rem;font-size:1.15rem;">۸. معماری، امنیت، رفع خطا و سوالات متداول (<bdi dir="ltr">FAQ</bdi>)</h2>
                <div class="cards-grid" style="grid-template-columns:1fr;margin-bottom:1rem;">
                  <div class="card" style="padding:1rem;">
                    <h3 class="card-title" style="font-size:0.98rem;margin-bottom:0.3rem;">معماری و پیش‌نیاز <bdi dir="ltr">Node.js &gt;= 22</bdi></h3>
                    <p class="card-excerpt" style="font-size:0.85rem;margin:0;">سایت‌ساز استاتیک بدون وابستگی با SQLite در زمان بیلد (<bdi dir="ltr"><code>node:sqlite</code> + FTS5</bdi>) برای FA، EN و DE. پیش از اجرای MCP در پوشه <bdi dir="ltr"><code>mcp/</code></bdi> دستور <bdi dir="ltr"><code>npm install &amp;&amp; npm test</code></bdi> را اجرا کنید.</p>
                  </div>
                  <div class="card" style="padding:1rem;">
                    <h3 class="card-title" style="font-size:0.98rem;margin-bottom:0.3rem;">منبع داده <bdi dir="ltr">Local-First</bdi> و دیپلوی</h3>
                    <p class="card-excerpt" style="font-size:0.85rem;margin:0;">ابتدا فایل‌های <bdi dir="ltr"><code>dist/api/v1/*.json</code></bdi> خوانده می‌شوند و در صورت نبودن، از CDN گیت‌هاب‌پیجز (کش ۵ دقیقه‌ای) دریافت می‌گردند. سرور MCP روی Vercel، Cloudflare Workers و PaaS قابل اجراست.</p>
                  </div>
                  <div class="card" style="padding:1rem;">
                    <h3 class="card-title" style="font-size:0.98rem;margin-bottom:0.3rem;">قوانین <bdi dir="ltr">stdio</bdi> و امنیت <bdi dir="ltr">HTTP</bdi></h3>
                    <p class="card-excerpt" style="font-size:0.85rem;margin:0;">در حالت <bdi dir="ltr"><code>stdio</code></bdi> روی <bdi dir="ltr"><code>stdout</code></bdi> لاگ ننویسید (<bdi dir="ltr"><code>console.error</code></bdi>). در حالت HTTP همیشه <bdi dir="ltr"><code>MCP_BEARER_TOKEN</code></bdi> تنظیم کنید (<bdi dir="ltr"><code>401</code></bdi> در صورت خطا).</p>
                  </div>
                  <div class="card" style="padding:1rem;">
                    <h3 class="card-title" style="font-size:0.98rem;margin-bottom:0.3rem;">کپی‌رایت، تغییرات و مشارکت</h3>
                    <p class="card-excerpt" style="font-size:0.85rem;margin:0;">متن کامل کتاب مقدس میزبانی نمی‌شود (لینک به <bdi dir="ltr">Bible.com</bdi>) و حقوق محتوا متعلق به Joyce Meyer Ministries است. تغییرات را با شاخه مجزا، <bdi dir="ltr"><code>npm test</code></bdi> و Pull Request ارسال کنید.</p>
                  </div>
                </div>
              </div>

              <div id="docs-search-empty" class="notice-box" hidden>
                بخشی مطابق با جستجوی شما یافت نشد. برای پاک کردن کلید <bdi dir="ltr"><code>Escape</code></bdi> را بزنید.
              </div>

              <nav class="docs-prev-next" aria-label="ناوبری بخش‌ها">
                <a id="docs-prev-link" href="#api-quickstart" hidden>
                  <span class="docs-prev-next-label">→ بخش قبلی</span>
                  <span class="docs-prev-next-title"></span>
                </a>
                <a id="docs-next-link" href="#date-limit-offset" hidden>
                  <span class="docs-prev-next-label">بخش بعدی ←</span>
                  <span class="docs-prev-next-title"></span>
                </a>
              </nav>

                </div>
              </div>
            </div>
          </section>
        `,
      })
    );

    // ------------------------------------------------------------------------
    // 9. Sitemap & Robots.txt
    // ------------------------------------------------------------------------
    const siteBase = siteConfig.siteUrl.replace(/\/+$/, '');
    const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapRoutes
  .map((r) => `  <url><loc>${escapeHtml(`${siteBase}${r}`)}</loc></url>`)
  .join('\n')}
</urlset>
`;
    writeFileEnsuringDir(path.join(outDir, 'sitemap.xml'), sitemapXml);
    writeFileEnsuringDir(
      path.join(outDir, 'robots.txt'),
      `User-agent: *\nAllow: /\nSitemap: ${siteBase}/sitemap.xml\n`
    );

    return {
      totalPages: sitemapRoutes.length + 1,
      devotionals: devotionals.length,
      posts: posts.length,
      videos: videos.length,
      searchIndexCount: searchIndex.length,
    };
  } finally {
    db.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = buildStaticSite();
  console.log('Static site generated successfully:', result);
}
