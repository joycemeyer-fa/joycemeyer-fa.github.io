/**
 * Automated sync for official Joyce Meyer Farsi resource pages:
 * - https://tv.joycemeyer.org/farsi/audiobooks/
 * - https://tv.joycemeyer.org/farsi/ebooks/
 * - https://tv.joycemeyer.org/farsi/audio/
 * - https://tv.joycemeyer.org/farsi/airing-schedule/
 *
 * Extracts public titles, descriptions, official links, and TV broadcast schedule
 * without downloading or re-hosting third-party MP3/PDF files.
 * Falls back gracefully to the last cached data/farsi_resources.json if offline.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { autoCorrectPersianText } from './persianNormalizer.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');
const CACHE_PATH = path.join(ROOT_DIR, 'data', 'farsi_resources.json');

export const RESOURCE_SOURCES = {
  audiobooks: 'https://tv.joycemeyer.org/farsi/audiobooks/',
  ebooks: 'https://tv.joycemeyer.org/farsi/ebooks/',
  audio: 'https://tv.joycemeyer.org/farsi/audio/',
  airingSchedule: 'https://tv.joycemeyer.org/farsi/airing-schedule/',
  airingScheduleApi: 'https://tv.joycemeyer.org/farsi/wp-json/wp/v2/pages?slug=airing-schedule',
};

/** Decodes common HTML entities and strips tags into clean plain text. */
function cleanText(raw) {
  return String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#8211;/g, '–')
    .replace(/&#8217;/g, '’')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parses <a class="list-item ..."> blocks from tv.joycemeyer.org/farsi archive pages.
 * @param {string} html
 * @param {string} fallbackPageUrl
 * @returns {Array<{ title: string, url: string, subtitle: string }>}
 */
export function parseListItemsFromHtml(html, fallbackPageUrl) {
  if (!html) return [];
  const items = [];
  const seen = new Set();

  // Pattern 1: <a class="list-item ...">...<h2 class="list-item__heading">Title</h2>...</a> (ebooks, audio)
  const blockRegex = /<a\b([^>]*class="[^"]*\blist-item\b[^"]*"[^>]*)>([\s\S]*?)<\/a>/gi;
  let match;

  while ((match = blockRegex.exec(html)) !== null) {
    const attrs = match[1];
    const inner = match[2];

    const hrefMatch = attrs.match(/\bhref="([^"]+)"/i);
    const dataTitleMatch = attrs.match(/\bdata-title="([^"]+)"/i);
    const headingMatch = inner.match(/<h[1-4][^>]*class="[^"]*list-item__heading[^"]*"[^>]*>([\s\S]*?)<\/h[1-4]>/i);
    const metaMatch = inner.match(/<p[^>]*>([\s\S]*?)<\/p>/i);

    const title = cleanText(headingMatch?.[1] || dataTitleMatch?.[1] || '');
    if (!title) continue;

    let url = (hrefMatch?.[1] || fallbackPageUrl).trim();
    if (url.startsWith('#') || !url.startsWith('http')) {
      url = fallbackPageUrl;
    }

    const key = `${title}::${url}`;
    if (seen.has(key)) continue;
    seen.add(key);

    items.push({
      title,
      url,
      subtitle: cleanText(metaMatch?.[1] || ''),
    });
  }

  // Pattern 2: Fallback for single-featured pages like audiobooks (heading--page + link--download)
  if (items.length === 0) {
    const pageHeading = html.match(/<h1[^>]*class="[^"]*heading--page[^"]*"[^>]*>([\s\S]*?)<\/h1>/i);
    const dlMatch = html.match(/href="(https?:\/\/[^"]+)"[^>]*class="[^"]*link--download[^"]*"/i)
      || html.match(/class="[^"]*link--download[^"]*"[^>]*href="(https?:\/\/[^"]+)"/i);
    const title = cleanText(pageHeading?.[1] || '');
    if (title) {
      items.push({
        title,
        url: dlMatch?.[1] || fallbackPageUrl,
        subtitle: '',
      });
    }
  }

  return items;
}

/**
 * Parses the official WordPress airing-schedule content into structured TV channel cards.
 * @param {string} html
 * @returns {{ intro: string, channels: Array<{ name: string, schedule: string, satellite: string }> }}
 */
export function parseAiringScheduleHtml(html) {
  const intro = 'تعلیمات جویس مایر از شبکه‌های ماهواره‌ای فارسی‌زبان پخش می‌شود:';
  if (!html) {
    return { intro, channels: [] };
  }

  const thMatches = [...html.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/gi)].map((m) => cleanText(m[1]));
  const tdMatches = [...html.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) =>
    m[1]
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&#8211;/g, '–')
      .replace(/&nbsp;/g, ' ')
      .split('\n')
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join(' · ')
  );

  const channels = [];
  for (let i = 0; i < thMatches.length; i += 1) {
    channels.push({
      name: thMatches[i],
      schedule: tdMatches[i] || '',
      satellite: tdMatches[i + thMatches.length] || '',
    });
  }

  return { intro, channels };
}

/** Fetches a URL with timeout and standard user-agent. */
async function fetchText(url, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'joycemeyer-fa.github.io-sync/1.0 (+https://github.com/amirargani)',
        Accept: 'text/html,application/json',
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Loads cached resources from data/farsi_resources.json or returns an empty baseline.
 * @param {string} [cachePath]
 */
export function loadCachedFarsiResources(cachePath = CACHE_PATH) {
  if (fs.existsSync(cachePath)) {
    try {
      return JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    } catch {
      // Fall through to empty baseline
    }
  }
  return {
    syncedAt: null,
    audiobooks: [],
    ebooks: [],
    audio: [],
    airingSchedule: {
      url: RESOURCE_SOURCES.airingSchedule,
      intro: 'تعلیمات جویس مایر از شبکه‌های ماهواره‌ای فارسی‌زبان پخش می‌شود:',
      channels: [],
    },
  };
}

/**
 * Synchronizes audiobooks, ebooks, audio archive, and airing schedule from tv.joycemeyer.org/farsi.
 * Preserves existing cached entries per section if an upstream request fails.
 * @param {string} [cachePath]
 */
export async function syncFarsiResources(cachePath = CACHE_PATH) {
  const previous = loadCachedFarsiResources(cachePath);
  const next = {
    syncedAt: new Date().toISOString(),
    audiobooks: previous.audiobooks || [],
    ebooks: previous.ebooks || [],
    audio: previous.audio || [],
    airingSchedule: previous.airingSchedule || {
      url: RESOURCE_SOURCES.airingSchedule,
      intro: '',
      channels: [],
    },
  };

  const results = { audiobooks: 'cached', ebooks: 'cached', audio: 'cached', airingSchedule: 'cached' };

  try {
    const html = await fetchText(RESOURCE_SOURCES.audiobooks);
    const parsed = parseListItemsFromHtml(html, RESOURCE_SOURCES.audiobooks);
    if (parsed.length > 0) {
      next.audiobooks = parsed;
      results.audiobooks = `live (${parsed.length})`;
    }
  } catch {
    // Keep previous cached audiobooks
  }

  try {
    const html = await fetchText(RESOURCE_SOURCES.ebooks);
    const parsed = parseListItemsFromHtml(html, RESOURCE_SOURCES.ebooks);
    if (parsed.length > 0) {
      next.ebooks = parsed;
      results.ebooks = `live (${parsed.length})`;
    }
  } catch {
    // Keep previous cached ebooks
  }

  try {
    const html = await fetchText(RESOURCE_SOURCES.audio);
    const parsed = parseListItemsFromHtml(html, RESOURCE_SOURCES.audio);
    if (parsed.length > 0) {
      next.audio = parsed;
      results.audio = `live (${parsed.length})`;
    }
  } catch {
    // Keep previous cached audio
  }

  try {
    const jsonText = await fetchText(RESOURCE_SOURCES.airingScheduleApi);
    const pages = JSON.parse(jsonText);
    const rendered = pages?.[0]?.content?.rendered || '';
    const schedule = parseAiringScheduleHtml(rendered);
    if (schedule.channels.length > 0) {
      next.airingSchedule = {
        url: RESOURCE_SOURCES.airingSchedule,
        ...schedule,
      };
      results.airingSchedule = `live (${schedule.channels.length})`;
    }
  } catch {
    // Keep previous cached airing schedule
  }

  try {
    const enRes = JSON.parse(await fetchText('https://joycemeyer-en.github.io/api/v1/resources.json'));
    if (Array.isArray(enRes?.ebooks) && enRes.ebooks.length > 0) {
      next.englishBooksCount = enRes.ebooks.length;
    }
  } catch {
    next.englishBooksCount = next.englishBooksCount || 184;
  }

  const normalizeItem = (item) => ({
    ...item,
    title: autoCorrectPersianText(item.title || ''),
    description: autoCorrectPersianText(item.description || ''),
  });
  next.audiobooks = (next.audiobooks || []).map(normalizeItem);
  next.ebooks = (next.ebooks || []).map(normalizeItem);
  next.audio = (next.audio || []).map(normalizeItem);
  if (next.airingSchedule?.intro) {
    next.airingSchedule.intro = autoCorrectPersianText(next.airingSchedule.intro);
  }

  fs.mkdirSync(path.dirname(cachePath), { recursive: true });
  fs.writeFileSync(cachePath, JSON.stringify(next, null, 2), 'utf8');

  return { data: next, status: results };
}
