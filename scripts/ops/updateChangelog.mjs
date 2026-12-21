/**
 * Automated CHANGELOG.md updater driven by Git commit history for joycemeyer-fa.github.io.
 * Preserves the complete v1.0.0 development history under [1.0.0] - 2026-12-20 even after
 * main branch history consolidation, and appends any newer commits above the marker.
 *
 * Usage:
 *   node scripts/ops/updateChangelog.mjs
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectSnapshotMetrics } from './updateReadme.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');
const CHANGELOG_PATH = path.join(ROOT_DIR, 'CHANGELOG.md');
const BASELINE_MARKER = '<!-- AUTO-CHANGELOG-ABOVE -->';
const AUTO_SYNC_START = '<!-- AUTO-SYNC-START -->';
const AUTO_SYNC_END = '<!-- AUTO-SYNC-END -->';

const HISTORICAL_BASELINE = `## [1.0.0] - 2026-12-20

### Added
- **Documentation Suite (\`.agent/\` & \`README.md\`):** Added comprehensive English \`README.md\` with automated snapshot metrics (\`scripts/ops/updateReadme.mjs\`) and technical \`.agent/\` documentation across \`.agent/architecture/\` (\`ARCHITECTURE.md\`, \`DATABASE.md\`, \`DESIGN_SYSTEM.md\`), \`.agent/specs/\` (\`BIBLE_AND_COPYRIGHT.md\`, \`PUBLIC_API.md\`, \`SECURITY_AND_PRIVACY.md\`, \`SEO_AND_PERFORMANCE.md\`), \`.agent/ops/\` (\`AUTOMATION.md\`, \`TESTING.md\`, \`DEPLOYMENT.md\`), \`PLAN.md\`, and \`TASKS.md\`.
- **Repository Standards:** Added \`CHANGELOG.md\`, \`.gitattributes\`, \`.gitignore\`, and \`LICENSE\` aligned with \`amirargani/JoyceMeyer\`.
- **Build-Time SQLite & FTS5 (\`db/\`):** Implemented 16-table normalized SQLite schema (\`001_initial.sql\`) with idempotent migrations, foreign keys, \`content_fts\`, and parameterized queries using Node.js native \`node:sqlite\`.
- **Automated Persian Content Sync (\`scripts/sync/\`):** Built source adapter (\`sourceAdapter.mjs\`) for \`amirargani/JoyceMeyer\` (\`posts_archive.json\`, \`videos_archive.json\`, \`playlists_archive.json\`), automated \`tv.joycemeyer.org/farsi/\` resource sync (\`farsiResourcesSync.mjs\` for \`/audiobooks/\`, \`/ebooks/\`, \`/audio/\`, \`/airing-schedule/\`), Persian Unicode/ZWNJ normalizer (\`persianNormalizer.mjs\`), Persian Bible reference extractor (\`bibleParser.mjs\`), weighted 9-category auto-categorizer, and 7-day rolling Daily Inspiration + official Bible.com Verse of the Day sync (\`dailySelector.mjs\`, \`Europe/Berlin\`).
- **Persian RTL Static Site Generator (\`scripts/build/\` & \`public/\`):** Generated **899** static RTL HTML pages (Landing with Hero Grid & KPI tiles, Devotionals, Posts, Videos, Resources, \`/audiobooks/\`, \`/ebooks/\`, \`/audio/\`, \`/airing-schedule/\`, Categories, 66 Bible books with live book filter and chapter links, Search, About Joyce Meyer, Legal/Copyright/Cookies, \`404.html\`, \`sitemap.xml\`, \`robots.txt\`, \`.nojekyll\`) with Light/Dark Mode, self-hosted \`Vazirmatn-Variable.woff2\` (\`font-src 'self'\`), inline SVG icon library (\`icons.mjs\`), accessible Modal System, Persian Cookie Consent Banner with RTL toggle switches and glassmorphic Toast, Two-Click YouTube privacy wall, Joyce Meyer portrait favicons/avatar, and dynamic \`[data-live-stat]\` counters.
- **Footer Language Switcher:** Added compact 3-column language switcher pills (\`FA\`, \`EN\`, \`DE\`) in \`scripts/build/templates.mjs\` and \`public/assets/css/styles.css\` linking between \`joycemeyer-fa.github.io\`, \`joycemeyer-en.github.io\`, and \`joycemeyer-de.github.io\`.
- **Drawer Live-Search Dropdown:** Enabled live-search autocomplete dropdown inside the mobile and tablet navigation drawer.
- **Public Read-Only Static JSON API (\`v1.0.0\`):** Added 11 versioned static JSON endpoints (\`/api/v1/meta.json\`, \`daily.json\`, \`devotionals.json\`, \`posts.json\`, \`videos.json\`, \`categories.json\`, \`bible/translations.json\`, \`bible/books.json\`, \`resources.json\`, \`search-index.json\`, \`openapi.json\`) and interactive Live API Explorer at \`/api/\`.
- **GitHub Actions CI/CD & Testing (\`.github/workflows/\`, \`tests/\`, \`scripts/dev/\`):** Added \`sync-and-deploy.yml\`, \`ci.yml\`, \`auto-changelog.yml\`, \`scripts/ops/updateChangelog.mjs\` (\`npm run changelog\`), \`scripts/ops/updateReadme.mjs\` (\`npm run readme\`), native \`node:test\` verification suite (\`5/5\` passing), and local preview server (\`npm run preview\`).

### Changed
- **Domain Standardization & Root Hosting:** Standardized site domain and references to \`joycemeyer-fa.github.io\` across all UI pages, footer, API metadata (\`/api/v1/meta.json\`, \`/api/v1/openapi.json\`), SQLite schema header, and documentation, with root \`siteUrl\` (\`https://joycemeyer-fa.github.io\`) and empty \`basePath\` in \`config/site.json\` and \`.github/workflows/sync-and-deploy.yml\`.
- **Responsive Header & Navigation Breakpoints:** Standardized header container width to \`1400px\`, equalized primary navigation link sizing, set tablet header switch to \`1280px\`, and raised inline desktop search breakpoint to \`1500px\`.
- **CI/CD Concurrency & Permissions:** Moved GitHub Actions concurrency to the job level and added \`contents: write\` in \`.github/workflows/sync-and-deploy.yml\` so the latest commit always builds, deploys, and persists \`README.md\` snapshot updates.

### Fixed
- **Mobile Modal & Cookie Banner Scrolling:** Fixed mobile modal and cookie banner scroll behavior using \`dvh\` viewport units and \`touch-action: pan-y\`.
- **Header Live-Search Dropdown Positioning:** Fixed desktop header \`.live-search-dropdown\` alignment so results stay anchored cleanly beneath the search bar.
- **Mobile & Safari Search Input Appearance:** Matched mobile and tablet search bar styling with desktop header search across Safari and Chrome.

### Updated
- **SQLite Migration & Linguist Config:** Updated \`db/migrations/001_initial.sql\` header comment for \`joycemeyer-fa.github.io\` and configured \`.gitattributes\` to mark \`*.sql\` migrations as detectable SQL in GitHub Linguist.
- **Deployment & Documentation (\`.agent/\` & \`README.md\`):** Documented GitHub \`CONTENT_REPO_TOKEN\` Fine-Grained PAT, \`joycemeyer-fa\` organization transfer, GitHub Pages (\`Source: GitHub Actions\`) setup, and updated \`.agent/architecture/DESIGN_SYSTEM.md\`, \`.agent/ops/AUTOMATION.md\`, and \`.agent/TASKS.md\`.

### Improved
- **Unified Custom Scrollbars:** Applied consistent custom thin scrollbars with rounded-corner track inset (\`margin-block: 8px\`, \`scrollbar-gutter: stable\`) and smooth touch scrolling (\`touch-action: pan-y\`) across \`.live-search-dropdown\`, \`.mobile-drawer\`, \`.modal-body\`, and \`.cookie-banner\`.

### Removed
- **Native Search Button Background:** Removed native browser button background artifacts on the mobile search submit button.

### Security
- **Zero-Tracking & Strict CSP Controls:** Enforced self-hosted fonts (\`font-src 'self'\`), XSS sanitization, parameterized SQLite queries, SHA-256 content deduplication, Bible publisher copyright gating (\`NMV\`, \`PCB\`, \`TPV\`), and Two-Click YouTube privacy wall (\`youtube-nocookie.com\` loaded only after consent).
`;

const BASELINE_SUBJECTS = new Set([
  'feat: core SQLite/FTS5 pipeline, content sync, and static site generator',
  'ci: add GitHub Actions sync, deploy, CI, and changelog workflows',
  'docs: add README, CHANGELOG, and .agent architecture & ops documentation',
]);

/** Reads Git commit log as structured { hash, date, subject } records. */
function readGitCommits() {
  try {
    const raw = execFileSync(
      'git',
      ['log', '--pretty=format:%h%x09%ad%x09%s', '--date=short'],
      { cwd: ROOT_DIR, encoding: 'utf8' }
    );
    return raw
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [hash, date, subject] = line.split('\t');
        return { hash, date, subject };
      })
      .filter(
        (c) =>
          c.hash &&
          !BASELINE_SUBJECTS.has(c.subject) &&
          !c.subject.startsWith('docs(changelog):') &&
          !c.subject.startsWith('docs: update CHANGELOG.md') &&
          !c.subject.startsWith('docs(readme):') &&
          !c.subject.startsWith('chore(sync):')
      );
  } catch {
    return [];
  }
}

function readExistingAutoSyncEntries() {
  if (!fs.existsSync(CHANGELOG_PATH)) return '';
  const prev = fs.readFileSync(CHANGELOG_PATH, 'utf8');
  const startIdx = prev.indexOf(AUTO_SYNC_START);
  const endIdx = prev.indexOf(AUTO_SYNC_END);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) return '';
  return prev.slice(startIdx + AUTO_SYNC_START.length, endIdx).trim();
}

function buildAutoSyncSection(postsLabel) {
  const { todayIso, counts } = collectSnapshotMetrics();
  const entry = `## [Auto-Sync ${todayIso}] - ${todayIso}

### Automatically Updated (\`github-actions[bot]\`)
- Static site rebuilt (**${counts.htmlCount}** HTML pages, **${counts.totalSearch}** search index entries).
- Content snapshot: **${counts.devotionals}** devotionals, **${counts.posts}** ${postsLabel}, **${counts.totalVideos}** videos & Shorts (**${counts.videosOnly}** videos + **${counts.shortsOnly}** Shorts).
- \`README.md\` snapshot metrics and cached resources updated to \`${todayIso}\`.`;

  const existing = readExistingAutoSyncEntries();
  if (!existing) return entry;
  const heading = `## [Auto-Sync ${todayIso}] - ${todayIso}`;
  const blocks = existing.split(/(?=^## \[Auto-Sync )/m).map((b) => b.trim()).filter(Boolean);
  const filtered = blocks.filter((b) => !b.startsWith(heading));
  return [entry, ...filtered].join('\n\n');
}

/** Escapes HTML angle brackets outside inline backtick spans so tags like `<code>` render safely in Markdown. */
function formatCommitSubject(subject) {
  return String(subject || '')
    .split(/(`[^`]*`)/g)
    .map((part) => (part.startsWith('`') && part.endsWith('`') ? part : part.replace(/</g, '&lt;').replace(/>/g, '&gt;')))
    .join('');
}

/** Generates updated CHANGELOG.md grouped by commit date above the historical baseline. */
export function updateChangelogFile({ autoSync = false, postsLabel = 'community posts' } = {}) {
  const commits = readGitCommits();
  const byDate = new Map();
  for (const c of commits) {
    if (!byDate.has(c.date)) byDate.set(c.date, []);
    byDate.get(c.date).push(c);
  }

  const autoSections = [];
  for (const [date, items] of byDate.entries()) {
    autoSections.push(`## [Commits] - ${date}\n`);
    for (const item of items) {
      autoSections.push(`- \`${item.hash}\` – ${formatCommitSubject(item.subject)}`);
    }
    autoSections.push('');
  }

  const autoSyncBody = autoSync ? buildAutoSyncSection(postsLabel) : readExistingAutoSyncEntries();
  const autoSyncBlock = autoSyncBody
    ? `${AUTO_SYNC_START}\n${autoSyncBody}\n${AUTO_SYNC_END}\n\n`
    : '';

  const content = `# Changelog

All notable changes to \`joycemeyer-fa.github.io\` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

${BASELINE_MARKER}
${autoSections.join('\n')}${autoSections.length ? '\n' : ''}${autoSyncBlock}${HISTORICAL_BASELINE}`;

  const prev = fs.existsSync(CHANGELOG_PATH) ? fs.readFileSync(CHANGELOG_PATH, 'utf8') : '';
  if (prev === content) {
    return { changed: false, commitCount: commits.length };
  }
  fs.writeFileSync(CHANGELOG_PATH, content, 'utf8');
  return { changed: true, commitCount: commits.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const autoSync = process.argv.includes('--auto-sync');
  const result = updateChangelogFile({ autoSync, postsLabel: 'community posts' });
  console.log('CHANGELOG.md update result:', result);
}
