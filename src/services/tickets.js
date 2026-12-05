import { ChannelType, PermissionFlagsBits as P, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { q } from '../lib/db.js';
import { getSettings } from '../lib/settings.js';
import { brand, failure, success, logEmbed } from '../lib/embeds.js';
import { isStaff, sleep } from '../lib/util.js';
import { sendLog } from './logger.js';

const closeRow = (i) => new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId('ticket:close').setLabel(i.tr('ticketClose').split('\n')[0]).setEmoji('🔒').setStyle(ButtonStyle.Danger));

export async function openTicket(i, topic = '-') {
  const g = i.guild;
  const { rows } = await q("SELECT channel_id FROM tickets WHERE guild_id=$1 AND user_id=$2 AND status='open'", [g.id, i.user.id]);
  for (const r of rows) {
    if (g.channels.cache.has(r.channel_id)) return i.reply({ embeds: [failure(i.tr('ticketExists', { channel: `<#${r.channel_id}>` }))], ephemeral: true });
    await q("UPDATE tickets SET status='closed' WHERE channel_id=$1", [r.channel_id]); // stale row, channel deleted
  }
  const me = g.members.me;
  if (!me.permissions.has([P.ManageChannels, P.ViewChannel])) return i.reply({ embeds: [failure(i.tr('botNoPerm'))], ephemeral: true });
  const s = await getSettings(g.id);
  await i.deferReply({ ephemeral: true });
  const allow = [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.AttachFiles];
  const parent = s.ticketCategory && g.channels.cache.get(s.ticketCategory)?.type === ChannelType.GuildCategory ? s.ticketCategory : undefined;
  const ch = await g.channels.create({
    name: `ticket-${i.user.username}`.slice(0, 90), type: ChannelType.GuildText, parent, topic: `Ticket: ${i.user.id}`,
    permissionOverwrites: [
      { id: g.id, deny: [P.ViewChannel] },
      { id: i.user.id, allow },
      { id: me.id, allow: [...allow, P.ManageChannels] },
      ...(s.roles.staff ? [{ id: s.roles.staff, allow }] : []),
    ],
  });
  await q('INSERT INTO tickets (guild_id,channel_id,user_id,topic) VALUES ($1,$2,$3,$4)', [g.id, ch.id, i.user.id, topic]);
  await ch.send({ content: i.tr('ticketWelcome', { user: `${i.user}`, topic }), components: [closeRow(i)] });
  sendLog(g, 'general', logEmbed('🎫 Ticket opened', `${i.user} → ${ch}\n${topic}`));
  await i.editReply({ embeds: [success(i.tr('ticketCreated', { channel: `${ch}` }))] });
}

export async function closeTicket(i) {
  const { rows } = await q("SELECT * FROM tickets WHERE channel_id=$1 AND status='open'", [i.channelId]);
  const tk = rows[0];
  if (!tk) return i.reply({ embeds: [failure(i.tr('ticketNotHere'))], ephemeral: true });
  if (tk.user_id !== i.user.id && !(await isStaff(i.member))) return i.reply({ embeds: [failure(i.tr('noPerm'))], ephemeral: true });
  await q("UPDATE tickets SET status='closed' WHERE id=$1", [tk.id]);
  await i.reply({ embeds: [brand('🔒', i.tr('ticketClosing'))] });
  sendLog(i.guild, 'general', logEmbed('🎫 Ticket closed', `#${tk.id} (<@${tk.user_id}>) closed by ${i.user}`));
  await sleep(5000);
  await i.channel.delete(`Ticket closed by ${i.user.tag}`).catch(() => {});
}
