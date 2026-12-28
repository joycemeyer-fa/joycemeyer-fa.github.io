import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MCP_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(MCP_DIR, '..');
const CHANGELOG_PATH = path.join(MCP_DIR, 'CHANGELOG.md');

function getMcpCommits() {
  const raw = execFileSync(
    'git',
    ['log', '--date=short', '--pretty=format:%H|%ad|%s', '--', 'mcp/'],
    { cwd: REPO_ROOT, encoding: 'utf8' }
  ).trim();
  if (!raw) return [];
  return raw
    .split('\n')
    .map((line) => {
      const [hash, date, ...rest] = line.split('|');
      return { hash, shortHash: hash.slice(0, 7), date, subject: rest.join('|') };
    })
    .filter(
      (c) =>
        c.subject &&
        !c.subject.includes('[skip ci]') &&
        !c.subject.startsWith('docs(changelog):')
    );
}

function buildChangelog() {
  const commits = getMcpCommits();
  const grouped = new Map();
  for (const c of commits) {
    if (!grouped.has(c.date)) grouped.set(c.date, []);
    grouped.get(c.date).push(c);
  }

  const lines = [
    '# MCP Changelog',
    '',
    '> Automatically updated from Git commits touching `mcp/` via `.github/workflows/auto-changelog.yml`.',
    '',
  ];

  for (const [date, items] of grouped) {
    lines.push(`## ${date}`);
    lines.push('');
    for (const item of items) {
      lines.push(`- ${item.subject} (\`${item.shortHash}\`)`);
    }
    lines.push('');
  }

  return lines.join('\n').trimEnd() + '\n';
}

const next = buildChangelog();
const prev = fs.existsSync(CHANGELOG_PATH) ? fs.readFileSync(CHANGELOG_PATH, 'utf8') : '';
if (next !== prev) {
  fs.writeFileSync(CHANGELOG_PATH, next, 'utf8');
  console.log('Updated mcp/CHANGELOG.md');
} else {
  console.log('mcp/CHANGELOG.md is already up to date.');
}
