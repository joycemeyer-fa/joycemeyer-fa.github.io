/**
 * Client-side Persian global search controller for /search/.
 * Uses normalized Persian matching (Arabic/Persian variants, diacritics, ZWNJ, digits)
 * over the build-generated static JSON index (/data/search-index.json).
 */

(function () {
  const BASE_PATH = document.documentElement.dataset.basePath || '';
  const PAGE_SIZE = 12;
  const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

  /** Converts Persian/Arabic-Indic numerals to ASCII digits (0-9). */
  function toAsciiDigits(str) {
    return String(str || '')
      .replace(/[۰-۹]/g, (c) => String(PERSIAN_DIGITS.indexOf(c)))
      .replace(/[٠-٩]/g, (c) => String(ARABIC_DIGITS.indexOf(c)));
  }

  /** Converts ASCII digits (0-9) to Persian numerals for UI labels. */
  function toPersianDigits(val) {
    return String(val).replace(/[0-9]/g, (d) => PERSIAN_DIGITS[Number(d)]);
  }

  /** Normalizes Persian/Arabic characters, diacritics, and ZWNJ for tolerant matching. */
  function normalizePersian(input) {
    return toAsciiDigits(input)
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

  /** Escapes HTML entities to prevent XSS when rendering search results. */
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

  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const TYPE_LABELS = {
    devotional: 'تأمل روزانه',
    post: 'مطلب',
    video: 'ویدیو',
    short: 'ویدیو کوتاه',
  };

  /** Initializes the /search/ page controls, loads search-index.json, and binds filter events. */
  async function initSearchPage() {
    const form = document.getElementById('global-search-form');
    const resultsEl = document.getElementById('search-results');
    const summaryEl = document.getElementById('search-summary');
    const paginationEl = document.getElementById('search-pagination');
    if (!form || !resultsEl) return;

    const queryInput = document.getElementById('search-q');
    const typeSelect = document.getElementById('search-type');
    const categorySelect = document.getElementById('search-category');
    const sortSelect = document.getElementById('search-sort');

    let index = [];
    try {
      const res = await fetch(`${BASE_PATH}/data/search-index.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      index = await res.json();
    } catch {
      resultsEl.innerHTML =
        '<div class="empty-state">خطا در بارگذاری فهرست جستجو. لطفاً دوباره تلاش کنید.</div>';
      return;
    }

    /** Reads active query, type, category, sort, and page parameters from the URL query string. */
    function readParams() {
      const params = new URLSearchParams(window.location.search);
      const parsedPage = Number.parseInt(params.get('page') || '1', 10);
      return {
        q: params.get('q') || '',
        type: params.get('type') || 'all',
        category: params.get('category') || 'all',
        sort: params.get('sort') || 'relevance',
        page: Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1,
      };
    }

    /** Updates browser URL query parameters without reloading so search states are shareable. */
    function writeParams(state) {
      const params = new URLSearchParams();
      if (state.q) params.set('q', state.q);
      if (state.type !== 'all') params.set('type', state.type);
      if (state.category !== 'all') params.set('category', state.category);
      if (state.sort !== 'relevance') params.set('sort', state.sort);
      if (state.page > 1) params.set('page', String(state.page));
      const qs = params.toString();
      const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
    }

    /** Executes normalized Persian search, applies filters/sorting, and renders paginated cards. */
    function runSearch(state) {
      const normQuery = normalizePersian(state.q);
      const terms = normQuery ? normQuery.split(' ').filter(Boolean) : [];

      const matched = [];
      for (const item of index) {
        if (state.type !== 'all' && item.type !== state.type) continue;
        if (state.category !== 'all' && !(item.categories || []).includes(state.category)) continue;

        let score = 1;
        if (terms.length > 0) {
          let allMatched = true;
          score = 0;
          for (const term of terms) {
            let termScore = 0;
            if (item.tNorm.includes(term)) termScore += 6;
            if (item.rNorm.includes(term)) termScore += 4;
            if (item.cNorm.includes(term)) termScore += 3;
            if (item.dNorm.includes(term)) termScore += 2;
            if (termScore === 0) {
              allMatched = false;
              break;
            }
            score += termScore;
          }
          if (!allMatched) continue;
        }

        matched.push({ item, score });
      }

      if (state.sort === 'date_asc') {
        matched.sort((a, b) => a.item.date.localeCompare(b.item.date));
      } else if (state.sort === 'date_desc' || terms.length === 0) {
        matched.sort((a, b) => b.item.date.localeCompare(a.item.date));
      } else {
        matched.sort((a, b) => b.score - a.score || b.item.date.localeCompare(a.item.date));
      }

      const total = matched.length;
      const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
      const page = Math.min(state.page, totalPages);
      const slice = matched.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

      if (summaryEl) {
        summaryEl.textContent = `${toPersianDigits(total)} نتیجه یافت شد${state.q ? ` برای «${state.q}»` : ''}`;
      }

      if (slice.length === 0) {
        resultsEl.innerHTML = `
          <div class="empty-state">
            <p style="margin:0 0 0.5rem;font-weight:700;">موردی مطابق با جستجوی شما پیدا نشد.</p>
            <p style="margin:0;font-size:0.9rem;">عبارت دیگری امتحان کنید یا فیلترهای نوع محتوا و موضوع را تغییر دهید.</p>
          </div>
        `;
      } else {
        resultsEl.innerHTML = `<div class="cards-grid">${slice
          .map(
            ({ item }) => `
            <article class="card">
              <div class="card-meta">
                <span class="badge">${escapeHtml(TYPE_LABELS[item.type] || item.type)}</span>
                <span class="dual-date"><span>${escapeHtml(item.dateJalali || toPersianDigits(item.date))}</span> <bdi dir="ltr" class="date-original">${escapeHtml(item.date)}</bdi></span>
                ${item.categoryNames.length && item.categories?.length ? `<a class="badge badge-neutral" href="${escapeHtml(`${BASE_PATH}/categories/${encodeURIComponent(item.categories[0])}/`)}">${escapeHtml(item.categoryNames[0])}</a>` : item.categoryNames.length ? `<span class="badge badge-neutral">${escapeHtml(item.categoryNames[0])}</span>` : ''}
              </div>
              <h3 class="card-title"><a href="${escapeHtml(sanitizeUrl(`${BASE_PATH}${item.url}`))}">${escapeHtml(item.title)}</a></h3>
              <p class="card-excerpt">${escapeHtml(item.description)}</p>
              <div class="card-actions">
                <a class="btn btn-primary btn-sm" href="${escapeHtml(sanitizeUrl(`${BASE_PATH}${item.url}`))}">مشاهده</a>
              </div>
            </article>
          `
          )
          .join('')}</div>`;
      }

      if (paginationEl) {
        if (totalPages <= 1) {
          paginationEl.innerHTML = '';
        } else {
          const chevronLeft = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
          const chevronRight = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
          const buttons = [];
          if (page > 1) {
            buttons.push(`<button type="button" class="page-link" data-page="${page - 1}">${chevronRight} قبلی</button>`);
          }
          const start = Math.max(1, page - 2);
          const end = Math.min(totalPages, page + 2);
          for (let p = start; p <= end; p += 1) {
            buttons.push(
              `<button type="button" class="page-link" data-page="${p}" ${p === page ? 'aria-current="page"' : ''}>${toPersianDigits(p)}</button>`
            );
          }
          if (page < totalPages) {
            buttons.push(`<button type="button" class="page-link" data-page="${page + 1}">بعدی ${chevronLeft}</button>`);
          }
          paginationEl.innerHTML = buttons.join('');
          paginationEl.querySelectorAll('[data-page]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const nextState = { ...state, page: Number(btn.dataset.page) };
              writeParams(nextState);
              runSearch(nextState);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            });
          });
        }
      }
    }

    const initial = readParams();
    queryInput.value = initial.q;
    typeSelect.value = initial.type;
    categorySelect.value = initial.category;
    sortSelect.value = initial.sort;
    runSearch(initial);

    const triggerUpdate = () => {
      const nextState = {
        q: queryInput.value.trim(),
        type: typeSelect.value,
        category: categorySelect.value,
        sort: sortSelect.value,
        page: 1,
      };
      writeParams(nextState);
      runSearch(nextState);
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      triggerUpdate();
    });
    typeSelect.addEventListener('change', triggerUpdate);
    categorySelect.addEventListener('change', triggerUpdate);
    sortSelect.addEventListener('change', triggerUpdate);
  }

  document.addEventListener('DOMContentLoaded', initSearchPage);
})();
