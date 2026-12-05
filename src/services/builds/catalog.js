const API = 'https://api.brawlapi.com/v1';
const TTL = 6 * 3600e3; // static game data is cached for 6 hours; stale data is served if the API is down

const cache = { brawlers: { at: 0, data: null }, maps: { at: 0, data: null } };

async function cached(key, path, pick) {
  const c = cache[key];
  if (c.data && Date.now() - c.at < TTL) return c.data;
  try {
    const res = await fetch(`${API}${path}`, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    c.data = pick(await res.json());
    c.at = Date.now();
  } catch (e) {
    console.error(`[builds] ${key} fetch failed:`, e.message);
    if (!c.data) return null; // nothing cached: caller shows "unavailable"
  }
  return c.data;
}

/** Released brawlers with gadgets, star powers, images, class and rarity (BrawlAPI / Brawlify). Null if unavailable. */
export const getBrawlers = () => cached('brawlers', '/brawlers', (j) => (j.list || []).filter((b) => b.released !== false));

/** Active maps with their game mode. Null if unavailable. */
export const getMaps = () => cached('maps', '/maps', (j) => (j.list || []).filter((m) => !m.disabled).map((m) => ({ id: m.id, name: m.name, mode: m.gameMode?.name || '-' })));

export async function findBrawler(query) {
  const list = await getBrawlers();
  if (!list) return { error: 'unavailable' };
  const s = String(query || '').trim().toLowerCase();
  const hit = list.find((b) => String(b.id) === s || b.name.toLowerCase() === s)
    || (() => { const m = list.filter((b) => b.name.toLowerCase().startsWith(s)); return s && m.length === 1 ? m[0] : null; })();
  return hit ? { brawler: hit } : { error: 'notfound' };
}

export async function searchBrawlers(text) {
  const list = (await getBrawlers()) || [];
  const s = String(text || '').toLowerCase();
  return list.filter((b) => b.name.toLowerCase().includes(s)).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 25);
}

export async function searchMaps(text) {
  const list = (await getMaps()) || [];
  const s = String(text || '').toLowerCase();
  return list.filter((m) => `${m.name} ${m.mode}`.toLowerCase().includes(s)).slice(0, 25);
}
