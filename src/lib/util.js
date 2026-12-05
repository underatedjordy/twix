import { PermissionFlagsBits as P } from 'discord.js';
import { getSettings } from './settings.js';

export function parseDuration(str) {
  const m = /^(\d+)\s*(s|m|h|d|w)$/i.exec((str || '').trim());
  if (!m) return null;
  const mult = { s: 1e3, m: 6e4, h: 36e5, d: 864e5, w: 6048e5 }[m[2].toLowerCase()];
  return Number(m[1]) * mult;
}

export function fmtDuration(ms) {
  const units = [['d', 864e5], ['h', 36e5], ['m', 6e4], ['s', 1e3]];
  const out = [];
  for (const [n, v] of units) {
    if (ms >= v) { out.push(`${Math.floor(ms / v)}${n}`); ms %= v; }
  }
  return out.join(' ') || '0s';
}

/** Staff = Administrator, Manage Guild, or holder of the configured staff role. */
export async function isStaff(member) {
  if (!member) return false;
  if (member.permissions.has(P.Administrator) || member.permissions.has(P.ManageGuild)) return true;
  const s = await getSettings(member.guild.id);
  return !!(s.roles.staff && member.roles.cache.has(s.roles.staff));
}

export const ts = (date, style = 'R') => `<t:${Math.floor(new Date(date).getTime() / 1000)}:${style}>`;

export function levelFor(xp) {
  // total xp needed for level L: 5L^2 + 50L + 100 per step (MEE6-style)
  let level = 0;
  while (xp >= xpToNext(level)) { xp -= xpToNext(level); level++; }
  return { level, into: xp, need: xpToNext(level) };
}
export const xpToNext = (l) => 5 * l * l + 50 * l + 100;

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
