# Security & Privacy Specification (`SECURITY_AND_PRIVACY.md`)

## 1. Threat Model & Reduced Attack Surface
Because `joycemeyer-fa.github.io` has **no admin dashboard, no login system, no user accounts, and no runtime database server**, entire classes of vulnerabilities (credential stuffing, session hijacking, CSRF, runtime SQL injection) are structurally eliminated.

## 2. Active Security Controls
- **XSS & URL Validation:** All upstream content ingested from `amirargani/JoyceMeyer` passes through `escapeHtml()` and `sanitizeTextToHtml()` before HTML generation, and build-time external/data-driven `href` attributes are validated with `sanitizeSafeUrl()`. Client-side modal and search renderers escape all dynamic strings.
- **SQL Injection Prevention:** Every query in `db/database.mjs`, `scripts/sync/*.mjs`, and `scripts/build/*.mjs` uses parameterized prepared statements via `node:sqlite`.
- **Content Security Policy (CSP):** Every static HTML page ships with a strict `<meta http-equiv="Content-Security-Policy">` setting `script-src 'self'` (theme-init is self-hosted in `/assets/js/theme-init.js` with zero `'unsafe-inline'` scripts), `style-src 'self'`, `style-src-elem 'self'`, `style-src-attr 'unsafe-inline'`, `font-src 'self'` (blocking external font CDNs), and restricting `frame-src` exclusively to `https://www.youtube-nocookie.com`.
- **MCP/API & CI Integrity:** `executeSearchContent`, `search_content`, and `resolveMcpCompareRange` (`mcp/src/core/tools.mjs`) validate `from`/`to` with `isValidIsoDate()` (returning `400 Bad Request` on invalid HTTP dates), `get_share_and_qr_links` validates external `http:`/`https:` URLs via `new URL()`, HTTP/Worker transports guard `new URL(...)` (`400`) and omit wildcard CORS (`*`) on authenticated `/mcp` routes (`MCP_BEARER_TOKEN`, configurable via `MCP_CORS_ORIGIN`), and `.github/workflows/verify-docs-examples.yml` verifies the `org.json` JAR download via SHA-256 checksum.
- **GitHub Actions Least Privilege:** Workflows declare minimal `permissions` (`contents: read`, `pages: write`, `id-token: write`) and read `amirargani/JoyceMeyer` via a scoped secret (`CONTENT_REPO_TOKEN`).
- **License Gate Enforcement:** Automated build checks and tests verify that zero unlicensed Bible texts (`licensed_text_fa`) are stored in SQLite or emitted into `dist/`.

## 3. Privacy & GDPR-Oriented Cookie Consent
Adapted from `amirargani.github.io` and localized to Persian (RTL):
- **Categories:** `necessary` (always active), `functional` (theme & Bible translation preference), `analytics` (disabled, zero trackers installed), `external_media` (YouTube embeds).
- **Two-Click YouTube Privacy Wall:** Before explicit user consent (`external_media` or per-video click), zero requests are made to `youtube.com`, `youtube-nocookie.com`, or `ytimg.com`.
- **Revocation:** Users can modify or revoke consent at any time via the persistent footer button or `/cookies/`. Revoking `functional` immediately clears `jmfa_theme_v1` and `jmfa_bible_translation_v1` from `localStorage`.
