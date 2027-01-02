import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDatabase, runMigrations } from '../db/database.mjs';
import {
  autoCorrectPersianText,
  normalizePersian,
  buildSearchablePersian,
  toPersianDigits,
  toAsciiDigits,
} from '../scripts/sync/persianNormalizer.mjs';
import { extractBibleReferences, buildBibleComUrl } from '../scripts/sync/bibleParser.mjs';
import { categorizeContent } from '../scripts/sync/categorizer.mjs';
import {
  syncFromJoyceMeyerRepo,
  sanitizeTextToHtml,
} from '../scripts/sync/sourceAdapter.mjs';
import {
  updateDailyHighlights,
  updateDailyBibleVerses,
  isAcceptableVotdDate,
  extractPrimaryVotdUsfmFromHtml,
} from '../scripts/sync/dailySelector.mjs';
import { buildStaticSite } from '../scripts/build/buildSite.mjs';
import { isSafeInternalPath, generateShortCode } from '../scripts/build/shortLinks.mjs';

test('persianNormalizer unifies Arabic/Persian characters, diacritics, ZWNJ, and digits', () => {
  assert.equal(normalizePersian('يَكْ كِتاب'), 'یک کتاب');
  assert.equal(toAsciiDigits('۱۲۳۴۵۶۷۸۹۰'), '1234567890');
  assert.equal(toPersianDigits('2026-12-19'), '۲۰۲۶-۱۲-۱۹');
  const searchable = buildSearchablePersian('می‌شود');
  assert.ok(searchable.includes('می شود'));
  assert.ok(searchable.includes('میشود'));
});

test('bibleParser extracts standard and reversed Persian Bible references safely', () => {
  const text =
    'انجیل یوحنا 18:3 و فیلیپیان 3:2 و متی ۱۶ : ۲۶ و افسسیان 4: 26 و 27 و فیلیپیان 6:4 و اول قرنتیان ۱۲:۱-۱۱';
  const refs = extractBibleReferences(text);
  const keys = refs.map((r) => r.refKey);

  assert.ok(keys.includes('JHN.3.18'));
  assert.ok(keys.includes('PHP.2.3'));
  assert.ok(keys.includes('MAT.16.26'));
  assert.ok(keys.includes('EPH.4.26-27'));
  assert.ok(keys.includes('PHP.4.6'));
  assert.ok(keys.includes('1CO.12.1-11'));
  const php23 = refs.find((r) => r.refKey === 'PHP.2.3');
  assert.equal(php23.displayFa, 'فیلیپیان، فصل ۲ آیه ۳');
  assert.equal(
    buildBibleComUrl('118', 'PHP', 4, 6),
    'https://www.bible.com/fa/bible/118/PHP.4.6'
  );
});

test('categorizer prefers metadata and falls back to weighted Persian rules', () => {
  const metaResult = categorizeContent({
    title: 'عنوان آزمایشی',
    explicitCategories: ['faith-trust'],
  });
  assert.equal(metaResult.categories[0].slug, 'faith-trust');
  assert.equal(metaResult.categories[0].source, 'metadata');

  const ruleResult = categorizeContent({
    title: 'قدرت بخشش و شفای زخم‌های گذشته',
    description: 'رهایی از تلخی و عصبانیت',
  });
  assert.equal(ruleResult.categories[0].slug, 'forgiveness-healing');
  assert.equal(ruleResult.usedFallback, false);
});

test('sanitizeTextToHtml prevents XSS injection and converts long URLs into short links', () => {
  const malicious =
    'سلام <script>alert("xss")</script>\n\nhttps://tv.joycemeyer.org/farsi/devotional/%D9%88-%D8%B5%D8%A8%D8%B1/';
  const html = sanitizeTextToHtml(malicious);
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('مطالعه ادامه تأمل در وب‌سایت رسمی'));
  assert.ok(html.includes('href="https://tv.joycemeyer.org/farsi/devotional/%D9%88-%D8%B5%D8%A8%D8%B1/"'));
});

test('SQLite sync, FTS5, license gate, daily engine, and static build work end-to-end', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jmfa-test-'));
  const fixtureDir = path.join(tmpDir, 'source');
  const distDir = path.join(tmpDir, 'dist');
  const dbPath = path.join(tmpDir, 'test.sqlite');

  try {
    fs.mkdirSync(path.join(fixtureDir, 'data'), { recursive: true });
    fs.writeFileSync(
      path.join(fixtureDir, 'data', 'posts_archive.json'),
      JSON.stringify([
        {
          postId: 'wp-1',
          date: '2026-12-18',
          title: 'آرامش در حضور خداوند',
          contentText:
            'برای هیچ چیز نگران نباشید. فیلیپیان ۴:۶\n\n<script>alert(1)</script> در آرامش زندگی کنید.',
          postUrl: '',
          devotionalUrl: 'https://tv.joycemeyer.org/farsi/devotional/test/',
          devotionalStatus: 'ok',
          type: 'Andacht',
        },
        {
          postId: 'yt-post-2',
          date: '2026-12-17',
          title: 'ایمان و اعتماد روزانه',
          contentText: 'به خداوند توکل کنید. امثال ۳:۵-۶',
          postUrl: 'https://www.youtube.com/post/abc',
          devotionalUrl: '',
          devotionalStatus: '',
          type: 'Bild',
        },
      ])
    );

    fs.writeFileSync(
      path.join(fixtureDir, 'data', 'videos_archive.json'),
      JSON.stringify([
        {
          videoId: 'PRGcZ6CwCeo',
          kind: 'Video',
          title: 'زندگی خارق‌العاده',
          publishDate: '2026-12-16',
          lengthSeconds: 1455,
          lengthText: '24:15',
          viewCount: 1200,
          playlists: ['فصل پانزدهم'],
          shortDescription: 'تعلیم درباره روح‌القدس با استناد به اعمال ۱:۸',
          url: 'https://www.youtube.com/watch?v=PRGcZ6CwCeo',
        },
      ])
    );

    const db = openDatabase(dbPath);
    runMigrations(db);

    // 1. Initial sync
    const stats = syncFromJoyceMeyerRepo(db, fixtureDir);
    assert.equal(stats.itemsAdded, 3);
    assert.equal(stats.itemsArchived, 0);

    // 2. Idempotent re-sync produces zero duplicates
    const stats2 = syncFromJoyceMeyerRepo(db, fixtureDir);
    assert.equal(stats2.itemsAdded, 0);
    assert.equal(stats2.itemsUpdated, 0);

    // 3. FTS5 Persian search works
    const ftsHits = db
      .prepare(`SELECT content_id FROM content_fts WHERE content_fts MATCH ?`)
      .all('ارامش');
    assert.ok(ftsHits.length >= 1);

    // 4. License gate: zero unlicensed Bible full text stored
    const storedTexts = db
      .prepare('SELECT COUNT(*) AS cnt FROM bible_references WHERE licensed_text_fa IS NOT NULL')
      .get();
    assert.equal(storedTexts.cnt, 0);

    // 5. Daily highlight & daily Bible verse 7-day rolling window
    const hDates = updateDailyHighlights(db, 'Asia/Tehran');
    const vDates = updateDailyBibleVerses(db, 'Asia/Tehran');
    assert.equal(hDates.length, 7);
    assert.ok(vDates.length >= 1);

    // 6. Fail-safe abort on missing source directory
    assert.throws(() => syncFromJoyceMeyerRepo(db, path.join(tmpDir, 'missing')));
    db.close();

    // 7. Static site generation verification
    const buildResult = buildStaticSite({ dbPath, distDir, basePath: '' });
    assert.ok(buildResult.totalPages >= 80);

    const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    assert.ok(indexHtml.includes('lang="fa" dir="rtl"'));
    assert.ok(!indexHtml.includes('<script>alert(1)</script>'));
    assert.ok(!indexHtml.includes('youtube.com/embed'));
    assert.ok(!indexHtml.includes('fonts.googleapis.com'));
    assert.ok(fs.existsSync(path.join(distDir, 'assets', 'fonts', 'Vazirmatn-Variable.woff2')));
    assert.ok(fs.existsSync(path.join(distDir, '404.html')));
    assert.ok(fs.existsSync(path.join(distDir, 'sitemap.xml')));
    assert.ok(fs.existsSync(path.join(distDir, 'robots.txt')));
    assert.ok(fs.existsSync(path.join(distDir, '.nojekyll')));
    assert.ok(fs.existsSync(path.join(distDir, 'data', 'search-index.json')));
    assert.ok(fs.existsSync(path.join(distDir, 'data', 'daily-highlights.json')));
    assert.ok(fs.existsSync(path.join(distDir, 'data', 'daily-verses.json')));
    assert.ok(fs.existsSync(path.join(distDir, 'api', 'index.html')));
    assert.ok(fs.existsSync(path.join(distDir, 'api', 'v1', 'meta.json')));
    assert.ok(fs.existsSync(path.join(distDir, 'api', 'v1', 'devotionals.json')));
    assert.ok(fs.existsSync(path.join(distDir, 'api', 'v1', 'videos.json')));
    assert.ok(fs.existsSync(path.join(distDir, 'api', 'v1', 'daily.json')));
    assert.ok(fs.existsSync(path.join(distDir, 'api', 'v1', 'resources.json')));
    assert.ok(fs.existsSync(path.join(distDir, 'api', 'v1', 'shortlinks.json')));
    assert.ok(fs.existsSync(path.join(distDir, 'api', 'v1', 'openapi.json')));
    const shortlinksPayload = JSON.parse(
      fs.readFileSync(path.join(distDir, 'api', 'v1', 'shortlinks.json'), 'utf8')
    );
    assert.ok(shortlinksPayload.count > 0);
    const firstShort = shortlinksPayload.items[0];
    const shortHtmlPath = path.join(distDir, 's', firstShort.code, 'index.html');
    assert.ok(fs.existsSync(shortHtmlPath));
    const shortHtml = fs.readFileSync(shortHtmlPath, 'utf8');
    assert.ok(shortHtml.includes('property="og:title"'));
    assert.ok(shortHtml.includes('name="twitter:card"'));
    assert.ok(shortHtml.includes('http-equiv="refresh"'));
    assert.ok(fs.existsSync(path.join(distDir, 'resources', 'index.html')));
    assert.ok(fs.existsSync(path.join(distDir, 'audiobooks', 'index.html')));
    assert.ok(fs.existsSync(path.join(distDir, 'ebooks', 'index.html')));
    assert.ok(fs.existsSync(path.join(distDir, 'audio', 'index.html')));
    assert.ok(fs.existsSync(path.join(distDir, 'airing-schedule', 'index.html')));
    const apiMeta = JSON.parse(fs.readFileSync(path.join(distDir, 'api', 'v1', 'meta.json'), 'utf8'));
    assert.equal(apiMeta.version, '1.0.0');
    assert.equal(apiMeta.readOnly, true);
    // Ensure no admin dashboard routes exist
    assert.ok(!fs.existsSync(path.join(distDir, 'admin')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Persian auto-correction fixes به‌روز while preserving بهروز and روزبه‌روز', () => {
  assert.equal(
    autoCorrectPersianText('اطلاعات به‌روزرسانی و نسخه به‌روز است'),
    'اطلاعات بروزرسانی و نسخه بروز است'
  );
  assert.equal(
    autoCorrectPersianText('بهروز روزبه‌روز در ایمان رشد می‌کند'),
    'بهروز روزبه‌روز در ایمان رشد می‌کند'
  );
  assert.equal(autoCorrectPersianText('سلامتي و كتاب'), 'سلامتی و کتاب');
  assert.equal(
    autoCorrectPersianText('ما م یدانیم که عیسای مسیح به واسطهٔ فیض قدرت م یدهد نه اعتمادب هنفس یا ب هنفس و خو دباوری'),
    'ما می‌دانیم که عیسی مسیح به واسطه فیض قدرت می‌دهد نه اعتماد به نفس یا به نفس و خودباوری'
  );
  assert.equal(
    autoCorrectPersianText('جلو بیاندازم و به دام بیاندازد و بیاندازید'),
    'جلو بی اندازم و به دام بی اندازد و بی اندازید'
  );
  assert.equal(
    autoCorrectPersianText('سلسله‌تعالیم کتاب‌مقدس و خوشابه‌حال و حواسپرت‌کن‌ها که بوجود میابد'),
    'سلسله تعالیم کتاب مقدس و خوشا به حال و حواس‌پرت‌کن‌ها که به وجود می‌یابد'
  );
  assert.equal(
    autoCorrectPersianText('او میدهد و نمیاد و میکرد و میگوید در آزمایشها و راههای أزاد و فيض (اوست)انجیل'),
    'او می‌دهد و نمی‌آد و می‌کرد و می‌گوید در آزمایش‌ها و راه‌های آزاد و فیض (اوست) انجیل'
  );
  assert.equal(
    autoCorrectPersianText('وعده های امید وار کننده که دسترسی یافته ایم و او می گوید و می گویید در درسهایی بزرگترین ۹ گانهٔ رومیان 2:5 و رومیان 11:10'),
    'وعده های امیدوارکننده که دسترسی یافته‌ایم و او می‌گوید و می‌گویید در درس‌هایی بزرگ‌ترین نه‌گانه رومیان ۵:۲ و رومیان ۱۰:۱۱'
  );
  assert.equal(
    autoCorrectPersianText('او می بخشد و می کشد و می آورد و می آموزد و می افتد و می دهم و می رود و می پرسند و می دانستید و بیشترین'),
    'او می‌بخشد و می‌کشد و می‌آورد و می‌آموزد و می‌افتد و می‌دهم و می‌رود و می‌پرسند و می‌دانستید و بیش‌ترین'
  );
  assert.equal(
    autoCorrectPersianText('او به شما میدهد و ما آموخته ایم که خویشتنداری‌ست و مراقبت همه‌جانبه'),
    'او به شما می‌دهد و ما آموخته‌ایم که خویشتن‌داری است و مراقبت همه جانبه'
  );
  assert.equal(
    autoCorrectPersianText('زندگی شاد روزانه- همراه با جویس مایر ـ فصل دوم'),
    'زندگی شاد روزانه - همراه با جویس مایر - فصل دوم'
  );
  assert.equal(
    autoCorrectPersianText('به بررسی دو عطیهٔ کلام حکمت و خارق‌العادهٔ او می‌پردازد'),
    'به بررسی دو عطیه کلام حکمت و خارق‌العاده او می‌پردازد'
  );
});

test('ShortLink security and deterministic Base62 generation', () => {
  assert.equal(isSafeInternalPath('/videos/v-123/'), true);
  assert.equal(isSafeInternalPath('//evil.example/phish'), false);
  assert.equal(isSafeInternalPath('https://evil.example/'), false);
  const used = new Set();
  const c1 = generateShortCode('content:video:abc', used);
  const c2 = generateShortCode('content:video:abc', new Set());
  assert.equal(c1, c2);
  assert.equal(c1.length, 5);
});

test('Default translation is PCB and daily verse never falls back to yesterday or random verse', () => {
  assert.equal(isAcceptableVotdDate(null, '2027-01-01'), false);
  assert.equal(isAcceptableVotdDate('2026-12-31', '2027-01-01'), false);
  assert.equal(isAcceptableVotdDate('2027-01-01', '2027-01-01'), true);
  const sampleHtml = '<title>Bible Verse of the Day - Isaiah 43:18-19 - Bible App</title><a href="/bible/111/ISA.43.NIV">Read Isaiah 43</a><a href="/bible/111/ROM.12.2.NIV">Romans 12:2</a>';
  assert.equal(extractPrimaryVotdUsfmFromHtml(sampleHtml), 'ISA.43.18-19');
  assert.equal(
    extractPrimaryVotdUsfmFromHtml('<a href="/bible/111/2CO.4">2 Cor 4</a><a href="/bible/111/2CO.4.16">2 Cor 4:16</a>'),
    '2CO.4.16'
  );
  assert.equal(
    extractPrimaryVotdUsfmFromHtml(
      '<div class="flex flex-col gap-2"><div><h1>Bible Verse of the Day</h1><time datetime="2027-01-02">January 2, 2027</time></div><p style="--reference-length: 17;">2 Corinthians 4:16</p></div>'
    ),
    '2CO.4.16'
  );

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jm-fa-votd-test-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  const distDir = path.join(tmpDir, 'dist');
  const db = openDatabase(dbPath);
  try {
    runMigrations(db);
    const defaultRow = db.prepare('SELECT code FROM bible_translations WHERE is_default = 1').get();
    assert.equal(defaultRow?.code, 'PCB');

    updateDailyBibleVerses(db, 'Asia/Tehran', new Date('2099-12-31T12:00:00Z'));
    const futureRow = db.prepare('SELECT * FROM daily_bible_verses WHERE verse_date = ?').get('2099-12-31');
    assert.equal(futureRow, undefined);

    db.prepare('DELETE FROM daily_bible_verses').run();
    buildStaticSite({ dbPath, distDir, basePath: '' });
    const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    assert.match(indexHtml, /id="daily-verse-card"[^>]*data-date=""/);
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
