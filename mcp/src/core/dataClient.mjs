import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

let REPO_ROOT = '';
try {
  if (import.meta.url?.startsWith('file:')) {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    REPO_ROOT = path.resolve(__dirname, '../../..');
  }
} catch {
  REPO_ROOT = '';
}

export const SITE_URL = 'https://joycemeyer-fa.github.io';

const cache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

/**
 * Loads a JSON endpoint from local dist/api/v1/ first (if built) or live GitHub Pages CDN.
 * @param {string} apiPath e.g. 'daily.json' or 'bible/books.json'
 */
export async function fetchSiteJson(apiPath) {
  const cleanPath = apiPath.replace(/^\/+/, '');
  const hit = cache.get(cleanPath);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) {
    return hit.data;
  }

  if (REPO_ROOT) {
    try {
      const baseDistDir = path.resolve(REPO_ROOT, 'dist', 'api', 'v1');
      const localDistFile = path.resolve(baseDistDir, cleanPath);
      if (localDistFile.startsWith(baseDistDir + path.sep) && fs.existsSync(localDistFile)) {
        const data = JSON.parse(fs.readFileSync(localDistFile, 'utf8'));
        cache.set(cleanPath, { ts: Date.now(), data });
        return data;
      }
    } catch {
      // Fallback to live HTTPS fetch in edge runtimes (e.g. Cloudflare Workers)
    }
  }

  const url = `${SITE_URL}/api/v1/${cleanPath}`;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(12000),
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  const data = await res.json();
  cache.set(cleanPath, { ts: Date.now(), data });
  return data;
}
