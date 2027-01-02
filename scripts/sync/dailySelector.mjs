import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toPersianDigits } from './persianNormalizer.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIBLE_BOOKS = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../../config/bible-books.json'), 'utf8')
);
const BOOK_BY_USFM = new Map(BIBLE_BOOKS.map((b) => [b.usfm.toUpperCase(), b]));
const VOTD_HISTORY_PATH = path.resolve(__dirname, '../../data/archive/votd_history.json');
const HIGHLIGHTS_HISTORY_PATH = path.resolve(__dirname, '../../data/archive/daily_highlights_history.json');

function readHighlightsHistory(historyPath = HIGHLIGHTS_HISTORY_PATH) {
  try {
    if (!fs.existsSync(historyPath)) return {};
    return JSON.parse(fs.readFileSync(historyPath, 'utf8')) || {};
  } catch {
    return {};
  }
}

function writeHighlightsHistoryEntry(dateIso, slug, historyPath = HIGHLIGHTS_HISTORY_PATH) {
  try {
    const history = readHighlightsHistory(historyPath);
    if (history[dateIso] === slug) return;
    history[dateIso] = slug;
    const sorted = Object.fromEntries(Object.entries(history).sort(([a], [b]) => a.localeCompare(b)));
    fs.mkdirSync(path.dirname(historyPath), { recursive: true });
    fs.writeFileSync(historyPath, `${JSON.stringify(sorted, null, 2)}\n`, 'utf8');
  } catch {
    // Non-fatal if read-only
  }
}

function upsertVotdEntry(db, dateIso, usfmPath, timezone) {
  const parts = String(usfmPath || '').match(/^([A-Z0-9]{3})\.(\d+)\.(\d+)(?:-(\d+))?$/);
  if (!parts) return null;
  const [, bookCode, chStr, vStartStr, vEndStr] = parts;
  const book = BOOK_BY_USFM.get(bookCode.toUpperCase());
  if (!book) return null;
  const chapter = Number(chStr);
  const verseStart = Number(vStartStr);
  const verseEnd = vEndStr ? Number(vEndStr) : null;
  const displayFa =
    verseEnd !== null && verseEnd !== verseStart
      ? `${book.nameFa}، فصل ${toPersianDigits(chapter)} آیات ${toPersianDigits(verseStart)} تا ${toPersianDigits(verseEnd)}`
      : `${book.nameFa}، فصل ${toPersianDigits(chapter)} آیه ${toPersianDigits(verseStart)}`;

  db.prepare(`
    INSERT INTO bible_references (
      ref_key, book_code, book_name_fa, chapter, verse_start, verse_end, display_fa, bible_com_path
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(ref_key) DO UPDATE SET
      display_fa = excluded.display_fa,
      bible_com_path = excluded.bible_com_path
  `).run(usfmPath, book.usfm, book.nameFa, chapter, verseStart, verseEnd, displayFa, usfmPath);

  const row = db.prepare('SELECT id FROM bible_references WHERE ref_key = ?').get(usfmPath);
  if (row) {
    db.prepare(`
      INSERT OR REPLACE INTO daily_bible_verses (verse_date, bible_reference_id, timezone, selected_at)
      VALUES (?, ?, ?, ?)
    `).run(dateIso, row.id, timezone, new Date().toISOString());
  }
  return { date: dateIso, usfmPath, displayFa };
}

function readVotdHistory() {
  try {
    if (!fs.existsSync(VOTD_HISTORY_PATH)) return {};
    return JSON.parse(fs.readFileSync(VOTD_HISTORY_PATH, 'utf8')) || {};
  } catch {
    return {};
  }
}

function writeVotdHistoryEntry(dateIso, usfmPath) {
  try {
    const history = readVotdHistory();
    if (history[dateIso] === usfmPath) return;
    history[dateIso] = usfmPath;
    const sorted = Object.fromEntries(Object.entries(history).sort(([a], [b]) => a.localeCompare(b)));
    fs.mkdirSync(path.dirname(VOTD_HISTORY_PATH), { recursive: true });
    fs.writeFileSync(VOTD_HISTORY_PATH, `${JSON.stringify(sorted, null, 2)}\n`, 'utf8');
  } catch {
    // Non-fatal if read-only
  }
}

/**
 * Formats a Date object as YYYY-MM-DD in the specified IANA timezone.
 * @param {Date} date
 * @param {string} timezone
 * @returns {string}
 */
export function formatDateInTimezone(date, timezone = 'Asia/Tehran') {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Computes a deterministic index in [0, poolLength - 1] from a date string and salt.
 * @param {string} dateIso
 * @param {string} salt
 * @param {number} poolLength
 * @returns {number}
 */
export function deterministicIndex(dateIso, salt, poolLength) {
  const hash = crypto.createHash('sha256').update(`${dateIso}:${salt}`).digest();
  const value = hash.readUInt32BE(0);
  return value % poolLength;
}

/**
 * Selects a rolling 7-day window (-1 day .. +5 days) of Daily Inspiration items
 * with anti-repeat protection and graceful handling of small pools.
 *
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {string} [timezone]
 * @param {Date} [referenceDate]
 */
export function updateDailyHighlights(db, timezone = 'Asia/Tehran', referenceDate = new Date(), options = {}) {
  const rows = db
    .prepare(`
      SELECT c.id, c.slug
      FROM contents c
      LEFT JOIN copyright_permissions cp ON cp.id = c.copyright_permission_id
      WHERE c.status = 'published'
        AND (cp.id IS NULL OR cp.status = 'approved')
      ORDER BY c.id ASC
    `)
    .all();

  if (rows.length === 0) return [];
  const eligible = rows.map((r) => r.id);
  const idToSlug = new Map(rows.map((r) => [r.id, r.slug]));
  const slugToId = new Map(rows.map((r) => [r.slug, r.id]));
  const historyPath = options.historyPath || HIGHLIGHTS_HISTORY_PATH;
  const persistHistory = options.persistHistory ?? eligible.length >= 20;
  const history = readHighlightsHistory(historyPath);

  const getExisting = db.prepare('SELECT content_id FROM daily_highlights WHERE highlight_date = ?');
  const getRecent = db.prepare(
    'SELECT content_id FROM daily_highlights WHERE highlight_date < ? ORDER BY highlight_date DESC LIMIT ?'
  );
  const insertHighlight = db.prepare(`
    INSERT OR IGNORE INTO daily_highlights (highlight_date, content_id, timezone, selected_at)
    VALUES (?, ?, ?, ?)
  `);

  const windowLimit = Math.min(Math.floor(eligible.length / 2), 30);
  const selectedDates = [];

  for (let offset = -1; offset <= 5; offset += 1) {
    const d = new Date(referenceDate.getTime() + offset * 86_400_000);
    const dateIso = formatDateInTimezone(d, timezone);
    selectedDates.push(dateIso);

    const existing = getExisting.get(dateIso);
    if (existing && eligible.includes(existing.content_id)) {
      continue;
    }

    const pinnedSlug = history[dateIso];
    if (pinnedSlug && slugToId.has(pinnedSlug)) {
      insertHighlight.run(dateIso, slugToId.get(pinnedSlug), timezone, new Date().toISOString());
      continue;
    }

    const recentIds = new Set(
      windowLimit > 0 ? getRecent.all(dateIso, windowLimit).map((r) => r.content_id) : []
    );
    let candidates = eligible.filter((id) => !recentIds.has(id));
    if (candidates.length === 0) {
      candidates = eligible;
    }

    const chosenId = candidates[deterministicIndex(dateIso, 'daily-highlight-v1', candidates.length)];
    insertHighlight.run(dateIso, chosenId, timezone, new Date().toISOString());
    if (persistHistory && idToSlug.has(chosenId)) {
      writeHighlightsHistoryEntry(dateIso, idToSlug.get(chosenId), historyPath);
    }
  }

  return selectedDates;
}

/**
 * Selects a rolling 7-day window (-1 day .. +5 days) of Bible Verse of the Day entries
 * independently from Daily Inspiration.
 *
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {string} [timezone]
 * @param {Date} [referenceDate]
 */
export function updateDailyBibleVerses(db, timezone = 'Asia/Tehran', _referenceDate = new Date()) {
  const history = readVotdHistory();
  const histDates = Object.keys(history).sort();
  if (histDates.length > 0) {
    const existingRows = db.prepare('SELECT verse_date FROM daily_bible_verses').all();
    const deleteStale = db.prepare('DELETE FROM daily_bible_verses WHERE verse_date = ?');
    for (const row of existingRows) {
      if (!Object.hasOwn(history, row.verse_date)) {
        deleteStale.run(row.verse_date);
      }
    }
    for (const [histDate, histUsfm] of Object.entries(history)) {
      upsertVotdEntry(db, histDate, histUsfm, timezone);
    }
    return histDates;
  }

  return [];
}

function parseEnglishMonthDate(text) {
  const dateRe =
    /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s*(\d{4})\b/i;
  const nearVotd = text.match(
    new RegExp(`Verse of the Day[\\s\\S]{0,400}?${dateRe.source}`, 'i')
  );
  const m = nearVotd || text.match(dateRe);
  if (!m) return null;
  const parsed = new Date(`${m[1]} ${m[2]}, ${m[3]} UTC`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

function parseGermanMonthDate(text) {
  const months = {
    januar: 'January',
    februar: 'February',
    märz: 'March',
    april: 'April',
    mai: 'May',
    juni: 'June',
    juli: 'July',
    august: 'August',
    september: 'September',
    oktober: 'October',
    november: 'November',
    dezember: 'December',
  };
  const m = text.match(
    /\b(\d{1,2})\.\s*(Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s*(\d{4})\b/i
  );
  if (!m) return null;
  const eng = months[m[2].toLowerCase()];
  if (!eng) return null;
  const parsed = new Date(`${eng} ${m[1]}, ${m[3]} UTC`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

const PEER_VOTD_HISTORY_URLS = [
  'https://raw.githubusercontent.com/joycemeyer-de/joycemeyer-de.github.io/main/data/archive/votd_history.json',
  'https://raw.githubusercontent.com/joycemeyer-en/joycemeyer-en.github.io/main/data/archive/votd_history.json',
];

export function isAcceptableVotdDate(pageDateIso, todayIso) {
  return Boolean(pageDateIso) && pageDateIso >= todayIso;
}

async function fetchPeerVotdForDate(targetDateIso) {
  for (const baseUrl of PEER_VOTD_HISTORY_URLS) {
    try {
      const res = await fetch(`${baseUrl}?cb=${Date.now()}`, {
        signal: AbortSignal.timeout(8000),
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!res.ok) continue;
      const history = await res.json();
      const usfmPath = history?.[targetDateIso];
      if (typeof usfmPath === 'string' && /^[A-Z0-9]{3}\.\d+\.\d+(?:-\d+)?$/.test(usfmPath.trim())) {
        return { usfmPath: usfmPath.trim(), pageDateIso: targetDateIso };
      }
    } catch {
      // Try next peer repository
    }
  }
  return null;
}

export function extractPrimaryVotdUsfmFromHtml(html) {
  const firstLink = html.match(/\/(?:[a-z]{2}\/)?bible\/\d+\/([A-Z0-9]{3})\.(\d+)(?:\.(\d+(?:-\d+)?))?/i);
  if (!firstLink) return null;
  const bookCode = firstLink[1].toUpperCase();
  const chapter = firstLink[2];
  if (firstLink[3]) {
    return `${bookCode}.${chapter}.${firstLink[3]}`;
  }
  const titleMatch = html.match(/<title>[^<]*?\b(\d+):(\d+(?:-\d+)?)\b[^<]*<\/title>/i);
  if (titleMatch && titleMatch[1] === chapter) {
    return `${bookCode}.${chapter}.${titleMatch[2]}`;
  }
  const nearLink = html.slice(Math.max(0, (firstLink.index || 0) - 600), (firstLink.index || 0) + 400);
  const verseMatch = nearLink.match(new RegExp(`\\b${chapter}:(\\d+(?:-\\d+)?)\\b`));
  if (verseMatch) {
    return `${bookCode}.${chapter}.${verseMatch[1]}`;
  }
  const sameChapterVerseLink = html.match(
    new RegExp(`\\/(?:[a-z]{2}\\/)?bible\\/\\d+\\/${bookCode}\\.${chapter}\\.(\\d+(?:-\\d+)?)`, 'i')
  );
  if (sameChapterVerseLink) {
    return `${bookCode}.${chapter}.${sameChapterVerseLink[1]}`;
  }
  return null;
}

async function fetchBibleComUsfm(todayIso) {
  try {
    const res = await fetch(`https://www.bible.com/verse-of-the-day?cb=${Date.now()}`, {
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html',
        'Accept-Language': 'fa-IR,fa;q=0.9,en;q=0.8',
        'Cache-Control': 'no-cache',
      },
    });
    if (res.ok) {
      const html = await res.text();
      const pageDateIso = parseEnglishMonthDate(html);
      const usfmPath = extractPrimaryVotdUsfmFromHtml(html);
      if (usfmPath && isAcceptableVotdDate(pageDateIso, todayIso)) {
        return { usfmPath, pageDateIso };
      }
    }
  } catch {
    // Fall back to Jina reader proxy when Bible.com blocks direct bot requests (403/HTTP2)
  }

  // 2. Full HTML web-scraping fallback via Jina (extracts /bible/<id>/<USFM> & --reference-length <p>)
  try {
    const res = await fetch(`https://r.jina.ai/https://www.bible.com/verse-of-the-day?cb=${Date.now()}`, {
      signal: AbortSignal.timeout(25000),
      cache: 'no-store',
      headers: {
        'X-No-Cache': 'true',
        'X-Return-Format': 'html',
        'Cache-Control': 'no-cache',
      },
    });
    if (res.ok) {
      const html = await res.text();
      const pageDateIso = parseEnglishMonthDate(html);
      const usfmPath = extractPrimaryVotdUsfmFromHtml(html);
      if (usfmPath && isAcceptableVotdDate(pageDateIso, todayIso)) {
        return { usfmPath, pageDateIso };
      }
    }
  } catch {
    // Continue to Markdown reader fallback
  }

  // 3. Markdown reader fallback via Jina
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await fetch(`https://r.jina.ai/https://www.bible.com/verse-of-the-day?cb=${Date.now()}`, {
        signal: AbortSignal.timeout(25000),
        cache: 'no-store',
        headers: {
          'X-No-Cache': 'true',
          'Cache-Control': 'no-cache',
        },
      });
      if (!res.ok) {
        if (attempt === 0) await new Promise((r) => setTimeout(r, 2000));
        continue;
      }
      const text = await res.text();
      const pageDateIso = parseEnglishMonthDate(text);
      const verseLink = text.match(/\/bible\/\d+\/([A-Z0-9]{3})\.(\d+)\.(\d+(?:-\d+)?)/i);
      if (verseLink && isAcceptableVotdDate(pageDateIso, todayIso)) {
        return { usfmPath: `${verseLink[1].toUpperCase()}.${verseLink[2]}.${verseLink[3]}`, pageDateIso };
      }
      const chapMatch = text.match(/\/bible\/\d+\/([A-Z0-9]{3})\.(\d+)(?:\.(\d+(?:-\d+)?))?/);
      if (chapMatch && isAcceptableVotdDate(pageDateIso, todayIso)) {
        const [, bookCode, chapter, directVerse] = chapMatch;
        if (directVerse) {
          return { usfmPath: `${bookCode.toUpperCase()}.${chapter}.${directVerse}`, pageDateIso };
        }
        const verseMatch = text.match(new RegExp(`#\\s*Bible Verse of the Day[\\s\\S]{0,200}?\\b${chapter}:(\\d+(?:-\\d+)?)`, 'i'));
        if (verseMatch) {
          return {
            usfmPath: `${bookCode.toUpperCase()}.${chapter}.${verseMatch[1]}`,
            pageDateIso,
          };
        }
      }
    } catch {
      if (attempt === 0) await new Promise((r) => setTimeout(r, 2000));
    }
  }

  // 4. German locale Bible.com fallback via Jina (avoids US-West timezone lag)
  try {
    const res = await fetch(`https://r.jina.ai/https://www.bible.com/de/verse-of-the-day?cb=${Date.now()}`, {
      signal: AbortSignal.timeout(25000),
      cache: 'no-store',
      headers: {
        'X-No-Cache': 'true',
        'X-Return-Format': 'html',
        'Cache-Control': 'no-cache',
      },
    });
    if (res.ok) {
      const html = await res.text();
      const pageDateIso = parseGermanMonthDate(html) || parseEnglishMonthDate(html);
      const usfmPath = extractPrimaryVotdUsfmFromHtml(html);
      if (usfmPath && isAcceptableVotdDate(pageDateIso, todayIso)) {
        return { usfmPath, pageDateIso };
      }
    }
  } catch {
    // Continue to cross-repo peer fallback
  }

  // 5. Cross-repo peer fallback (shared votd_history.json across DE/EN/FA)
  return fetchPeerVotdForDate(todayIso);
}

/**
 * Fetches today's official Verse of the Day from Bible.com and stores it for the
 * verse's actual date so FA, EN, and DE match Bible.com's daily verse.
 */
export async function syncBibleComVerseOfTheDay(
  db,
  timezone = 'Asia/Tehran',
  referenceDate = new Date()
) {
  const todayIso = formatDateInTimezone(referenceDate, timezone);
  try {
    const result = await fetchBibleComUsfm(todayIso);
    if (!result?.usfmPath) return null;
    const targetDateIso = result.pageDateIso || todayIso;
    const saved = upsertVotdEntry(db, targetDateIso, result.usfmPath, timezone);
    if (saved) writeVotdHistoryEntry(targetDateIso, result.usfmPath);
    return saved;
  } catch {
    return null;
  }
}
