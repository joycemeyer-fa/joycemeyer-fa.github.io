/**
 * Deterministic, collision-free ShortLink generator & static HTML redirect renderer.
 * Generates /s/<code>/index.html pages with full Open Graph + Twitter Card metadata
 * for rich social media previews and instant, open-redirect-safe client redirection.
 */
import crypto from 'node:crypto';
import { escapeHtml } from '../sync/sourceAdapter.mjs';
import { withBase, contentUrl } from './templates.mjs';

const BASE62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * Validates that a target path is strictly a relative internal route (no open redirects).
 * @param {string} targetPath
 * @returns {boolean}
 */
export function isSafeInternalPath(targetPath) {
  if (typeof targetPath !== 'string') return false;
  const trimmed = targetPath.trim();
  return /^\/(?!\/)/.test(trimmed) && !/[\r\n\0]/.test(trimmed);
}

/**
 * Encodes a SHA-256 digest prefix into a compact 5-character Base62 code.
 * @param {string} entityKey
 * @param {Set<string>} usedCodes
 * @returns {string}
 */
export function generateShortCode(entityKey, usedCodes) {
  let attempt = 0;
  while (true) {
    const seed = attempt === 0 ? entityKey : `${entityKey}:${attempt}`;
    const digest = crypto.createHash('sha256').update(seed).digest();
    let num = BigInt('0x' + digest.subarray(0, 8).toString('hex'));
    let code = '';
    for (let i = 0; i < 5; i += 1) {
      code = BASE62[Number(num % 62n)] + code;
      num /= 62n;
    }
    if (!usedCodes.has(code)) {
      usedCodes.add(code);
      return code;
    }
    attempt += 1;
  }
}

/**
 * Resolves the best social-preview image URL for an item.
 * @param {object} siteConfig
 * @param {string} basePath
 * @param {{ youtube_video_id?: string }} [item]
 * @returns {string}
 */
export function resolvePreviewImage(siteConfig, basePath, item = null) {
  if (item?.youtube_video_id) {
    return `https://i.ytimg.com/vi/${encodeURIComponent(item.youtube_video_id)}/hqdefault.jpg`;
  }
  const siteUrl = String(siteConfig.siteUrl || '').replace(/\/+$/, '');
  return `${siteUrl}${withBase(basePath, '/assets/images/joyce-meyer-editorial.jpg')}`;
}

function defaultFallbackForType(entityType) {
  if (entityType === 'video' || entityType === 'short') return '/videos/';
  if (entityType === 'devotional') return '/devotionals/';
  if (entityType === 'post' || entityType === 'article') return '/posts/';
  if (entityType === 'category') return '/categories/';
  if (entityType === 'resource') return '/resources/';
  return '/';
}

/**
 * Synchronizes short_links in SQLite for all contents, categories, and key pages.
 * Existing codes are preserved; deleted/unpublished contents become archived fallbacks.
 * @returns {{ map: Map<string, object>, allLinks: object[] }}
 */
export function syncShortLinks(
  db,
  { siteConfig, basePath, contents = [], categories = [], resourcePages = [], staticPages = [] }
) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS short_links (
      code TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_key TEXT UNIQUE NOT NULL,
      target_path TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
      fallback_path TEXT NOT NULL DEFAULT '/',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_short_links_entity ON short_links(entity_type, entity_key);
  `);
  const nowIso = new Date().toISOString();
  const existingRows = db.prepare('SELECT * FROM short_links').all();
  const byEntityKey = new Map(existingRows.map((r) => [r.entity_key, r]));
  const usedCodes = new Set(existingRows.map((r) => r.code));

  const candidates = [];

  for (const item of contents) {
    const entityKey = item.source_id ? `content:${item.source_id}` : `content:slug:${item.slug}`;
    const route = contentUrl('', item);
    candidates.push({
      entity_type: item.content_type || 'post',
      entity_key: entityKey,
      target_path: isSafeInternalPath(route) ? route : '/',
      title: String(item.title || '').trim(),
      description: String(item.description || '').trim(),
      image_url: resolvePreviewImage(siteConfig, basePath, item),
      fallback_path: defaultFallbackForType(item.content_type),
    });
  }

  for (const cat of categories) {
    const catName = cat.name_fa || cat.name_local || cat.nameLocal || cat.slug;
    const catDesc = cat.description_fa || cat.description_local || cat.descriptionLocal || '';
    const route = `/categories/${cat.slug}/`;
    candidates.push({
      entity_type: 'category',
      entity_key: `category:${cat.slug}`,
      target_path: isSafeInternalPath(route) ? route : '/categories/',
      title: String(catName),
      description: String(catDesc),
      image_url: resolvePreviewImage(siteConfig, basePath),
      fallback_path: '/categories/',
    });
  }

  for (const resPage of resourcePages) {
    const route = resPage.route.startsWith('/') ? resPage.route : `/${resPage.route}`;
    candidates.push({
      entity_type: 'resource',
      entity_key: `resource:${resPage.key || route}`,
      target_path: isSafeInternalPath(route) ? route : '/resources/',
      title: String(resPage.title || ''),
      description: String(resPage.description || ''),
      image_url: resolvePreviewImage(siteConfig, basePath),
      fallback_path: '/resources/',
    });
  }

  for (const page of staticPages) {
    const route = page.route.startsWith('/') ? page.route : `/${page.route}`;
    candidates.push({
      entity_type: 'page',
      entity_key: `page:${page.key || route}`,
      target_path: isSafeInternalPath(route) ? route : '/',
      title: String(page.title || ''),
      description: String(page.description || ''),
      image_url: resolvePreviewImage(siteConfig, basePath),
      fallback_path: '/',
    });
  }

  candidates.sort((a, b) => a.entity_key.localeCompare(b.entity_key));

  const upsert = db.prepare(`
    INSERT INTO short_links (
      code, entity_type, entity_key, target_path, title, description,
      image_url, status, fallback_path, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)
    ON CONFLICT(entity_key) DO UPDATE SET
      entity_type = excluded.entity_type,
      target_path = excluded.target_path,
      title = excluded.title,
      description = excluded.description,
      image_url = excluded.image_url,
      status = 'active',
      fallback_path = excluded.fallback_path,
      updated_at = excluded.updated_at
  `);

  const archiveMissing = db.prepare(
    `UPDATE short_links SET status = 'archived', updated_at = ? WHERE entity_key = ?`
  );

  const activeKeys = new Set();
  db.exec('BEGIN');
  try {
    for (const c of candidates) {
      activeKeys.add(c.entity_key);
      const existing = byEntityKey.get(c.entity_key);
      const code = existing?.code || generateShortCode(c.entity_key, usedCodes);
      upsert.run(
        code,
        c.entity_type,
        c.entity_key,
        c.target_path,
        c.title,
        c.description,
        c.image_url,
        c.fallback_path,
        existing?.created_at || nowIso,
        nowIso
      );
    }

    for (const row of existingRows) {
      if (!activeKeys.has(row.entity_key) && row.status !== 'archived') {
        archiveMissing.run(nowIso, row.entity_key);
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback error if not in transaction
    }
    throw err;
  }

  const allLinks = db.prepare('SELECT * FROM short_links ORDER BY created_at ASC, code ASC').all();
  const map = new Map(allLinks.map((r) => [r.entity_key, r]));
  return { map, allLinks };
}

/**
 * Renders an open-redirect-safe static HTML page at /s/<code>/index.html
 * with full Open Graph and Twitter Card tags for social media crawlers.
 */
export function renderShortLinkRedirectHtml({ siteConfig, basePath, link }) {
  const lang = siteConfig.language || 'en';
  const dir = siteConfig.direction || (lang === 'fa' ? 'rtl' : 'ltr');
  const siteName = siteConfig.siteNameFa || siteConfig.siteName || 'Joyce Meyer';
  const siteUrl = String(siteConfig.siteUrl || '').replace(/\/+$/, '');

  const rawTarget = link.status === 'active' ? link.target_path : link.fallback_path;
  const safePath = isSafeInternalPath(rawTarget) ? rawTarget : '/';
  const targetRelative = withBase(basePath, safePath);
  const targetFullUrl = `${siteUrl}${targetRelative}`;
  const shortFullUrl = `${siteUrl}${withBase(basePath, `/s/${link.code}/`)}`;

  const title = link.title || siteName;
  const description = link.description || siteConfig.siteDescriptionFa || siteConfig.siteDescription || '';
  const imageUrl = link.image_url || resolvePreviewImage(siteConfig, basePath);
  const ogLocale = lang === 'fa' ? 'fa_IR' : lang === 'de' ? 'de_DE' : 'en_US';
  const ogType = link.entity_type === 'video' || link.entity_type === 'short' ? 'video.other' : 'article';

  const labels =
    lang === 'fa'
      ? {
          redirecting: 'در حال انتقال به صفحه محتوا...',
          archived: 'این محتوا دیگر در دسترس نیست. در حال انتقال به بخش مربوطه...',
          cta: 'مشاهده صفحه',
        }
      : lang === 'de'
        ? {
            redirecting: 'Weiterleitung zum Inhalt…',
            archived: 'Dieser Inhalt ist nicht mehr verfügbar. Weiterleitung zur Übersicht…',
            cta: 'Seite öffnen',
          }
        : {
            redirecting: 'Redirecting to content…',
            archived: 'This content is no longer available. Redirecting to section…',
            cta: 'Open Page',
          };

  const statusText = link.status === 'active' ? labels.redirecting : labels.archived;

  return `<!DOCTYPE html>
<html lang="${escapeHtml(lang)}" dir="${escapeHtml(dir)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} | ${escapeHtml(siteName)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="noindex, follow">
  <link rel="canonical" href="${escapeHtml(targetFullUrl)}">
  <meta property="og:locale" content="${escapeHtml(ogLocale)}">
  <meta property="og:type" content="${escapeHtml(ogType)}">
  <meta property="og:site_name" content="${escapeHtml(siteName)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(shortFullUrl)}">
  <meta property="og:image" content="${escapeHtml(imageUrl)}">
  <meta property="og:image:alt" content="${escapeHtml(title)}">
  ${imageUrl.endsWith('/joyce-meyer-editorial.jpg') ? '<meta property="og:image:type" content="image/jpeg">\n  <meta property="og:image:width" content="1152">\n  <meta property="og:image:height" content="864">' : ''}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(imageUrl)}">
  <noscript><meta http-equiv="refresh" content="0; url=${escapeHtml(targetRelative)}"></noscript>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #f8fafc; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
    .card { max-width: 480px; background: #1e293b; border: 1px solid #334155; border-radius: 16px; padding: 1.75rem; text-align: center; }
    .btn { display: inline-block; margin-top: 1rem; padding: 0.65rem 1.25rem; border-radius: 999px; background: #38bdf8; color: #0f172a; font-weight: 700; text-decoration: none; }
    p { color: #cbd5e1; line-height: 1.6; }
  </style>
  <script>window.location.replace(${JSON.stringify(targetRelative).replace(/</g, '\\u003c')});</script>
</head>
<body>
  <main class="card">
    <h1 style="font-size:1.15rem;margin:0 0 0.75rem;">${escapeHtml(title)}</h1>
    <p>${escapeHtml(statusText)}</p>
    <a class="btn" href="${escapeHtml(targetRelative)}">${escapeHtml(labels.cta)}</a>
  </main>
</body>
</html>`;
}
