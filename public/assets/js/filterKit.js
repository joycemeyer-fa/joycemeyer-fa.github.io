(() => {
  'use strict';

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toFaDigits(v) {
    const map = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    return String(v ?? '').replace(/\d/g, (d) => map[Number(d)]);
  }

  const pad2 = (n) => String(n).padStart(2, '0');
  const toIso = (y, m, d) => `${y}-${pad2(m)}-${pad2(d)}`;
  const parseIso = (s) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) } : null;
  };
  const daysInGregorianMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  const addDaysIso = (iso, delta) => {
    const p = parseIso(iso);
    if (!p) return '';
    const dt = new Date(Date.UTC(p.y, p.m - 1, p.d + delta));
    return toIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  };

  function gregorianToJalali(gy, gm, gd) {
    const gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    const gy2 = gm > 2 ? gy + 1 : gy;
    let days =
      355666 +
      365 * gy +
      Math.floor((gy2 + 3) / 4) -
      Math.floor((gy2 + 99) / 100) +
      Math.floor((gy2 + 399) / 400) +
      gd +
      gdm[gm - 1];
    let jy = -1595 + 33 * Math.floor(days / 12053);
    days %= 12053;
    jy += 4 * Math.floor(days / 1461);
    days %= 1461;
    if (days > 365) {
      jy += Math.floor((days - 1) / 365);
      days = (days - 1) % 365;
    }
    const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
    const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
    return { y: jy, m: jm, d: jd };
  }

  function jalaliToGregorian(jy, jm, jd) {
    const jy2 = jy + 1595;
    let days =
      -355668 +
      365 * jy2 +
      Math.floor(jy2 / 33) * 8 +
      Math.floor(((jy2 % 33) + 3) / 4) +
      jd +
      (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
    let gy = 400 * Math.floor(days / 146097);
    days %= 146097;
    if (days > 36524) {
      days -= 1;
      gy += 100 * Math.floor(days / 36524);
      days %= 36524;
      if (days >= 365) days += 1;
    }
    gy += 4 * Math.floor(days / 1461);
    days %= 1461;
    if (days > 365) {
      gy += Math.floor((days - 1) / 365);
      days = (days - 1) % 365;
    }
    let gd = days + 1;
    const salA = [0, 31, (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let gm = 0;
    for (gm = 0; gm < 13 && gd > salA[gm]; gm += 1) gd -= salA[gm];
    return { y: gy, m: gm, d: gd };
  }

  const isJalaliLeap = (jy) => (((jy + 1595) * 8 + 5) % 33) < 8;
  const jalaliMonthDays = (jy, jm) => (jm <= 6 ? 31 : jm <= 11 ? 30 : isJalaliLeap(jy) ? 30 : 29);
  const isoToJalali = (iso) => {
    const p = parseIso(iso);
    return p ? gregorianToJalali(p.y, p.m, p.d) : null;
  };
  const jalaliToIso = (jy, jm, jd) => {
    const g = jalaliToGregorian(jy, jm, jd);
    return toIso(g.y, g.m, g.d);
  };

  function getTodayIso(timeZone) {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || 'Asia/Tehran',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }

  function openEl(el) {
    if (!el) return;
    if (window.JoyceMeyerUI?.openAnimated) window.JoyceMeyerUI.openAnimated(el);
    else el.hidden = false;
  }

  function closeEl(el) {
    if (!el) return;
    if (window.JoyceMeyerUI?.closeAnimated) window.JoyceMeyerUI.closeAnimated(el, { duration: 240 });
    else el.hidden = true;
  }

  function createDateRangePicker(config) {
    const {
      trigger,
      label,
      rangeLabel,
      clearBtn,
      popover,
      calendar = 'jalali',
      timeZone = 'Asia/Tehran',
      months = [],
      monthsShort = [],
      dow = [],
      presets = [],
      labels = {},
      initialMinYear = null,
      onChange = null,
      onBeforeOpen = null,
    } = config || {};

    const isJalali = calendar === 'jalali';
    const fmtNum = isJalali ? toFaDigits : (v) => String(v);
    const todayIso = getTodayIso(timeZone);
    const todayG = parseIso(todayIso);
    const todayCal = isJalali ? isoToJalali(todayIso) : todayG;
    let minYear = initialMinYear ?? (todayCal.y - 5);
    let viewYear = todayCal.y;
    let viewMonth = todayCal.m;

    let dateFrom = '';
    let dateTo = '';
    let datePreset = 'allTime';
    let dateCompare = 'none';
    let showCompareResults = false;
    let activeEndpoint = 'from';
    const contentDates = new Set();

    const formatDisplayDate = (iso) => {
      if (isJalali) {
        const j = isoToJalali(iso);
        return j ? toFaDigits(`${j.y}/${pad2(j.m)}/${pad2(j.d)}`) : '';
      }
      const p = parseIso(iso);
      return p ? `${pad2(p.d)}.${pad2(p.m)}.${p.y}` : '';
    };

    const formatShortRange = (from, to) => {
      if (isJalali) {
        const jf = isoToJalali(from);
        const jt = isoToJalali(to);
        if (!jf && !jt) return '';
        if (jf && jt) {
          if (from === to) return `${toFaDigits(jf.d)} ${months[jf.m - 1]} ${toFaDigits(jf.y)}`;
          if (jf.y === jt.y) return `${toFaDigits(jf.d)} ${months[jf.m - 1]} – ${toFaDigits(jt.d)} ${months[jt.m - 1]} ${toFaDigits(jt.y)}`;
          return `${toFaDigits(jf.d)} ${months[jf.m - 1]} ${toFaDigits(jf.y)} – ${toFaDigits(jt.d)} ${months[jt.m - 1]} ${toFaDigits(jt.y)}`;
        }
        return jf ? `${labels.fromPrefix || 'از'} ${formatDisplayDate(from)}` : `${labels.toPrefix || 'تا'} ${formatDisplayDate(to)}`;
      }
      const pf = parseIso(from);
      const pt = parseIso(to);
      if (!pf && !pt) return '';
      if (pf && pt) {
        if (from === to) return `${pf.d}. ${monthsShort[pf.m - 1]} ${pf.y}`;
        if (pf.y === pt.y) return `${pf.d}. ${monthsShort[pf.m - 1]} – ${pt.d}. ${monthsShort[pt.m - 1]} ${pt.y}`;
        return `${pf.d}. ${monthsShort[pf.m - 1]} ${pf.y} – ${pt.d}. ${monthsShort[pt.m - 1]} ${pt.y}`;
      }
      return pf ? `${labels.fromPrefix || 'From'} ${formatDisplayDate(from)}` : `${labels.toPrefix || 'To'} ${formatDisplayDate(to)}`;
    };

    function resolvePresetRange(id) {
      if (isJalali) {
        const j = todayCal;
        switch (id) {
          case 'today': return { from: todayIso, to: todayIso };
          case 'yesterday': { const y = addDaysIso(todayIso, -1); return { from: y, to: y }; }
          case 'last7': return { from: addDaysIso(todayIso, -6), to: todayIso };
          case 'last30': return { from: addDaysIso(todayIso, -29), to: todayIso };
          case 'last90': return { from: addDaysIso(todayIso, -89), to: todayIso };
          case 'lastMonth': {
            const pm = j.m === 1 ? 12 : j.m - 1;
            const py = j.m === 1 ? j.y - 1 : j.y;
            return { from: jalaliToIso(py, pm, 1), to: jalaliToIso(py, pm, jalaliMonthDays(py, pm)) };
          }
          case 'lastYear': return { from: jalaliToIso(j.y - 1, 1, 1), to: jalaliToIso(j.y - 1, 12, jalaliMonthDays(j.y - 1, 12)) };
          case 'weekToDate': {
            const dt = new Date(Date.UTC(todayG.y, todayG.m - 1, todayG.d));
            const satOffset = (dt.getUTCDay() + 1) % 7;
            return { from: addDaysIso(todayIso, -satOffset), to: todayIso };
          }
          case 'monthToDate': return { from: jalaliToIso(j.y, j.m, 1), to: todayIso };
          case 'yearToDate': return { from: jalaliToIso(j.y, 1, 1), to: todayIso };
          default: return { from: '', to: '' };
        }
      }
      const p = todayCal;
      switch (id) {
        case 'today': return { from: todayIso, to: todayIso };
        case 'yesterday': { const y = addDaysIso(todayIso, -1); return { from: y, to: y }; }
        case 'last7': return { from: addDaysIso(todayIso, -6), to: todayIso };
        case 'last30': return { from: addDaysIso(todayIso, -29), to: todayIso };
        case 'last90': return { from: addDaysIso(todayIso, -89), to: todayIso };
        case 'lastMonth': {
          const pm = p.m === 1 ? 12 : p.m - 1;
          const py = p.m === 1 ? p.y - 1 : p.y;
          return { from: toIso(py, pm, 1), to: toIso(py, pm, daysInGregorianMonth(py, pm)) };
        }
        case 'lastYear': return { from: toIso(p.y - 1, 1, 1), to: toIso(p.y - 1, 12, 31) };
        case 'weekToDate': {
          const dt = new Date(Date.UTC(p.y, p.m - 1, p.d));
          const dowMon = (dt.getUTCDay() + 6) % 7;
          return { from: addDaysIso(todayIso, -dowMon), to: todayIso };
        }
        case 'monthToDate': return { from: toIso(p.y, p.m, 1), to: todayIso };
        case 'yearToDate': return { from: toIso(p.y, 1, 1), to: todayIso };
        default: return { from: '', to: '' };
      }
    }

    function resolveCompareRange(from, to, mode) {
      if (!from || !to || mode === 'none') return null;
      if (mode === 'yoy') {
        if (isJalali) {
          const jf = isoToJalali(from);
          const jt = isoToJalali(to);
          if (!jf || !jt) return null;
          const cfD = Math.min(jf.d, jalaliMonthDays(jf.y - 1, jf.m));
          const ctD = Math.min(jt.d, jalaliMonthDays(jt.y - 1, jt.m));
          return { from: jalaliToIso(jf.y - 1, jf.m, cfD), to: jalaliToIso(jt.y - 1, jt.m, ctD) };
        }
        const pf = parseIso(from);
        const pt = parseIso(to);
        if (!pf || !pt) return null;
        const cfD = Math.min(pf.d, daysInGregorianMonth(pf.y - 1, pf.m));
        const ctD = Math.min(pt.d, daysInGregorianMonth(pt.y - 1, pt.m));
        return { from: toIso(pf.y - 1, pf.m, cfD), to: toIso(pt.y - 1, pt.m, ctD) };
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

    function updateTrigger() {
      if (!trigger || !label) return;
      const presetObj = presets.find((pr) => pr.id === datePreset);
      const hasFilter = Boolean(dateFrom || dateTo);
      label.textContent = presetObj ? presetObj.label : (labels.customPresetLabel || 'بازه دلخواه');
      if (rangeLabel) {
        rangeLabel.textContent = hasFilter ? formatShortRange(dateFrom, dateTo) : '';
        rangeLabel.hidden = !hasFilter;
      }
      trigger.classList.toggle('is-filtered', hasFilter);
      if (clearBtn) clearBtn.hidden = !hasFilter;
    }

    function setRange(from, to, preset) {
      dateFrom = from || '';
      dateTo = to || '';
      if (dateFrom && dateTo && dateTo < dateFrom) {
        const tmp = dateFrom;
        dateFrom = dateTo;
        dateTo = tmp;
      }
      datePreset = preset || (dateFrom || dateTo ? 'custom' : 'allTime');
      if (!dateFrom && !dateTo) {
        dateCompare = 'none';
        showCompareResults = false;
      }
      const refCal = dateFrom ? (isJalali ? isoToJalali(dateFrom) : parseIso(dateFrom)) : todayCal;
      if (refCal) {
        viewYear = refCal.y;
        viewMonth = refCal.m;
      }
      updateTrigger();
    }

    function close() {
      if (!popover || !trigger) return;
      closeEl(popover);
      trigger.setAttribute('aria-expanded', 'false');
    }

    function renderMonth(y, m) {
      const cells = [];
      if (isJalali) {
        const firstIso = jalaliToIso(y, m, 1);
        const fg = parseIso(firstIso);
        const firstDate = new Date(Date.UTC(fg.y, fg.m - 1, fg.d));
        const startOffset = (firstDate.getUTCDay() + 1) % 7;
        const totalDays = jalaliMonthDays(y, m);
        const prevM = m === 1 ? 12 : m - 1;
        const prevY = m === 1 ? y - 1 : y;
        const prevTotal = jalaliMonthDays(prevY, prevM);
        for (let i = startOffset - 1; i >= 0; i -= 1) {
          const d = prevTotal - i;
          cells.push({ iso: jalaliToIso(prevY, prevM, d), day: d, outside: true });
        }
        for (let d = 1; d <= totalDays; d += 1) {
          cells.push({ iso: jalaliToIso(y, m, d), day: d, outside: false });
        }
        let nextD = 1;
        const nextM = m === 12 ? 1 : m + 1;
        const nextY = m === 12 ? y + 1 : y;
        while (cells.length % 7 !== 0) {
          cells.push({ iso: jalaliToIso(nextY, nextM, nextD), day: nextD, outside: true });
          nextD += 1;
        }
      } else {
        const firstDate = new Date(Date.UTC(y, m - 1, 1));
        const startOffset = (firstDate.getUTCDay() + 6) % 7;
        const totalDays = daysInGregorianMonth(y, m);
        const prevM = m === 1 ? 12 : m - 1;
        const prevY = m === 1 ? y - 1 : y;
        const prevTotal = daysInGregorianMonth(prevY, prevM);
        for (let i = startOffset - 1; i >= 0; i -= 1) {
          const d = prevTotal - i;
          cells.push({ iso: toIso(prevY, prevM, d), day: d, outside: true });
        }
        for (let d = 1; d <= totalDays; d += 1) {
          cells.push({ iso: toIso(y, m, d), day: d, outside: false });
        }
        let nextD = 1;
        const nextM = m === 12 ? 1 : m + 1;
        const nextY = m === 12 ? y + 1 : y;
        while (cells.length % 7 !== 0) {
          cells.push({ iso: toIso(nextY, nextM, nextD), day: nextD, outside: true });
          nextD += 1;
        }
      }
      return `<div class="drp-cal"><div class="drp-cal-title">${escapeHtml(months[m - 1] || '')} ${fmtNum(y)}</div><div class="drp-cal-grid">${dow.map((d) => `<span class="drp-dow">${escapeHtml(d)}</span>`).join('')}${cells.map((c) => {
        const cls = [
          'drp-day',
          c.outside ? 'is-outside' : '',
          dateFrom && c.iso === dateFrom ? 'is-start' : '',
          dateTo && c.iso === dateTo ? 'is-end' : '',
          dateFrom && dateTo && c.iso > dateFrom && c.iso < dateTo ? 'is-in-range' : '',
          c.iso === todayIso ? 'is-today' : '',
          contentDates.has(c.iso) ? 'has-content' : '',
        ].filter(Boolean).join(' ');
        return `<button type="button" class="${cls}" data-drp-day="${c.iso}">${fmtNum(c.day)}</button>`;
      }).join('')}</div></div>`;
    }

    function emitChange() {
      if (typeof onChange === 'function') {
        onChange({ from: dateFrom, to: dateTo, preset: datePreset, compare: dateCompare, showCompareResults });
      }
    }

    function renderPopover() {
      if (!popover) return;
      const nextM = viewMonth === 12 ? 1 : viewMonth + 1;
      const nextY = viewMonth === 12 ? viewYear + 1 : viewYear;
      const hasRange = Boolean(dateFrom || dateTo);
      const lowY = Math.min(minYear, viewYear, todayCal.y);
      const highY = Math.max(todayCal.y, viewYear);
      const yearOptions = [];
      for (let y = highY; y >= lowY; y -= 1) {
        yearOptions.push(`<option value="${y}" ${y === viewYear ? 'selected' : ''}>${fmtNum(y)}</option>`);
      }
      popover.innerHTML = `
        <div class="drp-sidebar">
          <div class="drp-sidebar-title">${escapeHtml(labels.presetsTitle || 'انتخاب سریع')}</div>
          ${presets.map((pr) => `<button type="button" class="drp-preset-btn ${datePreset === pr.id ? 'is-active' : ''}" data-drp-preset="${escapeHtml(pr.id)}">${escapeHtml(pr.label)}</button>`).join('')}
        </div>
        <div class="drp-main">
          <div class="drp-main-head">
            <div class="drp-section-title">${escapeHtml(labels.customTitle || 'بازه دلخواه (تقویم شمسی)')}</div>
            <div class="drp-main-actions">
              <button type="button" class="drp-clear-inline" data-drp-clear ${!hasRange ? 'hidden' : ''}>${escapeHtml(labels.clearDate || 'پاک کردن تاریخ')}</button>
              <button type="button" class="drp-close-btn" data-drp-close aria-label="${escapeHtml(labels.close || 'بستن')}" title="${escapeHtml(labels.close || 'بستن')}">✕</button>
            </div>
          </div>
          <div class="drp-range-inputs">
            <button type="button" class="drp-date-pill ${activeEndpoint === 'from' ? 'is-active' : ''}" data-drp-endpoint="from">${dateFrom ? formatDisplayDate(dateFrom) : escapeHtml(labels.startDate || 'تاریخ شروع')}</button>
            <button type="button" class="drp-date-pill ${activeEndpoint === 'to' ? 'is-active' : ''}" data-drp-endpoint="to">${dateTo ? formatDisplayDate(dateTo) : escapeHtml(labels.endDate || 'تاریخ پایان')}</button>
          </div>
          <div class="drp-cal-nav">
            <button type="button" class="drp-nav-btn" data-drp-nav="-1" aria-label="${escapeHtml(labels.prevMonth || 'ماه قبل')}">${isJalali ? '▶' : '◀'}</button>
            <div class="drp-nav-selects">
              <select data-drp-month aria-label="${escapeHtml(labels.monthAria || 'ماه')}">${months.map((mn, idx) => `<option value="${idx + 1}" ${idx + 1 === viewMonth ? 'selected' : ''}>${escapeHtml(mn)}</option>`).join('')}</select>
              <select data-drp-year aria-label="${escapeHtml(labels.yearAria || 'سال')}">${yearOptions.join('')}</select>
            </div>
            <button type="button" class="drp-nav-btn" data-drp-nav="1" aria-label="${escapeHtml(labels.nextMonth || 'ماه بعد')}">${isJalali ? '◀' : '▶'}</button>
          </div>
          <div class="drp-calendars">${renderMonth(viewYear, viewMonth)}${renderMonth(nextY, nextM)}</div>
          <div class="drp-compare">
            <div class="drp-section-title">${escapeHtml(labels.compareTitle || 'حالت مقایسه')}</div>
            <p class="drp-compare-desc">${escapeHtml(labels.compareDesc || '')}</p>
            <div class="drp-compare-btns">
              <button type="button" class="drp-compare-btn ${dateCompare === 'prev' ? 'is-active' : ''}" data-drp-compare="prev" ${!hasRange ? 'disabled' : ''}>${escapeHtml(labels.comparePrev || 'دوره قبل')}</button>
              <button type="button" class="drp-compare-btn ${dateCompare === 'yoy' ? 'is-active' : ''}" data-drp-compare="yoy" ${!hasRange ? 'disabled' : ''}>${escapeHtml(labels.compareYoy || 'سال گذشته (مشابه)')}</button>
            </div>
          </div>
        </div>
      `;

      popover.querySelectorAll('[data-drp-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.drpPreset;
          const r = resolvePresetRange(id);
          if (id === 'allTime') dateCompare = 'none';
          showCompareResults = false;
          setRange(r.from, r.to, id);
          emitChange();
          renderPopover();
        });
      });
      popover.querySelectorAll('[data-drp-clear]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeEndpoint = 'from';
          dateCompare = 'none';
          showCompareResults = false;
          setRange('', '', 'allTime');
          emitChange();
          renderPopover();
        });
      });
      popover.querySelectorAll('[data-drp-close]').forEach((btn) => {
        btn.addEventListener('click', () => {
          close();
          trigger?.focus();
        });
      });
      popover.querySelectorAll('[data-drp-endpoint]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeEndpoint = btn.dataset.drpEndpoint;
          renderPopover();
        });
      });
      popover.querySelectorAll('[data-drp-nav]').forEach((btn) => {
        btn.addEventListener('click', () => {
          let m = viewMonth + Number(btn.dataset.drpNav);
          let y = viewYear;
          if (m < 1) { m = 12; y -= 1; } else if (m > 12) { m = 1; y += 1; }
          viewYear = y;
          viewMonth = m;
          renderPopover();
        });
      });
      const monthSel = popover.querySelector('[data-drp-month]');
      const yearSel = popover.querySelector('[data-drp-year]');
      if (monthSel) monthSel.addEventListener('change', () => { viewMonth = Number(monthSel.value); renderPopover(); });
      if (yearSel) yearSel.addEventListener('change', () => { viewYear = Number(yearSel.value); renderPopover(); });
      if (typeof window.initCustomSelects === 'function') window.initCustomSelects(popover);

      popover.querySelectorAll('[data-drp-day]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const clicked = btn.dataset.drpDay;
          let from = dateFrom;
          let to = dateTo;
          if (activeEndpoint === 'from' || !from || (from && to && clicked < from)) {
            from = clicked;
            to = to && clicked <= to ? to : '';
            activeEndpoint = 'to';
          } else {
            to = clicked;
            if (to < from) {
              const tmp = from;
              from = to;
              to = tmp;
            }
            activeEndpoint = 'from';
          }
          showCompareResults = false;
          setRange(from, to, 'custom');
          emitChange();
          renderPopover();
        });
      });
      popover.querySelectorAll('[data-drp-compare]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mode = btn.dataset.drpCompare;
          dateCompare = dateCompare === mode ? 'none' : mode;
          showCompareResults = false;
          emitChange();
          renderPopover();
        });
      });
    }

    if (trigger && popover) {
      trigger.addEventListener('click', async (e) => {
        e.stopPropagation();
        const opening = popover.hidden || !popover.classList.contains('is-open');
        if (opening) {
          if (typeof onBeforeOpen === 'function') await onBeforeOpen();
          renderPopover();
          openEl(popover);
          trigger.setAttribute('aria-expanded', 'true');
        } else {
          close();
        }
      });
      popover.addEventListener('click', (e) => e.stopPropagation());
      document.addEventListener('click', (e) => {
        if (!popover.hidden && e.target.isConnected && !trigger.parentElement?.contains(e.target)) {
          close();
        }
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !popover.hidden) {
          close();
          trigger.focus();
        }
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        activeEndpoint = 'from';
        dateCompare = 'none';
        showCompareResults = false;
        setRange('', '', 'allTime');
        emitChange();
      });
    }

    updateTrigger();

    return {
      getState: () => ({ from: dateFrom, to: dateTo, preset: datePreset, compare: dateCompare, showCompareResults }),
      setState: (next = {}) => {
        if (next.compare !== undefined) dateCompare = next.compare || 'none';
        if (next.showCompareResults !== undefined) showCompareResults = Boolean(next.showCompareResults);
        if (next.from !== undefined || next.to !== undefined || next.preset !== undefined) {
          setRange(next.from ?? dateFrom, next.to ?? dateTo, next.preset ?? datePreset);
        } else {
          updateTrigger();
        }
      },
      reset: () => {
        activeEndpoint = 'from';
        dateCompare = 'none';
        showCompareResults = false;
        setRange('', '', 'allTime');
        close();
      },
      syncDates: (dates) => {
        contentDates.clear();
        const years = [];
        for (const raw of dates || []) {
          const d = String(raw || '').slice(0, 10);
          if (!d) continue;
          contentDates.add(d);
          if (isJalali) {
            const jy = isoToJalali(d)?.y;
            if (jy && jy >= 1380 && jy <= todayCal.y) years.push(jy);
          } else {
            const y = Number(d.slice(0, 4));
            if (y >= 2000 && y <= todayCal.y) years.push(y);
          }
        }
        minYear = years.length ? Math.min(...years) : todayCal.y;
        if (viewYear < minYear) viewYear = minYear;
        if (popover && !popover.hidden) renderPopover();
      },
      resolvePresetRange,
      resolveCompareRange,
      formatShortRange,
      renderPopover,
      close,
    };
  }

  function createBookPicker(config) {
    const {
      picker,
      trigger,
      label,
      clearBtn,
      popover,
      searchInput,
      closeBtn,
      listEl,
      emptyEl,
      chaptersEl,
      allBooksLabel = 'همه کتاب‌های کتاب مقدس',
      allChaptersLabel = 'همه باب‌ها',
      chaptersSuffix = 'باب',
      chooseBookHint = 'یک کتاب را از ستون کناری انتخاب کنید.',
      formatNum = toFaDigits,
      normalizeFn = (v) => String(v || '').toLowerCase(),
      onChange = null,
      onBeforeOpen = null,
    } = config || {};

    let selectedBook = 'all';
    let selectedChapter = 0;
    let currentChapterCounts = new Map();

    function close() {
      if (!popover || !trigger) return;
      closeEl(popover);
      trigger.setAttribute('aria-expanded', 'false');
    }

    function updateDisplay(bookCode, chapterNum) {
      if (!label || !trigger) return;
      const btn = listEl ? listEl.querySelector(`[data-book="${CSS.escape(bookCode || 'all')}"]`) : null;
      const baseText = (btn && btn.dataset.bookLabel) || allBooksLabel;
      const isFiltered = Boolean(bookCode && bookCode !== 'all');
      label.textContent = isFiltered && chapterNum > 0 ? `${baseText} ${formatNum(chapterNum)}` : baseText;
      trigger.classList.toggle('is-filtered', isFiltered);
      if (clearBtn) clearBtn.hidden = !isFiltered;
      if (listEl) {
        listEl.querySelectorAll('[data-book]').forEach((b) => {
          b.classList.toggle('is-active', b.dataset.book === (bookCode || 'all'));
        });
      }
    }

    function renderChapters(bookCode, activeChapter = 0) {
      if (!chaptersEl) return;
      if (!bookCode || bookCode === 'all') {
        chaptersEl.innerHTML = `<p class="book-chapters-empty">${escapeHtml(chooseBookHint)}</p>`;
        return;
      }
      const bookBtn = listEl ? listEl.querySelector(`[data-book="${CSS.escape(bookCode)}"]`) : null;
      const bookLabel = (bookBtn && bookBtn.dataset.bookLabel) || bookCode;
      const chaptersCount = Number((bookBtn && bookBtn.dataset.bookChapters) || 0);
      const gridHtml = Array.from({ length: chaptersCount }, (_, i) => {
        const ch = i + 1;
        const cnt = currentChapterCounts.get(`${bookCode}.${ch}`) || 0;
        const badgeHtml = cnt > 0 ? `<span class="book-chapter-badge">${formatNum(cnt)}</span>` : '';
        return `<button type="button" class="book-chapter-btn${activeChapter === ch ? ' is-active' : ''}${cnt === 0 ? ' is-empty' : ''}" data-chapter="${ch}"${cnt === 0 && activeChapter !== ch ? ' disabled' : ''}>${formatNum(ch)}${badgeHtml}</button>`;
      }).join('');
      chaptersEl.innerHTML = `
        <div class="book-chapters-head">
          <h4 class="book-chapters-title">${escapeHtml(bookLabel)} · ${formatNum(chaptersCount)} ${escapeHtml(chaptersSuffix)}</h4>
          <button type="button" class="book-chapters-all${!activeChapter ? ' is-active' : ''}" data-chapter="0">${escapeHtml(allChaptersLabel)}</button>
        </div>
        <div class="book-chapters-grid">${gridHtml}</div>
      `;
      chaptersEl.querySelectorAll('[data-chapter]').forEach((chBtn) => {
        chBtn.addEventListener('click', () => {
          selectedBook = bookCode;
          selectedChapter = Number(chBtn.dataset.chapter) || 0;
          updateDisplay(selectedBook, selectedChapter);
          close();
          if (typeof onChange === 'function') onChange({ book: selectedBook, chapter: selectedChapter });
        });
      });
    }

    function filterOptions(rawQuery) {
      if (!listEl) return;
      const q = normalizeFn(rawQuery || '');
      let visibleCount = 0;
      let otVisible = 0;
      let ntVisible = 0;
      listEl.querySelectorAll('[data-book]').forEach((btn) => {
        if (btn.dataset.book === 'all') {
          btn.hidden = Boolean(q);
          if (!btn.hidden) visibleCount += 1;
          return;
        }
        const hay = normalizeFn(btn.dataset.bookSearch || btn.textContent || '');
        const match = !q || hay.includes(q);
        btn.hidden = !match;
        if (match) {
          visibleCount += 1;
          if (btn.dataset.bookTestament === 'OT') otVisible += 1;
          if (btn.dataset.bookTestament === 'NT') ntVisible += 1;
        }
      });
      const otHeading = listEl.querySelector('[data-book-group="OT"]');
      const ntHeading = listEl.querySelector('[data-book-group="NT"]');
      if (otHeading) otHeading.hidden = otVisible === 0;
      if (ntHeading) ntHeading.hidden = ntVisible === 0;
      if (emptyEl) emptyEl.hidden = visibleCount > 0;
    }

    if (trigger && popover) {
      trigger.addEventListener('click', async (e) => {
        e.stopPropagation();
        const opening = popover.hidden || !popover.classList.contains('is-open');
        if (opening) {
          if (typeof onBeforeOpen === 'function') await onBeforeOpen();
          if (searchInput) searchInput.value = '';
          filterOptions('');
          renderChapters(selectedBook, selectedChapter);
          openEl(popover);
          trigger.setAttribute('aria-expanded', 'true');
          if (searchInput) searchInput.focus();
        } else {
          close();
        }
      });
      popover.addEventListener('click', (e) => e.stopPropagation());
      document.addEventListener('click', (e) => {
        if (picker && !picker.contains(e.target)) close();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !popover.hidden) {
          close();
          trigger.focus();
        }
      });
    }
    if (closeBtn) closeBtn.addEventListener('click', () => { close(); trigger?.focus(); });
    if (searchInput) searchInput.addEventListener('input', () => filterOptions(searchInput.value));
    if (listEl) {
      listEl.querySelectorAll('[data-book]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const code = btn.dataset.book || 'all';
          selectedBook = code;
          selectedChapter = 0;
          updateDisplay(selectedBook, 0);
          if (code === 'all') close();
          else renderChapters(selectedBook, 0);
          if (typeof onChange === 'function') onChange({ book: selectedBook, chapter: 0 });
        });
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectedBook = 'all';
        selectedChapter = 0;
        updateDisplay('all', 0);
        if (typeof onChange === 'function') onChange({ book: 'all', chapter: 0 });
      });
    }

    return {
      getState: () => ({ book: selectedBook, chapter: selectedChapter }),
      setState: ({ book = 'all', chapter = 0 } = {}) => {
        selectedBook = book || 'all';
        selectedChapter = Number(chapter) || 0;
        updateDisplay(selectedBook, selectedChapter);
      },
      syncCounts: (bookCountsMap, chapterCountsMap) => {
        currentChapterCounts = chapterCountsMap || new Map();
        if (listEl && bookCountsMap) {
          listEl.querySelectorAll('[data-book]').forEach((btn) => {
            const code = btn.dataset.book || '';
            if (!code || code === 'all') return;
            const cnt = bookCountsMap.get(code) || 0;
            btn.classList.toggle('is-empty', cnt === 0);
            btn.disabled = cnt === 0 && selectedBook !== code;
          });
        }
        if (popover && !popover.hidden) renderChapters(selectedBook, selectedChapter);
      },
      refreshTranslations: () => {
        updateDisplay(selectedBook, selectedChapter);
        if (popover && !popover.hidden) renderChapters(selectedBook, selectedChapter);
      },
      close,
    };
  }

  window.JoyceMeyerFilterKit = {
    createDateRangePicker,
    createBookPicker,
    isoToJalali,
    jalaliToIso,
    toFaDigits,
    getTodayIso,
  };
})();
