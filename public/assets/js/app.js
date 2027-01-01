/**
 * Client-side controller for Joyce Meyer Farsi Website.
 * Handles:
 * - Light/Dark theme persistence (respecting functional cookie consent)
 * - GDPR-oriented Persian Cookie Consent Manager (adapted from amirargani.github.io)
 * - Two-Click YouTube privacy wall (youtube-nocookie.com only after consent)
 * - Unified Accessible Modal System (Video, Devotional, Post, Bible)
 * - Bible Translation Selector persistence (NMV default)
 * - Midnight Daily Highlight & Daily Bible Verse switcher
 * - Mobile RTL Navigation Drawer
 */

(function () {
  const CONSENT_KEY = 'jmfa_cookie_consent_v1';
  const THEME_KEY = 'jmfa_theme_v1';
  const BIBLE_PREF_KEY = 'jmfa_bible_translation_v1';
  const BASE_PATH = document.documentElement.dataset.basePath || '';
  const SITE_TIMEZONE = document.documentElement.dataset.timezone || 'Asia/Tehran';

  const DEFAULT_CONSENT = {
    necessary: true,
    functional: false,
    analytics: false,
    external_media: false,
    updatedAt: null,
  };

  let bibleTranslationsCache = null;
  let lastFocusedElement = null;

  /* --------------------------------------------------------------------------
     Utilities & Centralized UI Animations
     -------------------------------------------------------------------------- */

  const uiAnimState = new WeakMap();

  function prefersReducedMotion() {
    return (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  const OVERLAY_ITEM_SELECTOR =
    '.custom-select-menu, .live-search-dropdown, .drp-popover, .book-popover, .verse-popover';
  const OVERLAY_OPEN_SELECTOR =
    '.custom-select-menu.is-open, .live-search-dropdown.is-open, .drp-popover.is-open, .book-popover.is-open, .verse-popover.is-open';

  function closeOtherOverlays(openingEl) {
    if (!openingEl || !openingEl.matches?.(OVERLAY_ITEM_SELECTOR)) return;
    document.querySelectorAll(OVERLAY_OPEN_SELECTOR).forEach((other) => {
      if (other === openingEl || other.contains(openingEl) || openingEl.contains(other)) return;
      closeAnimated(other, { duration: 240 });
      other.closest('.custom-select.is-open')?.classList.remove('is-open');
      other.parentElement?.querySelectorAll('[aria-expanded="true"]').forEach((t) => {
        t.setAttribute('aria-expanded', 'false');
      });
      if (other.id) {
        document.querySelectorAll(`[aria-controls="${other.id}"][aria-expanded="true"]`).forEach((t) => {
          t.setAttribute('aria-expanded', 'false');
        });
      }
    });
  }

  function openAnimated(el) {
    if (!el) return;
    closeOtherOverlays(el);
    const prev = uiAnimState.get(el);
    if (prev) {
      if (prev.timer) clearTimeout(prev.timer);
      if (prev.onEnd) el.removeEventListener('transitionend', prev.onEnd);
      uiAnimState.delete(el);
    }
    const wasHidden = el.hidden;
    el.hidden = false;
    if (prefersReducedMotion()) {
      el.classList.add('is-open');
      return;
    }
    if (wasHidden || !el.classList.contains('is-open')) {
      el.classList.remove('is-open');
      void el.offsetWidth;
      requestAnimationFrame(() => {
        el.classList.add('is-open');
      });
    }
  }

  function closeAnimated(el, { duration = 340, onClosed } = {}) {
    if (!el) return;
    const prev = uiAnimState.get(el);
    if (prev) {
      if (prev.timer) clearTimeout(prev.timer);
      if (prev.onEnd) el.removeEventListener('transitionend', prev.onEnd);
      uiAnimState.delete(el);
    }
    if (el.hidden) {
      el.classList.remove('is-open');
      if (onClosed) onClosed();
      return;
    }
    if (prefersReducedMotion()) {
      el.classList.remove('is-open');
      el.hidden = true;
      if (onClosed) onClosed();
      return;
    }
    el.classList.remove('is-open');
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      el.removeEventListener('transitionend', onEnd);
      clearTimeout(timer);
      uiAnimState.delete(el);
      if (!el.classList.contains('is-open')) {
        el.hidden = true;
        if (onClosed) onClosed();
      }
    };
    const onEnd = (e) => {
      if (e.target === el) finish();
    };
    const timer = setTimeout(finish, duration + 40);
    uiAnimState.set(el, { timer, onEnd });
    el.addEventListener('transitionend', onEnd);
  }

  window.JoyceMeyerUI = { openAnimated, closeAnimated };

  /** Safely parses a JSON string and returns fallback on error or empty input. */
  function safeJsonParse(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function safeStorageGet(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  function safeStorageRemove(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  function sanitizeUrl(url) {
    const raw = String(url || '').trim();
    if (!raw) return '#';
    if ((raw.startsWith('/') && !raw.startsWith('//')) || raw.startsWith('./') || raw.startsWith('../') || raw.startsWith('?') || raw.startsWith('#')) {
      return raw;
    }
    try {
      const parsed = new URL(raw, window.location.origin);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return raw;
    } catch {}
    return '#';
  }

  /** Escapes HTML special characters to prevent XSS in dynamic client-rendered markup. */
  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Spawns a glassmorphic toast notification inspired by amirargani.github.io.
   * @param {string} message
   * @param {'success' | 'reject'} [type]
   */
  function showToast(message, type = 'success', icon = 'cookie') {
    const existing = document.getElementById('cookie-toast');
    if (existing) existing.remove();

    const TOAST_ICONS = {
      cookie: '<svg class="cookie-toast-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-7.07 17.07A10 10 0 0 0 19 19a10 10 0 0 0 3-7c0-2-1-3-2-4a3 3 0 0 1-3.5-3.5C16 3.5 15 2 12 2zm-4.5 11a1.5 1.5 0 1 1 1.5-1.5A1.5 1.5 0 0 1 7.5 13zm2-5a1.2 1.2 0 1 1 1.2-1.2A1.2 1.2 0 0 1 9.5 8zm3.5 8.5a1.8 1.8 0 1 1 1.8-1.8 1.8 1.8 0 0 1-1.8 1.8zm0-5.5a1.5 1.5 0 1 1 1.5-1.5 1.5 1.5 0 0 1-1.5 1.5zm3.5 3a1.2 1.2 0 1 1 1.2-1.2 1.2 1.2 0 0 1-1.2 1.2z"/></svg>',
      copy: '<svg class="cookie-toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
      error: '<svg class="cookie-toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
    };

    const toast = document.createElement('div');
    toast.id = 'cookie-toast';
    toast.className = `cookie-toast ${type}`;
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.innerHTML = `
      <div class="cookie-toast-content">
        ${TOAST_ICONS[icon] || TOAST_ICONS.cookie}
        <span class="cookie-toast-text">${escapeHtml(message)}</span>
      </div>
      <button type="button" class="cookie-toast-close" aria-label="بستن اعلان">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
    `;

    document.body.appendChild(toast);

    const dismiss = () => {
      toast.classList.remove('show');
      window.setTimeout(() => toast.remove(), 350);
    };

    toast.querySelector('.cookie-toast-close')?.addEventListener('click', dismiss);
    window.requestAnimationFrame(() => toast.classList.add('show'));
    window.setTimeout(dismiss, 4200);
  }
  window.showSiteToast = showToast;

  /* --------------------------------------------------------------------------
     Cookie Consent Manager
     -------------------------------------------------------------------------- */

  /** Reads the saved cookie consent object from localStorage, or null if not yet set. */
  function getConsent() {
    const stored = safeJsonParse(safeStorageGet(CONSENT_KEY), null);
    if (!stored) return null;
    return { ...DEFAULT_CONSENT, ...stored, necessary: true };
  }

  /** Persists user cookie consent, enforces preference revocation, broadcasts change event, and shows toast. */
  function saveConsent(partial, toastMessage, toastType = 'success') {
    const next = {
      ...DEFAULT_CONSENT,
      ...partial,
      necessary: true,
      updatedAt: new Date().toISOString(),
    };
    safeStorageSet(CONSENT_KEY, JSON.stringify(next));

    // Respect functional preference revocation
    if (!next.functional) {
      safeStorageRemove(THEME_KEY);
      safeStorageRemove(BIBLE_PREF_KEY);
    }

    const banner = document.getElementById('cookie-banner');
    if (banner) closeAnimated(banner, { duration: 340 });

    syncConsentCheckboxes(next);
    window.dispatchEvent(new CustomEvent('cookieConsentChanged', { detail: next }));
    if (toastMessage) showToast(toastMessage, toastType);
  }

  /** Synchronizes all cookie toggle switches across the banner and /cookies/ page with saved state. */
  function syncConsentCheckboxes(consent) {
    const state = consent || DEFAULT_CONSENT;
    document.querySelectorAll('[data-consent-toggle]').forEach((input) => {
      const key = input.dataset.consentToggle;
      if (input.disabled) {
        input.checked = false;
      } else if (key && key in state) {
        input.checked = Boolean(state[key]);
      }
    });
  }

  /** Initializes cookie banner visibility and attaches accept, reject, save, and reopen handlers. */
  function initCookieConsent() {
    const banner = document.getElementById('cookie-banner');
    const panel = document.getElementById('cookie-options-panel');
    const existing = getConsent();

    syncConsentCheckboxes(existing || DEFAULT_CONSENT);
    if (banner && !existing) {
      openAnimated(banner);
    }

    document.querySelectorAll('[data-cookie-action="accept-all"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const analyticsEnabled = Boolean(
          document.querySelector('[data-consent-toggle="analytics"]:not(:disabled)')
        );
        saveConsent(
          { functional: true, analytics: analyticsEnabled, external_media: true },
          'همه کوکی‌های فعال با موفقیت پذیرفته شدند.',
          'success'
        );
      });
    });

    document.querySelectorAll('[data-cookie-action="reject-optional"]').forEach((btn) => {
      btn.addEventListener('click', () =>
        saveConsent(
          { functional: false, analytics: false, external_media: false },
          'تنها کوکی‌های ضروری فعال باقی ماندند.',
          'reject'
        )
      );
    });

    document.querySelectorAll('[data-cookie-action="save-custom"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const scope = btn.closest('#cookie-banner, #cookie-page-form') || document;
        const functional = Boolean(
          scope.querySelector('[data-consent-toggle="functional"]')?.checked
        );
        const analytics = Boolean(
          scope.querySelector('[data-consent-toggle="analytics"]')?.checked
        );
        const external_media = Boolean(
          scope.querySelector('[data-consent-toggle="external_media"]')?.checked
        );
        const allOff = !functional && !analytics && !external_media;
        saveConsent(
          { functional, analytics, external_media },
          'تنظیمات حریم خصوصی شما با موفقیت ذخیره شد.',
          allOff ? 'reject' : 'success'
        );
      });
    });

    document.querySelectorAll('[data-cookie-action="open-settings"]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        if (banner) {
          e.preventDefault();
          syncConsentCheckboxes(getConsent() || DEFAULT_CONSENT);
          openAnimated(banner);
          banner.focus?.();
        }
      });
    });
  }

  /* --------------------------------------------------------------------------
     Light, Dark & Reading Theme Switcher
     -------------------------------------------------------------------------- */

  const THEME_ORDER = ['light', 'dark', 'reading'];
  const SUN_SVG =
    '<svg class="ui-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4m11.4-11.4 1.4-1.4"/></svg>';
  const MOON_SVG =
    '<svg class="ui-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  const BOOK_SVG =
    '<svg class="ui-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>';

  const THEME_NEXT_META = {
    light: { label: 'تغییر به حالت تاریک', tooltip: 'حالت تاریک', icon: MOON_SVG },
    dark: { label: 'تغییر به حالت مطالعه', tooltip: 'حالت مطالعه', icon: BOOK_SVG },
    reading: { label: 'تغییر به حالت روشن', tooltip: 'حالت روشن', icon: SUN_SVG },
  };

  /** Applies light, dark, or reading theme to the document root and optionally persists it under functional consent. */
  function applyTheme(theme, persist = true) {
    const resolved = THEME_ORDER.includes(theme) ? theme : 'light';
    document.documentElement.dataset.theme = resolved;
    const toggleBtn = document.getElementById('theme-toggle-btn');
    if (toggleBtn) {
      const meta = THEME_NEXT_META[resolved];
      toggleBtn.setAttribute('aria-label', meta.label);
      toggleBtn.setAttribute('data-tooltip', meta.tooltip);
      toggleBtn.innerHTML = meta.icon;
    }
    const consent = getConsent();
    if (persist && (!consent || consent.functional)) {
      safeStorageSet(THEME_KEY, resolved);
    }
  }

  /** Initializes the header Light/Dark/Reading mode toggle button. */
  function initThemeToggle() {
    const current = document.documentElement.dataset.theme || 'light';
    applyTheme(current, false);
    const btn = document.getElementById('theme-toggle-btn');
    if (!btn) return;
    btn.addEventListener('click', (event) => {
      const active = document.documentElement.dataset.theme || 'light';
      const idx = THEME_ORDER.indexOf(active);
      const next = THEME_ORDER[(idx === -1 ? 0 : idx + 1) % THEME_ORDER.length];
      if (!document.startViewTransition || prefersReducedMotion()) {
        applyTheme(next, true);
        return;
      }
      const rect = btn.getBoundingClientRect();
      const x = event.clientX || rect.left + rect.width / 2;
      const y = event.clientY || rect.top + rect.height / 2;
      const endRadius =
        Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) + 80;
      const transition = document.startViewTransition(() => {
        applyTheme(next, true);
      });
      transition.ready.then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 500,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
            fill: 'forwards',
          }
        );
      });
    });
  }

  /* --------------------------------------------------------------------------
     Mobile RTL Drawer
     -------------------------------------------------------------------------- */

  /** Initializes the responsive RTL mobile navigation drawer with Escape and backdrop closing. */
  function initMobileDrawer() {
    const openBtn = document.getElementById('mobile-menu-open');
    const closeBtn = document.getElementById('mobile-menu-close');
    const drawer = document.getElementById('mobile-drawer');
    const backdrop = document.getElementById('mobile-drawer-backdrop');
    if (!openBtn || !drawer || !backdrop) return;

    const setOpen = (isOpen) => {
      drawer.classList.toggle('is-open', isOpen);
      backdrop.classList.toggle('is-open', isOpen);
      drawer.setAttribute('aria-hidden', String(!isOpen));
      openBtn.setAttribute('aria-expanded', String(isOpen));
      document.body.classList.toggle('modal-open', isOpen);
      if (isOpen) {
        closeBtn?.focus();
      } else {
        openBtn.focus();
      }
    };

    openBtn.addEventListener('click', () => setOpen(true));
    closeBtn?.addEventListener('click', () => setOpen(false));
    backdrop.addEventListener('click', () => setOpen(false));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
        setOpen(false);
      }
    });
  }

  /* --------------------------------------------------------------------------
     Two-Click YouTube Embeds (youtube-nocookie.com)
     -------------------------------------------------------------------------- */

  /** Mounts the official privacy-enhanced YouTube player iframe (youtube-nocookie.com). */
  function mountYouTubeIframe(container, videoId, title) {
    const safeId = String(videoId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeId) return;
    container.innerHTML = `<iframe
      src="https://www.youtube-nocookie.com/embed/${safeId}?autoplay=1&rel=0"
      title="${escapeHtml(title || 'YouTube Video')}"
      loading="lazy"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowfullscreen
      referrerpolicy="strict-origin-when-cross-origin"
    ></iframe>`;
  }

  const BTN_ICON_VIDEO =
    '<svg class="ui-icon ui-icon-video" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="3"/><polygon points="10,9 15.5,12 10,15" fill="currentColor" stroke="none"/></svg>';
  const BTN_ICON_EXTERNAL =
    '<svg class="ui-icon ui-icon-external" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3h7v7"/><path d="M10 14 21 3"/><path d="M19 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"/></svg>';
  const BTN_ICON_BOOK =
    '<svg class="ui-icon ui-icon-book" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>';
  const BTN_ICON_CHECK =
    '<svg class="ui-icon ui-icon-check" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
  const BTN_ICON_DOWNLOAD =
    '<svg class="ui-icon ui-icon-download" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
  const BTN_ICON_COPY =
    '<svg class="ui-icon ui-icon-copy" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';

  /** Renders the two-click privacy consent placeholder or mounts YouTube directly if already consented. */
  function renderYouTubeConsentWall(container, videoId, title) {
    const consent = getConsent();
    if (consent && consent.external_media) {
      mountYouTubeIframe(container, videoId, title);
      return;
    }

    container.innerHTML = `
      <div class="yt-consent-wall">
        <span class="badge">محافظت از حریم خصوصی (یوتیوب)</span>
        <p style="margin:0;color:var(--text-secondary);font-size:0.9rem;">
          برای حفاظت از حریم خصوصی شما، پخش‌کننده رسمی یوتیوب تنها پس از تأیید شما بارگذاری می‌شود.
        </p>
        <div style="display:flex;flex-wrap:wrap;gap:0.55rem;justify-content:center;">
          <button type="button" class="btn btn-primary btn-sm" data-yt-once>${BTN_ICON_VIDEO} نمایش این ویدیو</button>
          <button type="button" class="btn btn-secondary btn-sm" data-yt-always>${BTN_ICON_CHECK} پذیرش همیشگی ویدیوها</button>
        </div>
      </div>
    `;

    container.querySelector('[data-yt-once]')?.addEventListener('click', () => {
      mountYouTubeIframe(container, videoId, title);
    });

    container.querySelector('[data-yt-always]')?.addEventListener('click', () => {
      const current = getConsent() || DEFAULT_CONSENT;
      saveConsent(
        { ...current, external_media: true },
        'نمایش ویدیوهای یوتیوب فعال شد.'
      );
      mountYouTubeIframe(container, videoId, title);
    });
  }

  /** Initializes all YouTube embed placeholders and listens for live cookieConsentChanged updates. */
  function initYouTubePlaceholders() {
    document.querySelectorAll('[data-yt-embed]').forEach((box) => {
      const videoId = box.dataset.ytEmbed;
      const title = box.dataset.ytTitle || '';
      renderYouTubeConsentWall(box, videoId, title);
    });

    window.addEventListener('cookieConsentChanged', (e) => {
      if (e.detail && e.detail.external_media) {
        document.querySelectorAll('[data-yt-embed]').forEach((box) => {
          if (!box.querySelector('iframe')) {
            mountYouTubeIframe(box, box.dataset.ytEmbed, box.dataset.ytTitle || '');
          }
        });
      }
    });
  }

  /* --------------------------------------------------------------------------
     Bible Translations & Selector Persistence
     -------------------------------------------------------------------------- */

  const DEFAULT_TRANSLATION_CODE = 'PCB';

  /** Fetches and caches supported Persian Bible translation metadata and license status JSON. */
  async function loadBibleTranslations() {
    if (bibleTranslationsCache) return bibleTranslationsCache;
    try {
      const res = await fetch(`${BASE_PATH}/data/bible-translations.json`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load bible-translations.json');
      bibleTranslationsCache = await res.json();
    } catch {
      bibleTranslationsCache = [
        {
          code: 'PCB',
          name_fa: 'کتاب مقدس، ترجمۀ معاصر',
          publisher: 'Biblica',
          youversion_version_id: '1619',
          status: 'under_review',
          allow_full_text_display: 0,
          required_copyright_text:
            'Biblica® Open Persian Contemporary Bible™, Copyright © 1995, 2005, 2018, 2022 by Biblica, Inc. Licensed under CC BY-SA 4.0.',
          copyright_text_fa:
            'کتاب مقدس، ترجمۀ معاصر رایگان Biblica® (PCB). © ۱۹۹۵، ۲۰۰۵، ۲۰۱۸، ۲۰۲۲ توسط Biblica, Inc. تحت بررسی نهایی مجوز؛ در حال حاضر با ارجاع و لینک مستقیم به Bible.com.',
        },
      ];
    }
    return bibleTranslationsCache;
  }

  /** Returns the user's preferred Bible translation code (defaults to PCB). */
  function getSelectedTranslationCode() {
    return safeStorageGet(BIBLE_PREF_KEY) || DEFAULT_TRANSLATION_CODE;
  }

  /** Saves the preferred Bible translation code, highlights active cards, and updates Bible.com links. */
  function setSelectedTranslationCode(code, { persist = true } = {}) {
    if (persist) {
      const consent = getConsent();
      if (!consent || consent.functional) {
        safeStorageSet(BIBLE_PREF_KEY, code);
      }
    }
    document.querySelectorAll('[data-translation-code]').forEach((card) => {
      const active = card.dataset.translationCode === code;
      card.classList.toggle('is-selected', active);
      card.setAttribute('aria-pressed', String(active));
    });
    updateDynamicBibleLinks(code);
    window.dispatchEvent(new CustomEvent('bibleTranslationChanged', { detail: { code } }));
  }

  const TRANSLATION_BOOK_NAMES = {
    NMV: {
      '1SA': '۱سموئیل',
      '2SA': '۲سموئیل',
      '1KI': '۱پادشاهان',
      '2KI': '۲پادشاهان',
      '1CH': '۱تواریخ',
      '2CH': '۲تواریخ',
      EZR: 'عِزرا',
      NEH: 'نِحِمیا',
      EST: 'اِستر',
      PSA: 'مزمور',
      ISA: 'اِشعیا',
      JER: 'اِرمیا',
      LAM: 'مراثی اِرمیا',
      EZK: 'حِزقیال',
      OBA: 'عوبَدیا',
      HAB: 'حَبَقوق',
      ZEP: 'صَفَنیا',
      HAG: 'حَجَّی',
      MAL: 'مَلاکی',
      MAT: 'مَتّی',
      MRK: 'مَرقُس',
      ACT: 'اعمال',
      '1CO': '۱قرنتیان',
      '2CO': '۲قرنتیان',
      EPH: 'اَفِسسیان',
      COL: 'کولُسیان',
      '1TH': '۱تسالونیکیان',
      '2TH': '۲تسالونیکیان',
      '1TI': '۱تیموتائوس',
      '2TI': '۲تیموتائوس',
      TIT: 'تیتوس',
      PHM: 'فیلیمون',
      '1PE': '۱پطرس',
      '2PE': '۲پطرس',
      '1JN': '۱یوحنا',
      '2JN': '۲یوحنا',
      '3JN': '۳یوحنا',
    },
    PCB: {
      EZR: 'عِزرا',
      SNG: 'غزل غزلها',
      LAM: 'مراثی',
      EZK: 'حِزِقیال',
      HAG: 'حَجَّی',
      MRK: 'مَرقُس',
      TIT: 'تیتوس',
    },
    TPV: {
      JOB: 'ایّوب',
      SNG: 'غزل غزلها',
      LAM: 'سوگنامه',
      MIC: 'میکا',
      ZEP: 'صَفَنیا',
      HAG: 'حَجّای',
      MAT: 'متّی',
      ACT: 'کارهای رسولان',
      '1TI': 'اول تیموتاؤس',
      '2TI': 'دوم تیموتاؤس',
      TIT: 'تیطُس',
      PHM: 'فِلیمُون',
      REV: 'مکاشفهٔ یوحنا',
    },
  };

  function formatRefDisplayForTranslation(refPath, defaultDisplay, code) {
    if (!defaultDisplay) return '';
    const usfm = String(refPath || '').split('.')[0].toUpperCase();
    const override = (TRANSLATION_BOOK_NAMES[code] || {})[usfm];
    if (!override) return defaultDisplay;
    const m = String(defaultDisplay).match(/^(.*?)(،\s*فصل\s+.*|\s+[\d۰-۹]+.*)$/);
    return m ? `${override}${m[2]}` : defaultDisplay;
  }

  /** Rewrites all dynamic Bible.com links and active translation labels on the page. */
  async function updateDynamicBibleLinks(code) {
    const overrides = TRANSLATION_BOOK_NAMES[code] || {};
    document.querySelectorAll('.book-tile[data-book-usfm]').forEach((tile) => {
      const usfm = tile.dataset.bookUsfm || '';
      const baseName = tile.dataset.defaultBookName || '';
      const nextName = overrides[usfm] || baseName;
      const labelEl = tile.querySelector('span:first-child');
      if (labelEl && nextName) labelEl.textContent = nextName;
      if (nextName) tile.dataset.bookName = nextName;
    });
    document.querySelectorAll('.book-popover-list [data-default-book-name]').forEach((btn) => {
      const usfm = btn.dataset.bookUsfm || btn.dataset.book || '';
      const baseName = btn.dataset.defaultBookName || '';
      const nextName = overrides[usfm] || baseName;
      if (nextName) {
        btn.textContent = nextName;
        if (btn.dataset.bookLabel !== undefined) btn.dataset.bookLabel = nextName;
      }
    });
    document.querySelectorAll('[data-open-bible-modal][data-ref-path]').forEach((btn) => {
      if (!btn.dataset.defaultRefDisplay && btn.dataset.refDisplay) {
        btn.dataset.defaultRefDisplay = btn.dataset.refDisplay;
      }
      const baseRef = btn.dataset.defaultRefDisplay || '';
      const refPath = btn.dataset.refPath || '';
      if (!baseRef || !refPath) return;
      const formatted = formatRefDisplayForTranslation(refPath, baseRef, code);
      btn.dataset.refDisplay = formatted;
      if (btn.classList.contains('bible-ref-chip')) {
        const svg = btn.querySelector('svg');
        btn.textContent = '';
        if (svg) btn.appendChild(svg);
        btn.append(` ${formatted}`);
      }
    });
    const verseCard = document.getElementById('daily-verse-card');
    if (verseCard && verseCard.dataset.date) {
      const modalBtn = verseCard.querySelector('[data-open-bible-modal]');
      const refEl = verseCard.querySelector('[data-verse-display]');
      if (modalBtn && refEl && modalBtn.dataset.refDisplay) {
        refEl.textContent = modalBtn.dataset.refDisplay;
      }
    }
    const bookFilterInput = document.getElementById('bible-book-filter') || document.querySelector('[data-bible-book-filter]');
    if (bookFilterInput) {
      const exJhn = overrides.JHN || 'یوحنا';
      const exPsa = overrides.PSA || 'مزامیر';
      const exRom = overrides.ROM || 'رومیان';
      const exPhp = overrides.PHP || 'فیلیپیان';
      bookFilterInput.placeholder = `جستجوی سریع نام کتاب (مثلاً: ${exJhn}، ${exPsa}، ${exRom}، ${exPhp})...`;
      if (bookFilterInput.value) {
        bookFilterInput.dispatchEvent(new Event('input', { bubbles: false }));
      }
    }

    const translations = await loadBibleTranslations();
    const chosen = translations.find((t) => t.code === code) || translations[0];
    if (!chosen) return;

    document.querySelectorAll('[data-bible-path]').forEach((link) => {
      const passage = link.dataset.biblePath;
      if (passage) {
        link.href = `https://www.bible.com/fa/bible/${chosen.youversion_version_id}/${passage}`;
      }
    });
    document.querySelectorAll('[data-active-translation-label]').forEach((el) => {
      el.textContent = `${chosen.name_fa} (${chosen.code})`;
    });
  }

  /** Initializes click handlers and persisted state for Bible translation selector cards. */
  function initTranslationSelectors() {
    const initial = getSelectedTranslationCode();
    setSelectedTranslationCode(initial, { persist: false });

    document.addEventListener('click', (e) => {
      const card = e.target.closest('[data-translation-code]');
      if (!card) return;
      setSelectedTranslationCode(card.dataset.translationCode);
    }, true);

    window.addEventListener('storage', (e) => {
      if (e.key === BIBLE_PREF_KEY) {
        setSelectedTranslationCode(e.newValue || DEFAULT_TRANSLATION_CODE, { persist: false });
      }
    });
  }

  /* --------------------------------------------------------------------------
     Unified Accessible Modal System (Video, Devotional, Post, Bible)
     -------------------------------------------------------------------------- */

  /** Initializes the unified accessible modal system (Video, Devotional, Post, and Bible modals). */
  function initModals() {
    const backdrop = document.getElementById('site-modal-backdrop');
    const titleEl = document.getElementById('site-modal-title');
    const subtitleEl = document.getElementById('site-modal-subtitle');
    const bodyEl = document.getElementById('site-modal-body');
    const footerEl = document.getElementById('site-modal-footer');
    const closeBtn = document.getElementById('site-modal-close');
    if (!backdrop || !titleEl || !bodyEl || !footerEl) return;

    /** Closes the active modal, unmounts iframes to stop video playback, and restores focus. */
    function closeModal(fromPopState = false) {
      if (backdrop.hidden || !backdrop.classList.contains('is-open')) return;
      bodyEl.querySelectorAll('iframe').forEach((f) => f.remove());
      document.body.classList.remove('modal-open');
      if (!fromPopState && window.history.state?.jmfaModal) {
        window.history.back();
      }
      if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
        lastFocusedElement.focus();
      }
      closeAnimated(backdrop, {
        duration: 220,
        onClosed: () => {
          bodyEl.innerHTML = '';
          footerEl.innerHTML = '';
        },
      });
    }

    /** Opens the accessible modal dialog, locks background scroll, and pushes browser history state. */
    function openModal({ title, subtitle, bodyHtml, footerHtml, onMount }) {
      lastFocusedElement = document.activeElement;
      titleEl.textContent = title || '';
      if (subtitleEl) {
        subtitleEl.textContent = subtitle || '';
        subtitleEl.hidden = !subtitle;
      }
      bodyEl.innerHTML = bodyHtml;
      footerEl.innerHTML = footerHtml || '';
      footerEl.hidden = !footerHtml;
      openAnimated(backdrop);
      document.body.classList.add('modal-open');
      if (!window.history.state?.jmfaModal) {
        window.history.pushState({ jmfaModal: true }, '');
      }
      if (typeof onMount === 'function') onMount(bodyEl);
      closeBtn?.focus();
    }

    closeBtn?.addEventListener('click', () => closeModal(false));
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal(false);
    });
    window.addEventListener('popstate', () => closeModal(true));

    function buildQrMatrix(text) {
      const bytes = Array.from(new TextEncoder().encode(text));
      const SPECS = [null, [16, 10, 1], [28, 16, 1], [44, 26, 1], [64, 18, 2], [86, 24, 2], [108, 16, 4]];
      let ver = 1;
      while (ver < SPECS.length && bytes.length + 2 > SPECS[ver][0]) ver += 1;
      if (ver >= SPECS.length) return null;
      const [totalData, ecLen, numBlocks] = SPECS[ver];
      const size = 17 + ver * 4;
      const bits = [];
      const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i -= 1) bits.push((val >> i) & 1); };
      pushBits(4, 4);
      pushBits(bytes.length, 8);
      bytes.forEach((b) => pushBits(b, 8));
      const maxBits = totalData * 8;
      for (let i = 0; i < 4 && bits.length < maxBits; i += 1) bits.push(0);
      while (bits.length % 8 !== 0) bits.push(0);
      const dataCW = [];
      for (let i = 0; i < bits.length; i += 8) {
        let v = 0;
        for (let j = 0; j < 8; j += 1) v = (v << 1) | bits[i + j];
        dataCW.push(v);
      }
      const pads = [0xec, 0x11];
      for (let i = 0; dataCW.length < totalData; i += 1) dataCW.push(pads[i % 2]);
      const EXP = new Uint8Array(512);
      const LOG = new Uint8Array(256);
      for (let x = 1, i = 0; i < 255; i += 1) {
        EXP[i] = x; LOG[x] = i;
        x <<= 1; if (x & 0x100) x ^= 0x11d;
      }
      for (let i = 255; i < 512; i += 1) EXP[i] = EXP[i - 255];
      const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);
      let gen = [1];
      for (let i = 0; i < ecLen; i += 1) {
        const next = new Array(gen.length + 1).fill(0);
        for (let j = 0; j < gen.length; j += 1) {
          next[j] ^= gen[j];
          next[j + 1] ^= gfMul(gen[j], EXP[i]);
        }
        gen = next;
      }
      const rsRem = (data) => {
        const res = data.concat(new Array(gen.length - 1).fill(0));
        for (let i = 0; i < data.length; i += 1) {
          const coef = res[i];
          if (coef !== 0) for (let j = 0; j < gen.length; j += 1) res[i + j] ^= gfMul(gen[j], coef);
        }
        return res.slice(data.length);
      };
      const blockSize = Math.floor(totalData / numBlocks);
      const blocks = [];
      const ecBlocks = [];
      for (let b = 0, off = 0; b < numBlocks; b += 1, off += blockSize) {
        const blk = dataCW.slice(off, off + blockSize);
        blocks.push(blk);
        ecBlocks.push(rsRem(blk));
      }
      const finalCW = [];
      for (let i = 0; i < blockSize; i += 1) for (let b = 0; b < numBlocks; b += 1) finalCW.push(blocks[b][i]);
      for (let i = 0; i < ecLen; i += 1) for (let b = 0; b < numBlocks; b += 1) finalCW.push(ecBlocks[b][i]);
      const mod = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
      const isFn = Array.from({ length: size }, () => new Uint8Array(size));
      const setFn = (r, c, v) => { if (r >= 0 && r < size && c >= 0 && c < size) { mod[r][c] = v; isFn[r][c] = 1; } };
      const finder = (r0, c0) => {
        for (let r = -1; r <= 7; r += 1) for (let c = -1; c <= 7; c += 1) {
          const on = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          setFn(r0 + r, c0 + c, on ? 1 : 0);
        }
      };
      finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
      for (let i = 8; i < size - 8; i += 1) { setFn(6, i, i % 2 === 0 ? 1 : 0); setFn(i, 6, i % 2 === 0 ? 1 : 0); }
      setFn(size - 8, 8, 1);
      if (ver >= 2) {
        const pos = size - 7;
        for (let r = -2; r <= 2; r += 1) for (let c = -2; c <= 2; c += 1) setFn(pos + r, pos + c, Math.max(Math.abs(r), Math.abs(c)) !== 1 ? 1 : 0);
      }
      for (let i = 0; i <= 8; i += 1) { if (!isFn[8][i]) isFn[8][i] = 1; if (!isFn[i][8]) isFn[i][8] = 1; }
      for (let i = 0; i < 8; i += 1) { isFn[8][size - 1 - i] = 1; if (i < 7) isFn[size - 1 - i][8] = 1; }
      const allBits = [];
      finalCW.forEach((cw) => { for (let i = 7; i >= 0; i -= 1) allBits.push((cw >> i) & 1); });
      let bitIdx = 0;
      for (let right = size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (let vert = 0; vert < size; vert += 1) {
          for (let j = 0; j < 2; j += 1) {
            const c = right - j;
            const r = (right + 1) & 2 ? vert : size - 1 - vert;
            if (!isFn[r][c]) {
              const bit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
              mod[r][c] = bit ^ ((r + c) % 2 === 0 ? 1 : 0);
            }
          }
        }
      }
      const fmt = 0x5412;
      for (let i = 0; i <= 5; i += 1) setFn(8, i, (fmt >> (14 - i)) & 1);
      setFn(8, 7, (fmt >> 8) & 1); setFn(8, 8, (fmt >> 7) & 1); setFn(7, 8, (fmt >> 6) & 1);
      for (let i = 9; i < 15; i += 1) setFn(14 - i, 8, (fmt >> (14 - i)) & 1);
      for (let i = 0; i < 8; i += 1) setFn(8, size - 1 - i, (fmt >> i) & 1);
      for (let i = 0; i < 7; i += 1) setFn(size - 1 - i, 8, (fmt >> (14 - i)) & 1);
      return mod;
    }

    function buildQrSvg(mod) {
      if (!mod) return '';
      const size = mod.length;
      const pad = 2;
      const total = size + pad * 2;
      let rects = '';
      for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
          if (mod[r][c] === 1) rects += `<rect x="${c + pad}" y="${r + pad}" width="1" height="1" rx="0.18"/>`;
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="220" height="220" role="img" aria-label="QR Code" style="display:block;"><rect width="${total}" height="${total}" fill="#ffffff" rx="2"/><g fill="#0b1324">${rects}</g></svg>`;
    }

    document.addEventListener('click', (e) => {
      const qrBtn = e.target.closest('[data-qr-shortlink]');
      if (!qrBtn) return;
      const url = qrBtn.getAttribute('data-qr-shortlink') || '';
      const itemTitle = qrBtn.getAttribute('data-qr-title') || '';
      const qrMatrix = buildQrMatrix(url);
      const svgMarkup = buildQrSvg(qrMatrix);
      if (!url || !svgMarkup) return;
      const codeMatch = url.match(/\/s\/([A-Za-z0-9]+)\/?$/);
      const fileSlug = codeMatch ? codeMatch[1] : 'shortlink';
      openModal({
        title: 'کد QR لینک کوتاه',
        bodyHtml: `
          <div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:0.9rem;">
            ${itemTitle ? `<p style="margin:0;font-weight:700;">${escapeHtml(itemTitle)}</p>` : ''}
            <p class="text-muted" style="margin:0;font-size:0.88rem;">با اسکن این کد QR با دوربین گوشی، مستقیماً به این صفحه هدایت می‌شوید:</p>
            <div data-qr-box style="background:#ffffff;padding:14px;border-radius:16px;box-shadow:0 8px 24px rgba(0,0,0,0.18);display:inline-block;">${svgMarkup}</div>
            <code class="share-short-url" dir="ltr" style="max-width:100%;">${escapeHtml(url)}</code>
          </div>
        `,
        footerHtml: `
          <button type="button" class="btn btn-primary btn-sm" data-qr-download>${BTN_ICON_DOWNLOAD} دانلود تصویر PNG</button>
          <button type="button" class="btn btn-secondary btn-sm" data-copy-shortlink="${escapeHtml(url)}">${BTN_ICON_COPY} کپی لینک</button>
        `,
        onMount: () => {
          const dlBtn = footerEl.querySelector('[data-qr-download]');
          dlBtn?.addEventListener('click', () => {
            const size = qrMatrix.length;
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 512;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, 512, 512);
            const cell = Math.floor(512 / (size + 4));
            const offset = Math.floor((512 - cell * size) / 2);
            ctx.fillStyle = '#0b1324';
            for (let r = 0; r < size; r += 1) {
              for (let c = 0; c < size; c += 1) {
                if (qrMatrix[r][c] === 1) {
                  ctx.fillRect(offset + c * cell, offset + r * cell, cell, cell);
                }
              }
            }
            const a = document.createElement('a');
            a.href = canvas.toDataURL('image/png');
            a.download = `qr-${fileSlug}.png`;
            document.body.appendChild(a);
            a.click();
            a.remove();
          });
        },
      });
    });

    document.addEventListener('keydown', (e) => {
      if (backdrop.hidden) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeModal(false);
        return;
      }
      // Focus trap inside modal
      if (e.key === 'Tab') {
        const focusables = backdrop.querySelectorAll(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    // Delegate modal triggers across the site
    document.addEventListener('click', async (e) => {
      const videoBtn = e.target.closest('[data-open-video-modal]');
      if (videoBtn) {
        e.preventDefault();
        const videoId = videoBtn.dataset.videoId;
        const title = videoBtn.dataset.title || '';
        const desc = videoBtn.dataset.description || '';
        const date = videoBtn.dataset.date || '';
        const category = videoBtn.dataset.category || '';
        const sourceUrl = videoBtn.dataset.sourceUrl || '';
        const detailUrl = videoBtn.dataset.detailUrl || '';

        openModal({
          title,
          bodyHtml: `
            <div class="yt-embed-box" id="modal-yt-box"></div>
            <div class="card-meta">
              ${category ? `<span class="badge">${escapeHtml(category)}</span>` : ''}
              ${date ? `<span>تاریخ انتشار: ${escapeHtml(date)}</span>` : ''}
            </div>
            ${desc ? `<p style="margin:0;color:var(--text-secondary);">${escapeHtml(desc)}</p>` : ''}
          `,
          footerHtml: `
            <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
              ${detailUrl ? `<a class="btn btn-primary btn-sm" href="${escapeHtml(sanitizeUrl(detailUrl))}">${BTN_ICON_VIDEO} صفحه کامل ویدیو</a>` : ''}
              ${sourceUrl ? `<a class="btn btn-secondary btn-sm" href="${escapeHtml(sanitizeUrl(sourceUrl))}" target="_blank" rel="noopener noreferrer">${BTN_ICON_EXTERNAL} مشاهده در یوتیوب</a>` : ''}
            </div>
            <span style="font-size:0.8rem;color:var(--text-muted);">پخش رسمی یوتیوب</span>
          `,
          onMount: (root) => {
            const box = root.querySelector('#modal-yt-box');
            if (box) renderYouTubeConsentWall(box, videoId, title);
          },
        });
        return;
      }

      const devBtn = e.target.closest('[data-open-dev-modal]');
      if (devBtn) {
        e.preventDefault();
        openModal({
          title: 'توسعه‌دهندگان و هوش مصنوعی',
          subtitle: 'رابط مناسب برای نیاز خود را انتخاب کنید:',
          bodyHtml: `
            <div style="display:grid;grid-template-columns:1fr;gap:0.85rem;">
              <a href="${escapeHtml(BASE_PATH)}/api/" class="card" style="text-decoration:none;color:inherit;">
                <div class="card-meta"><span class="badge"><bdi dir="ltr">REST JSON · v1.0</bdi></span></div>
                <h3 class="card-title" style="font-size:1.05rem;margin-bottom:0.35rem;">API عمومی JSON</h3>
                <p class="card-excerpt" style="font-size:0.85rem;">دسترسی رایگان به نقاط پایانی بدون نیاز به کلید <bdi dir="ltr">API</bdi>، ابزار آزمایش تعاملی و مشخصات <bdi dir="ltr">OpenAPI 3.1</bdi>.</p>
              </a>
              <a href="${escapeHtml(BASE_PATH)}/mcp/" class="card" style="text-decoration:none;color:inherit;">
                <div class="card-meta"><span class="badge"><bdi dir="ltr">stdio / Streamable HTTP</bdi></span></div>
                <h3 class="card-title" style="font-size:1.05rem;margin-bottom:0.35rem;">اتصال به MCP</h3>
                <p class="card-excerpt" style="font-size:0.85rem;">تنظیمات آماده برای <bdi dir="ltr">Antigravity</bdi>، <bdi dir="ltr">Claude Code</bdi>، <bdi dir="ltr">VS Code</bdi>، <bdi dir="ltr">Cursor</bdi>، <bdi dir="ltr">Gemini CLI</bdi> و <bdi dir="ltr">Codex</bdi>.</p>
              </a>
              <a href="${escapeHtml(BASE_PATH)}/docs/" class="card" style="text-decoration:none;color:inherit;">
                <div class="card-meta"><span class="badge" style="white-space:nowrap;">۱۴ زبان · راهنما</span></div>
                <h3 class="card-title" style="font-size:1.05rem;margin-bottom:0.35rem;">مستندات API و MCP</h3>
                <p class="card-excerpt" style="font-size:0.85rem;">راهنمای گام‌به‌گام و نمونه‌کدها به ۱۴ زبان برنامه‌نویسی برای برنامه‌های وب، موبایل و دسکتاپ.</p>
              </a>
            </div>
          `,
          footerHtml: '',
        });
        return;
      }

      const contentBtn = e.target.closest('[data-open-content-modal]');
      if (contentBtn) {
        e.preventDefault();
        const title = contentBtn.dataset.title || '';
        const date = contentBtn.dataset.date || '';
        const category = contentBtn.dataset.category || '';
        const bodyText = contentBtn.dataset.body || contentBtn.dataset.description || '';
        const sourceUrl = contentBtn.dataset.sourceUrl || '';
        const detailUrl = contentBtn.dataset.detailUrl || '';

        const paragraphs = bodyText
          .split(/\n{2,}/)
          .filter(Boolean)
          .map((p) => `<p style="margin:0 0 0.9rem;line-height:1.9;">${escapeHtml(p)}</p>`)
          .join('');

        openModal({
          title,
          bodyHtml: `
            <div class="card-meta">
              ${category ? `<span class="badge">${escapeHtml(category)}</span>` : ''}
              ${date ? `<span>تاریخ: ${escapeHtml(date)}</span>` : ''}
            </div>
            <div>${paragraphs}</div>
            <div class="notice-box">
              منبع اصلی: Joyce Meyer Ministries Farsi - این وب‌سایت یک آرشیو مستقل است.
            </div>
          `,
          footerHtml: `
            <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
              ${detailUrl ? `<a class="btn btn-primary btn-sm" href="${escapeHtml(sanitizeUrl(detailUrl))}">${BTN_ICON_BOOK} صفحه کامل مطلب</a>` : ''}
              ${sourceUrl ? `<a class="btn btn-secondary btn-sm" href="${escapeHtml(sanitizeUrl(sourceUrl))}" target="_blank" rel="noopener noreferrer">${BTN_ICON_EXTERNAL} مشاهده منبع اصلی</a>` : ''}
            </div>
          `,
        });
        return;
      }

      const bibleBtn = e.target.closest('[data-open-bible-modal]');
      if (bibleBtn) {
        e.preventDefault();
        const refPath = bibleBtn.dataset.refPath || '';
        const defaultRefDisplay = bibleBtn.dataset.defaultRefDisplay || bibleBtn.dataset.refDisplay || '';
        const translations = await loadBibleTranslations();

        const renderBibleModalBody = (selectedCode) => {
          const active = translations.find((t) => t.code === selectedCode) || translations[0];
          const refDisplay = formatRefDisplayForTranslation(refPath, defaultRefDisplay, active.code);
          const bibleUrl = `https://www.bible.com/fa/bible/${active.youversion_version_id}/${refPath}`;
          const cards = translations
            .map(
              (t) => `
              <button type="button" class="translation-card ${t.code === active.code ? 'is-selected' : ''}" data-modal-translation="${escapeHtml(t.code)}" aria-pressed="${t.code === active.code}">
                <div class="translation-header">
                  <strong>${escapeHtml(t.name_fa)}</strong>
                  <bdi dir="ltr" class="translation-code">${escapeHtml(t.code)}</bdi>
                </div>
                <span style="font-size:0.8rem;color:var(--text-muted);">${escapeHtml(t.publisher)}</span>
              </button>
            `
            )
            .join('');

          return {
            title: `آیه کتاب مقدس: ${refDisplay}`,
            body: `
              <div>
                <p style="margin:0 0 0.6rem;font-weight:700;">انتخاب ترجمه فارسی کتاب مقدس:</p>
                <div class="translation-grid">${cards}</div>
              </div>
              <div class="notice-box notice-box-warning">
                <strong>وضعیت نمایش متن (${escapeHtml(active.name_fa)}):</strong>
                <p style="margin:0.4rem 0 0;">${escapeHtml(active.copyright_text_fa)}</p>
                <p dir="ltr" style="margin:0.4rem 0 0;font-size:0.8rem;text-align:left;">${escapeHtml(active.required_copyright_text)}</p>
              </div>
            `,
            footer: `
              <a class="btn btn-primary btn-sm" href="${escapeHtml(bibleUrl)}" target="_blank" rel="noopener noreferrer">
                ${BTN_ICON_EXTERNAL} مطالعه ${escapeHtml(refDisplay)} در Bible.com
              </a>
              <span style="font-size:0.8rem;color:var(--text-muted);">ناشر: ${escapeHtml(active.publisher)}</span>
            `,
          };
        };

        const initialCode = getSelectedTranslationCode();
        const initialContent = renderBibleModalBody(initialCode);

        const attachHandlers = (root) => {
          root.querySelectorAll('[data-modal-translation]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const code = btn.dataset.modalTranslation;
              setSelectedTranslationCode(code);
              const next = renderBibleModalBody(code);
              titleEl.textContent = next.title;
              bodyEl.innerHTML = next.body;
              footerEl.innerHTML = next.footer;
              attachHandlers(bodyEl);
            });
          });
        };

        openModal({
          title: initialContent.title,
          bodyHtml: initialContent.body,
          footerHtml: initialContent.footer,
          onMount: attachHandlers,
        });
      }
    });
  }

  /* --------------------------------------------------------------------------
     Midnight Daily Switcher (Protects against GitHub Actions cron jitter)
     -------------------------------------------------------------------------- */

  /** Synchronizes Daily Inspiration and Verse of the Day cards at midnight in the configured timezone. */
  async function syncDailyCardsForTimezone() {
    const highlightCard = document.getElementById('daily-highlight-card');
    const verseCard = document.getElementById('daily-verse-card');
    if (!highlightCard && !verseCard) return;

    const todayIso = new Intl.DateTimeFormat('en-CA', {
      timeZone: SITE_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

    if (highlightCard && highlightCard.dataset.date !== todayIso) {
      try {
        const res = await fetch(`${BASE_PATH}/data/daily-highlights.json`, { cache: 'no-store' });
        if (res.ok) {
          const items = await res.json();
          const match = items.find((i) => i.date === todayIso);
          if (match) {
            const titleLink = highlightCard.querySelector('[data-daily-title]');
            const excerptEl = highlightCard.querySelector('[data-daily-excerpt]');
            const ctaLink = highlightCard.querySelector('[data-daily-cta]');
            if (titleLink) {
              titleLink.textContent = match.title;
              titleLink.href = sanitizeUrl(match.url);
            }
            if (excerptEl) excerptEl.textContent = match.description;
            if (ctaLink) ctaLink.href = sanitizeUrl(match.url);
            highlightCard.dataset.date = todayIso;
          }
        }
      } catch {
        // Keep static fallback rendered at build time
      }
    }

    if (verseCard && verseCard.dataset.date !== todayIso) {
      let match = null;
      try {
        const res = await fetch(`${BASE_PATH}/data/daily-verses.json`, { cache: 'no-store' });
        if (res.ok) {
          const items = await res.json();
          match = Array.isArray(items) ? items.find((i) => i.date === todayIso) || null : null;
        }
      } catch {
        // Handled below
      }

      const refEl = verseCard.querySelector('[data-verse-display]');
      const modalBtn = verseCard.querySelector('[data-open-bible-modal]');
      const linkEl = verseCard.querySelector('[data-bible-path]');
      if (match) {
        const activeCode = getSelectedTranslationCode();
        const formatted = formatRefDisplayForTranslation(match.bibleComPath, match.displayFa, activeCode);
        if (refEl) refEl.textContent = formatted;
        if (modalBtn) {
          modalBtn.hidden = false;
          modalBtn.dataset.defaultRefDisplay = match.displayFa;
          modalBtn.dataset.refDisplay = formatted;
          modalBtn.dataset.refPath = match.bibleComPath;
        }
        if (linkEl) {
          linkEl.hidden = false;
          linkEl.dataset.biblePath = match.bibleComPath;
          updateDynamicBibleLinks(activeCode);
        }
        verseCard.dataset.date = todayIso;
      } else {
        if (refEl) refEl.textContent = 'در حال حاضر در دسترس نیست';
        if (modalBtn) modalBtn.hidden = true;
        if (linkEl) linkEl.hidden = true;
        verseCard.dataset.date = '';
      }
    }
  }

  let dailyRefreshTimer = null;
  function initDailyAutoRefresh() {
    syncDailyCardsForTimezone();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        syncDailyCardsForTimezone();
      }
    });
    if (dailyRefreshTimer) clearInterval(dailyRefreshTimer);
    dailyRefreshTimer = setInterval(syncDailyCardsForTimezone, 60_000);
  }

  /** Initializes the top reading progress bar and floating back-to-top button. */
  function initScrollEnhancements() {
    const progressBar = document.getElementById('reading-progress');
    const backToTop = document.getElementById('back-to-top-btn');

    const onScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (progressBar) {
        if (docHeight <= 0) {
          progressBar.style.width = '0%';
        } else {
          const pct =
            scrollTop + 2 >= docHeight
              ? 100
              : Math.min(100, Math.max(0, (scrollTop / docHeight) * 100));
          progressBar.style.width = `${pct}%`;
        }
      }
      if (backToTop) {
        const visible = scrollTop > 360;
        backToTop.classList.toggle('is-visible', visible);
        if (!visible && document.activeElement === backToTop) backToTop.blur();
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    onScroll();

    backToTop?.addEventListener('click', () => {
      backToTop.blur();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    document.addEventListener('click', (e) => {
      const link = e.target.closest?.('a[href^="#"]');
      if (!link) return;
      const href = link.getAttribute('href') || '';
      if (href.length < 2) return;
      const target = document.getElementById(href.slice(1));
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (window.history?.replaceState) {
        window.history.replaceState(null, '', href);
      }
    });
  }

  /* --------------------------------------------------------------------------
     Live Instant Search Autocomplete Dropdown (Header + /search/)
     -------------------------------------------------------------------------- */

  let liveSearchIndexPromise = null;

  /** Matches normalized search terms against full-text search-index fields with excerpt fallback. */
  function itemMatchesTerms(item, terms, normalizeFn) {
    if (!terms || !terms.length) return true;
    if (typeof item.tNorm === 'string' && typeof item.dNorm === 'string') {
      return terms.every(
        (t) =>
          item.tNorm.includes(t) ||
          (item.rNorm || '').includes(t) ||
          (item.cNorm || '').includes(t) ||
          item.dNorm.includes(t)
      );
    }
    const hay = normalizeFn(
      `${item.title || ''} ${item.description || ''} ${(item.categoryNames || []).join(' ')} ${(item.bibleRefs || []).join(' ')}`
    );
    return terms.every((t) => hay.includes(t));
  }
  const LIVE_PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  const LIVE_ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  const LIVE_TYPE_LABELS = {
    devotional: 'تأمل روزانه',
    post: 'مطلب',
    video: 'ویدیو',
    short: 'ویدیو کوتاه',
    bible: 'کتاب مقدس',
  };

  /** Normalizes Persian/Arabic characters, diacritics, ZWNJ, and digits for instant search matching. */
  function normalizeLivePersian(input) {
    return String(input || '')
      .replace(/[۰-۹]/g, (c) => String(LIVE_PERSIAN_DIGITS.indexOf(c)))
      .replace(/[٠-٩]/g, (c) => String(LIVE_ARABIC_DIGITS.indexOf(c)))
      .normalize('NFC')
      .replace(/[يیىئ]/g, 'ی')
      .replace(/[كک]/g, 'ک')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و')
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/\u200C/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  /** Converts ASCII digits to Persian numerals for live dropdown counts. */
  function toFaDigits(num) {
    return String(num).replace(/[0-9]/g, (d) => LIVE_PERSIAN_DIGITS[Number(d)]);
  }

  /** Lazily fetches and caches the static Persian search index JSON once per session. */
  function getLiveSearchIndex() {
    if (!liveSearchIndexPromise) {
      liveSearchIndexPromise = fetch(`${BASE_PATH}/data/search-index.json`)
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => []);
    }
    return liveSearchIndexPromise;
  }

  /** Initializes shopping-style instant autocomplete dropdowns on all search inputs. */
  function initLiveSearchDropdowns() {
    const inputs = document.querySelectorAll('[data-live-search-input]');
    if (!inputs.length) return;

    inputs.forEach((input) => {
      const container = input.parentElement;
      const dropdown = container?.querySelector('[data-live-search-dropdown]');
      if (!dropdown) return;

      let activeIdx = -1;

      const closeDropdown = () => {
        closeAnimated(dropdown, { duration: 240 });
        activeIdx = -1;
      };

      const renderSuggestions = async () => {
        const raw = input.value.trim();
        const norm = normalizeLivePersian(raw);
        if (norm.length < 2) {
          closeDropdown();
          return;
        }

        const index = await getLiveSearchIndex();
      syncSectionMinJYear(index);
        const bibleRoot = input.closest('[data-bible-filter-root]');
        const sectionRoot = input.closest('[data-section-filter-root]');
        const searchForm = input.closest('#search-form');
        const bookUsfm = bibleRoot?.dataset.bookUsfm || '';
        const sectionScope = sectionRoot?.dataset.sectionScope || '';
        const matchesActiveFilters = (it, { typeFilter, bookFilter, chapterFilter, catFilter, fromFilter, toFilter, verseFilter, bookCode }) => {
          const itType =
            it.type === 'video' &&
            (/#shorts?\b/i.test(`${it.title || ''} ${it.description || ''}`) || String(it.url || '').includes('/s-'))
              ? 'short'
              : it.type;
          if (typeFilter === 'bible') {
            if (!(it.bibleBooks && it.bibleBooks.length > 0)) return false;
          } else if (typeFilter && typeFilter !== 'all' && itType !== typeFilter) {
            return false;
          }
          if (bookFilter && bookFilter !== 'all' && !(it.bibleBooks || []).includes(bookFilter)) return false;
          if (bookFilter && bookFilter !== 'all' && chapterFilter > 0 && !(it.bibleChapters || []).includes(`${bookFilter}.${chapterFilter}`)) return false;
          if (verseFilter && bookCode) {
            const chPart = verseFilter.split('.')[0];
            if (!(it.bibleChapters || []).includes(`${bookCode}.${chPart}`)) return false;
          }
          if (catFilter && catFilter !== 'all' && !(it.categories || []).includes(catFilter)) return false;
          const d = (it.date || '').slice(0, 10);
          if (fromFilter && d < fromFilter) return false;
          if (toFilter && d > toFilter) return false;
          return true;
        };
        const scopedIndex = bookUsfm
          ? index.filter((it) => {
              if (!Array.isArray(it.bibleBooks) || !it.bibleBooks.includes(bookUsfm)) return false;
              return matchesActiveFilters(it, {
                typeFilter: bibleRoot.dataset.filterType || '',
                bookFilter: 'all',
                chapterFilter: 0,
                catFilter: bibleRoot.dataset.filterCat || 'all',
                fromFilter: bibleRoot.dataset.filterFrom || '',
                toFilter: bibleRoot.dataset.filterTo || '',
                verseFilter: bibleRoot.dataset.filterVerse || '',
                bookCode: bookUsfm,
              });
            })
          : sectionScope
            ? index.filter((it) => {
                const itType =
                  it.type === 'video' &&
                  (/#shorts?\b/i.test(`${it.title || ''} ${it.description || ''}`) || String(it.url || '').includes('/s-'))
                    ? 'short'
                    : it.type;
                if (sectionScope === 'devotionals' && itType !== 'devotional') return false;
                if (sectionScope === 'posts' && itType !== 'post') return false;
                if (sectionScope === 'videos' && itType !== 'video' && itType !== 'short') return false;
                return matchesActiveFilters(it, {
                  typeFilter: sectionRoot.dataset.filterType || '',
                  bookFilter: sectionRoot.dataset.filterBook || 'all',
                  chapterFilter: Number(sectionRoot.dataset.filterChapter || 0),
                  catFilter: sectionRoot.dataset.filterCat || 'all',
                  fromFilter: sectionRoot.dataset.filterFrom || '',
                  toFilter: sectionRoot.dataset.filterTo || '',
                  verseFilter: '',
                  bookCode: '',
                });
              })
            : searchForm
              ? index.filter((it) =>
                  matchesActiveFilters(it, {
                    typeFilter: searchForm.dataset.filterType || 'all',
                    bookFilter: searchForm.dataset.filterBook || 'all',
                    chapterFilter: Number(searchForm.dataset.filterChapter || 0),
                    catFilter: searchForm.dataset.filterCat || 'all',
                    fromFilter: searchForm.dataset.filterFrom || '',
                    toFilter: searchForm.dataset.filterTo || '',
                    verseFilter: '',
                    bookCode: '',
                  })
                )
              : index;
        const terms = norm.split(' ').filter(Boolean);
        const matches = [];

        for (const item of scopedIndex) {
          let score = 0;
          let allOk = true;
          for (const term of terms) {
            let s = 0;
            if (item.tNorm.includes(term)) s += 6;
            if (item.rNorm.includes(term)) s += 4;
            if (item.cNorm.includes(term)) s += 3;
            if (item.dNorm.includes(term)) s += 2;
            if (s === 0) {
              allOk = false;
              break;
            }
            score += s;
          }
          if (allOk) matches.push({ item, score });
        }

        matches.sort((a, b) => b.score - a.score || b.item.date.localeCompare(a.item.date));
        const top = matches.slice(0, 6);

        if (top.length === 0) {
          dropdown.innerHTML = `<div style="padding:0.75rem;text-align:center;font-size:0.84rem;color:var(--text-muted);">موردی برای «${escapeHtml(raw)}» یافت نشد.</div>`;
          openAnimated(dropdown);
          return;
        }

        const itemsHtml = top
          .map(
            ({ item }) => `
            <a class="live-search-item" href="${escapeHtml(sanitizeUrl(`${BASE_PATH}${item.url}`))}" role="option">
              <div class="live-search-item-head">
                <span class="badge" style="font-size:0.72rem;">${escapeHtml(LIVE_TYPE_LABELS[item.type] || item.type)}</span>
                <span style="font-size:0.74rem;color:var(--text-muted);">${escapeHtml(item.dateJalali || toFaDigits(item.date))}</span>
              </div>
              <span class="live-search-item-title">${escapeHtml(item.title)}</span>
              <span class="live-search-item-desc">${escapeHtml(item.description)}</span>
            </a>
          `
          )
          .join('');

        const localGrid = bibleRoot?.querySelector('[data-bible-grid]') || (sectionRoot ? document.querySelector('[data-section-grid]') : null) || (searchForm ? document.getElementById('search-results') : null);
        const visibleLocalCount = bibleRoot?.dataset.matchedCount
          ? Number(bibleRoot.dataset.matchedCount)
          : sectionScope || searchForm
            ? matches.length
            : localGrid && bibleRoot
              ? localGrid.querySelectorAll('[data-bible-card]:not([hidden])').length
              : matches.length;
        const footerHtml = bookUsfm
          ? `<button type="button" data-live-search-stay>نمایش همه ${toFaDigits(visibleLocalCount)} نتیجه در همین صفحه</button>`
          : sectionScope || searchForm
            ? `<button type="button" data-live-search-stay>مشاهده همه نتایج برای «${escapeHtml(raw)}» (${toFaDigits(visibleLocalCount)} مورد)</button>`
            : `<a href="${escapeHtml(`${BASE_PATH}/search/?q=${encodeURIComponent(raw)}`)}">مشاهده همه نتایج برای «${escapeHtml(raw)}» (${toFaDigits(matches.length)} مورد)</a>`;
        dropdown.innerHTML = `
          <div class="live-search-dropdown-inner">
            ${itemsHtml}
            <div class="live-search-footer">
              ${footerHtml}
            </div>
          </div>
        `;
        dropdown.querySelector('[data-live-search-stay]')?.addEventListener('click', () => {
          closeDropdown();
          (localGrid || bibleRoot || sectionRoot)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
        activeIdx = -1;
        openAnimated(dropdown);
      };

      let debounceTimer;
      input.addEventListener('input', () => {
        window.clearTimeout(debounceTimer);
        debounceTimer = window.setTimeout(renderSuggestions, 120);
      });

      input.addEventListener('focus', () => {
        if (input.value.trim().length >= 2) renderSuggestions();
      });

      input.addEventListener('keydown', (e) => {
        if (dropdown.hidden) return;
        const options = dropdown.querySelectorAll('.live-search-item');
        if (e.key === 'Escape') {
          closeDropdown();
          return;
        }
        if (!options.length) return;
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          activeIdx = (activeIdx + 1) % options.length;
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          activeIdx = (activeIdx - 1 + options.length) % options.length;
        } else if (e.key === 'Enter' && activeIdx >= 0) {
          e.preventDefault();
          options[activeIdx].click();
          return;
        } else {
          return;
        }
        options.forEach((el, idx) => el.classList.toggle('is-active', idx === activeIdx));
      });

      document.addEventListener('click', (e) => {
        if (!container.contains(e.target)) closeDropdown();
      });
    });
  }

  /** Initializes instant client-side filtering for the 66 Persian Bible books on /bible/. */
  function initBibleBookFilter() {
    const filterInput = document.getElementById('bible-book-filter');
    if (!filterInput) return;
    const tiles = Array.from(document.querySelectorAll('[data-book-name]'));
    const grids = Array.from(document.querySelectorAll('.books-grid'));
    filterInput.addEventListener('input', () => {
      const q = normalizeLivePersian(filterInput.value);
      tiles.forEach((tile) => {
        const nameNorm = normalizeLivePersian(tile.dataset.bookName || '');
        tile.style.display = !q || nameNorm.includes(q) ? '' : 'none';
      });
      grids.forEach((grid) => {
        const hasVisible = Array.from(grid.querySelectorAll('[data-book-name]')).some(
          (t) => t.style.display !== 'none'
        );
        grid.style.display = hasVisible ? '' : 'none';
        const heading = grid.previousElementSibling;
        if (heading && heading.tagName === 'H2') {
          heading.style.display = hasVisible ? '' : 'none';
        }
      });
    });
  }

  /** Synchronizes all [data-live-stat] counters across the site from /api/v1/meta.json. */
  async function syncLiveStats() {
    const statEls = document.querySelectorAll('[data-live-stat]');
    if (!statEls.length) return;
    try {
      const res = await fetch(`${BASE_PATH}/api/v1/meta.json`);
      if (!res.ok) return;
      const meta = await res.json();
      const counts = meta?.counts || {};
      statEls.forEach((el) => {
        const key = el.dataset.liveStat;
        if (key && typeof counts[key] === 'number') {
          el.textContent = toFaDigits(counts[key]);
        }
      });
    } catch {
      // Keep build-time rendered counts as fallback
    }
  }

  function initShortLinkSharing() {
    if (typeof navigator.share === 'function') {
      document.querySelectorAll('[data-native-share]').forEach((btn) => {
        btn.hidden = false;
      });
    }

    document.addEventListener('click', async (event) => {
      const copyBtn = event.target.closest('[data-copy-shortlink]');
      if (copyBtn) {
        const url = copyBtn.getAttribute('data-copy-shortlink') || '';
        if (!url) return;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(url);
          } else {
            const ta = document.createElement('textarea');
            ta.value = url;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            ta.remove();
          }
          showToast(copyBtn.getAttribute('data-copy-message') || 'لینک کوتاه در حافظه کپی شد.', 'success', 'copy');
        } catch {
          showToast(copyBtn.getAttribute('data-copy-error') || 'کپی لینک انجام نشد.', 'reject', 'error');
        }
        return;
      }

      const nativeBtn = event.target.closest('[data-native-share]');
      if (nativeBtn && typeof navigator.share === 'function') {
        const title = nativeBtn.getAttribute('data-share-title') || document.title;
        const url = nativeBtn.getAttribute('data-share-url') || window.location.href;
        try {
          await navigator.share({ title, url });
        } catch {
          // User cancelled share sheet
        }
      }
    });
  }

  function initCodeTabs() {
    const syncExplorer = (box) => {
      const activeCase = box.getAttribute('data-active-case') || 'default';
      const activeLang = box.getAttribute('data-active-lang') || 'curl';
      box.querySelectorAll('[data-code-tab]').forEach((btn) => {
        const active = btn.getAttribute('data-code-tab') === activeLang;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      box.querySelectorAll('[data-code-panel]').forEach((panel) => {
        const show = panel.getAttribute('data-code-panel') === `${activeCase}:${activeLang}`;
        panel.hidden = !show;
        if (show) {
          const copyBtn = box.querySelector('[data-code-copy-target]');
          if (copyBtn) copyBtn.setAttribute('data-copy-shortlink', panel.getAttribute('data-raw-code') || '');
        }
      });
    };

    document.addEventListener('click', (event) => {
      const tab = event.target.closest('[data-code-tab]');
      if (!tab) return;
      const box = tab.closest('[data-code-tabs]');
      if (!box) return;
      box.setAttribute('data-active-lang', tab.getAttribute('data-code-tab') || 'curl');
      syncExplorer(box);
    });

    document.addEventListener('change', (event) => {
      const sel = event.target.closest('[data-code-case]');
      if (!sel) return;
      const box = sel.closest('[data-code-tabs]');
      if (!box) return;
      box.setAttribute('data-active-case', sel.value || 'default');
      syncExplorer(box);
    });
  }

  function initCustomSelects(root = document) {
    const selects = (root || document).querySelectorAll('select');
    if (!selects.length) return;

    const closeAll = (except = null) => {
      document.querySelectorAll('.custom-select.is-open').forEach((wrap) => {
        if (wrap === except) return;
        wrap.classList.remove('is-open');
        const btn = wrap.querySelector('.custom-select-trigger');
        const menu = wrap.querySelector('.custom-select-menu');
        if (btn) btn.setAttribute('aria-expanded', 'false');
        if (menu) closeAnimated(menu, { duration: 240 });
      });
    };

    selects.forEach((sel) => {
      if (sel.dataset.customSelectReady) return;
      sel.dataset.customSelectReady = '1';

      const wrap = document.createElement('div');
      wrap.className = 'custom-select';
      if (sel.style.flex) wrap.style.flex = sel.style.flex;
      if (sel.style.minWidth) wrap.style.minWidth = sel.style.minWidth;
      if (sel.style.width) wrap.style.width = sel.style.width;

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'custom-select-trigger';
      trigger.setAttribute('aria-haspopup', 'listbox');
      trigger.setAttribute('aria-expanded', 'false');
      const ariaLabel = sel.getAttribute('aria-label');
      if (ariaLabel) trigger.setAttribute('aria-label', ariaLabel);

      const labelSpan = document.createElement('span');
      labelSpan.className = 'custom-select-label';
      trigger.appendChild(labelSpan);
      trigger.insertAdjacentHTML(
        'beforeend',
        '<svg class="custom-select-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>'
      );

      const menu = document.createElement('div');
      menu.className = 'custom-select-menu';
      menu.setAttribute('role', 'listbox');
      menu.hidden = true;

      const inner = document.createElement('div');
      inner.className = 'custom-select-menu-inner';
      menu.appendChild(inner);

      const sync = () => {
        const selectedOpt = sel.options[sel.selectedIndex] || sel.options[0];
        labelSpan.textContent = selectedOpt ? selectedOpt.textContent : '';
        const wrapIcon = sel.closest('.select-icon-wrap')?.querySelector(':scope > svg');
        if (wrapIcon && selectedOpt) {
          const iconKey = resolveOptionIcon(selectedOpt);
          if (iconKey && SELECT_OPT_ICONS[iconKey]) {
            wrapIcon.innerHTML = SELECT_OPT_ICONS[iconKey];
          }
        }
        inner.querySelectorAll('.custom-select-option').forEach((btn, idx) => {
          const isSel = idx === sel.selectedIndex;
          btn.classList.toggle('is-selected', isSel);
          btn.setAttribute('aria-selected', isSel ? 'true' : 'false');
        });
      };

      const SELECT_OPT_ICONS = {
        layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
        categories: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
        devotional: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M8 7h8"/><path d="M8 11h6"/>',
        video: '<rect x="2.5" y="5" width="19" height="14" rx="3"/><polygon points="10,9 15.5,12 10,15" fill="currentColor" stroke="none"/>',
        short: '<path d="M17.77 10.32c-.77-.32-1.2-.5-1.2-.5L18 9.06c1.84-.96 2.53-3.23 1.56-5.06s-3.24-2.53-5.07-1.56L6 6.94c-1.29.68-2.07 2.04-2 3.49.07 1.42.93 2.67 2.22 3.25.03.01 1.2.5 1.2.5L6 14.93c-1.83.97-2.53 3.24-1.56 5.07.97 1.83 3.24 2.53 5.07 1.56l8.5-4.5c1.29-.68 2.06-2.04 1.99-3.49-.07-1.42-.94-2.68-2.23-3.25z"/><polygon points="10,9 15.5,12 10,15" fill="currentColor" stroke="none"/>',
        post: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>',
        bible: '<path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H11a2 2 0 0 1 2 2v15a1.5 1.5 0 0 0-1.5-1.5H4.5A2.5 2.5 0 0 0 2 21z"/><path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H13a2 2 0 0 0-2 2v15a1.5 1.5 0 0 1 1.5-1.5h7A2.5 2.5 0 0 1 22 21z"/>',
        'book-open': '<path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H11a2 2 0 0 1 2 2v15a1.5 1.5 0 0 0-1.5-1.5H4.5A2.5 2.5 0 0 0 2 21z"/><path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H13a2 2 0 0 0-2 2v15a1.5 1.5 0 0 1 1.5-1.5h7A2.5 2.5 0 0 1 22 21z"/>',
        heart: '<path d="M19 14c1.5-1.5 3-3.3 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3.2.9-4.5 2.3C10.7 3.9 9.3 3 7.5 3A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
        feather: '<path d="M20.2 12.2a6 6 0 0 0-8.5-8.5L5 10.5V19h8.5z"/><line x1="16" y1="8" x2="2" y2="22"/><line x1="17.5" y1="15" x2="9" y2="15"/>',
        shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
        users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
        sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4m11.4-11.4 1.4-1.4"/>',
        flame: '<path d="M12 22c4.4 0 7-3.1 7-7.2 0-3.3-2-6.1-4.3-8.3-.5 1.8-1.5 2.8-2.7 3.2.5-2.6-.3-5.2-2.2-7.2-.2 2.9-2.2 4.9-3.6 7C5 11.4 5 13.1 5 14.8 5 18.9 7.6 22 12 22z"/>',
        compass: '<circle cx="12" cy="12" r="9"/><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9"/>',
        tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1.2" fill="currentColor"/>',
        sparkles: '<path d="m12 3 1.8 4.8L19 9.5l-5.2 1.7L12 16l-1.8-4.8L5 9.5l5.2-1.7L12 3z"/>',
        relevance: '<path d="M3 6h18"/><path d="M7 12h10"/><path d="M10 18h4"/>',
        arrowUp: '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>',
        arrowDown: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
        sliders: '<path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="M11 4h10"/><path d="M11 8h7"/><path d="M11 12h4"/>',
        search: '<circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.2" y2="16.2"/>',
        link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
        qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3z"/><path d="M18 18h3v3h-3z"/><path d="M14 20h2"/><path d="M20 14v2"/>',
        share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
        code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
        info: '<circle cx="12" cy="12" r="9"/><line x1="12" y1="16" x2="12" y2="12"/><circle cx="12" cy="8" r="0.8" fill="currentColor"/>',
      };

      const resolveOptionIcon = (opt) => {
        if (opt.dataset && opt.dataset.icon && SELECT_OPT_ICONS[opt.dataset.icon]) {
          return opt.dataset.icon;
        }
        const optVal = opt.value;
        if (sel.id === 'search-type' || sel.hasAttribute('data-bible-type') || sel.hasAttribute('data-section-type')) {
          return SELECT_OPT_ICONS[optVal] ? optVal : 'layers';
        }
        if (sel.id === 'search-category' || sel.hasAttribute('data-bible-category') || sel.hasAttribute('data-section-category')) return 'tag';
        if (sel.id === 'search-sort' || sel.hasAttribute('data-bible-sort') || sel.hasAttribute('data-section-sort')) {
          if (optVal === 'relevance') return 'relevance';
          if (optVal === 'date_desc') return 'arrowUp';
          if (optVal === 'date_asc') return 'arrowDown';
          return 'sliders';
        }
        if (sel.id === 'api-endpoint-select') {
          if (optVal.includes('meta.json')) return 'info';
          if (optVal.includes('daily.json')) return 'bible';
          if (optVal.includes('devotionals.json')) return 'devotional';
          if (optVal.includes('posts.json')) return 'post';
          if (optVal.includes('videos.json')) return 'video';
          if (optVal.includes('categories.json')) return 'categories';
          if (optVal.includes('resources.json')) return 'compass';
          if (optVal.includes('shortlinks.json')) return 'link';
          if (optVal.includes('bible/')) return 'bible';
          if (optVal.includes('search-index.json')) return 'search';
          return 'code';
        }
        if (sel.hasAttribute('data-code-case')) {
          const map = { daily: 'bible', search: 'search', devotionals: 'devotional', bible: 'bible', shortlinks: 'link', resources: 'compass', qr: 'qr', share: 'share', multi: 'layers' };
          return map[optVal] || 'code';
        }
        return '';
      };

      Array.from(sel.options).forEach((opt) => {
        const optBtn = document.createElement('button');
        optBtn.type = 'button';
        optBtn.className = 'custom-select-option';
        optBtn.setAttribute('role', 'option');
        optBtn.dataset.value = opt.value;
        const iconKey = resolveOptionIcon(opt);
        const iconSvg = iconKey && SELECT_OPT_ICONS[iconKey]
          ? `<svg class="custom-select-opt-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SELECT_OPT_ICONS[iconKey]}</svg>`
          : '';
        optBtn.innerHTML =
          '<svg class="custom-select-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>' +
          iconSvg;
        const txt = document.createElement('span');
        txt.textContent = opt.textContent;
        optBtn.appendChild(txt);

        optBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (sel.value !== opt.value) {
            sel.value = opt.value;
            sel.dispatchEvent(new Event('change', { bubbles: true }));
          }
          sync();
          closeAll();
          trigger.focus();
        });
        inner.appendChild(optBtn);
      });

      sel.parentNode.insertBefore(wrap, sel);
      sel.classList.add('custom-select-native');
      sel.tabIndex = -1;
      sel.setAttribute('aria-hidden', 'true');
      wrap.append(sel, trigger, menu);

      const open = () => {
        closeAll(wrap);
        sync();
        wrap.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
        openAnimated(menu);
        const active = inner.querySelector('.custom-select-option.is-selected') || inner.firstElementChild;
        if (active) active.scrollIntoView({ block: 'nearest' });
      };

      trigger.addEventListener('click', () => {
        if (wrap.classList.contains('is-open')) closeAll();
        else open();
      });

      trigger.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          if (!wrap.classList.contains('is-open')) {
            open();
            return;
          }
          const opts = Array.from(inner.querySelectorAll('.custom-select-option'));
          if (!opts.length) return;
          const nextIdx =
            e.key === 'ArrowDown'
              ? Math.min(opts.length - 1, sel.selectedIndex + 1)
              : Math.max(0, sel.selectedIndex - 1);
          sel.selectedIndex = nextIdx;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
          sync();
          opts[nextIdx]?.scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Escape') {
          closeAll();
        }
      });

      sel.addEventListener('change', sync);
      sync();
      window.setTimeout(sync, 0);
    });

    if (!window.__jmCustomSelectListenersBound) {
      window.__jmCustomSelectListenersBound = true;
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.custom-select')) closeAll();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeAll();
      });
    }
  }
  window.initCustomSelects = initCustomSelects;

  function initDocsPortal() {
    const portal = document.querySelector('[data-docs-portal]');
    if (!portal) return;
    const searchInput = document.getElementById('docs-search-input');
    const statusEl = document.getElementById('docs-search-status');
    const emptyEl = document.getElementById('docs-search-empty');
    const prevLink = document.getElementById('docs-prev-link');
    const nextLink = document.getElementById('docs-next-link');
    const sections = Array.from(portal.querySelectorAll('[data-docs-section]'));
    const tocLinks = Array.from(portal.querySelectorAll('[data-docs-toc-link]'));
    if (!sections.length) return;

    const updatePrevNext = (activeId) => {
      const visible = sections.filter((s) => !s.hidden);
      const idx = Math.max(0, visible.findIndex((s) => s.id === activeId));
      const prev = idx > 0 ? visible[idx - 1] : null;
      const next = idx >= 0 && idx < visible.length - 1 ? visible[idx + 1] : null;
      if (prevLink) {
        prevLink.hidden = !prev;
        if (prev) {
          prevLink.setAttribute('href', `#${prev.id}`);
          const t = prevLink.querySelector('.docs-prev-next-title');
          if (t) t.textContent = prev.getAttribute('data-docs-title') || prev.id;
        }
      }
      if (nextLink) {
        nextLink.hidden = !next;
        if (next) {
          nextLink.setAttribute('href', `#${next.id}`);
          const t = nextLink.querySelector('.docs-prev-next-title');
          if (t) t.textContent = next.getAttribute('data-docs-title') || next.id;
        }
      }
    };

    const setActiveToc = (id) => {
      tocLinks.forEach((lnk) => {
        const isMatch = lnk.getAttribute('href') === `#${id}`;
        lnk.classList.toggle('is-active', isMatch);
        if (isMatch) lnk.setAttribute('aria-current', 'location');
        else lnk.removeAttribute('aria-current');
      });
      updatePrevNext(id);
    };

    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((e) => e.isIntersecting && !e.target.hidden)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
          if (visible[0]?.target?.id) setActiveToc(visible[0].target.id);
        },
        { rootMargin: '-20% 0px -65% 0px', threshold: 0.01 }
      );
      sections.forEach((s) => obs.observe(s));
    }

    tocLinks.forEach((lnk) => {
      lnk.addEventListener('click', () => {
        const targetId = String(lnk.getAttribute('href') || '').replace(/^#/, '');
        if (targetId) setActiveToc(targetId);
      });
    });

    if (searchInput) {
      const countTpl = searchInput.getAttribute('data-count-label') || '{n}/{total}';
      const filterDocs = () => {
        const q = searchInput.value.trim().toLowerCase();
        let shown = 0;
        const matchedIds = new Set();
        sections.forEach((sec) => {
          const text = (sec.textContent || '').toLowerCase();
          const match = !q || text.includes(q);
          sec.hidden = !match;
          if (match) {
            shown += 1;
            matchedIds.add(sec.id);
          }
        });
        tocLinks.forEach((lnk) => {
          const id = String(lnk.getAttribute('href') || '').replace(/^#/, '');
          lnk.classList.toggle('is-dimmed', Boolean(q) && !matchedIds.has(id));
        });
        if (emptyEl) emptyEl.hidden = shown > 0;
        if (statusEl) {
          if (q) {
            const label = countTpl.replace('{n}', toFaDigits(shown)).replace('{total}', toFaDigits(sections.length));
            statusEl.innerHTML = `<span class="badge">${escapeHtml(label)}</span>`;
          } else {
            statusEl.textContent = '';
          }
        }
        const firstVisible = sections.find((s) => !s.hidden);
        if (firstVisible) setActiveToc(firstVisible.id);
        window.dispatchEvent(new Event('scroll'));
      };
      searchInput.addEventListener('input', filterDocs);
      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && searchInput.value) {
          searchInput.value = '';
          filterDocs();
        }
      });
    }

    setActiveToc(sections[0].id);
  }

  function initBibleBookContentFilter() {
    const root = document.querySelector('[data-bible-filter-root]');
    if (!root) return;
    const grid = root.querySelector('[data-bible-grid]');
    const qInput = root.querySelector('[data-bible-q]');
    const versePicker = root.querySelector('[data-bible-verse-picker]');
    const verseTrigger = versePicker ? versePicker.querySelector('[data-verse-trigger]') : null;
    const verseLabel = versePicker ? versePicker.querySelector('[data-verse-label]') : null;
    const verseClear = versePicker ? versePicker.querySelector('[data-verse-clear]') : null;
    const versePopover = versePicker ? versePicker.querySelector('[data-verse-popover]') : null;
    const verseSearch = versePicker ? versePicker.querySelector('[data-verse-search]') : null;
    const verseClose = versePicker ? versePicker.querySelector('[data-verse-close]') : null;
    const verseList = versePicker ? versePicker.querySelector('[data-verse-list]') : null;
    const verseEmpty = versePicker ? versePicker.querySelector('[data-verse-empty]') : null;
    const typeSel = root.querySelector('[data-bible-type]');
    const catSel = root.querySelector('[data-bible-category]');
    const sortSel = root.querySelector('[data-bible-sort]');
    const submitBtn = root.querySelector('[data-bible-submit]');
    const datePicker = root.querySelector('[data-bible-date-picker]');
    const dateTrigger = datePicker ? datePicker.querySelector('[data-bible-date-trigger]') : null;
    const dateLabel = datePicker ? datePicker.querySelector('[data-bible-date-label]') : null;
    const dateRangeLabel = datePicker ? datePicker.querySelector('[data-bible-date-range]') : null;
    const dateClear = datePicker ? datePicker.querySelector('[data-bible-date-clear]') : null;
    const datePopover = datePicker ? datePicker.querySelector('[data-bible-date-popover]') : null;
    const countEl = root.querySelector('[data-bible-count]');
    const compareBannerEl = root.querySelector('[data-bible-compare-banner]');
    const emptyEl = root.querySelector('[data-bible-empty]');
    const paginationEl = root.querySelector('[data-bible-pagination]');
    const resetBtns = Array.from(root.querySelectorAll('[data-bible-reset]'));
    const cards = Array.from(root.querySelectorAll('[data-bible-card]'));
    if (!grid || !cards.length) return;

    const PAGE_SIZE = 12;
    const tpl = root.dataset.countTpl || '{n}';
    const bookUsfm = root.dataset.bookUsfm || '';
    const useFa = root.dataset.faDigits === '1';
    const fmtNum = (n) => (useFa ? String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]) : String(n));

    let selectedVerse = '';
    const defaultVerseText = verseLabel ? verseLabel.textContent : '';
    let datePreset = 'allTime';
    let dateFrom = '';
    let dateTo = '';
    let dateCompare = 'none';
    let showCompareResults = false;
    let currentPage = 1;
    let drpActiveEndpoint = 'from';

    const MONTHS_FA = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
    const DOW_FA = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
    const DRP_PRESETS = [
      { id: 'today', label: 'امروز' },
      { id: 'yesterday', label: 'دیروز' },
      { id: 'last7', label: '۷ روز گذشته' },
      { id: 'last30', label: '۳۰ روز گذشته' },
      { id: 'last90', label: '۹۰ روز گذشته' },
      { id: 'lastMonth', label: 'ماه گذشته' },
      { id: 'lastYear', label: 'سال گذشته' },
      { id: 'weekToDate', label: 'هفته جاری' },
      { id: 'monthToDate', label: 'ماه جاری' },
      { id: 'yearToDate', label: 'امسال' },
      { id: 'allTime', label: 'همه زمان‌ها' },
    ];
    const divInt = (a, b) => Math.trunc(a / b);
    const isJLeap = (jy) => {
      const r = ((((jy - (jy > 0 ? 474 : 473)) % 2820) + 2820) % 2820) + 474;
      return (((r + 38) * 682) % 2816) < 682;
    };
    const jMonthDays = (jy, jm) => (jm <= 6 ? 31 : jm <= 11 ? 30 : isJLeap(jy) ? 30 : 29);
    function g2j(gy, gm, gd) {
      const gdm = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      const gy2 = gm > 2 ? gy + 1 : gy;
      let days = 355666 + 365 * gy + divInt(gy2 + 3, 4) - divInt(gy2 + 99, 100) + divInt(gy2 + 399, 400) + gd;
      for (let i = 0; i < gm - 1; i += 1) days += gdm[i];
      let jy = -1595 + 33 * divInt(days, 12053);
      days %= 12053;
      jy += 4 * divInt(days, 1461);
      days %= 1461;
      if (days > 365) { jy += divInt(days - 1, 365); days = (days - 1) % 365; }
      const jm = days < 186 ? 1 + divInt(days, 31) : 7 + divInt(days - 186, 30);
      const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
      return { y: jy, m: jm, d: jd };
    }
    function j2g(jy, jm, jd) {
      const jy1 = jy + 1595;
      let days = -355668 + 365 * jy1 + divInt(jy1, 33) * 8 + divInt((jy1 % 33) + 3, 4) + jd + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
      let gy = 400 * divInt(days, 146097);
      days %= 146097;
      if (days > 36524) { days -= 1; gy += 100 * divInt(days, 36524); days %= 36524; if (days >= 365) days += 1; }
      gy += 4 * divInt(days, 1461);
      days %= 1461;
      if (days > 365) { gy += divInt(days - 1, 365); days = (days - 1) % 365; }
      let gd = days + 1;
      const salA = [0, 31, (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      let gm = 1;
      while (gm <= 12 && gd > salA[gm]) { gd -= salA[gm]; gm += 1; }
      return { y: gy, m: gm, d: gd };
    }
    const pad2 = (n) => String(n).padStart(2, '0');
    const toIso = (y, m, d) => `${y}-${pad2(m)}-${pad2(d)}`;
    const parseIso = (s) => {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
      return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) } : null;
    };
    const isoToJ = (iso) => { const p = parseIso(iso); return p ? g2j(p.y, p.m, p.d) : null; };
    const jToIso = (jy, jm, jd) => { const g = j2g(jy, jm, jd); return toIso(g.y, g.m, g.d); };
    const addDaysIso = (iso, delta) => {
      const p = parseIso(iso);
      if (!p) return '';
      const dt = new Date(Date.UTC(p.y, p.m - 1, p.d + delta));
      return toIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
    };
    const todayIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const todayJ = isoToJ(todayIso);
    const contentDates = new Set(cards.map((c) => (c.dataset.date || '').slice(0, 10)).filter(Boolean));
    const jYears = Array.from(contentDates).map((d) => isoToJ(d)?.y).filter(Boolean);
    let minJYear = jYears.length ? Math.min(...jYears) : todayJ.y;
    let viewJYear = todayJ.y;
    let viewJMonth = todayJ.m;

    const formatDisplayDate = (iso) => {
      const j = isoToJ(iso);
      return j ? fmtNum(`${j.d} ${MONTHS_FA[j.m - 1]} ${j.y}`) : '';
    };
    const formatShortRange = (from, to) => {
      const jf = isoToJ(from);
      const jt = isoToJ(to);
      if (!jf && !jt) return '';
      if (jf && jt) {
        if (from === to) return fmtNum(`${jf.d} ${MONTHS_FA[jf.m - 1]} ${jf.y}`);
        if (jf.y === jt.y) return fmtNum(`${jf.d} ${MONTHS_FA[jf.m - 1]} تا ${jt.d} ${MONTHS_FA[jt.m - 1]} ${jt.y}`);
        return fmtNum(`${jf.d} ${MONTHS_FA[jf.m - 1]} ${jf.y} تا ${jt.d} ${MONTHS_FA[jt.m - 1]} ${jt.y}`);
      }
      return jf ? `از ${formatDisplayDate(from)}` : `تا ${formatDisplayDate(to)}`;
    };

    function resolvePresetRange(id) {
      const j = todayJ;
      switch (id) {
        case 'today': return { from: todayIso, to: todayIso };
        case 'yesterday': { const y = addDaysIso(todayIso, -1); return { from: y, to: y }; }
        case 'last7': return { from: addDaysIso(todayIso, -6), to: todayIso };
        case 'last30': return { from: addDaysIso(todayIso, -29), to: todayIso };
        case 'last90': return { from: addDaysIso(todayIso, -89), to: todayIso };
        case 'lastMonth': {
          const lm = j.m === 1 ? 12 : j.m - 1;
          const ly = j.m === 1 ? j.y - 1 : j.y;
          return { from: jToIso(ly, lm, 1), to: jToIso(ly, lm, jMonthDays(ly, lm)) };
        }
        case 'lastYear': return { from: jToIso(j.y - 1, 1, 1), to: jToIso(j.y - 1, 12, jMonthDays(j.y - 1, 12)) };
        case 'weekToDate': {
          const p = parseIso(todayIso);
          const dow = (new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay() + 1) % 7;
          return { from: addDaysIso(todayIso, -dow), to: todayIso };
        }
        case 'monthToDate': return { from: jToIso(j.y, j.m, 1), to: todayIso };
        case 'yearToDate': return { from: jToIso(j.y, 1, 1), to: todayIso };
        default: return { from: '', to: '' };
      }
    }

    function resolveCompareRange(from, to, mode) {
      if (!from || !to || mode === 'none') return null;
      if (mode === 'yoy') {
        const jf = isoToJ(from);
        const jt = isoToJ(to);
        if (!jf || !jt) return null;
        const cfD = Math.min(jf.d, jMonthDays(jf.y - 1, jf.m));
        const ctD = Math.min(jt.d, jMonthDays(jt.y - 1, jt.m));
        return { from: jToIso(jf.y - 1, jf.m, cfD), to: jToIso(jt.y - 1, jt.m, ctD) };
      }
      const pf = parseIso(from);
      const pt = parseIso(to);
      if (!pf || !pt) return null;
      const msPerDay = 86400000;
      const t1 = Date.UTC(pf.y, pf.m - 1, pf.d);
      const t2 = Date.UTC(pt.y, pt.m - 1, pt.d);
      const span = Math.max(1, Math.round((t2 - t1) / msPerDay) + 1);
      return { from: addDaysIso(from, -span), to: addDaysIso(from, -1) };
    }

    function closeDatePopover() {
      if (!datePopover || !dateTrigger) return;
      closeAnimated(datePopover, { duration: 240 });
      dateTrigger.setAttribute('aria-expanded', 'false');
    }

    function updateDateTrigger() {
      if (!dateTrigger || !dateLabel) return;
      const presetObj = DRP_PRESETS.find((pr) => pr.id === datePreset);
      const hasFilter = Boolean(dateFrom || dateTo);
      dateLabel.textContent = presetObj ? presetObj.label : 'بازه دلخواه';
      if (dateRangeLabel) {
        dateRangeLabel.textContent = hasFilter ? formatShortRange(dateFrom, dateTo) : '';
        dateRangeLabel.hidden = !hasFilter;
      }
      dateTrigger.classList.toggle('is-filtered', hasFilter);
      if (dateClear) dateClear.hidden = !hasFilter;
    }

    function setDateRange(from, to, presetId) {
      let f = (from || '').trim();
      let t = (to || '').trim();
      if (f && t && f > t) {
        const tmp = f;
        f = t;
        t = tmp;
      }
      dateFrom = f;
      dateTo = t;
      datePreset = presetId || (dateFrom || dateTo ? 'custom' : 'allTime');
      if (dateFrom) {
        const jf = isoToJ(dateFrom);
        if (jf) { viewJYear = jf.y; viewJMonth = jf.m; }
      }
      updateDateTrigger();
    }

    function renderDrpMonth(jy, jm) {
      const firstIso = jToIso(jy, jm, 1);
      const fp = parseIso(firstIso);
      const firstDow = (new Date(Date.UTC(fp.y, fp.m - 1, fp.d)).getUTCDay() + 1) % 7;
      const totalDays = jMonthDays(jy, jm);
      const prevM = jm === 1 ? 12 : jm - 1;
      const prevY = jm === 1 ? jy - 1 : jy;
      const prevTotal = jMonthDays(prevY, prevM);
      const cells = [];
      for (let i = firstDow - 1; i >= 0; i -= 1) {
        const d = prevTotal - i;
        cells.push({ iso: jToIso(prevY, prevM, d), day: d, outside: true });
      }
      for (let d = 1; d <= totalDays; d += 1) cells.push({ iso: jToIso(jy, jm, d), day: d, outside: false });
      let nextD = 1;
      const nextM = jm === 12 ? 1 : jm + 1;
      const nextY = jm === 12 ? jy + 1 : jy;
      while (cells.length % 7 !== 0) {
        cells.push({ iso: jToIso(nextY, nextM, nextD), day: nextD, outside: true });
        nextD += 1;
      }
      return `<div class="drp-cal"><div class="drp-cal-title">${MONTHS_FA[jm - 1]} ${fmtNum(jy)}</div><div class="drp-cal-grid">${DOW_FA.map((d) => `<span class="drp-dow">${d}</span>`).join('')}${cells.map((c) => {
        const cls = ['drp-day', c.outside ? 'is-outside' : '', dateFrom && c.iso === dateFrom ? 'is-start' : '', dateTo && c.iso === dateTo ? 'is-end' : '', dateFrom && dateTo && c.iso > dateFrom && c.iso < dateTo ? 'is-in-range' : '', c.iso === todayIso ? 'is-today' : '', contentDates.has(c.iso) ? 'has-content' : ''].filter(Boolean).join(' ');
        return `<button type="button" class="${cls}" data-drp-day="${c.iso}">${fmtNum(c.day)}</button>`;
      }).join('')}</div></div>`;
    }

    function renderDatePopover() {
      if (!datePopover) return;
      const nextM = viewJMonth === 12 ? 1 : viewJMonth + 1;
      const nextY = viewJMonth === 12 ? viewJYear + 1 : viewJYear;
      const hasRange = Boolean(dateFrom || dateTo);
      const yearOptions = [];
      for (let y = todayJ.y; y >= minJYear; y -= 1) {
        yearOptions.push(`<option value="${y}" ${y === viewJYear ? 'selected' : ''}>${fmtNum(y)}</option>`);
      }
      datePopover.innerHTML = `
        <div class="drp-sidebar">
          <div class="drp-sidebar-title">انتخاب سریع</div>
          ${DRP_PRESETS.map((pr) => `<button type="button" class="drp-preset-btn ${datePreset === pr.id ? 'is-active' : ''}" data-drp-preset="${pr.id}">${pr.label}</button>`).join('')}
        </div>
        <div class="drp-main">
          <div class="drp-main-head">
            <div class="drp-section-title">بازه دلخواه</div>
            <div class="drp-main-actions">
              <button type="button" class="drp-clear-inline" data-drp-clear ${!hasRange ? 'hidden' : ''}>پاک کردن تاریخ</button>
              <button type="button" class="drp-close-btn" data-drp-close aria-label="بستن" title="بستن">✕</button>
            </div>
          </div>
          <div class="drp-range-inputs">
            <button type="button" class="drp-date-pill ${drpActiveEndpoint === 'from' ? 'is-active' : ''}" data-drp-endpoint="from">${dateFrom ? formatDisplayDate(dateFrom) : 'تاریخ شروع'}</button>
            <button type="button" class="drp-date-pill ${drpActiveEndpoint === 'to' ? 'is-active' : ''}" data-drp-endpoint="to">${dateTo ? formatDisplayDate(dateTo) : 'تاریخ پایان'}</button>
          </div>
          <div class="drp-cal-nav">
            <button type="button" class="drp-nav-btn" data-drp-nav="-1" aria-label="ماه قبل">◀</button>
            <div class="drp-nav-selects">
              <select data-drp-month aria-label="ماه">${MONTHS_FA.map((mn, idx) => `<option value="${idx + 1}" ${idx + 1 === viewJMonth ? 'selected' : ''}>${mn}</option>`).join('')}</select>
              <select data-drp-year aria-label="سال">${yearOptions.join('')}</select>
            </div>
            <button type="button" class="drp-nav-btn" data-drp-nav="1" aria-label="ماه بعد">▶</button>
          </div>
          <div class="drp-calendars">${renderDrpMonth(viewJYear, viewJMonth)}${renderDrpMonth(nextY, nextM)}</div>
          <div class="drp-compare">
            <div class="drp-section-title">حالت مقایسه</div>
            <p class="drp-compare-desc">مقایسه تعداد نتایج با بازه قبلی یا سال گذشته.</p>
            <div class="drp-compare-btns">
              <button type="button" class="drp-compare-btn ${dateCompare === 'prev' ? 'is-active' : ''}" data-drp-compare="prev" ${!hasRange ? 'disabled' : ''}>بازه قبلی</button>
              <button type="button" class="drp-compare-btn ${dateCompare === 'yoy' ? 'is-active' : ''}" data-drp-compare="yoy" ${!hasRange ? 'disabled' : ''}>سال گذشته</button>
            </div>
          </div>
        </div>
      `;
      datePopover.querySelectorAll('[data-drp-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.drpPreset;
          const r = resolvePresetRange(id);
          if (id === 'allTime') dateCompare = 'none';
          showCompareResults = false;
          setDateRange(r.from, r.to, id);
          apply(true);
          renderDatePopover();
        });
      });
      datePopover.querySelectorAll('[data-drp-clear]').forEach((btn) => {
        btn.addEventListener('click', () => {
          drpActiveEndpoint = 'from';
          dateCompare = 'none';
          showCompareResults = false;
          setDateRange('', '', 'allTime');
          apply(true);
          renderDatePopover();
        });
      });
      datePopover.querySelectorAll('[data-drp-close]').forEach((btn) => {
        btn.addEventListener('click', () => { closeDatePopover(); dateTrigger?.focus(); });
      });
      datePopover.querySelectorAll('[data-drp-endpoint]').forEach((btn) => {
        btn.addEventListener('click', () => { drpActiveEndpoint = btn.dataset.drpEndpoint; renderDatePopover(); });
      });
      datePopover.querySelectorAll('[data-drp-nav]').forEach((btn) => {
        btn.addEventListener('click', () => {
          let m = viewJMonth + Number(btn.dataset.drpNav);
          let y = viewJYear;
          if (m < 1) { m = 12; y -= 1; } else if (m > 12) { m = 1; y += 1; }
          viewJYear = y; viewJMonth = m;
          renderDatePopover();
        });
      });
      const monthSel = datePopover.querySelector('[data-drp-month]');
      const yearSel = datePopover.querySelector('[data-drp-year]');
      if (monthSel) monthSel.addEventListener('change', () => { viewJMonth = Number(monthSel.value); renderDatePopover(); });
      if (yearSel) yearSel.addEventListener('change', () => { viewJYear = Number(yearSel.value); renderDatePopover(); });
      if (typeof window.initCustomSelects === 'function') window.initCustomSelects(datePopover);
      datePopover.querySelectorAll('[data-drp-day]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const clicked = btn.dataset.drpDay;
          let from = dateFrom;
          let to = dateTo;
          if (drpActiveEndpoint === 'from' || !from || (from && to && clicked < from)) {
            from = clicked; to = clicked; drpActiveEndpoint = 'to';
          } else {
            to = clicked;
            if (to < from) { const tmp = from; from = to; to = tmp; }
            drpActiveEndpoint = 'from';
          }
          showCompareResults = false;
          setDateRange(from, to, 'custom');
          apply(true);
          renderDatePopover();
        });
      });
      datePopover.querySelectorAll('[data-drp-compare]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mode = btn.dataset.drpCompare;
          dateCompare = dateCompare === mode ? 'none' : mode;
          showCompareResults = false;
          apply(true);
          renderDatePopover();
        });
      });
    }

    function closeVersePopover() {
      if (!versePopover || !verseTrigger) return;
      closeAnimated(versePopover, { duration: 240 });
      verseTrigger.setAttribute('aria-expanded', 'false');
    }

    function setSelectedVerse(val) {
      selectedVerse = val || '';
      const activeBtn = verseList ? verseList.querySelector(`[data-verse-value="${CSS.escape(selectedVerse)}"]`) : null;
      if (verseLabel) {
        verseLabel.textContent = (activeBtn && activeBtn.dataset.verseText) || defaultVerseText;
      }
      if (verseTrigger) verseTrigger.classList.toggle('is-filtered', Boolean(selectedVerse));
      if (verseClear) verseClear.hidden = !selectedVerse;
      if (verseList) {
        verseList.querySelectorAll('[data-verse-value]').forEach((btn) => {
          btn.classList.toggle('is-active', btn.dataset.verseValue === selectedVerse);
        });
      }
    }

    function filterVerseOptions(rawQ) {
      if (!verseList) return;
      const nq = (rawQ || '').trim().toLowerCase();
      let visibleCount = 0;
      verseList.querySelectorAll('[data-verse-value]').forEach((btn) => {
        if (!btn.dataset.verseValue) {
          btn.hidden = Boolean(nq);
          if (!btn.hidden) visibleCount += 1;
          return;
        }
        const hay = (btn.dataset.verseSearch || btn.textContent || '').toLowerCase();
        const match = !nq || hay.includes(nq);
        btn.hidden = !match;
        if (match) visibleCount += 1;
      });
      if (verseEmpty) verseEmpty.hidden = visibleCount > 0;
    }

    const params = new URLSearchParams(window.location.search);
    if (params.get('page')) currentPage = Math.max(1, parseInt(params.get('page'), 10) || 1);
    if (qInput && params.get('q')) qInput.value = params.get('q');
    if (params.get('verse') && verseList && verseList.querySelector(`[data-verse-value="${CSS.escape(params.get('verse'))}"]`)) {
      setSelectedVerse(params.get('verse'));
    }
    if (params.get('from') || params.get('to')) {
      setDateRange(params.get('from') || '', params.get('to') || '');
    }
    if (params.get('compare') === 'prev' || params.get('compare') === 'yoy') {
      dateCompare = params.get('compare');
    }
    if (typeSel && params.get('type') && Array.from(typeSel.options).some((o) => o.value === params.get('type'))) {
      typeSel.value = params.get('type');
    }
    if (catSel && params.get('category') && Array.from(catSel.options).some((o) => o.value === params.get('category'))) {
      catSel.value = params.get('category');
    }
    if (sortSel && params.get('sort') && Array.from(sortSel.options).some((o) => o.value === params.get('sort'))) {
      sortSel.value = params.get('sort');
    }

    const scoreCard = (card, nq) => {
      if (!nq) return 0;
      const t = (card.dataset.title || '').toLowerCase();
      const s = (card.dataset.search || '').toLowerCase();
      let sc = 0;
      if (t === nq) sc += 100;
      else if (t.startsWith(nq)) sc += 60;
      else if (t.includes(nq)) sc += 30;
      if (s.includes(nq)) sc += 10;
      return sc;
    };

    const apply = (syncUrl, keepPage = false) => {
      if (!keepPage) currentPage = 1;
      const q = normalizeLivePersian(qInput?.value || '');
      const qTerms = q.split(' ').filter(Boolean);
      const verse = selectedVerse;
      const type = typeSel?.value || '';
      const cat = catSel?.value || '';
      const sort = sortSel?.value || 'relevance';

      const filterCardsForRange = (fromStr, toStr) => {
        const list = [];
        cards.forEach((card) => {
          const hay = card.dataset.search || '';
          const matchQ = qTerms.length === 0 || qTerms.every((term) => hay.includes(term));
          const cardRefs = card.dataset.refs || '';
          const matchV =
            !verse ||
            (verse.includes('.')
              ? cardRefs.includes(`|${verse}|`)
              : cardRefs.includes(`|${bookUsfm}.${verse}.`) || cardRefs.includes(`|${bookUsfm}.${verse}|`));
          const cardDate = (card.dataset.date || '').slice(0, 10);
          const matchD =
            (!fromStr || (cardDate && cardDate >= fromStr)) &&
            (!toStr || (cardDate && cardDate <= toStr));
          const matchT = !type || card.dataset.type === type;
          const matchC = !cat || (card.dataset.categories || '').includes(`|${cat}|`);
          if (matchQ && matchV && matchD && matchT && matchC) list.push(card);
        });
        return list;
      };

      const undatedVisible = filterCardsForRange('', '');
      contentDates.clear();
      const matchedYears = [];
      undatedVisible.forEach((c) => {
        const d = (c.dataset.date || '').slice(0, 10);
        if (d) {
          contentDates.add(d);
          const jy = isoToJ(d)?.y;
          if (jy && jy >= 1380 && jy <= todayJ.y) matchedYears.push(jy);
        }
      });
      minJYear = matchedYears.length ? Math.min(...matchedYears) : todayJ.y;
      if (viewJYear < minJYear) viewJYear = minJYear;
      if (datePopover && !datePopover.hidden) renderDatePopover();

      const primaryVisible = filterCardsForRange(dateFrom, dateTo);
      const compRange = resolveCompareRange(dateFrom, dateTo, dateCompare);
      const compVisible = compRange ? filterCardsForRange(compRange.from, compRange.to) : null;

      if (compareBannerEl) {
        if (compRange && compVisible) {
          const pCount = primaryVisible.length;
          const cCount = compVisible.length;
          const diff = pCount - cCount;
          const sign = diff > 0 ? '+' : '';
          const pct = cCount > 0 ? fmtNum(` (${sign}${Math.round((diff / cCount) * 100)}%)`) : '';
          const modeLabel = dateCompare === 'yoy' ? 'سال گذشته' : 'بازه قبلی';
          compareBannerEl.hidden = false;
          compareBannerEl.innerHTML = `
            <div class="search-compare-stats">
              <strong>${modeLabel}:</strong>
              <span>${formatShortRange(compRange.from, compRange.to)} ← <strong>${fmtNum(cCount)}</strong> نتیجه</span>
              <span class="search-compare-delta">${sign}${fmtNum(diff)}${pct}</span>
            </div>
            <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary btn-sm" data-bible-toggle-compare>
                ${showCompareResults ? 'نمایش بازه اصلی' : 'نمایش نتایج مقایسه'}
              </button>
              <button type="button" class="btn btn-secondary btn-sm" data-bible-clear-compare>خاموش کردن مقایسه</button>
            </div>
          `;
          compareBannerEl.querySelector('[data-bible-toggle-compare]')?.addEventListener('click', () => {
            showCompareResults = !showCompareResults;
            apply(false);
          });
          compareBannerEl.querySelector('[data-bible-clear-compare]')?.addEventListener('click', () => {
            dateCompare = 'none';
            showCompareResults = false;
            apply(true);
            if (datePopover && !datePopover.hidden) renderDatePopover();
          });
        } else {
          compareBannerEl.hidden = true;
          compareBannerEl.innerHTML = '';
        }
      }

      const visible = showCompareResults && compVisible ? compVisible : primaryVisible;
      visible.sort((a, b) => {
        if (sort === 'date_asc') return (a.dataset.date || '').localeCompare(b.dataset.date || '');
        if (sort === 'title_asc') return (a.dataset.title || '').localeCompare(b.dataset.title || '', 'fa');
        if (sort === 'title_desc') return (b.dataset.title || '').localeCompare(a.dataset.title || '', 'fa');
        if (sort === 'relevance' && q) {
          const diff = scoreCard(b, q) - scoreCard(a, q);
          if (diff !== 0) return diff;
        }
        return (b.dataset.date || '').localeCompare(a.dataset.date || '');
      });
      visible.forEach((card) => grid.appendChild(card));

      root.dataset.matchedCount = String(visible.length);
      root.dataset.filterType = type || '';
      root.dataset.filterVerse = verse || '';
      root.dataset.filterCat = cat || '';
      root.dataset.filterFrom = showCompareResults && compRange ? compRange.from : dateFrom || '';
      root.dataset.filterTo = showCompareResults && compRange ? compRange.to : dateTo || '';

      if (verseList) {
        const activeFrom = showCompareResults && compRange ? compRange.from : dateFrom;
        const activeTo = showCompareResults && compRange ? compRange.to : dateTo;
        const liveChCounts = new Map();
        cards.forEach((card) => {
          const hay = card.dataset.search || '';
          const matchQ = qTerms.length === 0 || qTerms.every((term) => hay.includes(term));
          const cardDate = (card.dataset.date || '').slice(0, 10);
          const matchD = (!activeFrom || (cardDate && cardDate >= activeFrom)) && (!activeTo || (cardDate && cardDate <= activeTo));
          const matchT = !type || card.dataset.type === type;
          const matchC = !cat || (card.dataset.categories || '').includes(`|${cat}|`);
          if (!matchQ || !matchD || !matchT || !matchC) return;
          const refs = (card.dataset.refs || '').split('|').filter(Boolean);
          const seenCh = new Set();
          refs.forEach((ref) => {
            const m = ref.match(/^([A-Z0-9]+)\.(\d+)/);
            if (m && m[1] === bookUsfm && !seenCh.has(m[2])) {
              seenCh.add(m[2]);
              liveChCounts.set(m[2], (liveChCounts.get(m[2]) || 0) + 1);
            }
          });
        });
        verseList.querySelectorAll('[data-verse-value]').forEach((btn) => {
          const val = btn.dataset.verseValue || '';
          if (!val) return;
          const chKey = val.split('.')[0];
          const cnt = liveChCounts.get(chKey) || 0;
          btn.classList.toggle('is-empty', cnt === 0);
          btn.disabled = cnt === 0 && selectedVerse !== val;
          let badge = btn.querySelector('.book-chapter-badge');
          if (cnt > 0) {
            if (!badge) {
              badge = document.createElement('span');
              badge.className = 'book-chapter-badge';
              btn.appendChild(badge);
            }
            badge.textContent = fmtNum(cnt);
          } else if (badge) {
            badge.remove();
          }
        });
      }
      const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
      if (currentPage > totalPages) currentPage = totalPages;
      const pageSlice = visible.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
      const pageSet = new Set(pageSlice);
      cards.forEach((card) => {
        card.hidden = !pageSet.has(card);
      });

      if (paginationEl) {
        if (totalPages <= 1) {
          paginationEl.innerHTML = '';
        } else {
          const chevronLeft = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
          const chevronRight = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
          const buttons = [];
          if (currentPage > 1) {
            buttons.push(`<button type="button" class="page-link" data-bible-page="${currentPage - 1}">${chevronRight} قبلی</button>`);
          }
          const start = Math.max(1, currentPage - 2);
          const end = Math.min(totalPages, currentPage + 2);
          for (let p = start; p <= end; p += 1) {
            buttons.push(
              `<button type="button" class="page-link" data-bible-page="${p}" ${p === currentPage ? 'aria-current="page"' : ''}>${fmtNum(p)}</button>`
            );
          }
          if (currentPage < totalPages) {
            buttons.push(`<button type="button" class="page-link" data-bible-page="${currentPage + 1}">بعدی ${chevronLeft}</button>`);
          }
          paginationEl.innerHTML = buttons.join('');
          paginationEl.querySelectorAll('[data-bible-page]').forEach((btn) => {
            btn.addEventListener('click', () => {
              currentPage = Number(btn.dataset.biblePage);
              apply(true, true);
              grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
          });
        }
      }

      if (countEl) countEl.textContent = tpl.replace('{n}', fmtNum(visible.length));
      if (emptyEl) emptyEl.hidden = visible.length > 0;
      const dirty = Boolean(q || verse || dateFrom || dateTo || dateCompare !== 'none' || type || cat || sort !== 'relevance');
      resetBtns.forEach((btn) => {
        if (btn.closest('.bible-filter-bar')) {
          if (dirty) openAnimated(btn);
          else closeAnimated(btn, { duration: 240 });
        }
      });

      if (syncUrl) {
        const next = new URLSearchParams();
        if (q) next.set('q', q);
        if (verse) next.set('verse', verse);
        if (dateFrom) next.set('from', dateFrom);
        if (dateTo) next.set('to', dateTo);
        if (dateCompare !== 'none') next.set('compare', dateCompare);
        if (type) next.set('type', type);
        if (cat) next.set('category', cat);
        if (sort !== 'relevance') next.set('sort', sort);
        if (currentPage > 1) next.set('page', String(currentPage));
        const qs = next.toString();
        window.history.replaceState(null, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
      }
    };

    if (verseClear) {
      verseClear.addEventListener('click', (e) => {
        e.stopPropagation();
        setSelectedVerse('');
        apply(true);
      });
    }

    if (verseTrigger && versePopover) {
      versePopover.addEventListener('click', (e) => e.stopPropagation());
      verseTrigger.addEventListener('click', () => {
        const opening = versePopover.hidden || !versePopover.classList.contains('is-open');
        closeDatePopover();
        if (opening) openAnimated(versePopover);
        else closeAnimated(versePopover, { duration: 240 });
        verseTrigger.setAttribute('aria-expanded', String(opening));
        if (opening) {
          const activeBook = versePopover.querySelector('[data-book-active="1"]');
          if (activeBook) activeBook.scrollIntoView({ block: 'nearest' });
          if (verseSearch) {
            verseSearch.value = '';
            filterVerseOptions('');
            verseSearch.focus();
          }
        }
      });
      if (verseClose) {
        verseClose.addEventListener('click', () => {
          closeVersePopover();
          verseTrigger.focus();
        });
      }
      if (verseSearch) {
        verseSearch.addEventListener('input', () => filterVerseOptions(verseSearch.value));
      }
      if (verseList) {
        verseList.querySelectorAll('[data-verse-value]').forEach((btn) => {
          btn.addEventListener('click', () => {
            setSelectedVerse(btn.dataset.verseValue || '');
            closeVersePopover();
            apply(true);
          });
        });
      }
      document.addEventListener('click', (e) => {
        if (!versePopover.hidden && e.target.isConnected && !e.target.closest('[data-bible-verse-picker]')) {
          closeVersePopover();
        }
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !versePopover.hidden) {
          closeVersePopover();
          verseTrigger.focus();
        }
      });
    }

    if (dateClear) {
      dateClear.addEventListener('click', (e) => {
        e.stopPropagation();
        drpActiveEndpoint = 'from';
        dateCompare = 'none';
        showCompareResults = false;
        setDateRange('', '', 'allTime');
        apply(true);
        if (datePopover && !datePopover.hidden) renderDatePopover();
      });
    }

    if (dateTrigger && datePopover) {
      datePopover.addEventListener('click', (e) => e.stopPropagation());
      dateTrigger.addEventListener('click', () => {
        const opening = datePopover.hidden || !datePopover.classList.contains('is-open');
        closeVersePopover();
        if (opening) openAnimated(datePopover);
        else closeAnimated(datePopover, { duration: 240 });
        dateTrigger.setAttribute('aria-expanded', String(opening));
        if (opening) renderDatePopover();
      });
      document.addEventListener('click', (e) => {
        if (!datePopover.hidden && e.target.isConnected && !e.target.closest('[data-bible-date-picker]')) {
          closeDatePopover();
        }
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !datePopover.hidden) {
          closeDatePopover();
          dateTrigger.focus();
        }
      });
    }

    qInput?.addEventListener('input', () => apply(true));
    qInput?.addEventListener('search', () => apply(true));
    qInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        apply(true);
      }
    });
    submitBtn?.addEventListener('click', () => apply(true));
    [typeSel, catSel, sortSel].forEach((el) => el?.addEventListener('change', () => apply(true)));
    resetBtns.forEach((btn) =>
      btn.addEventListener('click', () => {
        if (qInput) qInput.value = '';
        setSelectedVerse('');
        drpActiveEndpoint = 'from';
        dateCompare = 'none';
        showCompareResults = false;
        setDateRange('', '', 'allTime');
        if (typeSel) {
          typeSel.value = '';
          typeSel.dispatchEvent(new Event('change', { bubbles: true }));
        }
        if (catSel) {
          catSel.value = '';
          catSel.dispatchEvent(new Event('change', { bubbles: true }));
        }
        if (sortSel) {
          sortSel.value = 'relevance';
          sortSel.dispatchEvent(new Event('change', { bubbles: true }));
        }
        apply(true);
      })
    );
    apply(false, true);
  }

  /** Adds tactile cross-device press feedback for buttons on desktop, tablet, and mobile. */
  function initButtonPressEffects() {
    if (prefersReducedMotion()) return;
    const BTN_SELECTOR =
      'button, a.btn, .icon-btn, .page-link, .dev-portal-tab, .code-tab, .translation-card, .share-btn';
    document.addEventListener(
      'pointerdown',
      (e) => {
        const target = e.target.closest?.(BTN_SELECTOR);
        if (!target || target.disabled || target.getAttribute('aria-disabled') === 'true') return;
        target.classList.remove('is-pressed');
        void target.offsetWidth;
        target.classList.add('is-pressed');
        window.clearTimeout(target._pressTimer);
        target._pressTimer = window.setTimeout(() => {
          target.classList.remove('is-pressed');
        }, 440);
      },
      { passive: true }
    );
  }

  document.addEventListener('DOMContentLoaded', () => {
    initCookieConsent();
    initThemeToggle();
    initButtonPressEffects();
    initMobileDrawer();
    initYouTubePlaceholders();
    initTranslationSelectors();
    initModals();
    initScrollEnhancements();
    initLiveSearchDropdowns();
    (function initDesktopTooltips() {
      const upgradeTitle = (el) => {
        if (!el || el.tagName === 'IFRAME' || el.hasAttribute('data-tooltip')) return;
        const t = el.getAttribute('title');
        if (!t) return;
        el.setAttribute('data-tooltip', t);
        el.removeAttribute('title');
      };
      document.querySelectorAll('[title]:not(iframe)').forEach(upgradeTitle);
      document.addEventListener('mouseover', (e) => {
        const target = e.target.closest?.('[title]:not(iframe)');
        if (target) upgradeTitle(target);
      });
      document.addEventListener('focusin', (e) => {
        const target = e.target.closest?.('[title]:not(iframe)');
        if (target) upgradeTitle(target);
      });
    })();
  function initSectionFilter() {
    const toggleBtn = document.querySelector('[data-section-filter-toggle]');
    const panel = document.getElementById('section-filter-panel');
    const root = document.querySelector('[data-section-filter-root]');
    const grid = document.querySelector('[data-section-grid]');
    if (!toggleBtn || !panel || !root || !grid) return;

    const qInput = root.querySelector('[data-section-q]');
    const typeSel = root.querySelector('[data-section-type]');
    const catSel = root.querySelector('[data-section-category]');
    const sortSel = root.querySelector('[data-section-sort]');
    const submitBtn = root.querySelector('[data-section-submit]');
    const countEl = root.querySelector('[data-section-count]');
    const compareBannerEl = root.querySelector('[data-section-compare-banner]');
    const bookPicker = root.querySelector('[data-section-book-picker]');
    const bookTrigger = bookPicker ? bookPicker.querySelector('[data-section-book-trigger]') : null;
    const bookLabel = bookPicker ? bookPicker.querySelector('[data-section-book-label]') : null;
    const bookClear = bookPicker ? bookPicker.querySelector('[data-section-book-clear]') : null;
    const bookPopover = bookPicker ? bookPicker.querySelector('[data-section-book-popover]') : null;
    const bookSearch = bookPicker ? bookPicker.querySelector('[data-section-book-search]') : null;
    const bookClose = bookPicker ? bookPicker.querySelector('[data-section-book-close]') : null;
    const bookList = bookPicker ? bookPicker.querySelector('[data-section-book-list]') : null;
    const bookEmpty = bookPicker ? bookPicker.querySelector('[data-section-book-empty]') : null;
    const bookChapters = bookPicker ? bookPicker.querySelector('[data-section-book-chapters]') : null;
    const datePicker = root.querySelector('[data-section-date-picker]');
    const dateTrigger = datePicker ? datePicker.querySelector('[data-section-date-trigger]') : null;
    const dateLabel = datePicker ? datePicker.querySelector('[data-section-date-label]') : null;
    const dateRangeLabel = datePicker ? datePicker.querySelector('[data-section-date-range]') : null;
    const dateClear = datePicker ? datePicker.querySelector('[data-section-date-clear]') : null;
    const datePopover = datePicker ? datePicker.querySelector('[data-section-date-popover]') : null;
    const emptyEl = document.querySelector('[data-section-empty]');
    const paginationEl = document.querySelector('[data-section-pagination]');
    const resetBtns = Array.from(document.querySelectorAll('[data-section-reset]'));

    const initialGridHtml = grid.innerHTML;
    const initialPaginationHtml = paginationEl ? paginationEl.innerHTML : '';
    const scope = root.dataset.sectionScope || '';
    const tpl = root.dataset.countTpl || '{n}';
    const PAGE_SIZE = 12;

    let datePreset = 'allTime';
    let dateFrom = '';
    let dateTo = '';
    let dateCompare = 'none';
    let showCompareResults = false;
    let selectedBook = 'all';
    let selectedChapter = 0;
    let currentPage = 1;
    let drpActiveEndpoint = 'from';
    const chapterCounts = new Map();
    let chapterCountsReady = false;

    function closeBookPopover() {
      if (!bookPopover || !bookTrigger) return;
      closeAnimated(bookPopover, { duration: 240 });
      bookTrigger.setAttribute('aria-expanded', 'false');
    }

    function updateBookDisplay(bookCode, chapterNum) {
      if (!bookLabel || !bookTrigger) return;
      const btn = bookList ? bookList.querySelector(`[data-book="${CSS.escape(bookCode || 'all')}"]`) : null;
      const baseText = (btn && btn.dataset.bookLabel) || 'همه کتاب‌های مقدس';
      const isFiltered = Boolean(bookCode && bookCode !== 'all');
      bookLabel.textContent = isFiltered && chapterNum > 0 ? `${baseText} ${toFaDigits(chapterNum)}` : baseText;
      bookTrigger.classList.toggle('is-filtered', isFiltered);
      if (bookClear) bookClear.hidden = !isFiltered;
      if (bookList) {
        bookList.querySelectorAll('[data-book]').forEach((b) => {
          b.classList.toggle('is-active', b.dataset.book === (bookCode || 'all'));
        });
      }
    }

    function renderBookChapters(bookCode, activeChapter = 0) {
      if (!bookChapters) return;
      if (!bookCode || bookCode === 'all') {
        bookChapters.innerHTML = '<p class="book-chapters-empty">یک کتاب را از سمت راست انتخاب کنید تا فصل‌ها نمایش داده شوند.</p>';
        return;
      }
      const bookBtn = bookList ? bookList.querySelector(`[data-book="${CSS.escape(bookCode)}"]`) : null;
      const labelText = (bookBtn && bookBtn.dataset.bookLabel) || bookCode;
      const chaptersCount = Number((bookBtn && bookBtn.dataset.bookChapters) || 0);
      const gridHtml = Array.from({ length: chaptersCount }, (_, i) => {
        const ch = i + 1;
        const cnt = chapterCounts.get(`${bookCode}.${ch}`) || 0;
        const badgeHtml = cnt > 0 ? `<span class="book-chapter-badge">${toFaDigits(cnt)}</span>` : '';
        return `<button type="button" class="book-chapter-btn${activeChapter === ch ? ' is-active' : ''}${cnt === 0 ? ' is-empty' : ''}" data-chapter="${ch}"${cnt === 0 && activeChapter !== ch ? ' disabled' : ''}>${toFaDigits(ch)}${badgeHtml}</button>`;
      }).join('');
      bookChapters.innerHTML = `
        <div class="book-chapters-head">
          <h4 class="book-chapters-title">${escapeHtml(labelText)} · ${toFaDigits(chaptersCount)} فصل</h4>
          <button type="button" class="book-chapters-all${!activeChapter ? ' is-active' : ''}" data-chapter="0">همه فصل‌ها</button>
        </div>
        <div class="book-chapters-grid">${gridHtml}</div>
      `;
      bookChapters.querySelectorAll('[data-chapter]').forEach((chBtn) => {
        chBtn.addEventListener('click', () => {
          selectedBook = bookCode;
          selectedChapter = Number(chBtn.dataset.chapter) || 0;
          updateBookDisplay(selectedBook, selectedChapter);
          closeBookPopover();
          apply(true);
        });
      });
    }

    function syncBookPickerVisibility(_typeValue) {
      if (!bookPicker) return;
      bookPicker.hidden = false;
    }

    function filterBookOptions(rawQuery) {
      if (!bookList) return;
      const q = normalizeLivePersian(rawQuery || '');
      let visibleCount = 0;
      let otVisible = 0;
      let ntVisible = 0;
      bookList.querySelectorAll('[data-book]').forEach((btn) => {
        if (btn.dataset.book === 'all') {
          btn.hidden = Boolean(q);
          if (!btn.hidden) visibleCount += 1;
          return;
        }
        const hay = normalizeLivePersian(btn.dataset.bookSearch || btn.textContent || '');
        const match = !q || hay.includes(q);
        btn.hidden = !match;
        if (match) {
          visibleCount += 1;
          if (btn.dataset.bookTestament === 'OT') otVisible += 1;
          if (btn.dataset.bookTestament === 'NT') ntVisible += 1;
        }
      });
      const otHeading = bookList.querySelector('[data-book-group="OT"]');
      const ntHeading = bookList.querySelector('[data-book-group="NT"]');
      if (otHeading) otHeading.hidden = otVisible === 0;
      if (ntHeading) ntHeading.hidden = ntVisible === 0;
      if (bookEmpty) bookEmpty.hidden = visibleCount > 0;
    }

    async function ensureChapterCounts(filterState = null) {
      const index = await getLiveSearchIndex();
      syncSectionMinJYear(index);
      chapterCounts.clear();
      const bCounts = new Map();
      const qNorm = normalizeLivePersian(filterState?.q || qInput?.value || '');
      const qTerms = qNorm ? qNorm.split(' ').filter(Boolean) : [];
      const fType = filterState?.type !== undefined ? filterState.type : (typeSel ? typeSel.value : '');
      const fCat = filterState?.cat !== undefined ? filterState.cat : (catSel ? catSel.value : 'all');
      const fFrom = filterState?.from !== undefined ? filterState.from : dateFrom;
      const fTo = filterState?.to !== undefined ? filterState.to : dateTo;
      (index || []).forEach((item) => {
        const itemType =
          item.type === 'video' &&
          (/#shorts?\b/i.test(`${item.title || ''} ${item.description || ''}`) || String(item.url || '').includes('/s-'))
            ? 'short'
            : item.type;
        if (scope === 'videos') {
          if (itemType !== 'video' && itemType !== 'short') return;
          if (fType === 'bible') {
            if (!(item.bibleBooks && item.bibleBooks.length > 0)) return;
          } else if (fType && fType !== 'all' && itemType !== fType) {
            return;
          }
        } else if (scope === 'devotionals') {
          if (itemType !== 'devotional') return;
        } else if (scope === 'posts') {
          if (itemType !== 'post' && itemType !== 'article') return;
        }
        if (fCat && fCat !== 'all' && !(item.categories || []).includes(fCat)) return;
        const d = (item.date || '').slice(0, 10);
        if (fFrom && d < fFrom) return;
        if (fTo && d > fTo) return;
        if (qTerms.length && !itemMatchesTerms(item, qTerms, normalizeLivePersian)) return;
        (item.bibleBooks || []).forEach((bk) => {
          bCounts.set(bk, (bCounts.get(bk) || 0) + 1);
        });
        (item.bibleChapters || []).forEach((chRef) => {
          chapterCounts.set(chRef, (chapterCounts.get(chRef) || 0) + 1);
        });
      });
      if (bookList) {
        bookList.querySelectorAll('[data-book]').forEach((btn) => {
          const code = btn.dataset.book || '';
          if (!code || code === 'all') return;
          const cnt = bCounts.get(code) || 0;
          btn.classList.toggle('is-empty', cnt === 0);
          btn.disabled = cnt === 0 && selectedBook !== code;
        });
      }
      chapterCountsReady = true;
    }

    const MONTHS_FA = [
      'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
      'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند',
    ];
    const DOW_FA = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
    const DRP_PRESETS = [
      { id: 'today', label: 'امروز' },
      { id: 'yesterday', label: 'دیروز' },
      { id: 'last7', label: '۷ روز گذشته' },
      { id: 'last30', label: '۳۰ روز گذشته' },
      { id: 'last90', label: '۹۰ روز گذشته' },
      { id: 'lastMonth', label: 'ماه گذشته' },
      { id: 'lastYear', label: 'سال گذشته' },
      { id: 'weekToDate', label: 'هفته جاری' },
      { id: 'monthToDate', label: 'ماه جاری' },
      { id: 'yearToDate', label: 'امسال' },
      { id: 'allTime', label: 'همه زمان‌ها' },
    ];
    const div = (a, b) => Math.trunc(a / b);
    const isJalaliLeap = (jy) => {
      const r = ((((jy - (jy > 0 ? 474 : 473)) % 2820) + 2820) % 2820) + 474;
      return (((r + 38) * 682) % 2816) < 682;
    };
    const jalaliMonthDays = (jy, jm) => {
      if (jm <= 6) return 31;
      if (jm <= 11) return 30;
      return isJalaliLeap(jy) ? 30 : 29;
    };
    const gregorianToJalali = (gy, gm, gd) => {
      const gDaysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      const gy2 = gm > 2 ? gy + 1 : gy;
      let days = 355666 + 365 * gy + div(gy2 + 3, 4) - div(gy2 + 99, 100) + div(gy2 + 399, 400) + gd;
      for (let i = 0; i < gm - 1; i += 1) days += gDaysInMonth[i];
      let jy = -1595 + 33 * div(days, 12053);
      days %= 12053;
      jy += 4 * div(days, 1461);
      days %= 1461;
      if (days > 365) { jy += div(days - 1, 365); days = (days - 1) % 365; }
      const jm = days < 186 ? 1 + div(days, 31) : 7 + div(days - 186, 30);
      const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
      return { y: jy, m: jm, d: jd };
    };
    const jalaliToGregorian = (jy, jm, jd) => {
      const jy1 = jy + 1595;
      let days = -355668 + 365 * jy1 + div(jy1, 33) * 8 + div((jy1 % 33) + 3, 4) + jd + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
      let gy = 400 * div(days, 146097);
      days %= 146097;
      if (days > 36524) {
        gy += 100 * div(days - 1, 36524);
        days = (days - 1) % 36524;
        if (days >= 365) days += 1;
      }
      gy += 4 * div(days, 1461);
      days %= 1461;
      if (days > 365) { gy += div(days - 1, 365); days = (days - 1) % 365; }
      let gd = days + 1;
      const salA = [0, 31, (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      let gm = 1;
      while (gm <= 12 && gd > salA[gm]) { gd -= salA[gm]; gm += 1; }
      return { y: gy, m: gm, d: gd };
    };
    const pad2 = (n) => String(n).padStart(2, '0');
    const toIso = (y, m, d) => `${y}-${pad2(m)}-${pad2(d)}`;
    const parseIso = (s) => {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
      return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) } : null;
    };
    const jalaliToIso = (jy, jm, jd) => {
      const g = jalaliToGregorian(jy, jm, jd);
      return toIso(g.y, g.m, g.d);
    };
    const isoToJalali = (iso) => {
      const g = parseIso(iso);
      return g ? gregorianToJalali(g.y, g.m, g.d) : null;
    };
    const addDaysIso = (iso, delta) => {
      const p = parseIso(iso);
      if (!p) return '';
      const dt = new Date(Date.UTC(p.y, p.m - 1, p.d + delta));
      return toIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
    };
    const shiftJalaliYear = (iso, deltaYears) => {
      const j = isoToJalali(iso);
      if (!j) return iso;
      const targetY = j.y + deltaYears;
      return jalaliToIso(targetY, j.m, Math.min(j.d, jalaliMonthDays(targetY, j.m)));
    };
    const todayIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const todayJalali = isoToJalali(todayIso);
    let minJYear = todayJalali.y - 5;
    const contentDates = new Set();
    function syncSectionMinJYear(index) {
      contentDates.clear();
      const qNorm = normalizeLivePersian(qInput?.value || '');
      const qTerms = qNorm ? qNorm.split(' ').filter(Boolean) : [];
      const fType = typeSel ? typeSel.value : 'all';
      const fCat = catSel ? catSel.value : 'all';
      const idxYears = [];
      (index || []).forEach((it) => {
        const itemType =
          it.type === 'video' &&
          (/#shorts?\b/i.test(`${it.title || ''} ${it.description || ''}`) || String(it.url || '').includes('/s-'))
            ? 'short'
            : it.type;
        if (scope === 'devotionals' && itemType !== 'devotional') return;
        if (scope === 'posts' && itemType !== 'post' && itemType !== 'article') return;
        if (scope === 'videos') {
          if (itemType !== 'video' && itemType !== 'short') return;
          if (fType && fType !== 'all' && itemType !== fType) return;
        }
        if (selectedBook && selectedBook !== 'all' && !(it.bibleBooks || []).includes(selectedBook)) return;
        if (selectedBook && selectedBook !== 'all' && selectedChapter > 0 && !(it.bibleChapters || []).includes(`${selectedBook}.${selectedChapter}`)) return;
        if (fCat && fCat !== 'all' && !(it.categories || []).includes(fCat)) return;
        if (qTerms.length && !itemMatchesTerms(it, qTerms, normalizeLivePersian)) return;
        const d = String(it.date || '').slice(0, 10);
        if (d) {
          contentDates.add(d);
          const jy = isoToJalali(d)?.y;
          if (jy && jy >= 1380 && jy <= todayJalali.y) idxYears.push(jy);
        }
      });
      minJYear = idxYears.length ? Math.min(...idxYears) : todayJalali.y - 5;
      if (viewYear < minJYear) viewYear = minJYear;
    }
    let viewYear = todayJalali.y;
    let viewMonth = todayJalali.m;

    const formatDisplayDate = (iso) => {
      const j = isoToJalali(iso);
      return j ? `${toFaDigits(j.d)} ${MONTHS_FA[j.m - 1]} ${toFaDigits(j.y)}` : '';
    };
    const formatShortRange = (from, to) => {
      if (!from && !to) return '';
      if (from && to) {
        if (from === to) return formatDisplayDate(from);
        return `${formatDisplayDate(from)} تا ${formatDisplayDate(to)}`;
      }
      return from ? `از ${formatDisplayDate(from)}` : `تا ${formatDisplayDate(to)}`;
    };

    function resolvePresetRange(id) {
      const j = todayJalali;
      switch (id) {
        case 'today': return { from: todayIso, to: todayIso };
        case 'yesterday': { const y = addDaysIso(todayIso, -1); return { from: y, to: y }; }
        case 'last7': return { from: addDaysIso(todayIso, -6), to: todayIso };
        case 'last30': return { from: addDaysIso(todayIso, -29), to: todayIso };
        case 'last90': return { from: addDaysIso(todayIso, -89), to: todayIso };
        case 'lastMonth': {
          const lm = j.m === 1 ? 12 : j.m - 1;
          const ly = j.m === 1 ? j.y - 1 : j.y;
          return { from: jalaliToIso(ly, lm, 1), to: jalaliToIso(ly, lm, jalaliMonthDays(ly, lm)) };
        }
        case 'lastYear': return { from: jalaliToIso(j.y - 1, 1, 1), to: jalaliToIso(j.y - 1, 12, jalaliMonthDays(j.y - 1, 12)) };
        case 'weekToDate': {
          const g = parseIso(todayIso);
          const dow = (new Date(Date.UTC(g.y, g.m - 1, g.d)).getUTCDay() + 1) % 7;
          return { from: addDaysIso(todayIso, -dow), to: todayIso };
        }
        case 'monthToDate': return { from: jalaliToIso(j.y, j.m, 1), to: todayIso };
        case 'yearToDate': return { from: jalaliToIso(j.y, 1, 1), to: todayIso };
        default: return { from: '', to: '' };
      }
    }

    function resolveCompareRange(from, to, mode) {
      if (!from || !to || mode === 'none') return null;
      if (mode === 'yoy') {
        return { from: shiftJalaliYear(from, -1), to: shiftJalaliYear(to, -1) };
      }
      const pf = parseIso(from);
      const pt = parseIso(to);
      if (!pf || !pt) return null;
      const msPerDay = 86400000;
      const t1 = Date.UTC(pf.y, pf.m - 1, pf.d);
      const t2 = Date.UTC(pt.y, pt.m - 1, pt.d);
      const span = Math.max(1, Math.round((t2 - t1) / msPerDay) + 1);
      return { from: addDaysIso(from, -span), to: addDaysIso(from, -1) };
    }

    function closeDatePopover() {
      if (!datePopover || !dateTrigger) return;
      closeAnimated(datePopover, { duration: 240 });
      dateTrigger.setAttribute('aria-expanded', 'false');
    }

    function updateDateTrigger() {
      if (!dateTrigger || !dateLabel) return;
      const presetObj = DRP_PRESETS.find((pr) => pr.id === datePreset);
      const hasFilter = Boolean(dateFrom || dateTo);
      dateLabel.textContent = presetObj ? presetObj.label : 'بازه دلخواه';
      if (dateRangeLabel) {
        dateRangeLabel.textContent = hasFilter ? formatShortRange(dateFrom, dateTo) : '';
        dateRangeLabel.hidden = !hasFilter;
      }
      dateTrigger.classList.toggle('is-filtered', hasFilter);
      if (dateClear) dateClear.hidden = !hasFilter;
    }

    function setDateRange(from, to, presetId) {
      let f = (from || '').trim();
      let t = (to || '').trim();
      if (f && t && f > t) { const tmp = f; f = t; t = tmp; }
      dateFrom = f;
      dateTo = t;
      datePreset = presetId || (dateFrom || dateTo ? 'custom' : 'allTime');
      if (dateFrom) {
        const j = isoToJalali(dateFrom);
        if (j) { viewYear = j.y; viewMonth = j.m; }
      }
      updateDateTrigger();
    }

    function renderDrpMonth(jy, jm) {
      const firstIso = jalaliToIso(jy, jm, 1);
      const firstG = parseIso(firstIso);
      const firstDow = (new Date(Date.UTC(firstG.y, firstG.m - 1, firstG.d)).getUTCDay() + 1) % 7;
      const totalDays = jalaliMonthDays(jy, jm);
      const prevM = jm === 1 ? 12 : jm - 1;
      const prevY = jm === 1 ? jy - 1 : jy;
      const prevTotal = jalaliMonthDays(prevY, prevM);
      const cells = [];
      for (let i = firstDow - 1; i >= 0; i -= 1) {
        const d = prevTotal - i;
        cells.push({ iso: jalaliToIso(prevY, prevM, d), day: d, outside: true });
      }
      for (let d = 1; d <= totalDays; d += 1) cells.push({ iso: jalaliToIso(jy, jm, d), day: d, outside: false });
      let nextD = 1;
      const nextM = jm === 12 ? 1 : jm + 1;
      const nextY = jm === 12 ? jy + 1 : jy;
      while (cells.length % 7 !== 0) {
        cells.push({ iso: jalaliToIso(nextY, nextM, nextD), day: nextD, outside: true });
        nextD += 1;
      }
      return `<div class="drp-cal"><div class="drp-cal-title">${MONTHS_FA[jm - 1]} ${toFaDigits(jy)}</div><div class="drp-cal-grid">${DOW_FA.map((d) => `<span class="drp-dow">${d}</span>`).join('')}${cells.map((c) => {
        const cls = ['drp-day', c.outside ? 'is-outside' : '', dateFrom && c.iso === dateFrom ? 'is-start' : '', dateTo && c.iso === dateTo ? 'is-end' : '', dateFrom && dateTo && c.iso > dateFrom && c.iso < dateTo ? 'is-in-range' : '', c.iso === todayIso ? 'is-today' : '', contentDates.has(c.iso) ? 'has-content' : ''].filter(Boolean).join(' ');
        return `<button type="button" class="${cls}" data-drp-day="${c.iso}">${toFaDigits(c.day)}</button>`;
      }).join('')}</div></div>`;
    }

    function renderDatePopover() {
      if (!datePopover) return;
      const nextM = viewMonth === 12 ? 1 : viewMonth + 1;
      const nextY = viewMonth === 12 ? viewYear + 1 : viewYear;
      const hasRange = Boolean(dateFrom || dateTo);
      const yearOptions = [];
      for (let y = todayJalali.y; y >= minJYear; y -= 1) {
        yearOptions.push(`<option value="${y}" ${y === viewYear ? 'selected' : ''}>${toFaDigits(y)}</option>`);
      }
      datePopover.innerHTML = `
        <div class="drp-sidebar">
          <div class="drp-sidebar-title">انتخاب سریع</div>
          ${DRP_PRESETS.map((pr) => `<button type="button" class="drp-preset-btn ${datePreset === pr.id ? 'is-active' : ''}" data-drp-preset="${pr.id}">${pr.label}</button>`).join('')}
        </div>
        <div class="drp-main">
          <div class="drp-main-head">
            <div class="drp-section-title">بازه دلخواه (تقویم شمسی)</div>
            <div class="drp-main-actions">
              <button type="button" class="drp-clear-inline" data-drp-clear ${!hasRange ? 'hidden' : ''}>پاک کردن تاریخ</button>
              <button type="button" class="drp-close-btn" data-drp-close aria-label="بستن" title="بستن">✕</button>
            </div>
          </div>
          <div class="drp-range-inputs">
            <button type="button" class="drp-date-pill ${drpActiveEndpoint === 'from' ? 'is-active' : ''}" data-drp-endpoint="from">${dateFrom ? formatDisplayDate(dateFrom) : 'تاریخ شروع'}</button>
            <button type="button" class="drp-date-pill ${drpActiveEndpoint === 'to' ? 'is-active' : ''}" data-drp-endpoint="to">${dateTo ? formatDisplayDate(dateTo) : 'تاریخ پایان'}</button>
          </div>
          <div class="drp-cal-nav">
            <button type="button" class="drp-nav-btn" data-drp-nav="-1" aria-label="ماه قبل">▶</button>
            <div class="drp-nav-selects">
              <select data-drp-month aria-label="ماه">${MONTHS_FA.map((mn, idx) => `<option value="${idx + 1}" ${idx + 1 === viewMonth ? 'selected' : ''}>${mn}</option>`).join('')}</select>
              <select data-drp-year aria-label="سال">${yearOptions.join('')}</select>
            </div>
            <button type="button" class="drp-nav-btn" data-drp-nav="1" aria-label="ماه بعد">◀</button>
          </div>
          <div class="drp-calendars">${renderDrpMonth(viewYear, viewMonth)}${renderDrpMonth(nextY, nextM)}</div>
          <div class="drp-compare">
            <div class="drp-section-title">حالت مقایسه</div>
            <p class="drp-compare-desc">تعداد نتایج این بازه را با دوره قبل یا مدت مشابه سال گذشته مقایسه کنید.</p>
            <div class="drp-compare-btns">
              <button type="button" class="drp-compare-btn ${dateCompare === 'prev' ? 'is-active' : ''}" data-drp-compare="prev" ${!hasRange ? 'disabled' : ''}>دوره قبل</button>
              <button type="button" class="drp-compare-btn ${dateCompare === 'yoy' ? 'is-active' : ''}" data-drp-compare="yoy" ${!hasRange ? 'disabled' : ''}>سال گذشته (مشابه)</button>
            </div>
          </div>
        </div>
      `;
      datePopover.querySelectorAll('[data-drp-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.drpPreset;
          const r = resolvePresetRange(id);
          if (id === 'allTime') dateCompare = 'none';
          showCompareResults = false;
          setDateRange(r.from, r.to, id);
          apply(true);
          renderDatePopover();
        });
      });
      datePopover.querySelectorAll('[data-drp-clear]').forEach((btn) => {
        btn.addEventListener('click', () => {
          drpActiveEndpoint = 'from';
          dateCompare = 'none';
          showCompareResults = false;
          setDateRange('', '', 'allTime');
          apply(true);
          renderDatePopover();
        });
      });
      datePopover.querySelectorAll('[data-drp-close]').forEach((btn) => {
        btn.addEventListener('click', () => { closeDatePopover(); dateTrigger?.focus(); });
      });
      datePopover.querySelectorAll('[data-drp-endpoint]').forEach((btn) => {
        btn.addEventListener('click', () => { drpActiveEndpoint = btn.dataset.drpEndpoint; renderDatePopover(); });
      });
      datePopover.querySelectorAll('[data-drp-nav]').forEach((btn) => {
        btn.addEventListener('click', () => {
          let m = viewMonth + Number(btn.dataset.drpNav);
          let y = viewYear;
          if (m < 1) { m = 12; y -= 1; } else if (m > 12) { m = 1; y += 1; }
          viewYear = y; viewMonth = m;
          renderDatePopover();
        });
      });
      const monthSel = datePopover.querySelector('[data-drp-month]');
      const yearSel = datePopover.querySelector('[data-drp-year]');
      if (monthSel) monthSel.addEventListener('change', () => { viewMonth = Number(monthSel.value); renderDatePopover(); });
      if (yearSel) yearSel.addEventListener('change', () => { viewYear = Number(yearSel.value); renderDatePopover(); });
      if (typeof window.initCustomSelects === 'function') window.initCustomSelects(datePopover);
      datePopover.querySelectorAll('[data-drp-day]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const iso = btn.dataset.drpDay;
          if (drpActiveEndpoint === 'from' || !dateFrom) {
            setDateRange(iso, dateTo && iso <= dateTo ? dateTo : '', 'custom');
            drpActiveEndpoint = 'to';
          } else {
            setDateRange(dateFrom, iso, 'custom');
            drpActiveEndpoint = 'from';
          }
          apply(true);
          renderDatePopover();
        });
      });
      datePopover.querySelectorAll('[data-drp-compare]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mode = btn.dataset.drpCompare;
          dateCompare = dateCompare === mode ? 'none' : mode;
          showCompareResults = false;
          apply(true);
          renderDatePopover();
        });
      });
    }

    function renderCardHtml(item) {
      const itemType =
        item.type === 'video' &&
        (/#shorts?\b/i.test(`${item.title || ''} ${item.description || ''}`) || String(item.url || '').includes('/s-'))
          ? 'short'
          : item.type;
      const isVideo = itemType === 'video' || itemType === 'short';
      const detailUrl = sanitizeUrl(`${BASE_PATH}${item.url}`);
      const dateStr = item.dateJalali ? `${item.dateJalali} (${item.date})` : toFaDigits(item.date || '');
      const primaryCatName = item.categoryNames?.[0] || '';
      const primaryCatSlug = item.categories?.[0] || '';
      const play22 = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"/></svg>';
      const play14 = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"/></svg>';
      const video14 = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/></svg>';
      const bookOpen14 = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/></svg>';
      const eye14 = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>';
      const cal14 = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg>';
      const videoHeader = isVideo
        ? `<a class="video-thumb-placeholder" href="${escapeHtml(detailUrl)}" aria-label="مشاهده صفحه ویدیو: ${escapeHtml(item.title)}"><span class="play-circle" aria-hidden="true">${play22}</span><span style="font-size:0.82rem;font-weight:700;opacity:0.95;">صفحه ویدیو</span>${item.durationText ? `<span class="video-duration-pill">${escapeHtml(item.durationText)}</span>` : ''}</a>`
        : '';
      const modalButton = isVideo
        ? `<button type="button" class="btn btn-secondary btn-sm" data-open-video-modal data-video-id="${escapeHtml(item.youtubeId || '')}" data-title="${escapeHtml(item.title)}" data-description="${escapeHtml(item.description)}" data-date="${escapeHtml(dateStr)}" data-category="${escapeHtml(primaryCatName)}" data-source-url="${escapeHtml(item.sourceUrl || '')}" data-detail-url="${escapeHtml(detailUrl)}">${play14} پخش سریع</button>`
        : `<button type="button" class="btn btn-secondary btn-sm" data-open-content-modal data-title="${escapeHtml(item.title)}" data-body="${escapeHtml(item.description)}" data-date="${escapeHtml(dateStr)}" data-category="${escapeHtml(primaryCatName)}" data-source-url="${escapeHtml(item.sourceUrl || '')}" data-detail-url="${escapeHtml(detailUrl)}">${eye14} نمایش سریع</button>`;
      return `
        <article class="card">
          ${videoHeader}
          <div class="card-meta">
            <span class="badge">${escapeHtml(LIVE_TYPE_LABELS[itemType] || itemType)}</span>
            ${item.date ? `<span class="dual-date">${cal14} <span>${escapeHtml(item.dateJalali || toFaDigits(item.date))}</span> <bdi dir="ltr" class="date-original">${escapeHtml(item.date)}</bdi></span>` : ''}
            ${primaryCatName && primaryCatSlug ? `<a class="badge badge-neutral" href="${escapeHtml(`${BASE_PATH}/categories/${encodeURIComponent(primaryCatSlug)}/`)}">${escapeHtml(primaryCatName)}</a>` : primaryCatName ? `<span class="badge badge-neutral">${escapeHtml(primaryCatName)}</span>` : ''}
          </div>
          <h3 class="card-title"><a href="${escapeHtml(detailUrl)}">${escapeHtml(item.title)}</a></h3>
          <p class="card-excerpt">${escapeHtml(item.description)}</p>
          <div class="card-actions">
            <a class="btn btn-primary btn-sm" href="${escapeHtml(detailUrl)}">${isVideo ? video14 : bookOpen14} ${isVideo ? 'صفحه ویدیو' : 'مطالعه کامل'}</a>
            ${modalButton}
          </div>
        </article>
      `;
    }

    async function apply(resetPage = true) {
      if (resetPage) currentPage = 1;
      const q = normalizeLivePersian(qInput?.value || '');
      const selectedType = typeSel ? typeSel.value : 'all';
      const selectedCat = catSel ? catSel.value : 'all';
      const defaultSort = sortSel?.options?.[0]?.value || 'relevance';
      const selectedSort = sortSel ? sortSel.value : defaultSort;
      const hasActiveFilter = Boolean(
        q ||
        (selectedType && selectedType !== 'all') ||
        (selectedBook && selectedBook !== 'all') ||
        selectedChapter > 0 ||
        (selectedCat && selectedCat !== 'all') ||
        (selectedSort && selectedSort !== defaultSort) ||
        dateFrom ||
        dateTo
      );

      resetBtns.forEach((btn) => {
        if (btn.classList.contains('btn-icon-reset')) {
          if (hasActiveFilter) openAnimated(btn);
          else closeAnimated(btn, { duration: 240 });
        }
      });

      if (!hasActiveFilter) {
        delete root.dataset.matchedCount;
        delete root.dataset.filterType;
        delete root.dataset.filterBook;
        delete root.dataset.filterChapter;
        delete root.dataset.filterCat;
        delete root.dataset.filterFrom;
        delete root.dataset.filterTo;
        grid.innerHTML = initialGridHtml;
        grid.hidden = false;
        if (emptyEl) emptyEl.hidden = true;
        if (countEl) countEl.hidden = true;
        if (compareBannerEl) compareBannerEl.hidden = true;
        if (paginationEl) paginationEl.innerHTML = initialPaginationHtml;
        return;
      }

      const index = await getLiveSearchIndex();
      syncSectionMinJYear(index);
      const filterByRange = (rangeFrom, rangeTo) => {
        const list = (index || []).filter((item) => {
          const itemType =
            item.type === 'video' &&
            (/#shorts?\b/i.test(`${item.title || ''} ${item.description || ''}`) || String(item.url || '').includes('/s-'))
              ? 'short'
              : item.type;
          if (scope === 'devotionals' && itemType !== 'devotional') return false;
          if (scope === 'posts' && itemType !== 'post') return false;
          if (scope === 'videos') {
            if (itemType !== 'video' && itemType !== 'short') return false;
            if (selectedType === 'bible') {
              if (!(item.bibleBooks && item.bibleBooks.length > 0)) return false;
            } else if (selectedType && selectedType !== 'all' && itemType !== selectedType) {
              return false;
            }
          }
          if (selectedBook && selectedBook !== 'all' && !(item.bibleBooks || []).includes(selectedBook)) return false;
          if (selectedBook && selectedBook !== 'all' && selectedChapter > 0 && !(item.bibleChapters || []).includes(`${selectedBook}.${selectedChapter}`)) return false;
          if (selectedCat && selectedCat !== 'all' && !(item.categories || []).includes(selectedCat)) return false;
          const d = (item.date || '').slice(0, 10);
          if (rangeFrom && d < rangeFrom) return false;
          if (rangeTo && d > rangeTo) return false;
          if (q) {
            const terms = q.split(' ').filter(Boolean);
            if (!itemMatchesTerms(item, terms, normalizeLivePersian)) return false;
          }
          return true;
        });
        list.sort((a, b) => {
          if (selectedSort === 'oldest' || selectedSort === 'date_asc') return (a.date || '').localeCompare(b.date || '');
          if (selectedSort === 'title-asc' || selectedSort === 'title_asc') return (a.title || '').localeCompare(b.title || '', 'fa');
          if (selectedSort === 'title-desc' || selectedSort === 'title_desc') return (b.title || '').localeCompare(a.title || '', 'fa');
          return (b.date || '').localeCompare(a.date || '');
        });
        return list;
      };

      const primaryMatched = filterByRange(dateFrom, dateTo);
      const compRange = resolveCompareRange(dateFrom, dateTo, dateCompare);
      const compMatched = compRange ? filterByRange(compRange.from, compRange.to) : null;
      const filtered = compRange && compMatched && showCompareResults ? compMatched : primaryMatched;
      root.dataset.matchedCount = String(filtered.length);
      root.dataset.filterType = selectedType || '';
      root.dataset.filterBook = selectedBook || 'all';
      root.dataset.filterChapter = String(selectedChapter || 0);
      root.dataset.filterCat = selectedCat || 'all';
      root.dataset.filterFrom = compRange && showCompareResults ? compRange.from : dateFrom;
      root.dataset.filterTo = compRange && showCompareResults ? compRange.to : dateTo;
      if (bookPicker && !bookPicker.hidden) {
        await ensureChapterCounts({
          q: qInput?.value || '',
          type: selectedType,
          cat: selectedCat,
          from: root.dataset.filterFrom,
          to: root.dataset.filterTo,
        });
        if (bookPopover && !bookPopover.hidden) renderBookChapters(selectedBook, selectedChapter);
      }

      if (compareBannerEl) {
        if (compRange && compMatched) {
          const pCount = primaryMatched.length;
          const cCount = compMatched.length;
          const diff = pCount - cCount;
          const sign = diff > 0 ? '+' : '';
          const pct = cCount > 0 ? toFaDigits(` (${sign}${Math.round((diff / cCount) * 100)}%)`) : '';
          const modeLabel = dateCompare === 'yoy' ? 'سال گذشته' : 'بازه قبلی';
          compareBannerEl.hidden = false;
          compareBannerEl.innerHTML = `
            <div class="search-compare-stats">
              <strong>${modeLabel}:</strong>
              <span>${formatShortRange(compRange.from, compRange.to)} ← <strong>${toFaDigits(cCount)}</strong> نتیجه</span>
              <span class="search-compare-delta">${sign}${toFaDigits(diff)}${pct}</span>
            </div>
            <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary btn-sm" data-section-toggle-compare>
                ${showCompareResults ? 'نمایش بازه اصلی' : 'نمایش نتایج مقایسه'}
              </button>
              <button type="button" class="btn btn-secondary btn-sm" data-section-clear-compare>خاموش کردن مقایسه</button>
            </div>
          `;
          compareBannerEl.querySelector('[data-section-toggle-compare]')?.addEventListener('click', () => {
            showCompareResults = !showCompareResults;
            apply(true);
          });
          compareBannerEl.querySelector('[data-section-clear-compare]')?.addEventListener('click', () => {
            dateCompare = 'none';
            showCompareResults = false;
            apply(true);
            if (datePopover && !datePopover.hidden) renderDatePopover();
          });
        } else {
          compareBannerEl.hidden = true;
          compareBannerEl.innerHTML = '';
        }
      }

      if (countEl) {
        countEl.textContent = tpl.replace('{n}', toFaDigits(filtered.length));
        countEl.hidden = false;
      }

      if (!filtered.length) {
        grid.innerHTML = '';
        grid.hidden = true;
        if (emptyEl) emptyEl.hidden = false;
        if (paginationEl) paginationEl.innerHTML = '';
        return;
      }

      grid.hidden = false;
      if (emptyEl) emptyEl.hidden = true;
      const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
      if (currentPage > totalPages) currentPage = totalPages;
      const startIdx = (currentPage - 1) * PAGE_SIZE;
      const slice = filtered.slice(startIdx, startIdx + PAGE_SIZE);
      grid.innerHTML = slice.map(renderCardHtml).join('');

      if (paginationEl) {
        if (totalPages <= 1) {
          paginationEl.innerHTML = '';
        } else {
          const chevronLeft = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
          const chevronRight = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
          const buttons = [];
          if (currentPage > 1) {
            buttons.push(`<button type="button" class="page-link" data-section-page="${currentPage - 1}">${chevronRight} قبلی</button>`);
          }
          const startP = Math.max(1, currentPage - 2);
          const endP = Math.min(totalPages, currentPage + 2);
          for (let p = startP; p <= endP; p += 1) {
            buttons.push(`<button type="button" class="page-link" data-section-page="${p}" ${p === currentPage ? 'aria-current="page"' : ''}>${toFaDigits(p)}</button>`);
          }
          if (currentPage < totalPages) {
            buttons.push(`<button type="button" class="page-link" data-section-page="${currentPage + 1}">بعدی ${chevronLeft}</button>`);
          }
          paginationEl.innerHTML = `<nav class="pagination" aria-label="صفحه‌بندی">${buttons.join('')}</nav>`;
          paginationEl.querySelectorAll('[data-section-page]').forEach((btn) => {
            btn.addEventListener('click', () => {
              currentPage = Number(btn.dataset.sectionPage);
              apply(false);
              grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
          });
        }
      }
    }

    const toggleCollapsePanel = (opening) => {
      const prev = uiAnimState.get(panel);
      if (prev) {
        if (prev.timer) clearTimeout(prev.timer);
        if (prev.onEnd) panel.removeEventListener('transitionend', prev.onEnd);
        uiAnimState.delete(panel);
      }
      if (prefersReducedMotion()) {
        panel.hidden = !opening;
        panel.classList.toggle('is-open', opening);
        panel.style.maxHeight = opening ? 'none' : '';
        panel.style.overflow = opening ? 'visible' : '';
        return;
      }
      if (opening) {
        panel.hidden = false;
        panel.style.overflow = 'hidden';
        panel.style.maxHeight = '0px';
        panel.classList.remove('is-open');
        void panel.offsetHeight;
        const targetHeight = panel.scrollHeight;
        requestAnimationFrame(() => {
          panel.classList.add('is-open');
          panel.style.maxHeight = `${targetHeight}px`;
        });
        const finishOpen = () => {
          panel.removeEventListener('transitionend', onEnd);
          clearTimeout(timer);
          uiAnimState.delete(panel);
          if (panel.classList.contains('is-open')) {
            panel.style.maxHeight = 'none';
            panel.style.overflow = 'visible';
          }
        };
        const onEnd = (e) => {
          if (e.target === panel && e.propertyName === 'max-height') finishOpen();
        };
        const timer = setTimeout(finishOpen, 380);
        uiAnimState.set(panel, { timer, onEnd });
        panel.addEventListener('transitionend', onEnd);
      } else {
        if (panel.hidden) return;
        panel.style.overflow = 'hidden';
        panel.style.maxHeight = `${panel.scrollHeight}px`;
        void panel.offsetHeight;
        panel.classList.remove('is-open');
        panel.style.maxHeight = '0px';
        const finishClose = () => {
          panel.removeEventListener('transitionend', onEnd);
          clearTimeout(timer);
          uiAnimState.delete(panel);
          if (!panel.classList.contains('is-open')) {
            panel.hidden = true;
            panel.style.maxHeight = '';
            panel.style.overflow = '';
          }
        };
        const onEnd = (e) => {
          if (e.target === panel && e.propertyName === 'max-height') finishClose();
        };
        const timer = setTimeout(finishClose, 380);
        uiAnimState.set(panel, { timer, onEnd });
        panel.addEventListener('transitionend', onEnd);
      }
    };

    toggleBtn.addEventListener('click', () => {
      const opening = panel.hidden || !panel.classList.contains('is-open');
      toggleCollapsePanel(opening);
      toggleBtn.setAttribute('aria-expanded', String(opening));
      if (opening) {
        initCustomSelects(panel);
        getLiveSearchIndex().catch(() => {});
      }
    });

    if (qInput) {
      qInput.addEventListener('input', () => apply(true));
      qInput.addEventListener('search', () => apply(true));
      qInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          apply(true);
        }
      });
    }
    if (submitBtn) submitBtn.addEventListener('click', () => apply(true));
    if (typeSel) {
      typeSel.addEventListener('change', () => {
        syncBookPickerVisibility(typeSel.value);
        apply(true);
      });
    }
    if (catSel) catSel.addEventListener('change', () => apply(true));
    if (sortSel) sortSel.addEventListener('change', () => apply(true));

    if (bookTrigger && bookPopover) {
      bookTrigger.addEventListener('click', async (e) => {
        e.stopPropagation();
        const opening = bookPopover.hidden || !bookPopover.classList.contains('is-open');
        if (opening) {
          await ensureChapterCounts();
          if (bookSearch) bookSearch.value = '';
          filterBookOptions('');
          renderBookChapters(selectedBook, selectedChapter);
          openAnimated(bookPopover);
          bookTrigger.setAttribute('aria-expanded', 'true');
          if (bookSearch) bookSearch.focus();
        } else {
          closeBookPopover();
        }
      });
      bookPopover.addEventListener('click', (e) => e.stopPropagation());
      document.addEventListener('click', (e) => {
        if (bookPicker && !bookPicker.contains(e.target)) closeBookPopover();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !bookPopover.hidden) closeBookPopover();
      });
    }
    if (bookClose) bookClose.addEventListener('click', () => { closeBookPopover(); bookTrigger?.focus(); });
    if (bookSearch) bookSearch.addEventListener('input', () => filterBookOptions(bookSearch.value));
    if (bookList) {
      bookList.querySelectorAll('[data-book]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const code = btn.dataset.book || 'all';
          if (code === 'all') {
            selectedBook = 'all';
            selectedChapter = 0;
            updateBookDisplay('all', 0);
            closeBookPopover();
            apply(true);
          } else {
            selectedBook = code;
            selectedChapter = 0;
            updateBookDisplay(selectedBook, 0);
            renderBookChapters(selectedBook, 0);
            apply(true);
          }
        });
      });
    }
    if (bookClear) {
      bookClear.addEventListener('click', (e) => {
        e.stopPropagation();
        selectedBook = 'all';
        selectedChapter = 0;
        updateBookDisplay('all', 0);
        apply(true);
      });
    }

    if (dateTrigger && datePopover) {
      dateTrigger.addEventListener('click', async (e) => {
        e.stopPropagation();
        const opening = datePopover.hidden || !datePopover.classList.contains('is-open');
        if (opening) {
          const idx = await getLiveSearchIndex();
          syncSectionMinJYear(idx);
          renderDatePopover();
          openAnimated(datePopover);
          dateTrigger.setAttribute('aria-expanded', 'true');
        } else {
          closeDatePopover();
        }
      });
      datePopover.addEventListener('click', (e) => e.stopPropagation());
      document.addEventListener('click', (e) => {
        if (datePicker && !datePicker.contains(e.target)) closeDatePopover();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !datePopover.hidden) closeDatePopover();
      });
    }
    if (dateClear) {
      dateClear.addEventListener('click', (e) => {
        e.stopPropagation();
        drpActiveEndpoint = 'from';
        dateCompare = 'none';
        showCompareResults = false;
        setDateRange('', '', 'allTime');
        apply(true);
      });
    }

    resetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (qInput) qInput.value = '';
        if (typeSel) { typeSel.value = ''; typeSel.dispatchEvent(new Event('change', { bubbles: false })); }
        if (catSel) { catSel.value = ''; catSel.dispatchEvent(new Event('change', { bubbles: false })); }
        if (sortSel) { sortSel.value = sortSel.options?.[0]?.value || 'relevance'; sortSel.dispatchEvent(new Event('change', { bubbles: false })); }
        selectedBook = 'all';
        selectedChapter = 0;
        updateBookDisplay('all', 0);
        syncBookPickerVisibility(typeSel ? typeSel.value : '');
        drpActiveEndpoint = 'from';
        dateCompare = 'none';
        showCompareResults = false;
        setDateRange('', '', 'allTime');
        closeDatePopover();
        apply(true);
      });
    });

    updateDateTrigger();
    window.addEventListener('bibleTranslationChanged', () => {
      updateBookDisplay(selectedBook, selectedChapter);
      if (bookPopover && !bookPopover.hidden) renderBookChapters(selectedBook, selectedChapter);
    });
  }

    initBibleBookFilter();
    initBibleBookContentFilter();
    initSectionFilter();
    initShortLinkSharing();
    initDailyAutoRefresh();
    syncLiveStats();
    initCodeTabs();
    initCustomSelects();
    initDocsPortal();
  });
})();
