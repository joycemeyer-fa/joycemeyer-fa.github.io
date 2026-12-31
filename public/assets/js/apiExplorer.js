/**
 * Interactive Live API Explorer for /api/ (Static JSON API v1).
 * Lets developers test any /api/v1/*.json endpoint live in the browser,
 * inspect status/latency/size, and copy endpoint URLs, curl commands, or JSON.
 */

(function () {
  const BASE_PATH = document.documentElement.dataset.basePath || '';

  /** Initializes the interactive API Explorer controls and runs an initial live request. */
  function initApiExplorer() {
    const endpointSelect = document.getElementById('api-endpoint-select');
    const runBtn = document.getElementById('api-run-btn');
    const copyUrlBtn = document.getElementById('api-copy-url-btn');
    const copyCurlBtn = document.getElementById('api-copy-curl-btn');
    const copyJsonBtn = document.getElementById('api-copy-json-btn');
    const copyJsonInlineBtn = document.getElementById('api-copy-json-inline-btn');
    const urlPreview = document.getElementById('api-url-preview');
    const statusBadge = document.getElementById('api-status-badge');
    const metaEl = document.getElementById('api-response-meta');
    const outputEl = document.getElementById('api-response-output');
    const filterBarEl = document.getElementById('api-filter-controls');
    const drpWrapEl = document.getElementById('api-drp');
    const fromInput = document.getElementById('api-filter-from');
    const toInput = document.getElementById('api-filter-to');
    const limitInput = document.getElementById('api-filter-limit');
    const offsetInput = document.getElementById('api-filter-offset');

    const DATE_ENDPOINTS = new Set([
      '/api/v1/search-index.json',
      '/api/v1/devotionals.json',
      '/api/v1/posts.json',
      '/api/v1/videos.json',
    ]);
    const LIST_ENDPOINTS = new Set([
      ...DATE_ENDPOINTS,
      '/api/v1/shortlinks.json',
      '/api/v1/categories.json',
      '/api/v1/bible/books.json',
    ]);

    function updateFilterVisibility() {
      const ep = endpointSelect.value;
      const supportsList = LIST_ENDPOINTS.has(ep);
      const supportsDate = DATE_ENDPOINTS.has(ep);
      if (filterBarEl) filterBarEl.hidden = !supportsList;
      if (drpWrapEl) drpWrapEl.hidden = !supportsDate;
    }

    if (!endpointSelect || !runBtn || !outputEl) return;

    let lastRawJson = '';

    function applyClientFilters(parsed) {
      const ep = endpointSelect.value;
      if (!LIST_ENDPOINTS.has(ep)) return { data: parsed, countInfo: '' };
      const supportsDate = DATE_ENDPOINTS.has(ep);
      const rawFrom = supportsDate ? (fromInput?.value?.trim() || '') : '';
      const rawTo = supportsDate ? (toInput?.value?.trim() || '') : '';
      const fromVal = /^\d{4}-\d{2}-\d{2}$/.test(rawFrom) ? rawFrom : '';
      const toVal = /^\d{4}-\d{2}-\d{2}$/.test(rawTo) ? rawTo : '';
      const rawLimit = limitInput?.value ? Number(limitInput.value) : 0;
      const limitVal = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(500, Math.max(1, Math.trunc(rawLimit))) : 0;
      const rawOffset = offsetInput?.value ? Number(offsetInput.value) : 0;
      const offsetVal = Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.trunc(rawOffset) : 0;
      const filterArr = (arr) => {
        const total = arr.length;
        const filtered = (fromVal || toVal)
          ? arr.filter((it) => {
              const d = String(it?.date || it?.publishedAt || '').slice(0, 10);
              if (!d) return false;
              if (fromVal && d < fromVal) return false;
              if (toVal && d > toVal) return false;
              return true;
            })
          : arr;
        const sliced = (limitVal > 0 || offsetVal > 0)
          ? filtered.slice(offsetVal, limitVal > 0 ? offsetVal + limitVal : undefined)
          : filtered;
        return { sliced, filteredCount: filtered.length, total };
      };
      if (Array.isArray(parsed)) {
        const { sliced, filteredCount, total } = filterArr(parsed);
        return { data: sliced, countInfo: ` · موارد: ${sliced.length} از ${filteredCount} (کل ${total})` };
      }
      if (parsed && Array.isArray(parsed.items)) {
        const { sliced, filteredCount, total } = filterArr(parsed.items);
        return { data: { ...parsed, count: sliced.length, totalCount: filteredCount, items: sliced }, countInfo: ` · موارد: ${sliced.length} از ${filteredCount} (کل ${total})` };
      }
      return { data: parsed, countInfo: '' };
    }

    /** Resolves an API endpoint path against the current origin and configured basePath. */
    function buildFullUrl(endpointPath) {
      return `${window.location.origin}${BASE_PATH}${endpointPath}`;
    }

    /** Updates the displayed GET request URL preview bar. */
    function updatePreview() {
      const ep = endpointSelect.value;
      if (urlPreview) urlPreview.textContent = buildFullUrl(ep);
    }

    /** Fetches the selected static JSON endpoint live and displays status, latency, size, and payload. */
    async function executeRequest() {
      const ep = endpointSelect.value;
      const fullUrl = buildFullUrl(ep);
      updatePreview();

      runBtn.disabled = true;
      if (statusBadge) {
        statusBadge.textContent = 'Loading...';
        statusBadge.className = 'badge badge-neutral';
      }

      const start = performance.now();
      try {
        const res = await fetch(fullUrl, { headers: { Accept: 'application/json' } });
        const elapsed = Math.round(performance.now() - start);
        const text = await res.text();
        const bytes = new Blob([text]).size;

        let formatted = text;
        let countInfo = '';
        try {
          const parsed = JSON.parse(text);
          const filtered = applyClientFilters(parsed);
          countInfo = filtered.countInfo;
          formatted = JSON.stringify(filtered.data, null, 2);
        } catch {
          // Keep raw text if not valid JSON
        }
        lastRawJson = formatted;

        if (statusBadge) {
          statusBadge.textContent = `HTTP ${res.status} ${res.ok ? 'OK' : 'ERROR'}`;
          statusBadge.className = res.ok ? 'badge' : 'badge badge-accent';
        }
        if (metaEl) {
          const kb = (bytes / 1024).toFixed(1);
          metaEl.textContent = `زمان پاسخ: ${elapsed} ms · حجم: ${kb} KB${countInfo}`;
        }
        // Truncate visual preview for very large payloads while keeping full JSON copyable
        const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const highlightJson = (src) => {
          const re = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?/g;
          let out = '';
          let last = 0;
          for (const m of src.matchAll(re)) {
            out += esc(src.slice(last, m.index));
            if (m[1]) {
              const cls = m[2] ? 'tok-key' : 'tok-str';
              out += `<span class="${cls}">${esc(m[1])}</span>${m[2] ? esc(m[2]) : ''}`;
            } else {
              out += `<span class="tok-num">${esc(m[0])}</span>`;
            }
            last = m.index + m[0].length;
          }
          return out + esc(src.slice(last));
        };
        const preview =
          formatted.length > 28000
            ? `${formatted.slice(0, 28000)}\n\n... [نمایش خلاصه‌شده - برای دریافت کامل از دکمه «کپی JSON» یا URL مستقیم استفاده کنید]`
            : formatted;
        outputEl.innerHTML = highlightJson(preview);
        outputEl.scrollTop = 0;
      } catch (err) {
        if (statusBadge) {
          statusBadge.textContent = 'Connection error';
          statusBadge.className = 'badge badge-accent';
        }
        outputEl.textContent = `Error: ${err?.message || err}`;
      } finally {
        runBtn.disabled = false;
      }
    }

    async function copyText(text, toastMsg, errMsg) {
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        if (typeof window.showSiteToast === 'function') {
          window.showSiteToast(toastMsg, 'success', 'copy');
        }
      } catch {
        if (typeof window.showSiteToast === 'function') {
          window.showSiteToast(errMsg, 'reject', 'error');
        }
      }
    }

    endpointSelect.addEventListener('change', () => {
      updateFilterVisibility();
      updatePreview();
      syncBrowserUrl();
      executeRequest();
    });

    runBtn.addEventListener('click', executeRequest);

    document.querySelectorAll('[data-api-quick-endpoint]').forEach((btn) => {
      btn.addEventListener('click', () => {
        endpointSelect.value = btn.dataset.apiQuickEndpoint;
        endpointSelect.dispatchEvent(new Event('change', { bubbles: true }));
        endpointSelect.closest('.api-console')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    });

    function getFilterValues() {
      const ep = endpointSelect.value;
      if (!LIST_ENDPOINTS.has(ep)) return { fromVal: '', toVal: '', limitVal: 0, offsetVal: 0 };
      const supportsDate = DATE_ENDPOINTS.has(ep);
      const rawFrom = supportsDate ? (fromInput?.value?.trim() || '') : '';
      const rawTo = supportsDate ? (toInput?.value?.trim() || '') : '';
      const fromVal = /^\d{4}-\d{2}-\d{2}$/.test(rawFrom) ? rawFrom : '';
      const toVal = /^\d{4}-\d{2}-\d{2}$/.test(rawTo) ? rawTo : '';
      const rawLimit = limitInput?.value ? Number(limitInput.value) : 0;
      const limitVal = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(500, Math.max(1, Math.trunc(rawLimit))) : 0;
      const rawOffset = offsetInput?.value ? Number(offsetInput.value) : 0;
      const offsetVal = Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.trunc(rawOffset) : 0;
      return { fromVal, toVal, limitVal, offsetVal };
    }

    function buildFilteredCurl(ep) {
      const base = `curl -s "${buildFullUrl(ep)}"`;
      const { fromVal, toVal, limitVal, offsetVal } = getFilterValues();
      if (!fromVal && !toVal && !limitVal && !offsetVal) return base;
      const conds = [];
      if (fromVal) conds.push(`((.date // .publishedAt // "")[:10] >= "${fromVal}")`);
      if (toVal) conds.push(`((.date // .publishedAt // "")[:10] <= "${toVal}")`);
      const sel = conds.length ? ` | map(select(${conds.join(' and ')}))` : '';
      const sliceExpr = (limitVal || offsetVal)
        ? ` | .[${offsetVal}:${limitVal ? offsetVal + limitVal : ''}]`
        : '';
      const arrExpr = `if type == "array" then (.${sel}${sliceExpr}) elif type == "object" and has("items") then (.items${sel}${sliceExpr}) else . end`;
      return `${base} | jq '${arrExpr}'`;
    }

    function syncBrowserUrl() {
      // Keep the browser address bar clean on /api/
    }

    function copyTargetUrl() {
      return buildFullUrl(endpointSelect.value);
    }

    copyUrlBtn?.addEventListener('click', () =>
      copyText(copyTargetUrl(), 'آدرس Endpoint در حافظه کپی شد.', 'کپی آدرس انجام نشد.')
    );
    copyCurlBtn?.addEventListener('click', () =>
      copyText(buildFilteredCurl(endpointSelect.value), 'دستور cURL در حافظه کپی شد.', 'کپی دستور انجام نشد.')
    );
    copyJsonBtn?.addEventListener('click', () =>
      copyText(lastRawJson, 'خروجی JSON در حافظه کپی شد.', 'کپی JSON انجام نشد.')
    );
    copyJsonInlineBtn?.addEventListener('click', () =>
      copyText(lastRawJson, 'خروجی JSON در حافظه کپی شد.', 'کپی JSON انجام نشد.')
    );

    [fromInput, toInput, limitInput, offsetInput].forEach((el) => {
      if (el) el.addEventListener('change', () => { syncBrowserUrl(); executeRequest(); });
    });

    document.querySelectorAll('[data-step-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.stepTarget);
        if (!input) return;
        const delta = Number(btn.dataset.stepDelta || 0);
        const min = input.min !== '' ? Number(input.min) : -Infinity;
        const max = input.max !== '' ? Number(input.max) : Infinity;
        const cur = input.value !== '' ? Number(input.value) : (min > 0 ? min : 0);
        const next = Math.min(max, Math.max(min, cur + delta));
        input.value = String(next);
        syncBrowserUrl();
        executeRequest();
      });
    });

    const initParams = new URLSearchParams(window.location.search);
    const reqEndpoint = initParams.get('endpoint');
    if (reqEndpoint && Array.from(endpointSelect.options).some((opt) => opt.value === reqEndpoint)) {
      endpointSelect.value = reqEndpoint;
    }
    if (fromInput && initParams.get('from')) fromInput.value = initParams.get('from');
    if (toInput && initParams.get('to')) toInput.value = initParams.get('to');
    if (limitInput && initParams.get('limit')) limitInput.value = initParams.get('limit');
    if (offsetInput && initParams.get('offset')) offsetInput.value = initParams.get('offset');

    (function initApiDatePicker() {
      const drpTrigger = document.getElementById('api-drp-trigger');
      const drpClear = document.getElementById('api-drp-clear');
      const drpPopover = document.getElementById('api-drp-popover');
      const drpPresetLabel = document.getElementById('api-drp-preset-label');
      const drpRangeLabel = document.getElementById('api-drp-range-label');
      if (!drpTrigger || !drpPopover) return;

      const MONTHS_FA = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
      const DOW_FA = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
      const PRESETS = [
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
      const toFaDigits = (s) => String(s).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
      const div = (a, b) => Math.trunc(a / b);
      const isJLeap = (jy) => {
        const r = ((((jy - (jy > 0 ? 474 : 473)) % 2820) + 2820) % 2820) + 474;
        return (((r + 38) * 682) % 2816) < 682;
      };
      const jMonthDays = (jy, jm) => (jm <= 6 ? 31 : jm <= 11 ? 30 : isJLeap(jy) ? 30 : 29);
      function g2j(gy, gm, gd) {
        const gdm = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        const gy2 = gm > 2 ? gy + 1 : gy;
        let days = 355666 + 365 * gy + div(gy2 + 3, 4) - div(gy2 + 99, 100) + div(gy2 + 399, 400) + gd;
        for (let i = 0; i < gm - 1; i += 1) days += gdm[i];
        let jy = -1595 + 33 * div(days, 12053);
        days %= 12053;
        jy += 4 * div(days, 1461);
        days %= 1461;
        if (days > 365) { jy += div(days - 1, 365); days = (days - 1) % 365; }
        const jm = days < 186 ? 1 + div(days, 31) : 7 + div(days - 186, 30);
        const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
        return { y: jy, m: jm, d: jd };
      }
      function j2g(jy, jm, jd) {
        const jy1 = jy + 1595;
        let days = -355668 + 365 * jy1 + div(jy1, 33) * 8 + div((jy1 % 33) + 3, 4) + jd + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
        let gy = 400 * div(days, 146097);
        days %= 146097;
        if (days > 36524) { days -= 1; gy += 100 * div(days, 36524); days %= 36524; if (days >= 365) days += 1; }
        gy += 4 * div(days, 1461);
        days %= 1461;
        if (days > 365) { gy += div(days - 1, 365); days = (days - 1) % 365; }
        let gd = days + 1;
        const salA = [0, 31, (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        let gm = 1;
        while (gm <= 12 && gd > salA[gm]) { gd -= salA[gm]; gm += 1; }
        return { y: gy, m: gm, d: gd };
      }
      const pad = (n) => String(n).padStart(2, '0');
      const toIso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
      const parseIso = (s) => {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
        return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) } : null;
      };
      const isoToJ = (iso) => { const p = parseIso(iso); return p ? g2j(p.y, p.m, p.d) : null; };
      const jToIso = (jy, jm, jd) => { const g = j2g(jy, jm, jd); return toIso(g.y, g.m, g.d); };
      const addDays = (iso, delta) => {
        const p = parseIso(iso);
        if (!p) return '';
        const dt = new Date(Date.UTC(p.y, p.m - 1, p.d + delta));
        return toIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
      };
      const todayIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      const todayJ = isoToJ(todayIso);

      let state = { preset: 'allTime', from: '', to: '' };
      let viewJY = todayJ.y;
      let viewJM = todayJ.m;
      let activeEndpoint = 'from';

      function resolvePreset(id) {
        const tj = todayJ;
        switch (id) {
          case 'today': return { from: todayIso, to: todayIso };
          case 'yesterday': { const yd = addDays(todayIso, -1); return { from: yd, to: yd }; }
          case 'last7': return { from: addDays(todayIso, -6), to: todayIso };
          case 'last30': return { from: addDays(todayIso, -29), to: todayIso };
          case 'last90': return { from: addDays(todayIso, -89), to: todayIso };
          case 'lastMonth': { const pm = tj.m === 1 ? 12 : tj.m - 1; const py = tj.m === 1 ? tj.y - 1 : tj.y; return { from: jToIso(py, pm, 1), to: jToIso(py, pm, jMonthDays(py, pm)) }; }
          case 'lastYear': return { from: jToIso(tj.y - 1, 1, 1), to: jToIso(tj.y - 1, 12, jMonthDays(tj.y - 1, 12)) };
          case 'weekToDate': { const p = parseIso(todayIso); const dow = (new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay() + 1) % 7; return { from: addDays(todayIso, -dow), to: todayIso }; }
          case 'monthToDate': return { from: jToIso(tj.y, tj.m, 1), to: todayIso };
          case 'yearToDate': return { from: jToIso(tj.y, 1, 1), to: todayIso };
          default: return { from: '', to: '' };
        }
      }
      function fmtJ(iso) {
        const j = isoToJ(iso);
        return j ? `${toFaDigits(j.d)} ${MONTHS_FA[j.m - 1]} ${toFaDigits(j.y)}` : '';
      }
      function syncState() {
        if (fromInput) fromInput.value = state.from;
        if (toInput) toInput.value = state.to;
        const pObj = PRESETS.find((p) => p.id === state.preset);
        const has = Boolean(state.from && state.to);
        if (drpPresetLabel) drpPresetLabel.textContent = pObj ? pObj.label : 'بازه دلخواه';
        if (drpRangeLabel) {
          drpRangeLabel.textContent = has ? (state.from === state.to ? fmtJ(state.from) : `${fmtJ(state.from)} تا ${fmtJ(state.to)}`) : '';
          drpRangeLabel.hidden = !has;
        }
        drpTrigger.classList.toggle('is-filtered', has);
        if (drpClear) drpClear.hidden = !has;
        syncBrowserUrl();
        executeRequest();
      }
      function clearAll() {
        activeEndpoint = 'from';
        state = { preset: 'allTime', from: '', to: '' };
        syncState();
        if (!drpPopover.hidden) renderPopover();
      }
      function renderMonth(jy, jm) {
        const firstIso = jToIso(jy, jm, 1);
        const fg = parseIso(firstIso);
        const firstDow = (new Date(Date.UTC(fg.y, fg.m - 1, fg.d)).getUTCDay() + 1) % 7;
        const total = jMonthDays(jy, jm);
        const pm = jm === 1 ? 12 : jm - 1;
        const py = jm === 1 ? jy - 1 : jy;
        const prevDays = jMonthDays(py, pm);
        const cells = [];
        for (let i = firstDow - 1; i >= 0; i -= 1) cells.push({ iso: jToIso(py, pm, prevDays - i), d: prevDays - i, out: true });
        for (let d = 1; d <= total; d += 1) cells.push({ iso: jToIso(jy, jm, d), d, out: false });
        const nm = jm === 12 ? 1 : jm + 1;
        const ny = jm === 12 ? jy + 1 : jy;
        for (let d = 1; cells.length < 42; d += 1) cells.push({ iso: jToIso(ny, nm, d), d, out: true });
        return `<div><div class="drp-cal-title">${MONTHS_FA[jm - 1]} ${toFaDigits(jy)}</div><div class="drp-cal-grid">${DOW_FA.map((w) => `<span class="drp-dow">${w}</span>`).join('')}${cells.map((c) => {
          const isStart = state.from === c.iso;
          const isEnd = state.to === c.iso;
          const inR = Boolean(state.from && state.to && c.iso > state.from && c.iso < state.to);
          const isToday = c.iso === todayIso;
          return `<button type="button" class="drp-day${c.out ? ' is-outside' : ''}${inR ? ' is-in-range' : ''}${isStart ? ' is-start' : ''}${isEnd ? ' is-end' : ''}${isToday ? ' is-today' : ''}" data-drp-day="${c.iso}">${toFaDigits(c.d)}</button>`;
        }).join('')}</div></div>`;
      }
      function renderPopover() {
        const nm = viewJM === 12 ? 1 : viewJM + 1;
        const ny = viewJM === 12 ? viewJY + 1 : viewJY;
        const has = Boolean(state.from && state.to);
        const years = [];
        for (let y = todayJ.y; y >= 1390; y -= 1) years.push(`<option value="${y}" ${y === viewJY ? 'selected' : ''}>${toFaDigits(y)}</option>`);
        drpPopover.innerHTML = `
          <div class="drp-sidebar">
            <div class="drp-sidebar-title">انتخاب سریع</div>
            ${PRESETS.map((pr) => `<button type="button" class="drp-preset-btn ${state.preset === pr.id ? 'is-active' : ''}" data-drp-preset="${pr.id}">${pr.label}</button>`).join('')}
          </div>
          <div class="drp-main">
            <div class="drp-main-head">
              <div class="drp-section-title">بازه دلخواه (تقویم شمسی)</div>
              <div class="drp-main-actions">
                <button type="button" class="drp-clear-inline" data-drp-clear ${!has ? 'hidden' : ''}>پاک کردن تاریخ</button>
                <button type="button" class="drp-close-btn" data-drp-close aria-label="بستن" title="بستن">✕</button>
              </div>
            </div>
            <div class="drp-range-inputs">
              <button type="button" class="drp-date-pill ${activeEndpoint === 'from' ? 'is-active' : ''}" data-drp-endpoint="from">${state.from ? fmtJ(state.from) : 'تاریخ شروع'}</button>
              <button type="button" class="drp-date-pill ${activeEndpoint === 'to' ? 'is-active' : ''}" data-drp-endpoint="to">${state.to ? fmtJ(state.to) : 'تاریخ پایان'}</button>
            </div>
            <div class="drp-cal-nav">
              <button type="button" class="drp-nav-btn" data-drp-nav="-1" aria-label="ماه قبل">▶</button>
              <div class="drp-nav-selects">
                <select data-drp-month aria-label="ماه">${MONTHS_FA.map((mn, i) => `<option value="${i + 1}" ${i + 1 === viewJM ? 'selected' : ''}>${mn}</option>`).join('')}</select>
                <select data-drp-year aria-label="سال">${years.join('')}</select>
              </div>
              <button type="button" class="drp-nav-btn" data-drp-nav="1" aria-label="ماه بعد">◀</button>
            </div>
            <div class="drp-calendars">${renderMonth(viewJY, viewJM)}${renderMonth(ny, nm)}</div>
          </div>`;
        drpPopover.querySelectorAll('[data-drp-preset]').forEach((b) => b.addEventListener('click', () => {
          const r = resolvePreset(b.dataset.drpPreset);
          state = { preset: b.dataset.drpPreset, from: r.from, to: r.to };
          if (r.from) { const j = isoToJ(r.from); viewJY = j.y; viewJM = j.m; }
          syncState(); renderPopover();
        }));
        drpPopover.querySelectorAll('[data-drp-clear]').forEach((b) => b.addEventListener('click', clearAll));
        drpPopover.querySelectorAll('[data-drp-close]').forEach((b) => b.addEventListener('click', () => {
          drpPopover.hidden = true; drpTrigger.setAttribute('aria-expanded', 'false'); drpTrigger.focus();
        }));
        drpPopover.querySelectorAll('[data-drp-endpoint]').forEach((b) => b.addEventListener('click', () => { activeEndpoint = b.dataset.drpEndpoint; renderPopover(); }));
        drpPopover.querySelectorAll('[data-drp-nav]').forEach((b) => b.addEventListener('click', () => {
          viewJM += Number(b.dataset.drpNav);
          if (viewJM < 1) { viewJM = 12; viewJY -= 1; } else if (viewJM > 12) { viewJM = 1; viewJY += 1; }
          renderPopover();
        }));
        drpPopover.querySelector('[data-drp-month]')?.addEventListener('change', (e) => { viewJM = Number(e.target.value); renderPopover(); });
        drpPopover.querySelector('[data-drp-year]')?.addEventListener('change', (e) => { viewJY = Number(e.target.value); renderPopover(); });
        if (typeof window.initCustomSelects === 'function') window.initCustomSelects(drpPopover);
        drpPopover.querySelectorAll('[data-drp-day]').forEach((b) => b.addEventListener('click', () => {
          const clicked = b.dataset.drpDay;
          let { from, to } = state;
          if (activeEndpoint === 'from' || !from || (from && to && clicked < from)) {
            from = clicked; to = clicked; activeEndpoint = 'to';
          } else {
            to = clicked; if (to < from) { const t = from; from = to; to = t; } activeEndpoint = 'from';
          }
          state = { preset: 'custom', from, to };
          syncState(); renderPopover();
        }));
      }
      drpPopover.addEventListener('click', (e) => e.stopPropagation());
      drpClear?.addEventListener('click', (e) => { e.stopPropagation(); clearAll(); });
      drpTrigger.addEventListener('click', () => {
        const opening = drpPopover.hidden;
        drpPopover.hidden = !opening;
        drpTrigger.setAttribute('aria-expanded', String(opening));
        if (opening) renderPopover();
      });
      document.addEventListener('click', (e) => {
        if (!drpPopover.hidden && e.target.isConnected && !e.target.closest('#api-drp')) {
          drpPopover.hidden = true; drpTrigger.setAttribute('aria-expanded', 'false');
        }
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !drpPopover.hidden) {
          drpPopover.hidden = true; drpTrigger.setAttribute('aria-expanded', 'false'); drpTrigger.focus();
        }
      });
    })();

    updateFilterVisibility();
    updatePreview();
    executeRequest();
  }

  document.addEventListener('DOMContentLoaded', initApiExplorer);
})();
