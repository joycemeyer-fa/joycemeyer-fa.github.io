import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDatabase, runMigrations } from '../db/database.mjs';
import { loadVideoEnrichmentMap } from '../scripts/sync/sourceAdapter.mjs';

test('video_metadata includes ai_summary column after migrations', () => {
  const db = openDatabase(':memory:');
  try {
    runMigrations(db);
    const cols = db.prepare('PRAGMA table_info(video_metadata)').all();
    assert.ok(cols.some((c) => c.name === 'ai_summary'));
  } finally {
    db.close();
  }
});

test('loadVideoEnrichmentMap reads fa_video_enrichment.json when ENRICHMENT_SOURCE_DIR is set', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jm-fa-enrich-'));
  const prev = process.env.ENRICHMENT_SOURCE_DIR;
  try {
    fs.mkdirSync(path.join(tmpDir, 'data'), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, 'data', 'fa_video_enrichment.json'),
      JSON.stringify({
        fa001: {
          videoId: 'fa001',
          summary: 'خلاصه کوتاه فارسی.',
          bibleRefs: ['یوحنا ۳:۱۶'],
          status: 'done',
        },
      }),
      'utf8'
    );
    process.env.ENRICHMENT_SOURCE_DIR = tmpDir;
    const map = loadVideoEnrichmentMap('fa');
    assert.equal(map.fa001?.summary, 'خلاصه کوتاه فارسی.');
    assert.deepEqual(map.fa001?.bibleRefs, ['یوحنا ۳:۱۶']);
  } finally {
    if (prev === undefined) delete process.env.ENRICHMENT_SOURCE_DIR;
    else process.env.ENRICHMENT_SOURCE_DIR = prev;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

import { extractBibleReferences } from '../scripts/sync/bibleParser.mjs';

test('extractBibleReferences parses Persian multi-verse comma lists (e.g. یوحنا ۱۷:۱۱، ۱۴-۱۶)', () => {
  const refs = extractBibleReferences('رجوع کنید به یوحنا ۱۷:۱۱، ۱۴-۱۶.');
  assert.deepEqual(
    refs.map((r) => r.refKey),
    ['JHN.17.11', 'JHN.17.14-16']
  );
});

test('extractBibleReferences parses Persian chapter-only with فصل and تیموتاوس spelling', () => {
  const refs = extractBibleReferences('رجوع کنید به غلاطیان فصل 6، یوحنا فصل ۲۱ و دوم تیموتاوس ۱:۶.');
  assert.deepEqual(
    refs.map((r) => r.refKey),
    ['GAL.6', 'JHN.21', '2TI.1.6']
  );
});

import { autoCorrectPersianText } from '../scripts/sync/persianNormalizer.mjs';

test('autoCorrectPersianText fixes reversed ASCII Bible citations and converts digits to Persian', () => {
  assert.equal(autoCorrectPersianText('آیه اشعیا 10:41 را بخوانید.'), 'آیه اشعیا ۴۱:۱۰ را بخوانید.');
  assert.equal(autoCorrectPersianText('افسسیان 4: 26 را ببینید.'), 'افسسیان ۴:۲۶ را ببینید.');
});

import { updateDailyHighlights } from '../scripts/sync/dailySelector.mjs';

test('updateDailyHighlights pins selection in daily_highlights_history.json even when new content is added', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jm-fa-hl-'));
  const histPath = path.join(tmpDir, 'daily_highlights_history.json');
  const db = openDatabase(':memory:');
  try {
    runMigrations(db);
    const ins = db.prepare(`
      INSERT INTO contents (source_id, content_type, title, slug, description, body_markdown, body_html, author, published_at, updated_at, status, source_hash, created_at)
      VALUES (?, 'post', ?, ?, 'desc', 'body', '<p>body</p>', 'جویس مایر', '2026-12-28', '2026-12-28', 'published', ?, '2026-12-28')
    `);
    for (let i = 1; i <= 3; i += 1) ins.run(`s${i}`, `T${i}`, `slug-${i}`, `h${i}`);
    const refDate = new Date('2026-12-29T12:00:00Z');
    updateDailyHighlights(db, 'Asia/Tehran', refDate, { historyPath: histPath, persistHistory: true });
    const saved = JSON.parse(fs.readFileSync(histPath, 'utf8'));
    const pinnedSlug = saved['2026-12-29'];
    assert.ok(pinnedSlug);

    const db2 = openDatabase(':memory:');
    try {
      runMigrations(db2);
      const ins2 = db2.prepare(`
        INSERT INTO contents (source_id, content_type, title, slug, description, body_markdown, body_html, author, published_at, updated_at, status, source_hash, created_at)
        VALUES (?, 'post', ?, ?, 'desc', 'body', '<p>body</p>', 'جویس مایر', '2026-12-29', '2026-12-29', 'published', ?, '2026-12-29')
      `);
      for (let i = 1; i <= 4; i += 1) ins2.run(`s${i}`, `T${i}`, `slug-${i}`, `h${i}`);
      updateDailyHighlights(db2, 'Asia/Tehran', refDate, { historyPath: histPath, persistHistory: true });
      const chosen = db2.prepare("SELECT c.slug FROM daily_highlights dh JOIN contents c ON c.id = dh.content_id WHERE dh.highlight_date = '2026-12-29'").get();
      assert.equal(chosen?.slug, pinnedSlug);
    } finally {
      db2.close();
    }
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('autoCorrectPersianText separates joined بی+اندیش/انداز/افت/افزا verb forms while preserving regular words', () => {
  assert.equal(autoCorrectPersianText('باید بیاندیشیم و بیاندازم.'), 'باید بی اندیشیم و بی اندازم.');
  assert.equal(autoCorrectPersianText('بیابان و بیانگر و بیابیم.'), 'بیابان و بیانگر و بیابیم.');
});

import { applyPersianWordDictionary } from '../scripts/sync/persianNormalizer.mjs';

test('applyPersianWordDictionary applies whole-word fixes from config/autocorrect-words.json', () => {
  assert.equal(applyPersianWordDictionary('تست آزمایشی', { آزمایشی: 'درست' }), 'تست درست');
  assert.equal(autoCorrectPersianText('بیاندیشیم'), 'بی اندیشیم');
  assert.equal(autoCorrectPersianText('این یک سوال مهم است.'), 'این یک سؤال مهم است.');
});

import { applyLanguageToolMatches } from '../scripts/sync/languageToolChecker.mjs';

test('applyLanguageToolMatches fixes safe FA_SIMPLE_REPLACE hits while protecting ignored words', () => {
  const sample = 'این سوال اپفرودیتوس است';
  const matches = [
    { offset: 4, length: 4, replacements: [{ value: 'سؤال' }], rule: { id: 'FA_SIMPLE_REPLACE', issueType: 'misspelling' } },
    { offset: 9, length: 10, replacements: [{ value: 'آفرودیتوس' }], rule: { id: 'FA_SIMPLE_REPLACE', issueType: 'misspelling' } },
  ];
  assert.equal(applyLanguageToolMatches(sample, matches), 'این سؤال اپفرودیتوس است');
});

import { resolveLanguageToolApiUrl, loadLanguageToolIgnoreSet } from '../scripts/sync/languageToolChecker.mjs';

test('resolveLanguageToolApiUrl allows only official public API or local Docker endpoint', () => {
  assert.equal(resolveLanguageToolApiUrl('http://127.0.0.1:8010/v2/check'), 'http://127.0.0.1:8010/v2/check');
  assert.equal(resolveLanguageToolApiUrl('https://evil.example.com/v2/check'), 'https://api.languagetool.org/v2/check');
});

test('loadLanguageToolIgnoreSet automatically includes Bible book names from bible-books.json', () => {
  const ignoreSet = loadLanguageToolIgnoreSet();
  assert.equal(ignoreSet.has('تیموتاوس'), true);
  assert.equal(ignoreSet.has('افسسیان'), true);
  assert.equal(ignoreSet.has('حبقوق'), true);
});
