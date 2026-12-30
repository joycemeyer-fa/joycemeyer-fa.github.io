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
    const fromInput = document.getElementById('api-filter-from');
    const toInput = document.getElementById('api-filter-to');
    const limitInput = document.getElementById('api-filter-limit');
    const offsetInput = document.getElementById('api-filter-offset');

    if (!endpointSelect || !runBtn || !outputEl) return;

    let lastRawJson = '';

    function applyClientFilters(parsed) {
      const fromVal = fromInput?.value?.trim() || '';
      const toVal = toInput?.value?.trim() || '';
      const rawLimit = limitInput?.value ? Number(limitInput.value) : 0;
      const limitVal = rawLimit > 0 ? Math.min(100, Math.max(1, rawLimit)) : 0;
      const offsetVal = offsetInput?.value ? Math.max(0, Number(offsetInput.value)) : 0;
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
      updatePreview();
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

    copyUrlBtn?.addEventListener('click', () =>
      copyText(buildFullUrl(endpointSelect.value), 'آدرس Endpoint در حافظه کپی شد.', 'کپی آدرس انجام نشد.')
    );
    copyCurlBtn?.addEventListener('click', () =>
      copyText(`curl -s "${buildFullUrl(endpointSelect.value)}"`, 'دستور cURL در حافظه کپی شد.', 'کپی دستور انجام نشد.')
    );
    copyJsonBtn?.addEventListener('click', () =>
      copyText(lastRawJson, 'خروجی JSON در حافظه کپی شد.', 'کپی JSON انجام نشد.')
    );
    copyJsonInlineBtn?.addEventListener('click', () =>
      copyText(lastRawJson, 'خروجی JSON در حافظه کپی شد.', 'کپی JSON انجام نشد.')
    );

    [fromInput, toInput, limitInput, offsetInput].forEach((el) => {
      if (el) el.addEventListener('change', executeRequest);
    });

    updatePreview();
    executeRequest();
  }

  document.addEventListener('DOMContentLoaded', initApiExplorer);
})();
