---
description: Security and code quality rules for joycemeyer-fa.github.io covering URL validation, timing-safe auth, dependency hygiene, and safe command execution.
---

# Security & Code Quality Rules (`joycemeyer-fa.github.io`)

1. **Frontend XSS & URL Sanitization**:
   - Always escape dynamic strings with `escapeHtml()` before rendering in `innerHTML`.
   - Always validate dynamic `href`/`src` values with `sanitizeUrl()` (allowing only relative paths without `//` or `http:`/`https:`) so `javascript:` or `data:` schemes are blocked.
   - Wrap `localStorage` access in `try/catch` (`safeStorageGet`/`safeStorageSet`/`safeStorageRemove`) and null-check `canvas.getContext('2d')`.
   - Validate numeric query parameters (e.g. `?page=`) with `Number.parseInt(..., 10)` and `Number.isFinite(...)` to prevent `NaN` slices.

2. **MCP Server & Transport Security (`mcp/`)**:
   - Compare Bearer tokens using constant-time comparison (`timingSafeEqualStr`) instead of `!==`.
   - Wrap `server.connect(transport)` and `transport.handleRequest(...)` in `try/catch` returning a clean `500` JSON response.
   - Keep `zod` and `@modelcontextprotocol/sdk` free of known vulnerabilities (`npm audit --omit=dev`).

3. **Process, File & Workflow Safety**:
   - Prefer `execFileSync` / `execFile` with argument arrays over `execSync` shell strings.
   - Guard static file servers (`scripts/dev/previewServer.mjs`) against `URIError` from `decodeURIComponent` and verify `path.sep` boundary on `DIST_DIR`.
   - Maintain explicit least-privilege `permissions:` in all `.github/workflows/*.yml`.

4. **Clean Static Asset URLs (No `?v=` Cache-Busting Query Strings)**:
   - Do **not** append `?v=...` (or similar cache-busting query parameters) to CSS, JS, or other static asset URLs in templates or build scripts (e.g., use `/assets/css/styles.css` and `/assets/js/app.js` instead of `/assets/css/styles.css?v=...`).

5. **Zero Layout Shift (CLS) & Scroll Stability**:
   - Always set explicit `width` and `height` attributes (or `aspect-ratio`) on every `<img>` and media container.
   - Keep `scrollbar-gutter: stable;` on `html` so scrollbar changes during async hydration or `body.modal-open` never shift horizontal layout.
   - Keep identical box geometry (`line-height`, `min-height`, `padding`) between native controls (e.g. `.filter-bar select`) and JS-enhanced replacements (e.g. `.custom-select-trigger` in `initCustomSelects()`) so hydration causes zero vertical jump.
   - Reserve `min-height` on asynchronously hydrated containers (`#search-summary`, `#search-results`) and never trigger unprompted `scrollIntoView()` or `scrollTo()` on initial page load or refresh.
   - Preload self-hosted primary webfonts (`Vazirmatn-Variable.woff2`) with `font-display: swap` and avoid external font requests.
