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

6. **Inner Scroll, Modals, Cookie Toast & Desktop-Only Tooltips**:
   - **Inner Scroll (`Modal`, `Popovers` & `Codeblocks`)**: Lock background scroll (`body.modal-open { overflow: hidden; }`) and use `dvh`-safe `max-height` with internal `overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin;` (plus `min-height: 0` on flex/grid scroll panes). Code blocks (`.api-output-pre`) must keep `max-height: 460px` on desktop (`min(360px, 52dvh)` on `<= 1024px`, `min(300px, 48dvh)` on `<= 640px`), `overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; -webkit-overflow-scrolling: touch; touch-action: pan-x pan-y;` so scrolling inside code blocks works cleanly on desktop, tablet, and mobile without scrolling the outer page. Keep sticky popover headers (e.g. OT/NT headings in `.book-popover`) opaque (`background: var(--bg-surface); z-index: 2;`) so scrolled items never bleed through.
   - **Dropdown Icons & Consistent Select Geometry**: Wrap API, Docs, Search, and Bible filter `<select>` controls in `.select-icon-wrap` with a leading 15px SVG icon so all dropdowns share identical height (`min-height: 44px`), padding, and zero hydration CLS.
   - **Desktop-Only CSS Tooltips**: Use `[data-tooltip]` CSS tooltips only on pointer-capable desktop viewports (`@media (hover: hover) and (pointer: fine)` and hidden on `<= 1024px`). Always set `font-family: var(--font-sans);` on `[data-tooltip]::after` so button tooltips render in `Vazirmatn`, and use `data-tooltip-pos="bottom"` on close/copy/header buttons near container edges to prevent clipping.
   - **Cookie Consent Toast**: Keep the GDPR cookie toast non-blocking, responsive with `env(safe-area-inset-bottom)` on mobile/tablet, and positioned so it never causes CLS or covers modal controls.
   - **Scoped Live Search & Filter Kit Consistency**: Always scope `[data-live-search-input]` inside `[data-bible-filter-root]`, `[data-section-filter-root]`, and `#global-search-form, #search-form` to their active `dataset.filter*` values (and exclude undated items when `fromFilter || toFilter` is set). Keep `.live-search-footer` hit counts inside `<span style="white-space:nowrap">` with `line-height: 1.35; text-wrap: balance;` so counts never split across lines. Keep `drpApi` strictly inside `initSectionFilter()` (using local `resolveCompareRange`/`formatShortRange` in `initBibleFilter()` and never referencing `drpApi` in `renderSuggestions()`), and destructure `{ item: it }` when iterating `filterItems()` results in `search.js` (using `viewJYear` for Jalali bounds).
   - **Smooth In-Page Anchor Scrolling, Back-to-Top & Reading Progress Bar**: Keep `html` scroll restoration instant (`html:focus-within { scroll-behavior: smooth; }`) and handle clicks on `a[href^="#"]` via `target.scrollIntoView({ behavior: 'smooth', block: 'start' })` with `scroll-margin-top: 5.25rem` on `[data-docs-section]`. Keep `#back-to-top-btn` scrolling via `window.scrollTo({ top: 0, behavior: 'smooth' })` (toggled `.is-visible` at `scrollY > 360` with blur on hide/click). Keep `.reading-progress` (`#reading-progress`) fixed at `z-index: 1050` with `transition: width 0.08s linear`, and dispatch a `scroll` event when filtering sections so the progress bar updates smoothly and stays in sync.
