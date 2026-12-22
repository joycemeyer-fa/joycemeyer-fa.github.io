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
export function updateDailyHighlights(db, timezone = 'Asia/Tehran', referenceDate = new Date()) {
  const eligible = db
    .prepare(`
      SELECT c.id
      FROM contents c
      LEFT JOIN copyright_permissions cp ON cp.id = c.copyright_permission_id
      WHERE c.status = 'published'
        AND (cp.id IS NULL OR cp.status = 'approved')
      ORDER BY c.id ASC
    `)
    .all()
    .map((r) => r.id);

  if (eligible.length === 0) return [];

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

    const recentIds = new Set(
      windowLimit > 0 ? getRecent.all(dateIso, windowLimit).map((r) => r.content_id) : []
    );
    let candidates = eligible.filter((id) => !recentIds.has(id));
    if (candidates.length === 0) {
      candidates = eligible;
    }

    const chosenId = candidates[deterministicIndex(dateIso, 'daily-highlight-v1', candidates.length)];
    insertHighlight.run(dateIso, chosenId, timezone, new Date().toISOString());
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
export function updateDailyBibleVerses(db, timezone = 'Asia/Tehran', referenceDate = new Date()) {
  const eligible = db
    .prepare(`
      SELECT br.id
      FROM bible_references br
      INNER JOIN content_bible_references cbr ON cbr.bible_reference_id = br.id
      GROUP BY br.id
      ORDER BY br.id ASC
    `)
    .all()
    .map((r) => r.id);

  if (eligible.length === 0) return [];

  const getExisting = db.prepare('SELECT bible_reference_id FROM daily_bible_verses WHERE verse_date = ?');
  const getRecent = db.prepare(
    'SELECT bible_reference_id FROM daily_bible_verses WHERE verse_date < ? ORDER BY verse_date DESC LIMIT ?'
  );
  const insertVerse = db.prepare(`
    INSERT OR IGNORE INTO daily_bible_verses (verse_date, bible_reference_id, timezone, selected_at)
    VALUES (?, ?, ?, ?)
  `);

  const windowLimit = Math.min(Math.floor(eligible.length / 2), 30);
  const selectedDates = [];

  for (let offset = -1; offset <= 5; offset += 1) {
    const d = new Date(referenceDate.getTime() + offset * 86_400_000);
    const dateIso = formatDateInTimezone(d, timezone);
    selectedDates.push(dateIso);

    const existing = getExisting.get(dateIso);
    if (existing && eligible.includes(existing.bible_reference_id)) {
      continue;
    }

    const recentIds = new Set(
      windowLimit > 0 ? getRecent.all(dateIso, windowLimit).map((r) => r.bible_reference_id) : []
    );
    let candidates = eligible.filter((id) => !recentIds.has(id));
    if (candidates.length === 0) {
      candidates = eligible;
    }

    const chosenId = candidates[deterministicIndex(dateIso, 'daily-bible-verse-v1', candidates.length)];
    insertVerse.run(dateIso, chosenId, timezone, new Date().toISOString());
  }

  return selectedDates;
}

/**
 * Fetches today's official Verse of the Day from Bible.com and stores it for todayIso
 * so FA, EN, and DE match Bible.com's daily verse. Falls back gracefully if offline.
 */
export async function syncBibleComVerseOfTheDay(
  db,
  timezone = 'Asia/Tehran',
  referenceDate = new Date()
) {
  const todayIso = formatDateInTimezone(referenceDate, timezone);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(`https://www.bible.com/verse-of-the-day?cb=${Date.now()}`, {
      signal: controller.signal,
      cache: 'no-store',
      headers: { Accept: 'text/html', 'Cache-Control': 'no-cache' },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const html = await res.text();
    const m = html.match(/\/bible\/\d+\/([A-Z0-9]{3}\.\d+\.\d+(?:-\d+)?)/);
    if (!m) return null;

    const usfmPath = m[1];
    const parts = usfmPath.match(/^([A-Z0-9]{3})\.(\d+)\.(\d+)(?:-(\d+))?$/);
    if (!parts) return null;

    const [, bookCode, chStr, vStartStr, vEndStr] = parts;
    const book = BOOK_BY_USFM.get(bookCode.toUpperCase());
    if (!book) return null;

    const chapter = Number(chStr);
    const verseStart = Number(vStartStr);
    const verseEnd = vEndStr ? Number(vEndStr) : null;
    const versePart = verseEnd
      ? `${toPersianDigits(verseStart)}-${toPersianDigits(verseEnd)}`
      : toPersianDigits(verseStart);
    const displayFa = `${book.nameFa} ${toPersianDigits(chapter)}:${versePart}`;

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
      `).run(todayIso, row.id, timezone, new Date().toISOString());
    }
    return { date: todayIso, usfmPath, displayFa };
  } catch {
    return null;
  }
}
