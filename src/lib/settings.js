import { q } from './db.js';

export const DEFAULTS = {
  lang: 'auto', // auto | en | ar | both
  channels: {}, // modLog, log, welcome, goodbye, suggestions, levelUp, giveawayLog, memberCount
  roles: {}, // owner, twix, chatStaff, support (access); male, female (self-roles)
  channelRestrictions: true,
  channelZones: {}, // zone (public|mod|admin|support) -> channel ids; empty = match default channel names
  socials: {}, // tiktok, youtube, instagram, twitter, discord -> url
  rankRoles: {}, // rank key -> role id
  ticketCategory: null,
  xp: { enabled: true, min: 15, max: 25, cooldown: 60 },
  spam: { enabled: true, repeats: 3, mentions: 5, intervalSec: 10, timeoutMin: 10 },
  welcomeMessage: null,
};

const cache = new Map();

function merge(base, over) {
  const out = { ...base };
  for (const [k, v] of Object.entries(over || {})) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && typeof base[k] === 'object' && base[k] ? { ...base[k], ...v } : v;
  }
  return out;
}

export async function getSettings(guildId) {
  if (cache.has(guildId)) return cache.get(guildId);
  const { rows } = await q('SELECT data FROM guild_settings WHERE guild_id=$1', [guildId]);
  const s = merge(DEFAULTS, rows[0]?.data);
  cache.set(guildId, s);
  return s;
}

/** patch is deep-merged one level; returns new settings. */
export async function updateSettings(guildId, patch) {
  const cur = await getSettings(guildId);
  const next = merge(cur, patch);
  await q(
    `INSERT INTO guild_settings (guild_id, data) VALUES ($1,$2)
     ON CONFLICT (guild_id) DO UPDATE SET data = EXCLUDED.data`,
    [guildId, JSON.stringify(next)],
  );
  cache.set(guildId, next);
  return next;
}
