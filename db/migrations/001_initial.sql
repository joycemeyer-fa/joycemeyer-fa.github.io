-- Initial SQLite schema for joycemeyer-fa.github.io (Build-Time SQLite + FTS5)
PRAGMA foreign_keys = ON;

-- ============================================================================
-- Migration Tracking & Upstream Source Metadata
-- ============================================================================

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS content_sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  repository_url TEXT NOT NULL,
  source_type TEXT NOT NULL,
  default_copyright_notice TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS copyright_permissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  entity_name TEXT NOT NULL,
  scope TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('not_reviewed', 'under_review', 'permission_required', 'approved', 'rejected', 'expired')),
  copyright_notice_fa TEXT NOT NULL,
  source_url TEXT,
  verified_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_path TEXT NOT NULL UNIQUE,
  local_path TEXT,
  mime_type TEXT,
  width INTEGER,
  height INTEGER,
  alt_text_fa TEXT,
  credit TEXT,
  license_status TEXT NOT NULL DEFAULT 'not_reviewed',
  file_hash TEXT,
  created_at TEXT NOT NULL
);

-- ============================================================================
-- Core Unified Content, Video Metadata & Categorization Tables
-- ============================================================================

CREATE TABLE IF NOT EXISTS contents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id TEXT NOT NULL UNIQUE,
  content_type TEXT NOT NULL CHECK (content_type IN ('devotional', 'post', 'article', 'video', 'short', 'impulse')),
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  body_markdown TEXT NOT NULL DEFAULT '',
  body_html TEXT NOT NULL DEFAULT '',
  featured_image_id INTEGER REFERENCES media(id) ON DELETE SET NULL,
  author TEXT NOT NULL DEFAULT 'جویس مایر',
  source_id_ref INTEGER REFERENCES content_sources(id) ON DELETE SET NULL,
  external_url TEXT,
  devotional_url TEXT,
  copyright_permission_id INTEGER REFERENCES copyright_permissions(id) ON DELETE SET NULL,
  published_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  is_featured INTEGER NOT NULL DEFAULT 0,
  source_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (content_type, slug)
);

CREATE TABLE IF NOT EXISTS video_metadata (
  content_id INTEGER PRIMARY KEY REFERENCES contents(id) ON DELETE CASCADE,
  youtube_video_id TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('Video', 'Short')),
  channel_name TEXT NOT NULL DEFAULT 'Joyce Meyer Ministries Farsi',
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  duration_text TEXT NOT NULL DEFAULT '',
  view_count INTEGER NOT NULL DEFAULT 0,
  playlist_title TEXT NOT NULL DEFAULT '',
  playlist_id TEXT NOT NULL DEFAULT '',
  availability_status TEXT NOT NULL DEFAULT 'available' CHECK (availability_status IN ('available', 'unavailable', 'unknown')),
  last_checked_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name_fa TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description_fa TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'tag',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS content_categories (
  content_id INTEGER NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  assignment_source TEXT NOT NULL DEFAULT 'rule_based' CHECK (assignment_source IN ('metadata', 'rule_based', 'ai')),
  confidence REAL NOT NULL DEFAULT 1.0,
  PRIMARY KEY (content_id, category_id)
);

-- ============================================================================
-- Bible Translations, Strict Copyright Permissions & Scripture References
-- ============================================================================

CREATE TABLE IF NOT EXISTS bible_translations (
  code TEXT PRIMARY KEY,
  name_fa TEXT NOT NULL,
  name_en TEXT NOT NULL,
  publisher TEXT NOT NULL,
  youversion_version_id TEXT NOT NULL,
  bible_com_url TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS bible_permissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  translation_code TEXT NOT NULL UNIQUE REFERENCES bible_translations(code) ON DELETE CASCADE,
  rights_holder TEXT NOT NULL,
  license_type TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('not_reviewed', 'under_review', 'permission_required', 'approved', 'rejected', 'expired')),
  allow_full_text_display INTEGER NOT NULL DEFAULT 0,
  allow_sqlite_storage INTEGER NOT NULL DEFAULT 0,
  allow_search_indexing INTEGER NOT NULL DEFAULT 0,
  required_copyright_text TEXT NOT NULL,
  copyright_text_fa TEXT NOT NULL,
  reviewed_at TEXT,
  expires_at TEXT,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS bible_references (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ref_key TEXT NOT NULL UNIQUE,
  book_code TEXT NOT NULL,
  book_name_fa TEXT NOT NULL,
  chapter INTEGER NOT NULL,
  verse_start INTEGER,
  verse_end INTEGER,
  display_fa TEXT NOT NULL,
  bible_com_path TEXT NOT NULL,
  licensed_text_fa TEXT,
  translation_code TEXT REFERENCES bible_translations(code) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS content_bible_references (
  content_id INTEGER NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  bible_reference_id INTEGER NOT NULL REFERENCES bible_references(id) ON DELETE CASCADE,
  PRIMARY KEY (content_id, bible_reference_id)
);

-- ============================================================================
-- Daily Selections, Settings, Sync Audit Log & FTS5 Search Index
-- ============================================================================

CREATE TABLE IF NOT EXISTS daily_highlights (
  highlight_date TEXT PRIMARY KEY,
  content_id INTEGER NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  timezone TEXT NOT NULL,
  selected_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS daily_bible_verses (
  verse_date TEXT PRIMARY KEY,
  bible_reference_id INTEGER NOT NULL REFERENCES bible_references(id) ON DELETE CASCADE,
  timezone TEXT NOT NULL,
  selected_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  source_commit_sha TEXT,
  status TEXT NOT NULL CHECK (status IN ('running', 'success', 'partial', 'failed')),
  items_added INTEGER NOT NULL DEFAULT 0,
  items_updated INTEGER NOT NULL DEFAULT 0,
  items_archived INTEGER NOT NULL DEFAULT 0,
  warnings_count INTEGER NOT NULL DEFAULT 0,
  error_log TEXT
);

CREATE VIRTUAL TABLE IF NOT EXISTS content_fts USING fts5(
  content_id UNINDEXED,
  title_norm,
  description_norm,
  body_norm,
  categories_norm,
  bible_refs_norm
);

CREATE TABLE IF NOT EXISTS short_links (
  code TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_key TEXT UNIQUE NOT NULL,
  target_path TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  fallback_path TEXT NOT NULL DEFAULT '/',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_contents_type_status_date ON contents(content_type, status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_contents_slug ON contents(slug);
CREATE INDEX IF NOT EXISTS idx_content_categories_cat ON content_categories(category_id);
CREATE INDEX IF NOT EXISTS idx_bible_refs_book_chapter ON bible_references(book_code, chapter);
CREATE INDEX IF NOT EXISTS idx_content_bible_refs_ref ON content_bible_references(bible_reference_id);
CREATE INDEX IF NOT EXISTS idx_short_links_entity ON short_links(entity_type, entity_key);
