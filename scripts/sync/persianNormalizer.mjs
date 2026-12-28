/**
 * Persian Unicode normalization and digit conversion utilities.
 * Used consistently across SQLite FTS5 indexing, rule-based categorization,
 * Bible reference parsing, and client-side search.
 */

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/**
 * Converts Persian and Arabic-Indic digits to standard ASCII digits (0-9).
 * @param {string} input
 * @returns {string}
 */
export function toAsciiDigits(input) {
  if (!input) return '';
  return String(input)
    .replace(/[۰-۹]/g, (ch) => String(PERSIAN_DIGITS.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(ARABIC_DIGITS.indexOf(ch)));
}

/**
 * Converts ASCII digits (0-9) to Persian digits (۰-۹) for Persian UI display.
 * @param {string | number} input
 * @returns {string}
 */
export function toPersianDigits(input) {
  if (input === null || input === undefined) return '';
  return String(input).replace(/[0-9]/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

const JALALI_DATE_FORMATTER = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

const PERSIAN_WEEKDAY_FORMATTER = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  weekday: 'long',
});

/**
 * Formats an ISO date string (YYYY-MM-DD) into Persian weekday + Jalali date
 * (e.g. "جمعه - ۲۷ آذر ۱۴۰۵").
 * @param {string} isoDate
 * @returns {string}
 */
export function formatPersianJalaliDate(isoDate) {
  if (!isoDate) return '';
  const match = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return toPersianDigits(isoDate);
  const dt = new Date(`${match[1]}-${match[2]}-${match[3]}T12:00:00Z`);
  if (Number.isNaN(dt.getTime())) return toPersianDigits(isoDate);
  const weekday = PERSIAN_WEEKDAY_FORMATTER.format(dt);
  const datePart = JALALI_DATE_FORMATTER.format(dt);
  return `${weekday} - ${datePart}`;
}

/**
 * Formats an ISO date into both Persian Jalali and original Gregorian string.
 * @param {string} isoDate
 * @returns {{ jalali: string, original: string, combinedText: string }}
 */
export function formatDualDate(isoDate) {
  const original = String(isoDate || '').slice(0, 10);
  const jalali = formatPersianJalaliDate(original);
  return {
    jalali,
    original,
    combinedText: jalali && original ? `${jalali} (${original})` : jalali || original,
  };
}

/**
 * Normalizes Persian/Arabic text for resilient search and matching:
 * - Unifies Arabic/Persian Yeh (ي/ى -> ی) and Kaf (ك -> ک)
 * - Normalizes Alef variants (أ/إ/آ/ٱ -> ا) and Teh Marbuta (ة -> ه)
 * - Strips Arabic diacritics (tashkil) and tatweel
 * - Converts Persian/Arabic digits to ASCII digits
 * - Replaces ZWNJ (\u200c) with a space and collapses whitespace
 * @param {string} input
 * @returns {string}
 */
export function normalizePersian(input) {
  if (!input) return '';
  return toAsciiDigits(String(input))
    .normalize('NFC')
    .replace(/[يیىئ]/g, 'ی')
    .replace(/[كک]/g, 'ک')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/\u200C/g, ' ')
    .replace(/[^\p{L}\p{N}\s:.-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Generates an expanded search token string that includes both spaced and
 * ZWNJ-collapsed forms (e.g. "می شود" and "میشود") for FTS5 indexing.
 * @param {string} input
 * @returns {string}
 */
export function buildSearchablePersian(input) {
  const base = normalizePersian(input);
  if (!base) return '';
  const collapsed = base.replace(/(^|\s)(می|نمی)\s+/g, '$1$2');
  return collapsed === base ? base : `${base} ${collapsed}`;
}

/**
 * Automatically corrects common Persian orthography and Arabic-to-Persian character
 * variants for display text without altering personal names (e.g. "بهروز") or
 * compound adverbs (e.g. "روزبه‌روز").
 * @param {string} input
 * @returns {string}
 */
function fixReversedParentheses(text) {
  return String(text)
    .split('\n')
    .map((line) => {
      let out = line;
      while (/(^|[\s.،؛:!؟?\u00A0])\)([^()\n]+)\(/.test(out)) {
        out = out.replace(/(^|[\s.،؛:!؟?\u00A0])\)([^()\n]+)\(/g, '$1($2)');
      }
      return out;
    })
    .join('\n');
}

export function autoCorrectPersianText(input) {
  if (!input) return '';
  const normalized = String(input)
    .normalize('NFC')
    .replace(/\u00A0/g, ' ')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(
      /(?<![\p{L}\p{N}\u200C])به‌روز(?=$|[\s\u00A0)»"'،؛:.!?-]|رسانی|شده|سازی|ترین|ی|ها)/gu,
      'بروز'
    )
    .replace(/(?<![\p{L}\u200C])(ن?م)[ \t]+ی([\p{L}]{2,})/gu, '$1ی$2')
    .replace(/(?<![\p{L}\u200C])عیسای[ \t]+مسیح(?![\p{L}\u200C])/gu, 'عیسی مسیح')
    .replace(/(?<![\p{L}\u200C])اعتماد[ \t]*ب[ \t]*ه[ \t]*نفس(?![\p{L}\u200C])/gu, 'اعتماد به نفس')
    .replace(/(?<![\p{L}\u200C])ب[ \t]+هنفس(?![\p{L}\u200C])/gu, 'به نفس')
    .replace(/(?<![\p{L}\u200C])به[ \t]+(?:واسطه\u0654|واسطۀ)(?![\p{L}\u200C])/gu, 'به واسطه')
    .replace(/(?<![\p{L}\u200C])خو[ \t]+د(باوری|آگاهی|سازی|ش|تان|شان)(?![\p{L}\u200C])/gu, 'خود$1')
    .replace(/(?<![\p{L}\u200C])بی\u200C?انداز((?:م|ی|د|یم|ید|ند)?)(?![\p{L}\u200C])/gu, 'بی انداز$1');
  return fixReversedParentheses(normalized)
    .replace(/«[ \t]+/g, '«')
    .replace(/[ \t]+»/g, '»')
    .replace(/\([ \t]+/g, '(')
    .replace(/[ \t]+\)/g, ')')
    .replace(/[ \t]+([.,،؛:!؟?])/g, '$1')
    .replace(/([،؛؟!])([^\s\d\n"»\).،؛:!؟?])/g, '$1 $2')
    .replace(/(\p{L})\.(\p{L})/gu, '$1. $2')
    .replace(/([^\s(«])\(/g, '$1 (')
    .replace(/&mdash;/gi, ' - ')
    .replace(/[ \t]*—[ \t]*/g, ' - ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}
