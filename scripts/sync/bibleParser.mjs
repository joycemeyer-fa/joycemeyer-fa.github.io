import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toAsciiDigits, toPersianDigits } from './persianNormalizer.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BOOKS_PATH = path.resolve(__dirname, '../../config/bible-books.json');
const BIBLE_BOOKS = JSON.parse(fs.readFileSync(BOOKS_PATH, 'utf8'));

/**
 * Builds an alias lookup list sorted longest-first so multi-word names like
 * "اول قرنتیان" or "انجیل یوحنا" match before shorter substrings.
 */
const ALIAS_ENTRIES = BIBLE_BOOKS.flatMap((book) =>
  book.aliases.map((alias) => ({
    alias,
    book,
  }))
).sort((a, b) => b.alias.length - a.alias.length);

/** Escapes regular expression metacharacters in a literal string. */
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const BOOK_PATTERN = ALIAS_ENTRIES.map((e) => escapeRegex(e.alias)).join('|');
// Matches Persian or ASCII digits, including chapter-only citations (e.g. "اول قرنتیان ۱۲", "امثال ۸")
// as well as chapter:verse citations, keeping raw token to detect RTL-reversed ASCII citations.
const REFERENCE_REGEX = new RegExp(
  `(?:^|[\\s«»("''،؛.!؟])(${BOOK_PATTERN})\\s+(?:فصل\\s+)?([0-9۰-۹٠-٩]{1,3})(?:(\\s*:\\s*|\\s+(?:آیه|آیات)\\s+)([0-9۰-۹٠-٩]{1,3}(?:\\s*(?:[-–—]|و|تا)\\s*[0-9۰-۹٠-٩]{1,3})?(?:\\s*[،,]\\s*[0-9۰-۹٠-٩]{1,3}(?:\\s*(?:[-–—]|و|تا)\\s*[0-9۰-۹٠-٩]{1,3})?(?![0-9۰-۹٠-٩]))*))?(?![0-9۰-۹٠-٩:\\/])`,
  'g'
);

const ALIAS_MAP = new Map(ALIAS_ENTRIES.map((e) => [e.alias, e.book]));

const COMMON_NON_BOOK_WORDS = new Set([
  'first', 'second', 'third', 'song', 'kings', 'acts', 'book', 'gospel',
  'اول', 'دوم', 'سوم', 'کتاب', 'انجیل', 'نامه', 'اعمال', 'غزل', 'داوران', 'پادشاهان', 'تواریخ',
]);

/**
 * Returns lowercase Bible book tokens (>= 4 chars) from `bible-books.json`
 * for automatic protection in LanguageTool spellchecking.
 * @returns {Set<string>}
 */
export function getBibleIgnoreWords() {
  const words = new Set();
  for (const book of BIBLE_BOOKS) {
    const candidates = [book.name_local, book.name_en, ...(Array.isArray(book.aliases) ? book.aliases : [])];
    for (const raw of candidates) {
      for (const part of String(raw || '').split(/[\s\u200C]+/)) {
        const token = part.replace(/^\d+\.?/, '').trim().toLowerCase();
        if (token.length >= 4 && !COMMON_NON_BOOK_WORDS.has(token)) {
          words.add(token);
        }
      }
    }
  }
  return words;
}

/**
 * Builds a Bible.com deep link for a given USFM reference and YouVersion version ID.
 * @param {string} versionId
 * @param {string} usfm
 * @param {number} chapter
 * @param {number | null} verseStart
 * @param {number | null} verseEnd
 * @returns {string}
 */
export function buildBibleComUrl(versionId, usfm, chapter, verseStart = null, verseEnd = null) {
  let passage = `${usfm}.${chapter}`;
  if (verseStart) {
    passage += `.${verseStart}`;
    if (verseEnd && verseEnd > verseStart) {
      passage += `-${verseEnd}`;
    }
  }
  return `https://www.bible.com/fa/bible/${versionId}/${passage}`;
}

/**
 * Extracts deduplicated Persian Bible references from free text.
 * Handles RTL-reversed ASCII citations from tv.joycemeyer.org/farsi (e.g. "یوحنا 18:3" -> John 3:18)
 * and formats display text unambiguously in Persian ("یوحنا، فصل ۳ آیه ۱۸").
 * @param {string} text
 * @returns {Array<{
 *   refKey: string,
 *   bookCode: string,
 *   bookNameFa: string,
 *   chapter: number,
 *   verseStart: number,
 *   verseEnd: number | null,
 *   displayFa: string,
 *   bibleComPath: string
 * }>}
 */
export function extractBibleReferences(text) {
  if (!text) return [];
  const normalizedLetters = String(text)
    .replace(/[\u00a0\u2000-\u200b\u202f\u205f]/g, ' ')
    .replace(/[يیى]/g, 'ی')
    .replace(/[كک]/g, 'ک');

  const results = new Map();
  let match;
  REFERENCE_REGEX.lastIndex = 0;

  while ((match = REFERENCE_REGEX.exec(normalizedLetters)) !== null) {
    const [, matchedAlias, rawNum1, rawColon, rawVerseList] = match;
    const book = ALIAS_MAP.get(matchedAlias);
    if (!book) continue;

    const segments = rawVerseList
      ? rawVerseList.split(/\s*[،,]\s*/).filter(Boolean)
      : [null];

    for (let idx = 0; idx < segments.length; idx += 1) {
      const seg = segments[idx];
      let chapter = Number(toAsciiDigits(rawNum1));
      let verseStart = null;
      let verseEnd = null;

      if (seg !== null) {
        const rangeMatch = seg.match(/^([0-9۰-۹٠-٩]{1,3})(?:\s*(?:[-–—]|و|تا)\s*([0-9۰-۹٠-٩]{1,3}))?$/);
        if (!rangeMatch) continue;
        verseStart = Number(toAsciiDigits(rangeMatch[1]));
        verseEnd = rangeMatch[2] ? Number(toAsciiDigits(rangeMatch[2])) : null;

        const isTightAsciiSingle =
          segments.length === 1 &&
          /^[0-9]+$/.test(rawNum1) &&
          /^[0-9]+$/.test(rangeMatch[1]) &&
          rawColon === ':' &&
          !rangeMatch[2];

        // tv.joycemeyer.org/farsi stores tight ASCII citations in visual RTL verse:chapter order
        // (e.g. "انجیل یوحنا 18:3" = John 3:18, "فیلیپیان 3:2" = Philippians 2:3, "رومیان 11:10" = Romans 10:11).
        if ((isTightAsciiSingle || chapter > book.chapters) && verseStart <= book.chapters && !verseEnd) {
          const swapped = chapter;
          chapter = verseStart;
          verseStart = swapped;
        }

        if (chapter < 1 || chapter > book.chapters || verseStart < 1 || verseStart > 176) {
          continue;
        }
        if (verseEnd !== null && (verseEnd <= verseStart || verseEnd > 176)) {
          verseEnd = null;
        }
      } else if (chapter < 1 || chapter > book.chapters) {
        continue;
      }

      const passagePath =
        verseStart === null
          ? `${book.usfm}.${chapter}`
          : verseEnd
            ? `${book.usfm}.${chapter}.${verseStart}-${verseEnd}`
            : `${book.usfm}.${chapter}.${verseStart}`;
      const refKey = passagePath;

      if (!results.has(refKey)) {
        const citationName = book.usfm === 'PSA' ? 'مزمور' : book.nameFa;
        const displayFa =
          verseStart === null
            ? `${citationName}، فصل ${toPersianDigits(chapter)}`
            : `${citationName}، فصل ${toPersianDigits(chapter)} ${
                verseEnd
                  ? `آیات ${toPersianDigits(verseStart)} تا ${toPersianDigits(verseEnd)}`
                  : `آیه ${toPersianDigits(verseStart)}`
              }`;
        results.set(refKey, {
          refKey,
          bookCode: book.usfm,
          bookNameFa: book.nameFa,
          chapter,
          verseStart,
          verseEnd,
          displayFa,
          bibleComPath: passagePath,
        });
      }
    }
  }

  return Array.from(results.values());
}
