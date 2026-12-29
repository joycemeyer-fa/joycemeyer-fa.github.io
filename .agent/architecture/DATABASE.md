# Database Design — Build-Time SQLite (`node:sqlite` + FTS5)

## 1. Why SQLite Over PostgreSQL

| Criterion | SQLite (Selected) | PostgreSQL |
| :--- | :--- | :--- |
| **GitHub Pages Fit** | Single file (`data/joycemeyer.sqlite`), runs inside GitHub Actions build | Requires managed external server |
| **Concurrency Model** | Single sequential writer during sync; read-only during static generation | Designed for concurrent multi-user writes |
| **Full-Text Search** | Built-in `FTS5` with custom Persian pre-normalization | Requires server extension/config |
| **Operational Cost** | $0, zero credentials, trivial CI artifact backup | Monthly cost or free-tier sleep limits |

---

## 2. Schema Overview (`db/migrations/001_initial.sql`)

All queries use parameterized prepared statements and `PRAGMA foreign_keys = ON`.

### Core Content Tables (Unified Model)
- **`contents`**: Single canonical table for all content types (`content_type`: `'devotional' | 'post' | 'article' | 'video' | 'short' | 'impulse'`).
  - Columns: `id`, `source_id` (`UNIQUE`), `content_type`, `title`, `slug` (`UNIQUE` per `content_type`), `description`, `body_markdown`, `body_html`, `featured_image_id`, `author`, `source_id_ref`, `external_url`, `devotional_url`, `copyright_permission_id`, `published_at`, `updated_at`, `status` (`draft`|`published`|`archived`), `is_featured`, `source_hash`, `created_at`.
- **`video_metadata`**: 1:1 extension for videos & shorts (`content_id` PK/FK, `youtube_video_id` UNIQUE, `kind`, `channel_name`, `duration_seconds`, `duration_text`, `view_count`, `playlist_title`, `ai_summary` [populated via optional `JoyceMeyerAPI` enrichment; `002_video_ai_summary.sql`], `availability_status`, `last_checked_at`).
- **`categories`**: Unified 9-category taxonomy (`id`, `slug` UNIQUE, `name_fa`, `name_en`, `description_fa`, `icon`, `sort_order`).
- **`content_categories`**: Many-to-many join (`content_id`, `category_id`, `assignment_source`, `confidence`).
- **`media`**: Image/media registry (`id`, `source_path` UNIQUE, `local_path`, `mime_type`, `width`, `height`, `alt_text_fa`, `credit`, `license_status`, `file_hash`).

### Daily Selection Tables
- **`daily_highlights`**: `highlight_date` (`YYYY-MM-DD` PK), `content_id` (FK), `timezone`, `selected_at`.
- **`daily_bible_verses`**: `verse_date` (`YYYY-MM-DD` PK), `bible_reference_id` (FK), `timezone`, `selected_at`.

### Bible & Licensing Tables
- **`bible_translations`**: `code` (`NMV`, `PCB`, `TPV` PK), `name_fa`, `name_en`, `publisher`, `youversion_version_id`, `bible_com_url`, `is_default`, `is_active`.
- **`bible_permissions`**: `id`, `translation_code` (FK), `rights_holder`, `license_type`, `status` (`not_reviewed` | `under_review` | `permission_required` | `approved` | `rejected` | `expired`), `allow_full_text_display`, `allow_sqlite_storage`, `allow_search_indexing`, `required_copyright_text`, `reviewed_at`, `expires_at`, `notes`.
- **`bible_references`**: `id`, `book_code` (USFM), `book_name_fa`, `chapter`, `verse_start`, `verse_end`, `display_fa`, `bible_com_path`, `licensed_text_fa` (`NULL` unless `allow_sqlite_storage = 1` AND `status = 'approved'`), `translation_code` (FK).
- **`content_bible_references`**: Many-to-many join (`content_id`, `bible_reference_id`).

### System & Audit Tables
- **`content_sources`**: Registered upstream sources (`amirargani/JoyceMeyer`, YouTube channel, `tv.joycemeyer.org/farsi`).
- **`copyright_permissions`**: Content copyright/license status records.
- **`settings`**: Key-value site settings (`timezone`, `last_sync_at`, etc.).
- **`sync_history`**: Audit log of every sync run (`started_at`, `finished_at`, `source_commit_sha`, `status`, `items_added`, `items_updated`, `items_archived`, `warnings_count`, `error_log`).
- **`short_links`**: Deterministic Base62 short links (`code` PK, `entity_type`, `entity_key` UNIQUE, `target_path`, `title`, `description`, `image_url`, `status` `'active'|'archived'`, `fallback_path`, `created_at`, `updated_at`).
- **`content_fts`**: Virtual `FTS5` table indexing normalized Persian text (`title_norm`, `description_norm`, `body_norm`, `categories_norm`, `bible_refs_norm`) strictly for published & licensed entries.

---

## 3. Migrations & Deterministic Rebuild Strategy

- Migrations live in `db/migrations/*.sql` and are tracked in `schema_migrations`.
- The entire SQLite database can be deterministically rebuilt from `amirargani/JoyceMeyer` + `config/*.json` + `data/daily-history.json`.
- GitHub Actions archives `data/joycemeyer.sqlite` as a workflow artifact (30-day retention) for quick auditing and rollback.
