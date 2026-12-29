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
