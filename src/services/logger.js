import { getSettings } from '../lib/settings.js';
import { logEmbed, COLORS } from '../lib/embeds.js';

const FALLBACK = { mod: 'modLog', giveaway: 'giveawayLog', general: 'log' };

/** Send an embed to the configured private staff log channel for `kind`. Never throws. */
export async function sendLog(guild, kind, embed) {
  try {
    const s = await getSettings(guild.id);
    const id = s.channels[FALLBACK[kind]] || s.channels.log;
    if (!id) return;
    const ch = guild.channels.cache.get(id) || (await guild.channels.fetch(id).catch(() => null));
    if (ch?.isTextBased()) await ch.send({ embeds: [embed] });
  } catch (e) {
    console.error('[log] failed', e.message);
  }
}

export function logModAction(guild, { action, target, mod, reason, extra }) {
  const lines = [
    `**Member:** ${target?.tag ?? target?.user?.tag ?? target} (${target?.id ?? ''})`,
    `**Moderator:** ${mod ? `<@${mod.id}>` : 'Auto'}`,
    `**Reason:** ${reason || '-'}`,
  ];
  if (extra) lines.push(extra);
  return sendLog(guild, 'mod', logEmbed(`🔨 ${action}`, lines.join('\n'), COLORS.warn));
}
