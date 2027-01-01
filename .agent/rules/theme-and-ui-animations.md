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

2. **Smooth UI Open/Close & Reduced Motion:**
   - Modals, popovers, dropdowns, filter panels, mobile drawer, and `#cookie-banner` must use `openAnimated` / `closeAnimated` (`window.JoyceMeyerUI`) so close transitions finish before `[hidden]` is applied.
   - `#cookie-banner` animates bottom-to-top on open and top-to-bottom on close.
   - All transitions and View Transitions must respect `@media (prefers-reduced-motion: reduce)`.
