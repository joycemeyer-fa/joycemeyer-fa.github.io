/**
 * Automatically updates the Current Snapshot table and date in README.md
 * from the build-time SQLite database and generated dist/ output.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from '../../db/database.mjs';
import { formatDateInTimezone } from '../sync/dailySelector.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');
const README_PATH = path.join(ROOT_DIR, 'README.md');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const START_MARKER = '<!-- AUTO-README-SNAPSHOT-START -->';
const END_MARKER = '<!-- AUTO-README-SNAPSHOT-END -->';

function countHtmlFiles(dir) {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += countHtmlFiles(full);
    else if (entry.name.endsWith('.html')) total += 1;
  }
  return total;
}

export function collectSnapshotMetrics() {
  const siteConfig = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'config', 'site.json'), 'utf8')
  );
  const bibleBooks = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'config', 'bible-books.json'), 'utf8')
  );
  const todayIso = formatDateInTimezone(new Date(), siteConfig.timezone || 'Europe/Berlin');
  const htmlCount = countHtmlFiles(DIST_DIR);

  const db = openDatabase();
  let counts;
  try {
    const byType = Object.fromEntries(
      db
        .prepare("SELECT content_type, COUNT(*) AS cnt FROM contents WHERE status = 'published' GROUP BY content_type")
        .all()
        .map((r) => [r.content_type, r.cnt])
    );
    const categories = db.prepare('SELECT COUNT(*) AS cnt FROM categories').get()?.cnt || 9;
    const devotionals = byType.devotional || 0;
    const posts = (byType.post || 0) + (byType.article || 0);
    const videosOnly = byType.video || 0;
    const shortsOnly = byType.short || 0;
    const totalVideos = videosOnly + shortsOnly;
    counts = {
      htmlCount,
      devotionals,
      posts,
      videosOnly,
      shortsOnly,
      totalVideos,
      categories,
      bibleBooks: bibleBooks.length,
      totalSearch: devotionals + posts + totalVideos,
    };
  } finally {
    db.close();
  }

  return { todayIso, counts };
}

export function updateReadmeSnapshot() {
  if (!fs.existsSync(README_PATH)) return { changed: false };
  const { todayIso, counts } = collectSnapshotMetrics();

  const block = `${START_MARKER}
## Current Snapshot (\`${todayIso}\`)

| Metric | Value |
| :--- | ---: |
| **Static HTML Pages Generated** | **${counts.htmlCount}** |
| **Daily Devotionals** | **${counts.devotionals}** |
| **Community Posts** | **${counts.posts}** |
| **YouTube Videos & Shorts** | **${counts.totalVideos}** (${counts.videosOnly} Videos + ${counts.shortsOnly} Shorts) |
| **Unified Thematic Categories** | **${counts.categories}** |
| **Persian Bible Books Indexed** | **${counts.bibleBooks}** (\`NMV\`, \`PCB\`, \`TPV\` via Bible.com) |
| **Client Search Index Entries** | **${counts.totalSearch}** |
| **Public API Endpoints (\`v1\`)** | **11** (\`/api/v1/*.json\` + OpenAPI 3.1 + Live Tester at \`/api/\`) |
| **Runtime npm Dependencies** | **0** (Node.js 22.5+/24/26 native \`node:sqlite\` & \`node:test\`) |
${END_MARKER}`;

  const prev = fs.readFileSync(README_PATH, 'utf8');
  const pattern = new RegExp(`${START_MARKER}[\\s\\S]*?${END_MARKER}`);
  const next = pattern.test(prev) ? prev.replace(pattern, block) : prev;
  if (next === prev) return { changed: false, counts };
  fs.writeFileSync(README_PATH, next, 'utf8');
  return { changed: true, counts };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log('README.md snapshot update:', updateReadmeSnapshot());
}
