import { PermissionFlagsBits as P, ChannelType } from 'discord.js';
import { cmd } from '../lib/command.js';
import { brand, success, failure, logEmbed } from '../lib/embeds.js';
import { q } from '../lib/db.js';
import { parseDuration, ts } from '../lib/util.js';
import { giveawayLang, giveawayMessage, endGiveaway, rerollGiveaway } from '../services/giveaways.js';
import { sendLog } from '../services/logger.js';

const idOpt = (o) => o.setName('id').setDescription('Giveaway ID / رقم السحب').setRequired(true).setMinValue(1);

const giveaway = {
  access: 'admin',
  data: cmd('giveaway', 'Manage giveaways', ['سحب', 'إدارة السحوبات'])
    .addSubcommand((s) => s.setName('create').setDescription('Create a giveaway')
      .addStringOption((o) => o.setName('prize').setDescription('Prize / الجائزة').setRequired(true).setMaxLength(200))
      .addStringOption((o) => o.setName('duration').setDescription('e.g. 30m, 2h, 1d / المدة').setRequired(true))
      .addIntegerOption((o) => o.setName('winners').setDescription('Number of winners').setMinValue(1).setMaxValue(20))
      .addChannelOption((o) => o.setName('channel').setDescription('Channel').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
    .addSubcommand((s) => s.setName('end').setDescription('End a giveaway now').addIntegerOption(idOpt))
    .addSubcommand((s) => s.setName('reroll').setDescription('Pick new winners for an ended giveaway').addIntegerOption(idOpt))
    .addSubcommand((s) => s.setName('list').setDescription('List active giveaways')),
  async execute(i) {
    const sub = i.options.getSubcommand();
    if (sub === 'create') {
      const ms = parseDuration(i.options.getString('duration'));
      if (!ms || ms < 10000 || ms > 90 * 864e5) return i.reply({ embeds: [failure(i.tr('badDuration'))], ephemeral: true });
      const ch = i.options.getChannel('channel') || i.channel;
      const me = i.guild.members.me;
      if (!ch.permissionsFor(me).has([P.SendMessages, P.EmbedLinks, P.ViewChannel])) return i.reply({ embeds: [failure(i.tr('botNoPerm'))], ephemeral: true });
      const { rows } = await q(
        `INSERT INTO giveaways (guild_id,channel_id,prize,winners,host_id,ends_at) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
        [i.guildId, ch.id, i.options.getString('prize'), i.options.getInteger('winners') || 1, i.user.id, new Date(Date.now() + ms)]);
      const g = rows[0];
      const msg = await ch.send(giveawayMessage(g, await giveawayLang(i.guildId), 0));
      await q('UPDATE giveaways SET message_id=$2 WHERE id=$1', [g.id, msg.id]);
      sendLog(i.guild, 'giveaway', logEmbed('🎉 Giveaway created', `#${g.id} **${g.prize}** in ${ch}\nBy <@${i.user.id}>, ends ${ts(g.ends_at)}`));
      return i.reply({ embeds: [success(i.tr('gwCreated', { id: g.id, channel: `${ch}` }))], ephemeral: true });
    }
    if (sub === 'list') {
      const { rows } = await q('SELECT * FROM giveaways WHERE guild_id=$1 AND ended=false ORDER BY ends_at LIMIT 20', [i.guildId]);
      const desc = rows.length
        ? rows.map((g) => `**#${g.id}** ${g.prize} — <#${g.channel_id}> — ${g.winners}× — ${ts(g.ends_at)}`).join('\n')
        : i.tr('gwNone');
      return i.reply({ embeds: [brand('🎉 Giveaways', desc)], ephemeral: true });
    }
    const id = i.options.getInteger('id');
    const { rows } = await q('SELECT guild_id FROM giveaways WHERE id=$1', [id]);
    if (!rows[0] || rows[0].guild_id !== i.guildId) return i.reply({ embeds: [failure(i.tr('notFound'))], ephemeral: true });
    if (sub === 'end') {
      const g = await endGiveaway(i.client, id);
      if (!g) return i.reply({ embeds: [failure(i.tr('gwClosed'))], ephemeral: true });
      return i.reply({ embeds: [success(i.tr('gwEnded', { id }))], ephemeral: true });
    }
    const r = await rerollGiveaway(i.client, id, i.guildId);
    if (r.error) return i.reply({ embeds: [failure(i.tr(r.error))], ephemeral: true });
    return i.reply({ embeds: [success(r.winners.length ? i.tr('gwRerolled', { w: r.winners.map((w) => `<@${w}>`).join(', ') }) : i.tr('gwNoEntries'))], ephemeral: true });
  },
};

export default [giveaway];
