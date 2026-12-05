import { getSettings } from './settings.js';

/**
 * Channel restrictions, enforced on the backend for every slash command, autocomplete, button and menu.
 *   public  -> member commands (player, stats, social, ranks, FAQ...)   default channel name: bot-commands
 *   mod     -> moderation commands                                      default: mod-commands, staff-commands
 *   admin   -> administrative commands                                  default: staff-commands
 *   support -> support commands and tickets (ticket channels allowed)   default: support
 * Channels are the IDs set with /settings zone, falling back to the default names (emoji/separators ignored).
 * A zone with no configured and no matching channel is not enforced (so a fresh server is never locked out).
 */
export const ZONES = {
  public: { label: 'Public commands', names: ['bot-commands'] },
  mod: { label: 'Moderation commands', names: ['mod-commands', 'staff-commands'] },
  admin: { label: 'Admin commands', names: ['staff-commands'] },
  support: { label: 'Support commands', names: ['support', 'support-commands'] },
};

/** Commands that work anywhere: language selection and help. */
const EXEMPT_COMMANDS = new Set(['language', 'help']);

const TIER_ZONE = { admin: 'admin', mod: 'mod', support: 'support' };

/** Zone for a slash command (and subcommand), or null when unrestricted. Commands may set `zone` / `zoneSubs`. */
export function zoneOfCommand(c, sub) {
  if (EXEMPT_COMMANDS.has(c.data.name)) return null;
  if (c.zoneSubs && sub in c.zoneSubs) return c.zoneSubs[sub];
  if ('zone' in c) return c.zone;
  const tier = c.accessSubs?.[sub] ?? c.access ?? null;
  return tier ? TIER_ZONE[tier] : 'public';
}

/** Zone for a button or select menu by custom id; null for interactions that live where an admin posted them. */
export function zoneOfComponent(id) {
  if (id.startsWith('ticket:')) return 'support';
  if (id.startsWith('build:')) return 'public';
  return null; // lang:, gw:, sug:, self: panels are posted by admins in channels of their choice
}

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, '-').replace(/^-+|-+$/g, '');
const nameMatches = (channel, names) => { const n = norm(channel.name); return names.some((x) => n === x || n.endsWith(`-${x}`)); };

/** Channel IDs a zone is bound to in this guild (configured, else matched by name). */
export function zoneChannels(guild, settings, zone) {
  const configured = (settings.channelZones?.[zone] || []).filter((id) => guild.channels.cache.has(id));
  if (configured.length) return configured;
  return guild.channels.cache.filter((c) => c.isTextBased() && !c.isThread() && nameMatches(c, ZONES[zone].names)).map((c) => c.id);
}

/**
 * Check whether the interaction's channel may run something in `zone`.
 * Returns { ok: true } or { ok: false, channels: [ids] }.
 */
export async function checkZone(i, zone) {
  if (!zone) return { ok: true };
  const s = await getSettings(i.guildId);
  if (s.channelRestrictions === false) return { ok: true };
  const allowed = zoneChannels(i.guild, s, zone);
  if (!allowed.length) return { ok: true };
  const ch = i.channel;
  const here = ch?.isThread?.() ? ch.parentId : i.channelId;
  if (allowed.includes(here) || allowed.includes(i.channelId)) return { ok: true };
  if (zone === 'support' && typeof ch?.topic === 'string' && ch.topic.startsWith('Ticket: ')) return { ok: true };
  // The guild owner can always run administrative commands, so a bad configuration can be repaired.
  if (zone === 'admin' && i.user.id === i.guild.ownerId) return { ok: true };
  return { ok: false, channels: allowed };
}
