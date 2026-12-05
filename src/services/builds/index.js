import { manual } from './manual.js';
import { ninja } from './ninja.js';

export * from './catalog.js';

const STALE_DAYS = 30; // recommendations older than this are flagged as possibly outdated after balance changes
const isStale = (b) => (Date.now() - new Date(b.updatedAt).getTime()) / 864e5 > STALE_DAYS;

/** Distinct game modes in ranked map order. */
const modesOf = (maps) => [...new Set(maps.map((m) => m.mode))];

/**
 * Best build for a brawler, from the first usable provider:
 *   1. a fresh admin entry (manual override), 2. live statistics (ninja), 3. a stale admin entry (flagged).
 * Returns null when no provider has data.
 */
export async function getBuild(brawlerId) {
  let fallback = null;
  const m = await manual.get(brawlerId).catch((e) => { console.error('[builds] manual:', e.message); return null; });
  if (m) { m.stale = isStale(m); if (!m.stale) return { ...m, modes: modesOf(m.maps) }; fallback = m; }
  if (ninja.enabled()) {
    const n = await ninja.get(brawlerId).catch((e) => { console.error('[builds] ninja:', e.message); return null; });
    if (n) return { ...n, stale: isStale(n), modes: modesOf(n.maps || []) };
  }
  return fallback && { ...fallback, modes: modesOf(fallback.maps) };
}
