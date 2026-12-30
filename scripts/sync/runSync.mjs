/**
 * CLI entry point for automated content synchronization.
 * Runs SQLite migrations, ingests upstream JSON archives from CONTENT_SOURCE_DIR
 * (default: ../JoyceMeyer), and updates the 7-day rolling daily highlight & verse windows.
 *
 * Environment variables:
 *   CONTENT_SOURCE_DIR - Path to checked-out upstream content repository
 *   CONTENT_COMMIT_SHA - Optional upstream commit SHA logged into sync_history
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase, runMigrations } from '../../db/database.mjs';
import { syncFromJoyceMeyerRepo } from './sourceAdapter.mjs';
import { checkAndFixWithLanguageTool } from './languageToolChecker.mjs';
import {
  updateDailyHighlights,
  updateDailyBibleVerses,
  syncBibleComVerseOfTheDay,
} from './dailySelector.mjs';
import { syncFarsiResources } from './farsiResourcesSync.mjs';
import { syncMissingFarsiDevotionals } from './farsiDevotionalsSync.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');
const SITE_CONFIG = JSON.parse(
  fs.readFileSync(path.join(ROOT_DIR, 'config', 'site.json'), 'utf8')
);

const DEFAULT_SOURCE_DIR = path.resolve(ROOT_DIR, '..', 'JoyceMeyer');
const sourceDir = process.env.CONTENT_SOURCE_DIR
  ? path.resolve(process.env.CONTENT_SOURCE_DIR)
  : DEFAULT_SOURCE_DIR;

if (!process.env.SKIP_LIVE_FETCH && process.env.ENABLE_LANGUATOOL_CHECK === '1') {
  try {
    const posts = JSON.parse(fs.readFileSync(path.join(sourceDir, 'data', 'posts_archive.json'), 'utf8')) || [];
    for (const entry of posts.slice(0, 5)) {
      const txt = entry.text || '';
      if (txt) await checkAndFixWithLanguageTool(txt, { lang: 'fa' });
    }
  } catch {
    // Non-fatal LanguageTool precheck
  }
}

const db = openDatabase();
try {
  runMigrations(db);
  let fullDevotionalsResult = { status: 'skipped' };
  if (!process.env.SKIP_LIVE_FETCH) {
    const postsPath = path.join(sourceDir, 'data', 'posts_archive.json');
    if (fs.existsSync(postsPath)) {
      const postsRaw = JSON.parse(fs.readFileSync(postsPath, 'utf8'));
      fullDevotionalsResult = await syncMissingFarsiDevotionals(postsRaw);
    }
  }
  const stats = syncFromJoyceMeyerRepo(db, sourceDir, {
    commitSha: process.env.CONTENT_COMMIT_SHA || undefined,
  });
  const highlightDates = updateDailyHighlights(db, SITE_CONFIG.timezone);
  const verseDates = updateDailyBibleVerses(db, SITE_CONFIG.timezone);
  const votd = !process.env.SKIP_LIVE_FETCH
    ? await syncBibleComVerseOfTheDay(db, SITE_CONFIG.timezone)
    : null;
  const resourcesResult = !process.env.SKIP_LIVE_FETCH
    ? await syncFarsiResources()
    : { status: 'skipped' };

  console.log('Sync completed successfully:', {
    sourceDir,
    ...stats,
    dailyHighlightsWindow: highlightDates.length,
    dailyVersesWindow: verseDates.length,
    bibleComVotd: votd,
    farsiResources: resourcesResult.status,
    fullDevotionals: fullDevotionalsResult,
  });
} finally {
  db.close();
}
