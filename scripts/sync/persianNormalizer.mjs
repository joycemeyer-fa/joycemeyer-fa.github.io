/**
 * Persian Unicode normalization and digit conversion utilities.
 * Used consistently across SQLite FTS5 indexing, rule-based categorization,
 * Bible reference parsing, and client-side search.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUTOCORRECT_WORDS_PATH = path.resolve(__dirname, '../../config/autocorrect-words.json');

function loadAutocorrectWords(filePath = AUTOCORRECT_WORDS_PATH) {
  try {
    if (!fs.existsSync(filePath)) return {};
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

const PERSIAN_WORD_DICT = loadAutocorrectWords();

/**
 * Applies whole-word dictionary replacements from config/autocorrect-words.json.
 * @param {string} text
 * @param {Record<string, string>} [dict]
 * @returns {string}
 */
export function applyPersianWordDictionary(text, dict = PERSIAN_WORD_DICT) {
  const out = String(text || '');
  const entries = Object.entries(dict || {}).filter(([k, v]) => k && typeof v === 'string');
  if (entries.length === 0) return out;
  entries.sort(([a], [b]) => b.length - a.length);
  const pattern = entries.map(([k]) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const re = new RegExp(`(?<![\\p{L}\\u200C])(${pattern})(?![\\p{L}\\u200C])`, 'gu');
  return out.replace(re, (m) => (Object.hasOwn(dict, m) ? dict[m] : m));
}
const BIBLE_BOOKS_PATH = path.resolve(__dirname, '../../config/bible-books.json');
const BIBLE_BOOKS = JSON.parse(fs.readFileSync(BIBLE_BOOKS_PATH, 'utf8'));
const BOOK_CHAPTER_MAP = new Map(
  BIBLE_BOOKS.flatMap((book) => book.aliases.map((alias) => [alias, book.chapters]))
);
const BOOK_ALIAS_PATTERN = BIBLE_BOOKS.flatMap((b) => b.aliases)
  .sort((a, b) => b.length - a.length)
  .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  .join('|');
const BIBLE_CITATION_RE = new RegExp(
  `(?<![\\p{L}\\u200C])(${BOOK_ALIAS_PATTERN})([ \\t]+)([0-9۰-۹٠-٩]{1,3})([ \\t]*:[ \\t]*)([0-9۰-۹٠-٩]{1,3})(?![\\d۰-۹٠-٩:])`,
  'gu'
);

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

const PERSIAN_MI_VERB_STEMS = [
  'دانستند', 'دانستید', 'دانستیم', 'دانستم', 'دانستی', 'دانست',
  'خواهند', 'خواهید', 'خواهیم', 'خواهم', 'خواهی', 'خواهد',
  'گذارند', 'گذارید', 'گذاریم', 'گذارم', 'گذاری', 'گذارد',
  'بخشند', 'بخشید', 'بخشیم', 'بخشم', 'بخشی', 'بخشد',
  'آموزند', 'آموزید', 'آموزیم', 'آموزم', 'آموزی', 'آموزد',
  'گزینند', 'گزینید', 'گزینیم', 'گزینم', 'گزینی', 'گزیند',
  'توانند', 'توانید', 'توانیم', 'توانم', 'توانی', 'تواند',
  'گویید', 'گوییم', 'گویند', 'گویم', 'گویی', 'گوید',
  'گیرند', 'گیرید', 'گیریم', 'گیرم', 'گیری', 'گیرد',
  'شنوند', 'شنوید', 'شنویم', 'شنوم', 'شنوی', 'شنود',
  'پیچند', 'پیچید', 'پیچیم', 'پیچم', 'پیچی', 'پیچد',
  'باشند', 'باشید', 'باشیم', 'باشم', 'باشی', 'باشد',
  'دارند', 'دارید', 'داریم', 'دارم', 'داری', 'دارد',
  'دانند', 'دانید', 'دانیم', 'دانم', 'دانی', 'داند',
  'بینند', 'بینید', 'بینیم', 'بینم', 'بینی', 'بیند',
  'سازند', 'سازید', 'سازیم', 'سازم', 'سازی', 'سازد',
  'آورند', 'آورید', 'آوریم', 'آورم', 'آوری', 'آورد',
  'افتند', 'افتید', 'افتیم', 'افتم', 'افتی', 'افتد',
  'پرسند', 'پرسید', 'پرسیم', 'پرسم', 'پرسی', 'پرسد',
  'تونند', 'تونید', 'تونیم', 'تونم', 'تونی', 'تونه',
  'کردند', 'کردید', 'کردیم', 'کردم', 'کردی', 'کرد',
  'ستند', 'یابند', 'یابید', 'یابیم', 'یابم', 'یابی', 'یابد',
  'دهند', 'دهید', 'دهیم', 'دهم', 'دهی', 'دهد', 'ده',
  'کنند', 'کنید', 'کنیم', 'کنم', 'کنی', 'کند',
  'شوند', 'شوید', 'شویم', 'شوم', 'شوی', 'شود', 'شد',
  'آیند', 'آیید', 'آییم', 'آیم', 'آیی', 'آید', 'آد',
  'کشند', 'کشید', 'کشیم', 'کشم', 'کشی', 'کشد',
  'رسند', 'رسید', 'رسیم', 'رسم', 'رسی', 'رسد',
  'روند', 'روید', 'رویم', 'روم', 'روی', 'رود',
].join('|');
const PERSIAN_PLURAL_HA_STEMS =
  'آزمایش|ترس|راه|نیاز|وقت|فشار|روش|سختی|رفتار|رویا|انسان|دعا|خطا|مرز|سال|مسیر|چیز|روز|کتاب|پیام|زخم|دست|پا|دل|گام|حرف|سخن|کلمه|مطلب|برنامه|فیلم|ویدیو|قسمت|درس|سوال|جواب|پاسخ|مشکل|موقعیت|شرایط|احساس|افکار|اندیشه|آرزو|هدف|برکت|معجزه|دشمن|فرزند|خانواده|رابطه|دوست|شخص|فرد|گروه|کلیسا|کشور|شهر|خانه|جاده|دریا|کوه|درخت|گل|ستاره|آسمان|فرشته|نعمت|هدیه|وعده|آیه|مزمور|امثال|رساله';
const PERSIAN_PARTICIPLE_STEMS =
  'یافته|آموخته|پذیرفته|فرستاده|بخشیده|شناخته|آفریده|ایستاده|نشسته|افتاده|خوانده|نوشته|ساخته|طلبیده|شنیده|چشیده|گرفته|گفته|کرده|داده|آمده|رفته|مانده|دیده|شده';

export function autoCorrectPersianText(input) {
  if (!input) return '';
  const normalized = String(input)
    .normalize('NFC')
    .replace(/\u0654/g, '')
    .replace(/\u06C0/g, 'ه')
    .replace(/\u00A0/g, ' ')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/(?<![\p{L}\u200C])أزاد(ی|گی|انه)?(?![\p{L}\u200C])/gu, 'آزاد$1')
    .replace(/(?<![\p{L}\u200C])خویشتن\u200C?داری[ \t\u200C]*ست(?![\p{L}\u200C])/gu, 'خویشتن\u200Cداری است')
    .replace(/(?<![\p{L}\u200C])خویشتنداری(?![\p{L}\u200C])/gu, 'خویشتن\u200Cداری')
    .replace(/(?<![\p{L}\u200C])امید[ \t]+وار[ \t]+کننده(?![\p{L}\u200C])/gu, 'امیدوارکننده')
    .replace(/(?<![\p{L}\u200C])بزرگترین[ \t]*گناهکاران(?![\p{L}\u200C])/gu, 'بزرگ\u200Cترین گناهکاران')
    .replace(/(?<![\p{L}\u200C])(بزرگ|کوچک|مهم|بیش|سخت|زیبا|قوی|نزدیک|دور|جدید|قدیمی)ترین(?![\p{L}\u200C])/gu, '$1\u200Cترین')
    .replace(/(?<![\p{L}\p{N}\u200C])۹[ \t]*گانه(?![\p{L}\u200C])/gu, 'نه\u200Cگانه')
    .replace(
      /(?<![\p{L}\p{N}\u200C])به‌روز(?=$|[\s\u00A0)»"'،؛:.!?-]|رسانی|شده|سازی|ترین|ی|ها)/gu,
      'بروز'
    )
    .replace(/(?<![\p{L}\u200C])سلسله\u200Cتعالیم(?![\p{L}\u200C])/gu, 'سلسله تعالیم')
    .replace(/(?<![\p{L}\u200C])کتاب\u200Cمقدس(?![\p{L}\u200C])/gu, 'کتاب مقدس')
    .replace(/(?<![\p{L}\u200C])همه\u200C[ \t]*جانبه(?![\p{L}\u200C])/gu, 'همه جانبه')
    .replace(/(?<![\p{L}\u200C])خوشا\u200C?به\u200C?حال(?![\p{L}\u200C])/gu, 'خوشا به حال')
    .replace(/(?<![\p{L}\u200C])حواس\u200C?پرت\u200C?کن((?:\u200C?ها(?:ی|یی)?)?)(?![\p{L}\u200C])/gu, (_, suffix) => {
      if (!suffix) return 'حواس\u200Cپرت\u200Cکن';
      return `حواس\u200Cپرت\u200Cکن\u200C${suffix.replace(/\u200C/g, '')}`;
    })
    .replace(/(?<![\p{L}\u200C])بوجود(?![\p{L}\u200C])/gu, 'به وجود')
    .replace(/(?<![\p{L}\u200C])میابد(?![\p{L}\u200C])/gu, 'می‌یابد')
    .replace(/(?<![\p{L}\u200C])نمیاد(?![\p{L}\u200C])/gu, 'نمی‌آد')
    .replace(/(?<![\p{L}\u200C])(ن?م)[ \t]+ی([\p{L}]{2,})/gu, '$1ی$2')
    .replace(
      new RegExp(`(?<![\\p{L}\\u200C])(ن?می)[ \\t]*(${PERSIAN_MI_VERB_STEMS})(?![\\p{L}\\u200C])`, 'gu'),
      '$1\u200C$2'
    )
    .replace(
      new RegExp(`(?<![\\p{L}\\u200C])(${PERSIAN_PARTICIPLE_STEMS})[ \\t]+(ام|ای|ایم|اید|اند)(?![\\p{L}\\u200C])`, 'gu'),
      '$1\u200C$2'
    )
    .replace(
      new RegExp(`(?<![\\p{L}\\u200C])(${PERSIAN_PLURAL_HA_STEMS})(ها(?:ی|یی|یش|یم|یت|یتان|یشان)?)(?![\\p{L}\\u200C])`, 'gu'),
      '$1\u200C$2'
    )
    .replace(/(?<![\p{L}\u200C])عیسای[ \t]+مسیح(?![\p{L}\u200C])/gu, 'عیسی مسیح')
    .replace(/(?<![\p{L}\u200C])اعتماد[ \t]*ب[ \t]*ه[ \t]*نفس(?![\p{L}\u200C])/gu, 'اعتماد به نفس')
    .replace(/(?<![\p{L}\u200C])ب[ \t]+هنفس(?![\p{L}\u200C])/gu, 'به نفس')
    .replace(/(?<![\p{L}\u200C])به[ \t]+واسطه(?![\p{L}\u200C])/gu, 'به واسطه')
    .replace(/(?<![\p{L}\u200C])خو[ \t]+د(باوری|آگاهی|سازی|ش|تان|شان)(?![\p{L}\u200C])/gu, 'خود$1')
    .replace(/(?<![\p{L}\u200C])بی\u200C?(انداز|اندیش|افزا|افزای|افکن|افت)((?:م|ی|د|یم|ید|ند)?)(?![\p{L}\u200C])/gu, 'بی $1$2')
    .replace(/(?<![\p{L}\u200C])مزامیر(?=(?:\s*،?\s*فصل)?\s*[\d۰-۹]{1,3})/gu, 'مزمور');
  const result = fixReversedParentheses(normalized)
    .replace(/«[ \t]+/g, '«')
    .replace(/[ \t]+»/g, '»')
    .replace(/\([ \t]+/g, '(')
    .replace(/[ \t]+\)/g, ')')
    .replace(/\)([\p{L}\p{N}])/gu, ') $1')
    .replace(/[ \t]+([.,،؛:!؟?])/g, '$1')
    .replace(/([،؛؟!])([^\s\d\n"»\).،؛:!؟?])/g, '$1 $2')
    .replace(/(\p{L})\.(\p{L})/gu, '$1. $2')
    .replace(/([^\s(«])\(/g, '$1 (')
    .replace(BIBLE_CITATION_RE, (_, book, _sp, rawNum1, rawColon, rawNum2) => {
      const maxChapters = BOOK_CHAPTER_MAP.get(book) || 150;
      let num1 = Number(toAsciiDigits(rawNum1));
      let num2 = Number(toAsciiDigits(rawNum2));
      const isTightAscii = /^[0-9]+$/.test(rawNum1) && /^[0-9]+$/.test(rawNum2) && rawColon === ':';
      if ((isTightAscii || num1 > maxChapters) && num2 <= maxChapters) {
        const swapped = num1;
        num1 = num2;
        num2 = swapped;
      }
      return `${book} ${toPersianDigits(num1)}:${toPersianDigits(num2)}`;
    })
    .replace(/&mdash;/gi, ' - ')
    .replace(/[ \t]*—[ \t]*/g, ' - ')
    .replace(/(?<![\p{L}\p{N}\u200C])\u0640+(?![\p{L}\p{N}\u200C])/gu, '-')
    .replace(/([\u0600-\u06FF\u200C])-[ \t]+/g, '$1 - ')
    .replace(/[ \t]+-([\u0600-\u06FF\u200C])/g, ' - $1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
  return applyPersianWordDictionary(result);
}
