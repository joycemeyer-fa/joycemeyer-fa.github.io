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
import {
  updateDailyHighlights,
  updateDailyBibleVerses,
  syncBibleComVerseOfTheDay,
} from './dailySelector.mjs';
import { syncFarsiResources } from './farsiResourcesSync.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');
const SITE_CONFIG = JSON.parse(
  fs.readFileSync(path.join(ROOT_DIR, 'config', 'site.json'), 'utf8')
);

const DEFAULT_SOURCE_DIR = path.resolve(ROOT_DIR, '..', 'JoyceMeyer');
const sourceDir = process.env.CONTENT_SOURCE_DIR
  ? path.resolve(process.env.CONTENT_SOURCE_DIR)
  : DEFAULT_SOURCE_DIR;

const db = openDatabase();
try {
  runMigrations(db);
  const stats = syncFromJoyceMeyerRepo(db, sourceDir, {
    commitSha: process.env.CONTENT_COMMIT_SHA || undefined,
  });
  const highlightDates = updateDailyHighlights(db, SITE_CONFIG.timezone);
  const verseDates = updateDailyBibleVerses(db, SITE_CONFIG.timezone);
  const votd = !process.env.SKIP_LIVE_FETCH
    ? await syncBibleComVerseOfTheDay(db, SITE_CONFIG.timezone)
    : null;
  const resourcesResult = await syncFarsiResources();

  console.log('Sync completed successfully:', {
    sourceDir,
    ...stats,
    dailyHighlightsWindow: highlightDates.length,
    dailyVersesWindow: verseDates.length,
    bibleComVotd: votd,
    farsiResources: resourcesResult.status,
  });
} finally {
  db.close();
}
