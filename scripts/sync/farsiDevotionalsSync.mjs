/**
 * Fetches and caches full Persian devotional texts from tv.joycemeyer.org/farsi
 * (WordPress REST API first, with individual-page fallback) when upstream Instagram/Facebook
 * posts only contain a short teaser + "ادامه این مطلب".
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { autoCorrectPersianText } from './persianNormalizer.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');
const CACHE_PATH = path.join(ROOT_DIR, 'data', 'farsi_devotionals_cache.json');
const WP_API_BASE = 'https://tv.joycemeyer.org/farsi/wp-json/wp/v2/devotional';

function decodeHtmlEntities(raw) {
  return String(raw || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&hellip;|&#8230;/gi, '…')
    .replace(/&#8211;|&ndash;/gi, '–')
    .replace(/&#8212;|&mdash;/gi, '—')
    .replace(/&#8216;|&#8217;|&rsquo;|&lsquo;/gi, '’')
    .replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/gi, '"')
    .replace(/&laquo;/gi, '«')
    .replace(/&raquo;/gi, '»')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function normalizeUrlKey(url) {
  try {
    return decodeURIComponent(String(url || '').trim()).replace(/\/+$/, '').toLowerCase();
  } catch {
    return String(url || '').trim().replace(/\/+$/, '').toLowerCase();
  }
}

export function extractParagraphsFromHtmlFragment(fragment) {
  const cleaned = String(fragment || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, '');

  const paragraphs = [];
  const pRegex = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
  let match;
  while ((match = pRegex.exec(cleaned)) !== null) {
    const text = autoCorrectPersianText(
      decodeHtmlEntities(
        match[1]
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<[^>]+>/g, ' ')
      )
        .replace(/[ \t]+/g, ' ')
        .replace(/\n[ \t]+/g, '\n')
        .trim()
    );
    if (text) paragraphs.push(text);
  }
  return paragraphs.join('\n\n').trim();
}

/** Extracts clean paragraphs from a tv.joycemeyer.org/farsi devotional HTML page. */
export function extractDevotionalTextFromHtml(html) {
  const startIdx = html.search(/class="[^"]*entry-content[^"]*"/i);
  if (startIdx === -1) return '';

  const tail = html.slice(startIdx);
  const endMarkers = [
    '<div class="essb-pinterest-pro-content-marker"',
    '<section class="section--share"',
    '</article>',
  ];
  let endIdx = tail.length;
  for (const marker of endMarkers) {
    const idx = tail.indexOf(marker);
    if (idx !== -1 && idx < endIdx) endIdx = idx;
  }

  return extractParagraphsFromHtmlFragment(tail.slice(0, endIdx));
}

export function loadCachedFarsiDevotionals() {
  try {
    if (!fs.existsSync(CACHE_PATH)) return {};
    const parsed = JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveCachedFarsiDevotionals(cache) {
  fs.mkdirSync(path.dirname(CACHE_PATH), { recursive: true });
  fs.writeFileSync(CACHE_PATH, `${JSON.stringify(cache, null, 2)}\n`, 'utf8');
}

function needsFullText(entry) {
  if (!entry || !entry.devotionalUrl || entry.devotionalStatus !== 'ok') return false;
  const url = String(entry.devotionalUrl);
  if (!url.startsWith('https://tv.joycemeyer.org/farsi/')) return false;
  const text = String(entry.contentText || '');
  return (
    text.includes('ادامه این مطلب') ||
    text.includes('لینک زیر') ||
    text.includes('tv.joycemeyer.org/farsi/devotional')
  );
}

export async function syncMissingFarsiDevotionals(postsRaw) {
  const cache = loadCachedFarsiDevotionals();
  const pendingByNormUrl = new Map();

  for (const entry of postsRaw || []) {
    if (!needsFullText(entry)) continue;
    const url = String(entry.devotionalUrl).trim();
    if (cache[url]?.fullText) continue;
    pendingByNormUrl.set(normalizeUrlKey(url), url);
  }

  if (pendingByNormUrl.size === 0) {
    return { status: 'up-to-date', fetched: 0, totalCached: Object.keys(cache).length };
  }

  let fetched = 0;

  // 1. Bulk fetch via WordPress REST API (100 items/page, avoids 429 rate limits)
  for (let page = 1; page <= 6 && pendingByNormUrl.size > 0; page += 1) {
    try {
      const res = await fetch(`${WP_API_BASE}?per_page=100&page=${page}`, {
        headers: { 'User-Agent': 'joycemeyer-fa-sync/1.0' },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) break;
      const items = await res.json();
      if (!Array.isArray(items) || items.length === 0) break;

      for (const wpItem of items) {
        const normLink = normalizeUrlKey(wpItem.link);
        const origUrl = pendingByNormUrl.get(normLink);
        if (!origUrl) continue;
        const fullText = extractParagraphsFromHtmlFragment(wpItem?.content?.rendered || '');
        if (fullText && fullText.length > 100) {
          cache[origUrl] = {
            fullText,
            fetchedAt: new Date().toISOString(),
          };
          pendingByNormUrl.delete(normLink);
          fetched += 1;
        }
      }

      if (items.length < 100) break;
    } catch {
      break;
    }
  }

  // 2. Fallback: fetch any remaining URLs individually (stopping immediately on 429)
  let failed = 0;
  for (const origUrl of pendingByNormUrl.values()) {
    let parsedOrig;
    try {
      parsedOrig = new URL(origUrl);
    } catch {
      failed += 1;
      continue;
    }
    if (
      parsedOrig.protocol !== 'https:' ||
      (parsedOrig.hostname !== 'tv.joycemeyer.org' && parsedOrig.hostname !== 'joycemeyer.org' && parsedOrig.hostname !== 'www.joycemeyer.org')
    ) {
      failed += 1;
      continue;
    }
    try {
      const res = await fetch(origUrl, {
        headers: { 'User-Agent': 'joycemeyer-fa-sync/1.0' },
        signal: AbortSignal.timeout(15000),
      });
      if (res.status === 429) {
        failed += pendingByNormUrl.size - (failed);
        break;
      }
      if (!res.ok) {
        failed += 1;
        continue;
      }
      const html = await res.text();
      const fullText = extractDevotionalTextFromHtml(html);
      if (fullText && fullText.length > 100) {
        cache[origUrl] = {
          fullText,
          fetchedAt: new Date().toISOString(),
        };
        fetched += 1;
      } else {
        failed += 1;
      }
    } catch {
      failed += 1;
    }
  }

  if (fetched > 0) {
    saveCachedFarsiDevotionals(cache);
  }

  return {
    status: fetched > 0 ? 'updated' : 'unchanged',
    fetched,
    failed,
    totalCached: Object.keys(cache).length,
  };
}
