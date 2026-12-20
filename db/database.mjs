import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_DB_PATH = path.join(ROOT_DIR, 'data', 'joycemeyer.sqlite');
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');
const CONFIG_DIR = path.join(ROOT_DIR, 'config');

/**
 * Opens or creates the build-time SQLite database with foreign keys enabled.
 * @param {string} [dbPath]
 * @returns {DatabaseSync}
 */
export function openDatabase(dbPath = DEFAULT_DB_PATH) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  return db;
}

/**
 * Applies all pending SQL migrations idempotently and seeds static reference tables.
 * @param {DatabaseSync} db
 */
export function runMigrations(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const applied = new Set(
    db.prepare('SELECT version FROM schema_migrations').all().map((row) => row.version)
  );

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const insertMigration = db.prepare(
    'INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (?, ?)'
  );

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    db.exec(sql);
    insertMigration.run(file, new Date().toISOString());
  }

  seedReferenceData(db);
}

/**
 * Seeds categories, Bible translations/permissions, and upstream source metadata from config/*.json.
 * @param {DatabaseSync} db
 */
export function seedReferenceData(db) {
  const now = new Date().toISOString();

  // Seed unified categories
  const categories = JSON.parse(
    fs.readFileSync(path.join(CONFIG_DIR, 'categories.json'), 'utf8')
  );
  const upsertCategory = db.prepare(`
    INSERT INTO categories (slug, name_fa, name_en, description_fa, icon, sort_order)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      name_fa = excluded.name_fa,
      name_en = excluded.name_en,
      description_fa = excluded.description_fa,
      icon = excluded.icon,
      sort_order = excluded.sort_order
  `);
  for (const cat of categories) {
    upsertCategory.run(cat.slug, cat.nameFa, cat.nameEn, cat.descriptionFa, cat.icon, cat.sortOrder);
  }

  // Seed Bible translations and strict copyright permission records
  const bibleConfig = JSON.parse(
    fs.readFileSync(path.join(CONFIG_DIR, 'bible-permissions.json'), 'utf8')
  );
  const upsertTranslation = db.prepare(`
    INSERT INTO bible_translations (
      code, name_fa, name_en, publisher, youversion_version_id, bible_com_url, is_default, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(code) DO UPDATE SET
      name_fa = excluded.name_fa,
      name_en = excluded.name_en,
      publisher = excluded.publisher,
      youversion_version_id = excluded.youversion_version_id,
      bible_com_url = excluded.bible_com_url,
      is_default = excluded.is_default,
      is_active = excluded.is_active
  `);
  const upsertPermission = db.prepare(`
    INSERT INTO bible_permissions (
      translation_code, rights_holder, license_type, status,
      allow_full_text_display, allow_sqlite_storage, allow_search_indexing,
      required_copyright_text, copyright_text_fa, reviewed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(translation_code) DO UPDATE SET
      rights_holder = excluded.rights_holder,
      license_type = excluded.license_type,
      status = excluded.status,
      allow_full_text_display = excluded.allow_full_text_display,
      allow_sqlite_storage = excluded.allow_sqlite_storage,
      allow_search_indexing = excluded.allow_search_indexing,
      required_copyright_text = excluded.required_copyright_text,
      copyright_text_fa = excluded.copyright_text_fa,
      reviewed_at = excluded.reviewed_at
  `);

  for (const t of bibleConfig) {
    upsertTranslation.run(
      t.code,
      t.nameFa,
      t.nameEn,
      t.publisher,
      t.youversionVersionId,
      t.bibleComUrl,
      t.isDefault ? 1 : 0,
      t.isActive ? 1 : 0
    );
    const p = t.permission;
    upsertPermission.run(
      t.code,
      t.rightsHolder,
      p.licenseType,
      p.status,
      p.allowFullTextDisplay ? 1 : 0,
      p.allowSqliteStorage ? 1 : 0,
      p.allowSearchIndexing ? 1 : 0,
      p.requiredCopyrightText,
      p.copyrightTextFa,
      now
    );
  }

  // Seed upstream content sources
  const upsertSource = db.prepare(`
    INSERT INTO content_sources (code, name, repository_url, source_type, default_copyright_notice, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(code) DO UPDATE SET
      name = excluded.name,
      repository_url = excluded.repository_url,
      default_copyright_notice = excluded.default_copyright_notice
  `);
  upsertSource.run(
    'joycemeyer_repo',
    'amirargani/JoyceMeyer Archive',
    'https://github.com/amirargani/JoyceMeyer',
    'github',
    'حقوق محتوای اصلی متعلق به Joyce Meyer Ministries است؛ این وب‌سایت یک پروژه مستقل و غیرتجاری است.',
    now
  );
  upsertSource.run(
    'joycemeyer_youtube',
    'Joyce Meyer Ministries Farsi (YouTube)',
    'https://www.youtube.com/@JoyceMeyerMinistriesFars-gg3gu',
    'youtube',
    'ویدیوها از طریق پخش‌کننده رسمی یوتیوب نمایش داده می‌شوند و حقوق آن‌ها متعلق به کانال رسمی است.',
    now
  );

  // Seed baseline copyright permissions for external reference / embed usage
  const upsertCopyright = db.prepare(`
    INSERT INTO copyright_permissions (code, entity_name, scope, status, copyright_notice_fa, source_url, verified_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(code) DO UPDATE SET
      copyright_notice_fa = excluded.copyright_notice_fa,
      source_url = excluded.source_url
  `);
  upsertCopyright.run(
    'jm_devotional_archive',
    'Joyce Meyer Ministries Farsi',
    'Farsi devotionals & community posts archive with source attribution',
    'approved',
    'منبع اصلی: Joyce Meyer Ministries Farsi (tv.joycemeyer.org/farsi) — بازنشر آرشیوی با ذکر منبع و لینک اصلی.',
    'https://tv.joycemeyer.org/farsi/',
    now,
    now
  );
  upsertCopyright.run(
    'jm_youtube_embed',
    'Joyce Meyer Ministries Farsi (YouTube)',
    'Official YouTube embed player only (no downloading or re-hosting)',
    'approved',
    'پخش رسمی از طریق یوتیوب (Joyce Meyer Ministries Farsi) با رعایت رضایت حریم خصوصی.',
    'https://www.youtube.com/@JoyceMeyerMinistriesFars-gg3gu',
    now,
    now
  );
}

// Allow CLI execution: `node db/database.mjs --migrate`
if (process.argv.includes('--migrate')) {
  const db = openDatabase();
  runMigrations(db);
  db.close();
  console.log('SQLite migrations applied successfully.');
}
