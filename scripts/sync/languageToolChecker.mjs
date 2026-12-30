/**
 * Safe LanguageTool API client (`api.languagetool.org/v2/check`) for newly synced content.
 * Protects Bible translations, biblical/Christian proper names, and opposite-meaning words
 * via `config/languagetool-ignore.json`, Levenshtein distance <= 2, and SHA-256 caching.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getBibleIgnoreWords } from './bibleParser.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_IGNORE_PATH = path.resolve(__dirname, '../../config/languagetool-ignore.json');
const DEFAULT_CACHE_PATH = path.resolve(__dirname, '../../data/archive/languagetool_cache.json');
const ALLOWED_LT_ENDPOINTS = new Set([
  'https://api.languagetool.org/v2/check',
  'http://127.0.0.1:8010/v2/check',
  'http://localhost:8010/v2/check',
]);

/**
 * Resolves and validates the LanguageTool endpoint URL against an explicit allowlist.
 * @param {string} [rawUrl]
 * @returns {string}
 */
export function resolveLanguageToolApiUrl(rawUrl = process.env.LANGUATOOL_API_URL) {
  const candidate = String(rawUrl || '').trim();
  if (ALLOWED_LT_ENDPOINTS.has(candidate)) return candidate;
  return 'https://api.languagetool.org/v2/check';
}

/**
 * Loads the case-insensitive ignore list of Bible translations and proper names.
 * @param {string} [ignorePath]
 * @returns {Set<string>}
 */
export function loadLanguageToolIgnoreSet(ignorePath = DEFAULT_IGNORE_PATH) {
  const set = new Set(getBibleIgnoreWords());
  try {
    if (!fs.existsSync(ignorePath)) return set;
    const list = JSON.parse(fs.readFileSync(ignorePath, 'utf8'));
    if (Array.isArray(list)) {
      for (const w of list) set.add(String(w).toLowerCase());
    }
    return set;
  } catch {
    return set;
  }
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 1; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

/**
 * Returns true only when a LanguageTool match is an unambiguous, safe typo fix.
 * @param {string} word
 * @param {string} replacement
 * @param {string} ruleId
 * @param {string} issueType
 * @param {Set<string>} ignoreSet
 * @returns {boolean}
 */
export function isSafeLanguageToolReplacement(word, replacement, ruleId, issueType, ignoreSet) {
  if (!word || !replacement || word === replacement) return false;
  if (issueType !== 'misspelling' && ruleId !== 'FA_SIMPLE_REPLACE') return false;
  if (word.length < 4 || replacement.length < 4) return false;
  if (/^[A-ZÄÖÜ0-9]+$/.test(word)) return false;
  if (ignoreSet.has(word.toLowerCase())) return false;
  const wLow = word.toLowerCase();
  const rLow = replacement.toLowerCase();
  if (wLow.startsWith('un') && !rLow.startsWith('un')) return false;
  if (levenshtein(wLow, rLow) > 2) return false;
  return true;
}

/**
 * Applies safe LanguageTool matches from back to front so string offsets remain valid.
 * @param {string} text
 * @param {Array<object>} matches
 * @param {Set<string>} [ignoreSet]
 * @returns {string}
 */
export function applyLanguageToolMatches(text, matches, ignoreSet = loadLanguageToolIgnoreSet()) {
  if (!text || !Array.isArray(matches) || matches.length === 0) return String(text || '');
  const sorted = [...matches].sort((a, b) => b.offset - a.offset);
  let out = String(text);
  for (const m of sorted) {
    const word = out.slice(m.offset, m.offset + m.length);
    const repl = m.replacements?.[0]?.value || '';
    const ruleId = m.rule?.id || '';
    const issueType = m.rule?.issueType || '';
    if (!isSafeLanguageToolReplacement(word, repl, ruleId, issueType, ignoreSet)) continue;
    out = out.slice(0, m.offset) + repl + out.slice(m.offset + m.length);
  }
  return out;
}

/**
 * Applies any cached LanguageTool fix synchronously for a given text.
 * @param {string} text
 * @param {{ lang?: string, cachePath?: string }} [options]
 * @returns {string}
 */
export function applyCachedLanguageToolFixes(text, options = {}) {
  const input = String(text || '').trim();
  if (!input) return input;
  const lang = options.lang || 'fa';
  const cachePath = options.cachePath || DEFAULT_CACHE_PATH;
  const hash = crypto.createHash('sha256').update(`${lang}:${input}`).digest('hex').slice(0, 16);
  try {
    if (!fs.existsSync(cachePath)) return input;
    const cache = JSON.parse(fs.readFileSync(cachePath, 'utf8')) || {};
    return typeof cache[hash] === 'string' ? cache[hash] : input;
  } catch {
    return input;
  }
}

/**
 * Checks new text via LanguageTool API (cached by SHA-256 so existing items never re-query).
 * @param {string} text
 * @param {{ lang?: string, cachePath?: string, ignorePath?: string, skipLiveFetch?: boolean }} [options]
 * @returns {Promise<string>}
 */
export async function checkAndFixWithLanguageTool(text, options = {}) {
  const input = String(text || '').trim();
  if (!input) return input;
  const skipLive = options.skipLiveFetch ?? process.env.SKIP_LIVE_FETCH === '1';
  if (skipLive) return input;

  const lang = options.lang || 'fa';
  const cachePath = options.cachePath || DEFAULT_CACHE_PATH;
  const ignoreSet = loadLanguageToolIgnoreSet(options.ignorePath);
  const hash = crypto.createHash('sha256').update(`${lang}:${input}`).digest('hex').slice(0, 16);

  let cache = {};
  try {
    if (fs.existsSync(cachePath)) cache = JSON.parse(fs.readFileSync(cachePath, 'utf8')) || {};
  } catch {
    cache = {};
  }
  if (typeof cache[hash] === 'string') return cache[hash];

  try {
    const apiUrl = resolveLanguageToolApiUrl(options.apiUrl);
    const res = await fetch(apiUrl, {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ text: input.slice(0, 18000), language: lang }),
    });
    if (!res.ok) return input;
    const data = await res.json();
    const matches = data.matches || [];
    if (typeof options.onMatchAudit === 'function') {
      for (const m of matches) {
        const word = input.slice(m.offset, m.offset + m.length);
        const repl = m.replacements?.[0]?.value || '';
        const ruleId = m.rule?.id || '';
        const issueType = m.rule?.issueType || '';
        if (!word || word.length < 4 || (issueType !== 'misspelling' && ruleId !== 'FA_SIMPLE_REPLACE')) continue;
        if (ignoreSet.has(word.toLowerCase())) continue;
        const applied = isSafeLanguageToolReplacement(word, repl, ruleId, issueType, ignoreSet);
        options.onMatchAudit({ word, replacement: repl, ruleId, applied });
      }
    }
    const fixed = applyLanguageToolMatches(input, matches, ignoreSet);
    cache[hash] = fixed;
    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    fs.writeFileSync(cachePath, `${JSON.stringify(cache, null, 2)}\n`, 'utf8');
    return fixed;
  } catch {
    return input;
  }
}
