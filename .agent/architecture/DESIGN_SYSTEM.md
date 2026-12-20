# Persian RTL Design System (`DESIGN_SYSTEM.md`)

> **UI Language:** Persian / Farsi (`lang="fa" dir="rtl"`)  
> **Code & Documentation Language:** English

## 1. Design Principles
- **Calm Editorial Clarity:** Warm, trustworthy tones suitable for daily Christian devotionals and Scripture reading.
- **Native RTL First:** All spacing, alignment, borders, and positioning use CSS Logical Properties (`margin-inline-start`, `padding-inline-end`, `inset-inline`, `border-inline-start`, `text-align: start`) — never hardcoded `left`/`right`.
- **WCAG 2.1 AA Accessibility:** Minimum 4.5:1 text contrast in both Light and Dark Mode, visible `:focus-visible` rings, skip-to-content link, semantic landmarks, and keyboard-navigable menus and modals.
- **Zero-FOUC Theme Switching:** An inline `<head>` script resolves `localStorage('jmfa_theme_v1')` or `prefers-color-scheme` before first paint.

## 2. Color Tokens (`public/assets/css/styles.css`)

| Token | Light Mode | Dark Mode | Usage |
| :--- | :--- | :--- | :--- |
| `--bg-page` | `#faf8f5` | `#0f1722` | Page canvas |
| `--bg-surface` | `#ffffff` | `#172233` | Cards, header, modals, footer |
| `--bg-surface-alt` | `#f2eee7` | `#1f2d42` | Alternating sections, inputs |
| `--text-primary` | `#182230` | `#eef2f6` | Headings & primary copy |
| `--text-secondary` | `#4a5568` | `#b8c4d4` | Excerpts & secondary labels |
| `--brand-primary` | `#1d5b79` | `#59b4d8` | Primary buttons, links, active nav |
| `--brand-accent` | `#a66c1e` | `#e5b25d` | Verse of the Day, Bible reference chips |

## 3. Typography, Icons & Persian Dual-Date Formatting
- **Primary Typeface:** **Vazirmatn** (100% locally self-hosted via `public/assets/fonts/Vazirmatn-Variable.woff2` under SIL OFL 1.1 with `font-display: swap` and `<link rel="preload">` — zero external Google Fonts API requests).
- **Inline SVG Icon System (`scripts/build/icons.mjs`):** Zero UI emojis — uses custom Lucide-inspired 1.9px-stroke inline SVGs across navigation, search, theme toggle, categories, video play overlays, Bible chips, and modals.
- **Dual Date Format:** Every date displays Persian weekday + Jalali date alongside the original Gregorian ISO date (e.g., `جمعه - ۲۷ آذر ۱۴۰۵` + `<bdi dir="ltr">2026-12-18</bdi>`).
- **Persian Digits & Bidi Isolation:** All UI counts and page numbers use `toPersianDigits()`; Latin codes (`NMV`, `PCB`, `TPV`), URLs, and English names are wrapped in `<bdi dir="ltr">` with `white-space: nowrap` where needed.

## 4. Reusable Component Inventory
`Header` (`max-width: min(1400px, 100%)`, desktop nav `>= 1280px`, inline search `>= 1500px`), `MobileDrawer` (with `.mobile-search-form` + live autocomplete), `Footer` (4-part copyright + `API v1.0` badge + compact `DE` / `EN` / `FA` language switcher), `HeroSection` (with KPI stats strip & gradient headline), `ReadingProgressBar`, `BackToTopButton`, `DailyHighlightCard`, `BibleVerseCard`, `ContentCard` (Devotional, Post, Video/Short), `CategoryCard`, `LiveSearchDropdown` (instant shopping-style autocomplete anchored inward), `Breadcrumb`, `TranslationSelector` (`NMV`, `PCB`, `TPV`), `BibleRefChip`, `YouTubeTwoClickWall`, `ModalDialog` (Video, Devotional, Post, Bible with `dvh` mobile-safe scroll & thin custom scrollbars), `CookieBanner`, `GlassmorphicCookieToast`, `Pagination`, `EmptyState`, `ApiExplorerConsole`.
