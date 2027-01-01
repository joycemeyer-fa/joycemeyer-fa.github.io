# Persian RTL Design System (`DESIGN_SYSTEM.md`)

> **UI Language:** Persian / Farsi (`lang="fa" dir="rtl"`)  
> **Code & Documentation Language:** English

## 1. Design Principles
- **Calm Editorial Clarity:** Warm, trustworthy tones suitable for daily Christian devotionals and Scripture reading.
- **Native RTL First:** All spacing, alignment, borders, and positioning use CSS Logical Properties (`margin-inline-start`, `padding-inline-end`, `inset-inline`, `border-inline-start`, `text-align: start`) — never hardcoded `left`/`right`.
- **WCAG 2.1 AA Accessibility:** Minimum 4.5:1 text contrast across Light, Dark, and Reading Mode (`#000000` pure black), visible `:focus-visible` rings, skip-to-content link, semantic landmarks, and keyboard-navigable menus and modals.
- **Zero-FOUC Theme Switching:** An inline `<head>` script resolves `localStorage('jmfa_theme_v1')` (`'light' | 'dark' | 'reading'`) or `prefers-color-scheme` before first paint, and `#theme-toggle-btn` cycles `light -> dark -> reading -> light` with circular View Transitions.

## 2. Color Tokens (`public/assets/css/styles.css`)

| Token | Light Mode | Dark Mode | Reading Mode | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `--bg-page` | `#faf8f5` | `#0f1722` | `#000000` | Page canvas |
| `--bg-surface` | `#ffffff` | `#172233` | `#0a0a0a` | Cards, header, modals, footer |
| `--bg-surface-alt` | `#f2eee7` | `#1f2d42` | `#121212` | Alternating sections, inputs |
| `--text-primary` | `#182230` | `#eef2f6` | `#e8e3d9` | Headings & primary copy |
| `--text-secondary` | `#4a5568` | `#b8c4d4` | `#b8b2a6` | Excerpts & secondary labels |
| `--brand-primary` | `#1d5b79` | `#59b4d8` | `#7ab8d0` | Primary buttons, links, active nav |
| `--brand-accent` | `#a66c1e` | `#e5b25d` | `#d9a75a` | Verse of the Day, Bible reference chips |

## 3. Typography, Icons & Persian Dual-Date Formatting
- **Primary Typeface:** **Vazirmatn** (100% locally self-hosted via `public/assets/fonts/Vazirmatn-Variable.woff2` under SIL OFL 1.1 with `font-display: swap` and `<link rel="preload">` — zero external Google Fonts API requests).
- **Inline SVG Icon System (`scripts/build/icons.mjs`):** Zero UI emojis — uses custom Lucide-inspired 1.9px-stroke inline SVGs across navigation, search, theme toggle, categories, video play overlays, Bible chips, and modals, plus flat monochrome [Devicon](https://devicon.dev/) SVGs (`DEVICON_PATHS`, `128×128`, `currentColor` at `20px`, plus `lang-curl`) for the 14 programming language tabs.
- **Dual Date Format:** Every date displays Persian weekday + Jalali date alongside the original Gregorian ISO date (e.g., `جمعه - ۲۷ آذر ۱۴۰۵` + `<bdi dir="ltr">2026-12-18</bdi>`).
- **Persian Digits & Bidi Isolation:** All UI counts and page numbers use `toPersianDigits()`; Latin codes (`NMV`, `PCB`, `TPV`), URLs, and English names are wrapped in `<bdi dir="ltr">` with `white-space: nowrap` where needed.

## 4. Reusable Component Inventory
`Header` (`max-width: min(1400px, 100%)`, desktop nav `>= 1280px`, inline search `>= 1500px`), `MobileDrawer` (with `.mobile-search-form` + live autocomplete), `Footer` (4-part copyright + `پورتال توسعه‌دهندگان` / `API` / `MCP` / `مستندات` + compact `DE` / `EN` / `FA` language switcher), `HeroSection` (with KPI stats strip & gradient headline), `ReadingProgressBar`, `BackToTopButton`, `DailyHighlightCard`, `BibleVerseCard`, `ContentCard` (Devotional, Post, Video/Short), `CategoryCard`, `LiveSearchDropdown` (instant shopping-style autocomplete anchored inward), `DateRangePicker` (`.drp-nav-selects .custom-select*` Jalali month/year dropdowns), `DeveloperPortal` (`.dev-breadcrumbs`, `.dev-portal-tabs`, `.docs-layout`, sticky `.docs-sidebar`, live `#docs-search-input` with `font-family: inherit`, full-width `grid-template-columns: 1fr` cards, compact icon-only `.code-tabs` / `.code-tab`, `.code-block-wrap`, `.code-block-wrap--with-target`, floating `position: absolute` `.code-copy-btn` (`کپی`), `.code-panel-meta .badge`), `Breadcrumb`, `TranslationSelector` (`NMV`, `PCB`, `TPV`), `BibleRefChip`, `YouTubeTwoClickWall`, `ModalDialog` (Video, Devotional, Post, Bible with `dvh` mobile-safe scroll & thin custom scrollbars), `CookieBanner`, `GlassmorphicCookieToast`, `Pagination`, `EmptyState`, `ApiExplorerConsole`.

## 5. Responsive CSS Rules (Desktop / Tablet / Mobile)
- **Desktop (`>= 1280px`):** Full horizontal nav (`>= 1280px`; inline header search `>= 1500px`), 2-column `.card-actions` / `.verse-actions` (`white-space: nowrap; font-size: 0.78rem`), `.share-actions-row` single-row (`Copy` + `Share` + 7 social/QR icons), and `.cookie-toast` `max-width: min(560px, calc(100vw - 3rem))`.
- **Landscape Tablet (`<= 1279px`):** Hamburger drawer active; `.cookie-toast` uses compact padding (`0.68rem 0.95rem`), `font-size: 0.8rem`, and `env(safe-area-inset-bottom)` offset.
- **Portrait Tablet (`<= 960px`):** `.hero-actions`, `.source-actions`, `.card-actions`, and `.verse-actions` stack 1-column with full-width buttons (`min-height: 44px`); `.filter-bar` uses a 2-column grid (`.search-input-wrap` full-width); `.share-actions-row` stays single-row on iPad mini (`641px–960px`); `.cookie-toast` caps at `max-width: min(520px, calc(100vw - 2rem))`.
- **Mobile (`<= 640px`):** `.filter-bar` stacks 1-column; `.share-actions-row` sets `display: contents` on direct `.share-shortlink-box` and `.share-buttons` children with `justify-content: space-between` so icon-only `Copy` & `Share` (`.share-btn-label { display: none; }`, `min-height: 0`) + 7 social/QR buttons form one equal-spaced row of circles (`clamp(1.72rem, 7.4vw, 2.3rem)`); `.share-short-url` scales via `clamp(0.66rem, 2.85vw, 0.88rem)`; `.pagination` uses `gap: 0.28rem` and `.page-link` compacts to `min-width: 32px; height: 34px; padding-inline: 0.5rem; font-size: 0.8rem` so prev, page numbers, and next buttons stay on one row; `.cookie-toast` spans full width (`0.73rem` text).
- **Cascade & Typography Rules:**
  - Always place `@media (max-width: 640px)` share overrides *after* base `.share-*` rules so base styles never override mobile rules.
  - Always set `font-family: inherit` on interactive `<button>` classes (`.page-link`, `.btn`) so they match `<a>` typography (`Vazirmatn`).
- **Desktop-Only Tooltips, Bible Filter Parity & CLS Stability:**
  - Desktop-only `[data-tooltip]` CSS tooltips (`@media (hover: hover) and (pointer: fine)`, hidden on `<= 1024px`), centered (`left: 50%; transform: translateX(-50%)`) on all trigger elements with bottom placement for header/close/copy buttons and dynamic `حالت تاریک` / `حالت مطالعه` / `حالت روشن` on `#theme-toggle-btn`.
  - Unified UI Animations & Lordicon-Style Icon-Only Button Feedback: `--ui-anim-duration: 340ms`, `--ui-anim-fast: 240ms`, `--ui-anim-ease: cubic-bezier(0.22, 1, 0.36, 1)`, and `--ui-anim-spring: cubic-bezier(0.34, 1.56, 0.64, 1)` across modals, drawer, bottom-to-top `#cookie-banner`, exact-height `toggleCollapsePanel`, `.btn-icon-reset`, auto-closing `closeOtherOverlays`, and elevated `.prose-card`/`.card` stacking for open dropdowns. Button boxes stay stationary while `<svg>` icons animate (`lordiconPop`, `lordiconWiggle`, `lordiconSearch`, `lordiconLaunch`, `lordiconDrop`, `lordiconSpinPop`) on Desktop hover and Tablet/Mobile tap (`.is-pressed` with `440ms` timeout in `initButtonPressEffects()`).
  - Developer Modal & Footer Links: Footer portal links (`پورتال توسعه‌دهندگان`, `اتصال به MCP`, `مستندات API و MCP`) and `[data-open-dev-modal]` (`توسعه‌دهندگان و هوش مصنوعی` with `#site-modal-subtitle` + 3 full-width `grid-template-columns: 1fr` cards).
  - Shared Filter Kit & Bible Book Pages (`/search/`, `/bible/<usfm>/`, `/devotionals/`, `/videos/`, `/posts/`): `public/assets/js/filterKit.js` (`window.JoyceMeyerFilterKit.createDateRangePicker` & `createBookPicker`) powers the reusable Jalali Date Range Picker and Bible Book/Chapter Picker with dynamic scoped Jalali year ranges and `.has-content` calendar dots per active filter selection. `/bible/<usfm>/` shares `/search/` filter bar parity, scoped live search (`data-book-usfm`), `data-search` parity (normalized title, description, playlist title, `body_markdown` snippet, `ai_summary`, Bible refs via `normalizeLivePersian()` multi-term matching), optically centered `.book-chapter-badge` & `.book-group-count` digits, two-column `.book-popover` with chapter tile grid (`.book-chapter-btn[hidden] { display: none; }`), compare mode, mobile modal popovers with inner scrolling, and icon-only `.btn-icon-reset` buttons.
  - Developer Portal (`/api/`, `/mcp/`, `/docs/`): `plugZap` (API), `mcp` (MCP), `library` (Docs), `braces` & per-option dropdown icons (`bible` for `daily`/`daily.json`), `310px` `.docs-sidebar` with circular `.docs-toc-icon` badges + 2-line title/subtitle, `#docs-search-status .badge`, responsive codeblock inner scroll (`.api-output-pre`), smooth in-page `#hash` scrolling + `#reading-progress` sync.
  - CLS stability: `html { scrollbar-gutter: stable; }`, matching `line-height: 1.4; min-height: 44px` on `.filter-bar select` and `.custom-select-trigger`, and reserved `min-height` on `#search-summary` (`1.5rem`) and `#search-results` (`520px`).
  - Keep `.share-bar > .share-buttons` (Official Channels) horizontal on all viewports (`display: contents` is scoped strictly to `.share-actions-row > ...`).
  - Keep `-webkit-tap-highlight-color: transparent` on `a, button, summary, [role="button"]` (preserving `:focus-visible` outlines) and deduplicate `.source-actions` buttons when `devotional_url` and `external_url` match.
