import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizePersian } from './persianNormalizer.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CATEGORIES_PATH = path.resolve(__dirname, '../../config/categories.json');
const CATEGORIES = JSON.parse(fs.readFileSync(CATEGORIES_PATH, 'utf8'));

const PREPARED_CATEGORIES = CATEGORIES.map((cat) => ({
  ...cat,
  normalizedKeywords: cat.keywords.map((kw) => normalizePersian(kw)).filter(Boolean),
}));

/**
 * Automatically categorizes an item using metadata first, then weighted Persian
 * keyword matching across title (weight 3), description (weight 2), and body (weight 1).
 * Supports up to 2 categories per item and logs fallback usage when confidence is low.
 *
 * @param {{ title?: string, description?: string, body?: string, explicitCategories?: string[] }} item
 * @returns {{ categories: Array<{ slug: string, source: 'metadata' | 'rule_based', confidence: number }>, usedFallback: boolean }}
 */
export function categorizeContent(item) {
  const validSlugs = new Set(PREPARED_CATEGORIES.map((c) => c.slug));
  const explicit = (item.explicitCategories || []).filter((slug) => validSlugs.has(slug));

  if (explicit.length > 0) {
    return {
      categories: explicit.slice(0, 3).map((slug) => ({
        slug,
        source: 'metadata',
        confidence: 1.0,
      })),
      usedFallback: false,
    };
  }

  const titleNorm = normalizePersian(item.title || '');
  const playlistNorm = normalizePersian(item.playlistTitle || '');
  const descNorm = normalizePersian(item.description || '');
  const bodyNorm = normalizePersian(item.body || '');

  const scored = [];

  for (const cat of PREPARED_CATEGORIES) {
    let score = 0;
    for (const kw of cat.normalizedKeywords) {
      if (titleNorm.includes(kw)) score += 3;
      if (playlistNorm && playlistNorm.includes(kw)) score += 2;
      if (descNorm.includes(kw)) score += 2;
      else if (bodyNorm.includes(kw)) score += 1;
    }
    if (score > 0) {
      scored.push({ slug: cat.slug, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return {
      categories: [{ slug: 'daily-life-joy', source: 'rule_based', confidence: 0.25 }],
      usedFallback: true,
    };
  }

  const topScore = scored[0].score;
  const secondThreshold = Math.max(3, Math.min(6, topScore * 0.5));
  const selected = scored
    .filter((entry, idx) => idx === 0 || (idx === 1 && entry.score >= secondThreshold))
    .map((entry) => ({
      slug: entry.slug,
      source: 'rule_based',
      confidence: Math.min(1.0, Number((entry.score / 10).toFixed(2))),
    }));

  return { categories: selected, usedFallback: false };
}
