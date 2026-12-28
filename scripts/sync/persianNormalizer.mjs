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

const PERSIAN_MI_VERB_STEMS =
  'ده|دهم|دهد|دهند|دهی|دهیم|دهید|کرد|کردم|کردی|کردیم|کردید|کردند|کند|کنم|کنی|کنیم|کنید|کنند|گوید|گویم|گویی|گوییم|گویید|گویند|آید|آیم|آیی|آییم|آیید|آیند|آد|گیرد|گیرم|گیری|گیریم|گیرید|گیرند|شد|شوم|شوی|شود|شویم|شوید|شوند|تواند|توانم|توانی|توانیم|توانید|توانند|تونه|تونم|تونی|تونیم|تونید|تونند|شنود|شنوم|شنوی|شنویم|شنوید|شنوند|پیچد|پیچم|پیچی|پیچیم|پیچید|پیچند|یابد|یابم|یابی|یابیم|یابید|یابند|باشد|باشم|باشی|باشیم|باشید|باشند|دارد|دارم|داری|داریم|دارید|دارند|خواهم|خواهی|خواهد|خواهیم|خواهید|خواهند|داند|دانم|دانی|دانیم|دانید|دانند|دانست|دانستم|دانستی|دانستیم|دانستید|دانستند|بیند|بینم|بینی|بینیم|بینید|بینند|رسد|رسم|رسی|رسیم|رسید|رسند|گذارد|گذارم|گذاری|گذاریم|گذارید|گذارند|سازد|سازم|سازی|سازیم|سازید|سازند|بخشم|بخشی|بخشد|بخشیم|بخشید|بخشند|کشم|کشی|کشد|کشیم|کشید|کشند|آورم|آوری|آورد|آوریم|آورید|آورند|آموزم|آموزی|آموزد|آموزیم|آموزید|آموزند|افتم|افتی|افتد|افتیم|افتید|افتند|روم|روی|رود|رویم|روید|روند|پرسم|پرسی|پرسد|پرسیم|پرسید|پرسند|گزینم|گزینی|گزیند|گزینیم|گزینید|گزینند';
const PERSIAN_PLURAL_HA_STEMS =
  'آزمایش|ترس|راه|نیاز|وقت|فشار|روش|سختی|رفتار|رویا|انسان|دعا|خطا|مرز|سال|مسیر|چیز|روز|کتاب|پیام|زخم|دست|پا|دل|گام|حرف|سخن|کلمه|مطلب|برنامه|فیلم|ویدیو|قسمت|درس|سوال|جواب|پاسخ|مشکل|موقعیت|شرایط|احساس|افکار|اندیشه|آرزو|هدف|برکت|معجزه|دشمن|فرزند|خانواده|رابطه|دوست|شخص|فرد|گروه|کلیسا|کشور|شهر|خانه|جاده|دریا|کوه|درخت|گل|ستاره|آسمان|فرشته|نعمت|هدیه|وعده|آیه|مزمور|امثال|رساله';
const PERSIAN_PARTICIPLE_STEMS =
  'یافته|شده|کرده|گرفته|گفته|داده|آمده|رفته|مانده|خوانده|نوشته|ساخته|شناخته|آفریده|فرستاده|بخشیده|پذیرفته|نشسته|ایستاده|افتاده|دیده|شنیده|چشیده|طلبیده';

export function autoCorrectPersianText(input) {
  if (!input) return '';
  const normalized = String(input)
    .normalize('NFC')
    .replace(/\u00A0/g, ' ')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/(?<![\p{L}\u200C])أزاد(ی|گی|انه)?(?![\p{L}\u200C])/gu, 'آزاد$1')
    .replace(/(?<![\p{L}\u200C])امید[ \t]+وار[ \t]+کننده(?![\p{L}\u200C])/gu, 'امیدوارکننده')
    .replace(/(?<![\p{L}\u200C])بزرگترین[ \t]*گناهکاران(?![\p{L}\u200C])/gu, 'بزرگ\u200Cترین گناهکاران')
    .replace(/(?<![\p{L}\u200C])(بزرگ|کوچک|مهم|بیش|سخت|زیبا|قوی|نزدیک|دور|جدید|قدیمی)ترین(?![\p{L}\u200C])/gu, '$1\u200Cترین')
    .replace(/(?<![\p{L}\p{N}\u200C])۹[ \t]*گانه(\u0654)?(?![\p{L}\u200C])/gu, 'نه\u200Cگانه$1')
    .replace(/(?<![\p{L}\u200C])رومیان[ \t]+(?:2:5|۲:۵)(?![\d۰-۹])/gu, 'رومیان ۵:۲')
    .replace(/(?<![\p{L}\u200C])رومیان[ \t]+(?:11:10|۱۱:۱۰)(?![\d۰-۹])/gu, 'رومیان ۱۰:۱۱')
    .replace(/(?<![\p{L}\u200C])لوقا[ \t]+(?:52:2|۵۲:۲)(?![\d۰-۹])/gu, 'لوقا ۲:۵۲')
    .replace(
      /(?<![\p{L}\p{N}\u200C])به‌روز(?=$|[\s\u00A0)»"'،؛:.!?-]|رسانی|شده|سازی|ترین|ی|ها)/gu,
      'بروز'
    )
    .replace(/(?<![\p{L}\u200C])سلسله\u200Cتعالیم(?![\p{L}\u200C])/gu, 'سلسله تعالیم')
    .replace(/(?<![\p{L}\u200C])کتاب\u200Cمقدس(?![\p{L}\u200C])/gu, 'کتاب مقدس')
    .replace(/(?<![\p{L}\u200C])خوشا\u200C?به\u200C?حال(?![\p{L}\u200C])/gu, 'خوشا به حال')
    .replace(/(?<![\p{L}\u200C])حواس\u200C?پرت\u200C?کن((?:\u200C?ها(?:ی|یی)?)?)(?![\p{L}\u200C])/gu, (_, suffix) => {
      if (!suffix) return 'حواس\u200Cپرت\u200Cکن';
      return `حواس\u200Cپرت\u200Cکن\u200C${suffix.replace(/\u200C/g, '')}`;
    })
    .replace(/(?<![\p{L}\u200C])بوجود(?![\p{L}\u200C])/gu, 'به وجود')
    .replace(/(?<![\p{L}\u200C])میابد(?![\p{L}\u200C])/gu, 'می‌یابد')
    .replace(/(?<![\p{L}\u200C])نمیاد(?![\p{L}\u200C])/gu, 'نمی‌آد')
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
    .replace(/\)([\p{L}\p{N}])/gu, ') $1')
    .replace(/[ \t]+([.,،؛:!؟?])/g, '$1')
    .replace(/([،؛؟!])([^\s\d\n"»\).،؛:!؟?])/g, '$1 $2')
    .replace(/(\p{L})\.(\p{L})/gu, '$1. $2')
    .replace(/([^\s(«])\(/g, '$1 (')
    .replace(/&mdash;/gi, ' - ')
    .replace(/[ \t]*—[ \t]*/g, ' - ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}
