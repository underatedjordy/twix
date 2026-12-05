// Railway has no fixed outgoing IP, so requests go through the RoyaleAPI proxy (its IP, 45.79.218.79, is what the API key must allow).
const BASE = process.env.BRAWL_API_BASE || 'https://bsproxy.royaleapi.dev/v1';

export class BrawlError extends Error {
  constructor(code) { super(code); this.code = code; }
}

export function normalizeTag(raw) {
  const t = String(raw || '').trim().toUpperCase().replace(/^#/, '').replace(/O/g, '0');
  return /^[0289PYLQGRJCUV]{3,15}$/.test(t) ? `#${t}` : null;
}

/** GET from the Brawl Stars API. Throws BrawlError(code): badtag, notfound, nokey, ratelimit, forbidden, unavailable. */
export async function brawl(path, tag) {
  const key = process.env.BRAWL_STARS_API_KEY;
  if (!key) throw new BrawlError('nokey');
  const t = normalizeTag(tag);
  if (!t) throw new BrawlError('badtag');
  let res;
  try {
    res = await fetch(`${BASE}${path.replace('{tag}', encodeURIComponent(t))}`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10000) });
  } catch { throw new BrawlError('unavailable'); }
  if (res.ok) return res.json();
  if (res.status === 404) throw new BrawlError('notfound');
  if (res.status === 429) throw new BrawlError('ratelimit');
  if (res.status === 403) { console.error('[brawl] 403 from API (invalid key or server IP not allowed for this key)'); throw new BrawlError('forbidden'); }
  throw new BrawlError('unavailable');
}
