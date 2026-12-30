/**
 * Quarterly content audit script using a self-hosted LanguageTool Docker container
 * (`http://127.0.0.1:8010/v2/check`) to check the last 3 months of published content.
 */
import { openDatabase } from '../../db/database.mjs';
import { checkAndFixWithLanguageTool } from '../sync/languageToolChecker.mjs';

const DAYS = Math.max(1, Number.parseInt(process.env.AUDIT_DAYS || '95', 10) || 95);
const cutoffIso = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);
const apiUrl = process.env.LANGUATOOL_API_URL || 'http://127.0.0.1:8010/v2/check';

const db = openDatabase();
try {
  const rows = db
    .prepare(
      "SELECT id, slug, body_markdown FROM contents WHERE status = 'published' AND published_at >= ? ORDER BY published_at DESC"
    )
    .all(cutoffIso);

  let checked = 0;
  let updated = 0;
  const properNameCandidates = new Set();
  const appliedFixes = new Set();
  for (const row of rows) {
    const text = String(row.body_markdown || '').trim();
    if (!text) continue;
    const fixed = await checkAndFixWithLanguageTool(text, {
      lang: 'fa',
      apiUrl,
      skipLiveFetch: false,
      onMatchAudit: ({ word, replacement, applied }) => {
        if (applied && appliedFixes.size < 30) appliedFixes.add(`${word} -> ${replacement}`);
        else if (!applied && properNameCandidates.size < 50) properNameCandidates.add(word);
      },
    });
    checked += 1;
    if (fixed && fixed !== text) updated += 1;
  }
  console.log(
    JSON.stringify({
      lang: 'fa',
      cutoffIso,
      checked,
      updated,
      appliedFixes: Array.from(appliedFixes),
      properNameCandidates: Array.from(properNameCandidates),
      apiUrl,
    })
  );
} finally {
  db.close();
}
