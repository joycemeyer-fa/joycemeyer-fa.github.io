import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { autoCorrectPersianText, buildSearchablePersian } from './persianNormalizer.mjs';
import { applyCachedLanguageToolFixes } from './languageToolChecker.mjs';
import { extractBibleReferences } from './bibleParser.mjs';
import { categorizeContent } from './categorizer.mjs';
import { loadCachedFarsiDevotionals } from './farsiDevotionalsSync.mjs';
import { renderIcon } from '../build/icons.mjs';

/**
 * Loads optional AI video enrichment metadata (summary + Bible references) from JoyceMeyerAPI.
 * @param {string} [lang='fa']
 * @returns {Record<string, object>}
 */
export function loadVideoEnrichmentMap(lang = 'fa') {
  const filename = `${lang}_video_enrichment.json`;
  const candidates = [
    process.env.ENRICHMENT_SOURCE_DIR
      ? path.join(process.env.ENRICHMENT_SOURCE_DIR, 'data', filename)
      : null,
    new URL(`../../.enrichment-source/data/${filename}`, import.meta.url),
    new URL(`../../../JoyceMeyerAPI/data/${filename}`, import.meta.url),
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      const raw = fs.readFileSync(candidate, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      // Optional enrichment source; continue to next candidate
    }
  }
  return {};
}

/**
 * Escapes HTML special characters to guarantee XSS-safe static rendering.
 * @param {string} input
 * @returns {string}
 */
export function escapeHtml(input) {
  if (!input) return '';
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Returns a clean, short Persian label and matching SVG icon for an external URL
 * so raw percent-encoded URLs never clutter devotional or video descriptions.
 * @param {string} rawUrl
 * @returns {{ label: string, icon: string }}
 */
function buildShortLinkMeta(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host.includes('tv.joycemeyer.org')) {
      if (parsed.pathname.includes('/devotional/')) {
        return {
          label: 'مطالعه ادامه تأمل در وب‌سایت رسمی (tv.joycemeyer.org)',
          icon: 'book-open',
        };
      }
      return {
        label: 'وب‌سایت رسمی جویس مایر فارسی (tv.joycemeyer.org)',
        icon: 'globe',
      };
    }
    if (host.includes('youtube.com') || host.includes('youtu.be')) {
      return { label: 'مشاهده در یوتیوب', icon: 'video' };
    }
    if (host.includes('instagram.com')) {
      return { label: 'صفحه اینستاگرام جویس مایر فارسی', icon: 'instagram' };
    }
    if (host.includes('facebook.com')) {
      return { label: 'صفحه فیسبوک جویس مایر فارسی', icon: 'facebook' };
    }
    if (host.includes('joycemeyer.org')) {
      if (parsed.pathname.includes('donate')) {
        return { label: 'حمایت مالی و هدایا (joycemeyer.org)', icon: 'heart' };
      }
      return { label: `وب‌سایت جویس مایر (${host})`, icon: 'globe' };
    }
    return { label: host, icon: 'external' };
  } catch {
    return { label: 'مشاهده لینک منبع', icon: 'external' };
  }
}

/**
 * Converts plain/markdown devotional text into sanitized HTML paragraphs.
 * Strips raw HTML tags via strict escaping and turns raw URLs into short clickable links with SVG icons.
 * @param {string} text
 * @returns {string}
 */
export function sanitizeTextToHtml(text) {
  if (!text) return '';
  const cleaned = String(text).replace(/\r\n/g, '\n').trim();
  if (!cleaned) return '';
  const paragraphs = cleaned
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  return paragraphs
    .map((p) => {
      const escaped = escapeHtml(p).replace(/https?:\/\/[^\s<]+/g, (escapedUrl) => {
        const cleanUrl = escapedUrl.replace(/&amp;/g, '&').replace(/[.,،؛)\]]+$/, '');
        const trailing = escapedUrl.slice(cleanUrl.replace(/&/g, '&amp;').length);
        const meta = buildShortLinkMeta(cleanUrl);
        return `<a class="share-btn" href="${escapeHtml(cleanUrl)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(meta.label)}" title="${escapeHtml(meta.label)}">${renderIcon(meta.icon, 18)}</a>${trailing}`;
      });
      return `<p>${escaped.replace(/\n/g, '<br>')}</p>`;
    })
    .join('\n');
}

/**
 * Strips trailing YouTube channel-footer boilerplate (Website/Facebook/Instagram/Donate + FAR Master codes)
 * from Farsi video descriptions so official channel links are rendered cleanly in the dedicated card.
 * @param {string} text
 * @returns {string}
 */
export function cleanFarsiVideoDescription(rawDesc, fallbackTitle = '', meta = {}) {
  let text = String(rawDesc || '')
    .replace(/\u00A0/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/\n*(?:وبسایت|وب‌سایت)\s*:\s*\n?\s*https?:\/\/[\s\S]*$/i, '')
    .replace(/\n*(?:فیسبوک|اینستاگرام|هدایای مالی|یوتیوب)\s*:\s*\n?\s*https?:\/\/[\s\S]*$/i, '')
    .replace(/\n+FAR\s+Master\b[^\n]*$/im, '')
    .trim();

  const norm = (s) =>
    String(s || '')
      .replace(/\u00A0/g, ' ')
      .replace(/\.{3,}/g, '…')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  const normText = norm(text);
  for (const candidate of [fallbackTitle, meta.rawTitle]) {
    const normCand = norm(candidate);
    if (normCand && normText.startsWith(normCand)) {
      text = text.replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim();
      const idx = normText === normCand ? text.length : Math.min(text.length, String(candidate).trim().length);
      text = text.slice(idx).replace(/^[\s–—\-:|.…|]+/, '').trim();
      break;
    }
  }

  if (!text || text.length < 15) {
    const { isShort = false, playlistTitle = '', categoryName = '', durationText = '' } = meta;
    const categoryPart = categoryName ? ` با موضوع «${categoryName}»` : '';
    const durationPart = durationText ? ` (${durationText})` : '';
    if (playlistTitle) {
      return `قسمتی از مجموعه «${playlistTitle}» جویس مایر فارسی${categoryPart}${durationPart}.`;
    }
    if (isShort) {
      return `ویدیوی کوتاه (Short) جویس مایر فارسی${categoryPart}${durationPart}.`;
    }
    if (categoryPart || durationPart) {
      return `پیام ویدیویی جویس مایر فارسی${categoryPart}${durationPart}.`;
    }
    return fallbackTitle ? `مشاهده «${fallbackTitle}» در کانال رسمی یوتیوب جویس مایر فارسی.` : '';
  }
  return text;
}

/**
 * Generates a short plain-text excerpt without raw URLs or broken words.
 * @param {string} text
 * @param {number} [maxLen]
 * @returns {string}
 */
export function buildExcerpt(text, maxLen = 190) {
  const flat = String(text || '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (flat.length <= maxLen) return flat;
  const cut = flat.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

/**
 * Builds a stable, ASCII, GitHub-Pages-safe slug from source ID and date.
 * @param {string} prefix
 * @param {string} date
 * @param {string} rawId
 * @returns {string}
 */
export function buildSafeSlug(prefix, date, rawId) {
  const safeId = String(rawId || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const safeDate = String(date || 'undated').replace(/[^0-9-]/g, '');
  return `${prefix}-${safeDate}-${safeId || 'item'}`;
}

/** Computes a deterministic SHA-256 hex digest for change detection and deduplication. */
function sha256(value) {
  return crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

/**
 * Parses duration text like "24:15" or "1:02:10" into total seconds when lengthSeconds is 0.
 * @param {number} lengthSeconds
 * @param {string} lengthText
 * @returns {number}
 */
function resolveDurationSeconds(lengthSeconds, lengthText) {
  if (Number(lengthSeconds) > 0) return Number(lengthSeconds);
  if (!lengthText) return 0;
  const parts = String(lengthText)
    .split(':')
    .map((n) => Number(n));
  if (parts.some(Number.isNaN)) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

/**
 * Synchronizes amirargani/JoyceMeyer JSON archives into SQLite transactionally.
 * Fail-safe: throws before modifying existing rows if the source directory is invalid.
 *
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {string} sourceDir
 * @param {{ commitSha?: string }} [options]
 */
export function syncFromJoyceMeyerRepo(db, sourceDir, options = {}) {
  const postsPath = path.join(sourceDir, 'data', 'posts_archive.json');
  const videosPath = path.join(sourceDir, 'data', 'videos_archive.json');
  const playlistsPath = path.join(sourceDir, 'data', 'playlists_archive.json');

  if (!fs.existsSync(postsPath) || !fs.existsSync(videosPath)) {
    throw new Error(
      `Upstream content archives not found in "${sourceDir}". Expected data/posts_archive.json and data/videos_archive.json.`
    );
  }

  const postsRaw = JSON.parse(fs.readFileSync(postsPath, 'utf8'));
  const videosRaw = JSON.parse(fs.readFileSync(videosPath, 'utf8'));
  const playlistsRaw = fs.existsSync(playlistsPath)
    ? JSON.parse(fs.readFileSync(playlistsPath, 'utf8'))
    : [];
  const cachedFullDevotionals = loadCachedFarsiDevotionals();

  if (!Array.isArray(postsRaw) || !Array.isArray(videosRaw)) {
    throw new Error('Upstream JSON archives are malformed (expected arrays).');
  }
  if (postsRaw.length === 0 && videosRaw.length === 0) {
    throw new Error('Upstream JSON archives are empty — aborting sync to protect existing data.');
  }

  // Build playlist title -> playlistId lookup
  const playlistIdByTitle = new Map();
  for (const pl of playlistsRaw) {
    if (pl.title && pl.playlistId) {
      playlistIdByTitle.set(pl.title, pl.playlistId);
    }
  }

  const startedAt = new Date().toISOString();
  const insertSyncRun = db.prepare(
    `INSERT INTO sync_history (started_at, source_commit_sha, status) VALUES (?, ?, 'running')`
  );
  const syncRunId = Number(insertSyncRun.run(startedAt, options.commitSha || null).lastInsertRowid);

  let itemsAdded = 0;
  let itemsUpdated = 0;
  let itemsArchived = 0;
  let warningsCount = 0;

  try {
    const repoSourceRow = db.prepare(`SELECT id FROM content_sources WHERE code = 'joycemeyer_repo'`).get();
    const ytSourceRow = db.prepare(`SELECT id FROM content_sources WHERE code = 'joycemeyer_youtube'`).get();
    const devCopyRow = db.prepare(`SELECT id FROM copyright_permissions WHERE code = 'jm_devotional_archive'`).get();
    const ytCopyRow = db.prepare(`SELECT id FROM copyright_permissions WHERE code = 'jm_youtube_embed'`).get();

    const categoryRows = db.prepare('SELECT id, slug, name_fa FROM categories').all();
    const catBySlug = new Map(categoryRows.map((r) => [r.slug, r]));

    const findExisting = db.prepare('SELECT id, source_hash, status FROM contents WHERE source_id = ?');
    const insertContent = db.prepare(`
      INSERT INTO contents (
        source_id, content_type, title, slug, description, body_markdown, body_html,
        author, source_id_ref, external_url, devotional_url, copyright_permission_id,
        published_at, updated_at, status, is_featured, source_hash, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?)
    `);
    const updateContent = db.prepare(`
      UPDATE contents SET
        content_type = ?, title = ?, slug = ?, description = ?, body_markdown = ?, body_html = ?,
        external_url = ?, devotional_url = ?, published_at = ?, updated_at = ?,
        status = 'published', is_featured = ?, source_hash = ?
      WHERE id = ?
    `);

    const upsertVideoMeta = db.prepare(`
      INSERT INTO video_metadata (
        content_id, youtube_video_id, kind, channel_name, duration_seconds,
        duration_text, view_count, playlist_title, playlist_id, ai_summary, availability_status, last_checked_at
      ) VALUES (?, ?, ?, 'Joyce Meyer Ministries Farsi', ?, ?, ?, ?, ?, ?, 'available', ?)
      ON CONFLICT(content_id) DO UPDATE SET
        kind = excluded.kind,
        duration_seconds = excluded.duration_seconds,
        duration_text = excluded.duration_text,
        view_count = excluded.view_count,
        playlist_title = excluded.playlist_title,
        playlist_id = excluded.playlist_id,
        ai_summary = CASE WHEN excluded.ai_summary != '' THEN excluded.ai_summary ELSE video_metadata.ai_summary END,
        last_checked_at = excluded.last_checked_at
    `);

    const videoEnrichmentMap = loadVideoEnrichmentMap('fa');

    const clearContentCats = db.prepare('DELETE FROM content_categories WHERE content_id = ?');
    const insertContentCat = db.prepare(`
      INSERT OR IGNORE INTO content_categories (content_id, category_id, assignment_source, confidence)
      VALUES (?, ?, ?, ?)
    `);

    const upsertBibleRef = db.prepare(`
      INSERT INTO bible_references (
        ref_key, book_code, book_name_fa, chapter, verse_start, verse_end,
        display_fa, bible_com_path, licensed_text_fa, translation_code
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 'NMV')
      ON CONFLICT(ref_key) DO UPDATE SET
        display_fa = excluded.display_fa,
        bible_com_path = excluded.bible_com_path
    `);
    const getBibleRefId = db.prepare('SELECT id FROM bible_references WHERE ref_key = ?');
    const clearContentRefs = db.prepare('DELETE FROM content_bible_references WHERE content_id = ?');
    const insertContentRef = db.prepare(
      'INSERT OR IGNORE INTO content_bible_references (content_id, bible_reference_id) VALUES (?, ?)'
    );

    const seenSourceIds = new Set();
    const now = new Date().toISOString();

    db.exec('BEGIN');

    // 1. Ingest devotionals & community posts
    for (let idx = 0; idx < postsRaw.length; idx += 1) {
      const entry = postsRaw[idx];
      if (!entry || !entry.postId || !entry.title) {
        warningsCount += 1;
        continue;
      }

      const sourceId = `post:${entry.postId}`;
      if (seenSourceIds.has(sourceId)) continue;
      seenSourceIds.add(sourceId);

      const hasVerifiedDevotional = Boolean(entry.devotionalUrl && entry.devotionalStatus === 'ok');
      const contentType = entry.type === 'Andacht' || hasVerifiedDevotional ? 'devotional' : 'post';
      const title = autoCorrectPersianText(String(entry.title).trim());
      const cachedFull = hasVerifiedDevotional
        ? cachedFullDevotionals[String(entry.devotionalUrl).trim()]?.fullText
        : '';
      const rawBodyText = cachedFull || String(entry.contentText || '').trim();
      let bodyText = autoCorrectPersianText(rawBodyText);
      const description = buildExcerpt(bodyText, 190);
      let bodyHtml = sanitizeTextToHtml(bodyText);
      const publishedAt = String(entry.date || '2026-01-01').trim();
      const slug = buildSafeSlug(contentType === 'devotional' ? 'd' : 'p', publishedAt, entry.postId);
      const isFeatured = idx < 6 && contentType === 'devotional' ? 1 : 0;
      const hash = sha256({
        contentType,
        title,
        bodyText,
        postUrl: entry.postUrl || '',
        devotionalUrl: hasVerifiedDevotional ? entry.devotionalUrl : '',
        publishedAt,
      });

      const existing = findExisting.get(sourceId);
      const ltFixed = applyCachedLanguageToolFixes(bodyText, { lang: 'fa' });
      if (ltFixed && ltFixed !== bodyText) {
        bodyText = autoCorrectPersianText(ltFixed);
        bodyHtml = sanitizeTextToHtml(bodyText);
      }
      let contentId;

      if (!existing) {
        contentId = Number(
          insertContent.run(
            sourceId,
            contentType,
            title,
            slug,
            description,
            bodyText,
            bodyHtml,
            'جویس مایر',
            repoSourceRow?.id || null,
            entry.postUrl || null,
            hasVerifiedDevotional ? entry.devotionalUrl : null,
            devCopyRow?.id || null,
            publishedAt,
            now,
            isFeatured,
            hash,
            now
          ).lastInsertRowid
        );
        itemsAdded += 1;
      } else {
        contentId = existing.id;
        if (existing.source_hash !== hash || existing.status !== 'published') {
          updateContent.run(
            contentType,
            title,
            slug,
            description,
            bodyText,
            bodyHtml,
            entry.postUrl || null,
            hasVerifiedDevotional ? entry.devotionalUrl : null,
            publishedAt,
            now,
            isFeatured,
            hash,
            contentId
          );
          itemsUpdated += 1;
        }
      }

      // Auto-categorize
      const catResult = categorizeContent({ title, description, body: bodyText });
      if (catResult.usedFallback) warningsCount += 1;
      clearContentCats.run(contentId);
      for (const c of catResult.categories) {
        const row = catBySlug.get(c.slug);
        if (row) insertContentCat.run(contentId, row.id, c.source, c.confidence);
      }

      // Extract & link Persian Bible references (reference-only, zero unlicensed text stored)
      const refs = extractBibleReferences(`${title}\n${bodyText}`);
      clearContentRefs.run(contentId);
      for (const ref of refs) {
        upsertBibleRef.run(
          ref.refKey,
          ref.bookCode,
          ref.bookNameFa,
          ref.chapter,
          ref.verseStart,
          ref.verseEnd,
          ref.displayFa,
          ref.bibleComPath
        );
        const refRow = getBibleRefId.get(ref.refKey);
        if (refRow) insertContentRef.run(contentId, refRow.id);
      }
    }

    // 2. Ingest YouTube videos & shorts
    for (let idx = 0; idx < videosRaw.length; idx += 1) {
      const video = videosRaw[idx];
      if (!video || !video.videoId || !video.title) {
        warningsCount += 1;
        continue;
      }

      const sourceId = `video:${video.videoId}`;
      if (seenSourceIds.has(sourceId)) continue;
      seenSourceIds.add(sourceId);

      const isShort =
        video.kind === 'Short' ||
        /#shorts?\b/i.test(`${video.title || ''} ${video.description || ''}`) ||
        /\/shorts\//i.test(video.url || '');
      const contentType = isShort ? 'short' : 'video';
      const title = autoCorrectPersianText(String(video.title).trim());
      const publishedAt = String(video.publishDate || '2026-01-01').trim();
      const slug = buildSafeSlug(isShort ? 's' : 'v', publishedAt, video.videoId);
      const rawPlaylistTitle = Array.isArray(video.playlists) && video.playlists.length > 0 ? video.playlists[0] : '';
      const playlistId = playlistIdByTitle.get(rawPlaylistTitle) || '';
      const playlistTitle = rawPlaylistTitle ? autoCorrectPersianText(rawPlaylistTitle) : '';
      const durationSeconds = resolveDurationSeconds(video.lengthSeconds, video.lengthText);
      const durationText = video.lengthText || (durationSeconds > 0 ? `${Math.floor(durationSeconds / 60)}:${String(durationSeconds % 60).padStart(2, '0')}` : '');
      const preCat = categorizeContent({
        title,
        description: '',
        body: String(video.shortDescription || ''),
        playlistTitle,
      });
      const primaryCategoryName = preCat.categories[0]
        ? catBySlug.get(preCat.categories[0].slug)?.name_fa || ''
        : '';
      let bodyText = autoCorrectPersianText(
        cleanFarsiVideoDescription(String(video.shortDescription || '').trim(), title, {
          rawTitle: video.title,
          isShort,
          playlistTitle,
          categoryName: primaryCategoryName,
          durationText,
        })
      );
      const description = buildExcerpt(bodyText || title, 190);
      let bodyHtml = sanitizeTextToHtml(bodyText);
      const viewCount = Number(video.viewCount || 0);
      const isFeatured = !isShort && idx < 4 ? 1 : 0;

      const hash = sha256({
        contentType,
        title,
        bodyText,
        publishedAt,
        durationSeconds,
        viewCount,
        playlistTitle,
      });

      const existing = findExisting.get(sourceId);
      const ltFixed = applyCachedLanguageToolFixes(bodyText, { lang: 'fa' });
      if (ltFixed && ltFixed !== bodyText) {
        bodyText = autoCorrectPersianText(ltFixed);
        bodyHtml = sanitizeTextToHtml(bodyText);
      }
      let contentId;

      if (!existing) {
        contentId = Number(
          insertContent.run(
            sourceId,
            contentType,
            title,
            slug,
            description,
            bodyText,
            bodyHtml,
            'جویس مایر',
            ytSourceRow?.id || null,
            video.url || `https://www.youtube.com/watch?v=${video.videoId}`,
            null,
            ytCopyRow?.id || null,
            publishedAt,
            now,
            isFeatured,
            hash,
            now
          ).lastInsertRowid
        );
        itemsAdded += 1;
      } else {
        contentId = existing.id;
        if (existing.source_hash !== hash || existing.status !== 'published') {
          updateContent.run(
            contentType,
            title,
            slug,
            description,
            bodyText,
            bodyHtml,
            video.url || `https://www.youtube.com/watch?v=${video.videoId}`,
            null,
            publishedAt,
            now,
            isFeatured,
            hash,
            contentId
          );
          itemsUpdated += 1;
        }
      }

      const videoEnrichment = videoEnrichmentMap[video.videoId];
      const aiSummary =
        videoEnrichment?.status === 'done' && typeof videoEnrichment.summary === 'string'
          ? autoCorrectPersianText(videoEnrichment.summary.trim())
          : '';

      upsertVideoMeta.run(
        contentId,
        video.videoId,
        isShort ? 'Short' : 'Video',
        durationSeconds,
        durationText,
        viewCount,
        playlistTitle,
        playlistId,
        aiSummary,
        now
      );

      // Auto-categorize (include playlistTitle for series consistency)
      const catResult = categorizeContent({ title, description, body: bodyText, playlistTitle });
      if (catResult.usedFallback) warningsCount += 1;
      clearContentCats.run(contentId);
      for (const c of catResult.categories) {
        const row = catBySlug.get(c.slug);
        if (row) insertContentCat.run(contentId, row.id, c.source, c.confidence);
      }

      // Extract & link Persian Bible references from description + optional enrichment
      const enrichedRefsText = Array.isArray(videoEnrichment?.bibleRefs)
        ? videoEnrichment.bibleRefs.join('\n')
        : '';
      const refs = extractBibleReferences(`${title}\n${bodyText}\n${enrichedRefsText}`);
      clearContentRefs.run(contentId);
      for (const ref of refs) {
        upsertBibleRef.run(
          ref.refKey,
          ref.bookCode,
          ref.bookNameFa,
          ref.chapter,
          ref.verseStart,
          ref.verseEnd,
          ref.displayFa,
          ref.bibleComPath
        );
        const refRow = getBibleRefId.get(ref.refKey);
        if (refRow) insertContentRef.run(contentId, refRow.id);
      }
    }

    // 3. Soft-archive items removed from upstream
    const allPublished = db.prepare(`SELECT id, source_id FROM contents WHERE status = 'published'`).all();
    const archiveStmt = db.prepare(`UPDATE contents SET status = 'archived', updated_at = ? WHERE id = ?`);
    for (const row of allPublished) {
      if (!seenSourceIds.has(row.source_id)) {
        archiveStmt.run(now, row.id);
        itemsArchived += 1;
      }
    }

    // 4. Rebuild FTS5 index strictly for published content (never unlicensed Bible full text)
    rebuildFtsIndex(db);

    db.exec('COMMIT');

    db.prepare(`
      UPDATE sync_history SET
        finished_at = ?, status = 'success',
        items_added = ?, items_updated = ?, items_archived = ?, warnings_count = ?
      WHERE id = ?
    `).run(new Date().toISOString(), itemsAdded, itemsUpdated, itemsArchived, warningsCount, syncRunId);

    db.prepare(`
      INSERT INTO settings (key, value, updated_at) VALUES ('last_sync_at', ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `).run(new Date().toISOString(), new Date().toISOString());

    return { itemsAdded, itemsUpdated, itemsArchived, warningsCount };
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback error if not in transaction
    }
    db.prepare(`
      UPDATE sync_history SET finished_at = ?, status = 'failed', error_log = ? WHERE id = ?
    `).run(new Date().toISOString(), String(err?.stack || err), syncRunId);
    throw err;
  }
}

/**
 * Rebuilds the SQLite FTS5 virtual table using normalized Persian tokens.
 * @param {import('node:sqlite').DatabaseSync} db
 */
export function rebuildFtsIndex(db) {
  db.exec('DELETE FROM content_fts');

  const rows = db
    .prepare(`
      SELECT
        c.id,
        c.title,
        c.description,
        c.body_markdown,
        GROUP_CONCAT(DISTINCT cat.name_fa) AS cat_names,
        GROUP_CONCAT(DISTINCT br.display_fa) AS bible_refs
      FROM contents c
      LEFT JOIN content_categories cc ON cc.content_id = c.id
      LEFT JOIN categories cat ON cat.id = cc.category_id
      LEFT JOIN content_bible_references cbr ON cbr.content_id = c.id
      LEFT JOIN bible_references br ON br.id = cbr.bible_reference_id
      WHERE c.status = 'published'
      GROUP BY c.id
    `)
    .all();

  const insertFts = db.prepare(`
    INSERT INTO content_fts (content_id, title_norm, description_norm, body_norm, categories_norm, bible_refs_norm)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const row of rows) {
    insertFts.run(
      row.id,
      buildSearchablePersian(row.title || ''),
      buildSearchablePersian(row.description || ''),
      buildSearchablePersian(row.body_markdown || ''),
      buildSearchablePersian(row.cat_names || ''),
      buildSearchablePersian(row.bible_refs || '')
    );
  }
}
