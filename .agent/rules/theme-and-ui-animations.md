---
trigger: always_on
---

# Theme Modes & UI Animation Standards

1. **Three-Mode Theme System (`light` | `dark` | `reading`):**
   - `public/assets/css/styles.css` defines central CSS custom properties on `:root` (`light`), `[data-theme='dark']` (`dark`), and `[data-theme='reading']` (`reading`).
   - `[data-theme='reading']` **must** keep `--bg-page: #000000` (pure black), calm near-black surfaces (`#0a0a0a` / `#121212` / `#0d0d0d`), warm off-white reading text (`#e8e3d9`), and avoid bright surfaces or distracting hero gradients.
   - New UI components **must** use central CSS variables (`--bg-*`, `--text-*`, `--border-*`, `--brand-*`) instead of hardcoded colors so all three themes stay consistent.
   - `public/assets/js/theme-init.js` must validate `jmfa_theme_v1` against `'light' | 'dark' | 'reading'` before first paint to prevent FOUC and CLS.
   - `#theme-toggle-btn` cycles `light -> dark -> reading -> light` using the View Transitions API circular wave animation (`document.startViewTransition` + `::view-transition-new(root)` `clipPath`).

2. **Unified UI Animations, Stacking Context & Overlay Rules:**
   - Central timing tokens in `:root`: `--ui-anim-duration: 340ms`, `--ui-anim-fast: 240ms`, `--ui-anim-ease: cubic-bezier(0.22, 1, 0.36, 1)`, `--ui-anim-spring: cubic-bezier(0.34, 1.56, 0.64, 1)`.
   - Modals, popovers, dropdowns, `.btn-icon-reset`, mobile drawer, and `#cookie-banner` must use `openAnimated` / `closeAnimated` (`window.JoyceMeyerUI`) with matching `240ms`/`340ms` durations so close transitions finish before `[hidden]` is applied. Never apply `opacity: 0` hide rules to bare `[data-section-reset]` / `[data-bible-reset]` buttons inside empty states.
   - `#cookie-banner` animates bottom-to-top on open and top-to-bottom on close; `#section-filter-panel` uses exact `scrollHeight` transitions (`toggleCollapsePanel`) and switches to `overflow: visible` once open.
   - `closeOtherOverlays(el)` inside `openAnimated` automatically closes sibling open dropdowns/popovers (`.custom-select-menu`, `.live-search-dropdown`, `.drp-popover`, `.book-popover`, `.verse-popover`) while preserving ancestor popovers (`other.contains(openingEl)`).
   - Keep `.filter-bar` and `.section-filter-collapse` at `z-index: 40` (`.section-filter-top` `45`, open dropdown containers `55–60`) so cards below never paint over open dropdowns.
   - Cross-device button press feedback (`initButtonPressEffects` with `.is-pressed`) must never add `overflow: hidden` to `.btn` / `.icon-btn` so desktop `[data-tooltip]` labels remain unclipped.
   - All transitions, View Transitions, and press animations must respect `@media (prefers-reduced-motion: reduce)`.
