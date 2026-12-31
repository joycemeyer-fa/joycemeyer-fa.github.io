import { z } from 'zod';
import { fetchSiteJson, SITE_URL } from './dataClient.mjs';

function okJson(data) {
  return {
    content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
  };
}

function errText(message) {
  return {
    isError: true,
    content: [{ type: 'text', text: message }],
  };
}

function addIsoDays(iso, delta) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return iso;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + delta));
  return dt.toISOString().slice(0, 10);
}

function resolveMcpDateRange({ preset, from, to }, timezone = 'Asia/Tehran') {
  const todayIso = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  if (from || to) return { from: from || '', to: to || '', todayIso };
  if (!preset || preset === 'allTime') return { from: '', to: '', todayIso };
  const [y, m, d] = todayIso.split('-').map(Number);
  switch (preset) {
    case 'today':
      return { from: todayIso, to: todayIso, todayIso };
    case 'yesterday': {
      const prev = addIsoDays(todayIso, -1);
      return { from: prev, to: prev, todayIso };
    }
    case 'last7':
      return { from: addIsoDays(todayIso, -6), to: todayIso, todayIso };
    case 'last30':
      return { from: addIsoDays(todayIso, -29), to: todayIso, todayIso };
    case 'last90':
      return { from: addIsoDays(todayIso, -89), to: todayIso, todayIso };
    case 'lastMonth': {
      const pm = m === 1 ? 12 : m - 1;
      const py = m === 1 ? y - 1 : y;
      const lastD = new Date(Date.UTC(py, pm, 0)).getUTCDate();
      return {
        from: `${py}-${String(pm).padStart(2, '0')}-01`,
        to: `${py}-${String(pm).padStart(2, '0')}-${String(lastD).padStart(2, '0')}`,
        todayIso,
      };
    }
    case 'lastYear':
      return { from: `${y - 1}-01-01`, to: `${y - 1}-12-31`, todayIso };
    case 'weekToDate': {
      const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 1) % 7;
      return { from: addIsoDays(todayIso, -dow), to: todayIso, todayIso };
    }
    case 'monthToDate':
      return { from: `${y}-${String(m).padStart(2, '0')}-01`, to: todayIso, todayIso };
    case 'yearToDate':
      return { from: `${y}-01-01`, to: todayIso, todayIso };
    default:
      return { from: '', to: '', todayIso };
  }
}

function isValidIsoDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return false;
  const ms = Date.parse(`${iso}T00:00:00Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === iso;
}

function resolveMcpCompareRange(from, to, mode) {
  if (!isValidIsoDate(from) || !isValidIsoDate(to) || !mode || mode === 'none') return null;
  if (mode === 'prev') {
    const msA = Date.parse(`${from}T00:00:00Z`);
    const msB = Date.parse(`${to}T00:00:00Z`);
    const span = Math.round((msB - msA) / 86_400_000) + 1;
    const compTo = addIsoDays(from, -1);
    return { from: addIsoDays(compTo, -(span - 1)), to: compTo };
  }
  if (mode === 'yoy') {
    const shift = (iso) => {
      const [yy, mm, dd] = iso.split('-').map(Number);
      const maxD = new Date(Date.UTC(yy - 1, mm, 0)).getUTCDate();
      return `${yy - 1}-${String(mm).padStart(2, '0')}-${String(Math.min(dd, maxD)).padStart(2, '0')}`;
    };
    return { from: shift(from), to: shift(to) };
  }
  return null;
}

export async function executeSearchContent({
  query = '',
  type = 'all',
  preset = 'allTime',
  from = '',
  to = '',
  compare = 'none',
  limit = 10,
  offset = 0,
} = {}) {
  const safeLimit = Math.min(500, Math.max(1, Number.isFinite(Number(limit)) ? Math.trunc(Number(limit)) : 10));
  const safeOffset = Math.max(0, Number.isFinite(Number(offset)) ? Math.trunc(Number(offset)) : 0);
  const safeType = ['all', 'devotional', 'article', 'post', 'video', 'short'].includes(type) ? type : 'all';
  const safeCompare = ['none', 'prev', 'yoy'].includes(compare) ? compare : 'none';
  if (from && !isValidIsoDate(from)) {
    const err = new Error(`Invalid "from" date: ${from}. Expected YYYY-MM-DD.`);
    err.statusCode = 400;
    throw err;
  }
  if (to && !isValidIsoDate(to)) {
    const err = new Error(`Invalid "to" date: ${to}. Expected YYYY-MM-DD.`);
    err.statusCode = 400;
    throw err;
  }
  const index = await fetchSiteJson('search-index.json');
  const items = Array.isArray(index?.items) ? index.items : Array.isArray(index) ? index : [];
  const q = String(query || '').trim().toLowerCase();
  const range = resolveMcpDateRange({ preset, from, to }, 'Asia/Tehran');
  const filterBy = (f, t) =>
    items.filter((item) => {
      if (safeType !== 'all' && item.type !== safeType && item.contentType !== safeType) return false;
      const d = String(item.publishedAt || item.date || '').slice(0, 10);
      if (f && d < f) return false;
      if (t && d > t) return false;
      if (!q) return true;
      const haystack = [item.title, item.description, item.searchText, item.playlistTitle, item.dNorm, item.tNorm]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  const allMatches = filterBy(range.from, range.to);
  const matches = allMatches
    .slice(safeOffset, safeOffset + safeLimit)
    .map((item) => ({
      title: item.title,
      type: item.type || item.contentType,
      date: item.publishedAt || item.date,
      url: item.url?.startsWith('http') ? item.url : `${SITE_URL}${item.url || item.path || ''}`,
      description: item.description,
    }));
  const compRange = resolveMcpCompareRange(range.from, range.to, safeCompare);
  const comparison = compRange
    ? {
        mode: safeCompare,
        from: compRange.from,
        to: compRange.to,
        totalCount: filterBy(compRange.from, compRange.to).length,
      }
    : undefined;
  return {
    lang: 'fa',
    query: q,
    from: range.from || null,
    to: range.to || null,
    totalCount: allMatches.length,
    count: matches.length,
    offset: safeOffset,
    limit: safeLimit,
    limits: { min: 1, max: 500, default: 10 },
    comparison,
    results: matches,
  };
}

export function registerJoyceMeyerTools(server) {
  server.tool(
    'search_content',
    'Search Joyce Meyer Farsi devotionals, posts, and videos (joycemeyer-fa.github.io) with optional date range, preset, and compare mode.',
    {
      query: z.string().max(200).optional().default('').describe('Search keywords (optional when date filter is set)'),
      type: z.enum(['all', 'devotional', 'article', 'post', 'video', 'short']).optional().default('all'),
      preset: z
        .enum(['today', 'yesterday', 'last7', 'last30', 'last90', 'lastMonth', 'lastYear', 'weekToDate', 'monthToDate', 'yearToDate', 'allTime'])
        .optional()
        .describe('Optional quick-select date preset'),
      from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidIsoDate, 'Invalid ISO calendar date (YYYY-MM-DD)').optional().describe('Optional start date YYYY-MM-DD'),
      to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidIsoDate, 'Invalid ISO calendar date (YYYY-MM-DD)').optional().describe('Optional end date YYYY-MM-DD'),
      compare: z.enum(['none', 'prev', 'yoy']).optional().default('none').describe('Optional comparison mode'),
      limit: z.number().int().min(1).max(500).optional().default(10).describe('Max items to return (min: 1, max: 500, default: 10)'),
      offset: z.number().int().min(0).optional().default(0).describe('Start offset for pagination (min: 0)'),
    },
    async ({ query, type, preset, from, to, compare, limit, offset }) => {
      try {
        return okJson(await executeSearchContent({ query, type, preset, from, to, compare, limit, offset }));
      } catch (err) {
        return errText(`search_content failed: ${err.message}`);
      }
    }
  );

  server.tool(
    'get_daily_verse_and_inspiration',
    'Get the Farsi Verse of the Day (Bible.com synced) and Daily Inspiration.',
    {
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidIsoDate, 'Invalid ISO calendar date (YYYY-MM-DD)').optional().describe('Optional YYYY-MM-DD date'),
    },
    async ({ date }) => {
      try {
        const daily = await fetchSiteJson('daily.json');
        const targetDate =
          date ||
          new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Tehran',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          }).format(new Date());
        if (Array.isArray(daily?.dailyBibleVerses)) {
          const verse = daily.dailyBibleVerses.find((v) => v.date === targetDate) || daily.dailyBibleVerses[0];
          const highlight = (daily.dailyHighlights || []).find((h) => h.date === targetDate) || daily.dailyHighlights?.[0];
          return okJson({ lang: 'fa', date: targetDate, verse, highlight });
        }
        const verse = daily?.verses?.[targetDate] || daily?.verses?._fallback || null;
        const highlight = daily?.highlights?.[targetDate] || daily?.highlights?._fallback || null;
        return okJson({ lang: 'fa', date: targetDate, verse, highlight });
      } catch (err) {
        return errText(`get_daily_verse_and_inspiration failed: ${err.message}`);
      }
    }
  );

  server.tool(
    'get_latest_items',
    'List the latest Farsi devotionals, posts, or videos.',
    {
      kind: z.enum(['devotionals', 'posts', 'videos']),
      limit: z.number().int().min(1).max(500).optional().default(10).describe('Max items to return (min: 1, max: 500, default: 10)'),
      offset: z.number().int().min(0).optional().default(0).describe('Start offset for pagination (min: 0)'),
    },
    async ({ kind, limit, offset }) => {
      try {
        const data = await fetchSiteJson(`${kind}.json`);
        const raw = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
        const items = raw.slice(offset, offset + limit).map((item) => ({
          title: item.title,
          date: item.publishedAt || item.date,
          url: item.url?.startsWith('http') ? item.url : `${SITE_URL}${item.path || item.url || ''}`,
          description: item.description,
        }));
        return okJson({ lang: 'fa', kind, totalCount: raw.length, count: items.length, offset, limit, items });
      } catch (err) {
        return errText(`get_latest_items failed: ${err.message}`);
      }
    }
  );

  server.tool(
    'get_resources',
    'Get official Joyce Meyer Farsi resources (ebooks, audiobooks, audio archive, study guides).',
    {
      category: z.string().max(100).optional().describe('Optional resource key e.g. ebooks, audiobooks, audio'),
    },
    async ({ category }) => {
      try {
        const data = await fetchSiteJson('resources.json');
        if (category) {
          const val = Object.hasOwn(data || {}, category) ? data[category] : undefined;
          if (!val) return errText(`Resource category "${category}" not found for fa.`);
          return okJson({ lang: 'fa', category, count: Array.isArray(val) ? val.length : undefined, items: val });
        }
        const summary = Object.fromEntries(
          Object.entries(data || {}).map(([k, v]) => [k, Array.isArray(v) ? v.length : typeof v === 'object' ? 'object' : v])
        );
        return okJson({ lang: 'fa', summary });
      } catch (err) {
        return errText(`get_resources failed: ${err.message}`);
      }
    }
  );

  server.tool(
    'lookup_shortlink',
    'Resolve a /s/<code>/ ShortLink code on joycemeyer-fa.github.io.',
    {
      code: z.string().min(3).max(16).describe('ShortLink Base62 code, e.g. LVbVm'),
    },
    async ({ code }) => {
      try {
        const data = await fetchSiteJson('shortlinks.json');
        const list = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
        const cleanCode = code.replace(/^\/?s\//i, '').replace(/\/+$/, '');
        const found = list.find((s) => s.code === cleanCode);
        if (!found) return errText(`ShortLink code "${cleanCode}" not found for fa.`);
        return okJson({ lang: 'fa', ...found, shortUrl: `${SITE_URL}/s/${found.code}/` });
      } catch (err) {
        return errText(`lookup_shortlink failed: ${err.message}`);
      }
    }
  );

  server.tool(
    'list_bible_books',
    'List all 66 Bible books and reference counts for joycemeyer-fa.github.io.',
    {},
    async () => {
      try {
        const data = await fetchSiteJson('bible/books.json');
        const books = Array.isArray(data?.books) ? data.books : Array.isArray(data) ? data : [];
        return okJson({ lang: 'fa', count: books.length, books });
      } catch (err) {
        return errText(`list_bible_books failed: ${err.message}`);
      }
    }
  );

  server.tool(
    'get_archive_stats',
    'Get total content counts (devotionals, posts, videos, categories, Bible books) and build metadata for joycemeyer-fa.github.io.',
    {},
    async () => {
      try {
        const meta = await fetchSiteJson('meta.json');
        return okJson({ lang: 'fa', version: meta?.version, generatedAt: meta?.generatedAt, counts: meta?.counts, dateRange: meta?.dateRange || null });
      } catch (err) {
        return errText(`get_archive_stats failed: ${err.message}`);
      }
    }
  );

  server.tool(
    'list_categories_and_filter',
    'List all available content categories with counts, and optionally filter items by category.',
    {
      category: z.string().max(100).optional().describe('Optional category name to filter items'),
      limit: z.number().int().min(1).max(500).optional().default(10).describe('Max items to return (min: 1, max: 500, default: 10)'),
      offset: z.number().int().min(0).optional().default(0).describe('Start offset for pagination (min: 0)'),
    },
    async ({ category, limit = 10, offset = 0 }) => {
      try {
        const data = await fetchSiteJson('search-index.json');
        const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
        const catMap = new Map();
        for (const item of items) {
          const cats = Array.isArray(item.categoryNames) && item.categoryNames.length
            ? item.categoryNames
            : Array.isArray(item.categories) && item.categories.length
              ? item.categories
              : item.category
                ? [item.category]
                : [];
          for (const rawCat of cats) {
            const cat = String(rawCat || '').trim();
            if (cat) catMap.set(cat, (catMap.get(cat) || 0) + 1);
          }
        }
        const categories = Array.from(catMap.entries()).map(([name, count]) => ({ name, count }));
        if (!category) return okJson({ lang: 'fa', totalCategories: categories.length, categories });
        const needle = category.trim().toLowerCase();
        const allCatMatches = items.filter((item) => {
          const cats = [
            ...(Array.isArray(item.categoryNames) ? item.categoryNames : []),
            ...(Array.isArray(item.categories) ? item.categories : []),
            ...(item.category ? [item.category] : []),
          ];
          return cats.some((c) => String(c || '').toLowerCase().includes(needle));
        });
        const matches = allCatMatches.slice(offset, offset + limit);
        return okJson({ lang: 'fa', category, totalCount: allCatMatches.length, count: matches.length, offset, limit, items: matches, categories });
      } catch (err) {
        return errText(`list_categories_and_filter failed: ${err.message}`);
      }
    }
  );

  server.tool(
    'get_share_and_qr_links',
    'Generate social share links (Telegram, WhatsApp, Facebook, LinkedIn, X, Email) and QR code PNG URL for a ShortLink or URL.',
    {
      input: z.string().min(1).max(500).describe('ShortLink code (e.g. LVbVm), /s/<code>/, or full URL'),
    },
    async ({ input }) => {
      try {
        let resolvedUrl = input.trim();
        let targetUrl = resolvedUrl;
        if (!/^https?:\/\//i.test(resolvedUrl)) {
          const cleanCode = resolvedUrl.replace(/^\/?s\//i, '').replace(/\/+$/, '');
          const data = await fetchSiteJson('shortlinks.json');
          const list = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
          const found = list.find((s) => s.code === cleanCode);
          if (!found) return errText(`ShortLink code "${cleanCode}" not found for fa.`);
          resolvedUrl = `${SITE_URL}/s/${found.code}/`;
          targetUrl = found.targetUrl || resolvedUrl;
        } else {
          let parsed;
          try {
            parsed = new URL(resolvedUrl);
          } catch {
            return errText('Invalid URL provided.');
          }
          if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            return errText('Only http/https URLs are supported.');
          }
          resolvedUrl = parsed.toString();
          targetUrl = resolvedUrl;
        }
        const enc = encodeURIComponent(resolvedUrl);
        return okJson({
          lang: 'fa',
          shortUrl: resolvedUrl,
          targetUrl,
          shareLinks: {
            telegram: `https://t.me/share/url?url=${enc}`,
            whatsapp: `https://wa.me/?text=${enc}`,
            facebook: `https://www.facebook.com/sharer/sharer.php?u=${enc}`,
            linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${enc}`,
            x: `https://twitter.com/intent/tweet?url=${enc}`,
            email: `mailto:?body=${enc}`,
          },
          qrPngUrl: `https://api.qrserver.com/v1/create-qr-code/?size=512x512&qzone=2&color=0b1324&bgcolor=ffffff&data=${enc}`,
        });
      } catch (err) {
        return errText(`get_share_and_qr_links failed: ${err.message}`);
      }
    }
  );
}
