import { Events } from 'discord.js';
import { logEmbed, COLORS } from '../lib/embeds.js';
import { sendLog } from '../services/logger.js';

const clip = (s, n = 900) => (s && s.length > n ? `${s.slice(0, n)}…` : s || '-');

export function register(client) {
  client.on(Events.MessageDelete, (m) => {
    if (!m.guild || m.author?.bot) return;
    sendLog(m.guild, 'general', logEmbed('🗑️ Message deleted', `**Author:** ${m.author ?? 'unknown'}\n**Channel:** ${m.channel}\n${clip(m.content)}`, COLORS.error));
  });
  client.on(Events.MessageUpdate, (a, b) => {
    if (!b.guild || b.author?.bot || a.content === b.content || a.content == null) return;
    sendLog(b.guild, 'general', logEmbed('✏️ Message edited', `**Author:** ${b.author}\n**Channel:** ${b.channel} [jump](${b.url})\n**Before:** ${clip(a.content, 450)}\n**After:** ${clip(b.content, 450)}`, COLORS.warn));
  });
  client.on(Events.ChannelCreate, (c) => c.guild && sendLog(c.guild, 'general', logEmbed('📁 Channel created', `${c} (${c.name})`, COLORS.success)));
  client.on(Events.ChannelDelete, (c) => c.guild && sendLog(c.guild, 'general', logEmbed('📁 Channel deleted', `#${c.name}`, COLORS.error)));
  client.on(Events.ChannelUpdate, (a, b) => {
    if (!b.guild) return;
    const diff = [];
    if (a.name !== b.name) diff.push(`Name: ${a.name} → ${b.name}`);
    if (a.topic !== b.topic) diff.push(`Topic changed`);
    if (a.parentId !== b.parentId) diff.push(`Category changed`);
    if (diff.length) sendLog(b.guild, 'general', logEmbed('📁 Channel updated', `${b}\n${diff.join('\n')}`));
  });
  client.on(Events.GuildRoleCreate, (r) => sendLog(r.guild, 'general', logEmbed('🏷️ Role created', `${r}`, COLORS.success)));
  client.on(Events.GuildRoleDelete, (r) => sendLog(r.guild, 'general', logEmbed('🏷️ Role deleted', `@${r.name}`, COLORS.error)));
}
