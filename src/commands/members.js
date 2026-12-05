import { PermissionFlagsBits as P, ChannelType, ActionRowBuilder, StringSelectMenuBuilder } from 'discord.js';
import { cmd } from '../lib/command.js';
import { brand, success, failure } from '../lib/embeds.js';
import { ts } from '../lib/util.js';
import { q } from '../lib/db.js';
import { getSettings, updateSettings } from '../lib/settings.js';
import { RANKS, rankName } from '../lib/ranks.js';
import { tierRoleIds } from '../lib/access.js';
import { profileEmbed } from '../services/profile.js';
import { getMemberRank } from '../services/ranks.js';

const userOpt = (o) => o.setName('user').setDescription('Member / العضو');

const profile = {
  data: cmd('profile', 'Show a member profile', ['ملف', 'عرض ملف عضو']).addUserOption(userOpt),
  async execute(i) {
    const user = i.options.getUser('user') || i.user;
    const member = i.options.getMember('user') || (user.id === i.user.id ? i.member : null);
    if (!member) return i.reply({ embeds: [failure(i.tr('notFound'))], ephemeral: true });
    await i.reply({ embeds: [await profileEmbed(member, i)] });
  },
};

const userinfo = {
  data: cmd('userinfo', 'Show information about a user', ['معلومات_العضو', 'معلومات عن عضو']).addUserOption(userOpt),
  async execute(i) {
    const user = i.options.getUser('user') || i.user;
    const m = i.options.getMember('user') || (user.id === i.user.id ? i.member : null);
    const rank = await getMemberRank(i.guildId, user.id);
    const e = brand(user.tag).setThumbnail(user.displayAvatarURL({ size: 256 })).addFields(
      { name: 'ID', value: user.id, inline: true },
      { name: i.tr('created'), value: ts(user.createdAt), inline: true },
      { name: i.tr('rank'), value: rank ? rankName(rank, i.lang) : i.tr('noRank'), inline: true },
    );
    if (m) {
      e.addFields({ name: i.tr('joined'), value: m.joinedAt ? ts(m.joinedAt) : '-', inline: true });
      const roles = m.roles.cache.filter((r) => r.id !== i.guildId).sort((a, b) => b.position - a.position).first(15);
      e.addFields({ name: i.tr('roles'), value: roles.length ? roles.map((r) => `${r}`).join(' ') : '-' });
    }
    await i.reply({ embeds: [e] });
  },
};

const serverinfo = {
  data: cmd('serverinfo', 'Show server statistics', ['معلومات_السيرفر', 'إحصائيات السيرفر']),
  async execute(i) {
    const g = i.guild;
    const { rows } = await q('SELECT joins,leaves FROM member_stats WHERE guild_id=$1 AND day=CURRENT_DATE', [g.id]);
    const owner = await g.fetchOwner().catch(() => null);
    const e = brand(g.name).setThumbnail(g.iconURL({ size: 256 })).addFields(
      { name: i.tr('members'), value: `${g.memberCount}`, inline: true },
      { name: i.tr('channels'), value: `${g.channels.cache.size}`, inline: true },
      { name: i.tr('roles'), value: `${g.roles.cache.size}`, inline: true },
      { name: i.tr('owner'), value: owner ? `${owner}` : '-', inline: true },
      { name: i.tr('boosts'), value: `${g.premiumSubscriptionCount ?? 0}`, inline: true },
      { name: i.tr('created'), value: ts(g.createdAt), inline: true },
      { name: i.tr('joinsToday'), value: `${rows[0]?.joins ?? 0}`, inline: true },
      { name: i.tr('leavesToday'), value: `${rows[0]?.leaves ?? 0}`, inline: true },
    );
    await i.reply({ embeds: [e] });
  },
};

const role = {
  access: 'admin',
  data: cmd('role', 'Add or remove a role from a member', ['دور', 'إضافة أو إزالة دور من عضو'])
    .addSubcommand((s) => s.setName('add').setDescription('Add a role').addUserOption((o) => userOpt(o).setRequired(true)).addRoleOption((o) => o.setName('role').setDescription('Role').setRequired(true)))
    .addSubcommand((s) => s.setName('remove').setDescription('Remove a role').addUserOption((o) => userOpt(o).setRequired(true)).addRoleOption((o) => o.setName('role').setDescription('Role').setRequired(true))),
  async execute(i) {
    const member = i.options.getMember('user');
    const r = i.options.getRole('role');
    if (!member) return i.reply({ embeds: [failure(i.tr('notFound'))], ephemeral: true });
    const me = i.guild.members.me;
    if (!me.permissions.has(P.ManageRoles) || r.managed || r.position >= me.roles.highest.position || r.id === i.guildId)
      return i.reply({ embeds: [failure(i.tr('roleTooHigh'))], ephemeral: true });
    if (i.guild.ownerId !== i.user.id && r.position >= i.member.roles.highest.position)
      return i.reply({ embeds: [failure(i.tr('hierarchy'))], ephemeral: true });
    if (i.options.getSubcommand() === 'add') {
      await member.roles.add(r, `by ${i.user.tag}`);
      await i.reply({ embeds: [success(i.tr('roleAdded', { role: `${r}`, user: `${member}` }))] });
    } else {
      await member.roles.remove(r, `by ${i.user.tag}`);
      await i.reply({ embeds: [success(i.tr('roleRemoved', { role: `${r}`, user: `${member}` }))] });
    }
  },
};

/** Creates missing roles/channels and posts the self-role panels. */
async function ensureRole(g, existingId, name, color) {
  const found = (existingId && g.roles.cache.get(existingId)) || g.roles.cache.find((r) => r.name === name);
  return found || g.roles.create({ name, color, mentionable: false, reason: 'TWIX setup' });
}

export async function postRolePanels(i, channel) {
  const lang = i.lang;
  const gender = new StringSelectMenuBuilder().setCustomId('self:gender').setPlaceholder(i.tr('pick')).addOptions(
    { label: 'Male / ذكر', value: 'male', emoji: '♂️' }, { label: 'Female / أنثى', value: 'female', emoji: '♀️' });
  const rank = new StringSelectMenuBuilder().setCustomId('self:rank').setPlaceholder(i.tr('pick')).addOptions(
    RANKS.map((r) => ({ label: `${r.en} / ${r.ar}`, value: r.key, emoji: r.emoji })));
  await channel.send({ embeds: [brand(`${i.tr('male')} / ${i.tr('female')}`, i.tr('genderPanel'))], components: [new ActionRowBuilder().addComponents(gender)] });
  await channel.send({ embeds: [brand('Brawl Stars', i.tr('rankPanel'))], components: [new ActionRowBuilder().addComponents(rank)] });
  return lang;
}

const setup = {
  access: 'admin',
  data: cmd('setup', 'Set up TWIX roles, log channels and panels', ['اعداد', 'إعداد البوت والرتب والقنوات'])
    .addSubcommand((s) => s.setName('roles').setDescription('Create Male/Female and rank roles and post the self-role panels')
      .addChannelOption((o) => o.setName('channel').setDescription('Where to post the panels (default: here)').addChannelTypes(ChannelType.GuildText)))
    .addSubcommand((s) => s.setName('logs').setDescription('Create private staff log channels'))
    .addSubcommand((s) => s.setName('tickets').setDescription('Post the support ticket panel')
      .addChannelOption((o) => o.setName('channel').setDescription('Where to post the panel (default: here)').addChannelTypes(ChannelType.GuildText))),
  async execute(i) {
    const g = i.guild;
    const sub = i.options.getSubcommand();
    const me = g.members.me;
    await i.deferReply({ ephemeral: true });
    if (sub === 'roles') {
      if (!me.permissions.has(P.ManageRoles)) return i.editReply({ embeds: [failure(i.tr('botNoPerm'))] });
      const s = await getSettings(g.id);
      const male = await ensureRole(g, s.roles.male, 'Male', 0x3498db);
      const female = await ensureRole(g, s.roles.female, 'Female', 0xe91e63);
      const rankRoles = {};
      for (const r of RANKS) rankRoles[r.key] = (await ensureRole(g, s.rankRoles[r.key], r.en, r.color)).id;
      await updateSettings(g.id, { roles: { male: male.id, female: female.id }, rankRoles });
      const ch = i.options.getChannel('channel') || i.channel;
      await postRolePanels(i, ch);
      return i.editReply({ embeds: [success(i.tr('setupDone'))] });
    }
    if (sub === 'logs') {
      if (!me.permissions.has(P.ManageChannels)) return i.editReply({ embeds: [failure(i.tr('botNoPerm'))] });
      const s = await getSettings(g.id);
      const staff = await tierRoleIds(g, 'mod');
      const overwrites = [
        { id: g.id, deny: [P.ViewChannel] },
        { id: me.id, allow: [P.ViewChannel, P.SendMessages, P.EmbedLinks] },
        ...staff.map((id) => ({ id, allow: [P.ViewChannel] })),
      ];
      const make = async (key, name) => {
        const ex = s.channels[key] && g.channels.cache.get(s.channels[key]);
        return ex || g.channels.create({ name, type: ChannelType.GuildText, permissionOverwrites: overwrites, reason: 'TWIX setup' });
      };
      const cat = g.channels.cache.find((c) => c.type === ChannelType.GuildCategory && c.name === 'TWIX Staff')
        || await g.channels.create({ name: 'TWIX Staff', type: ChannelType.GuildCategory, permissionOverwrites: overwrites });
      const out = {};
      for (const [key, name] of [['modLog', 'mod-logs'], ['log', 'server-logs'], ['giveawayLog', 'giveaway-logs']]) {
        const c = await make(key, name);
        if (c.parentId !== cat.id) await c.setParent(cat.id).catch(() => {});
        out[key] = c.id;
      }
      await updateSettings(g.id, { channels: out });
      return i.editReply({ embeds: [success(`${i.tr('setupDone')} ${Object.values(out).map((id) => `<#${id}>`).join(' ')}`)] });
    }
    if (sub === 'tickets') {
      const { ticketPanel } = await import('./community.js');
      await ticketPanel(i, i.options.getChannel('channel') || i.channel);
      return i.editReply({ embeds: [success(i.tr('setupDone'))] });
    }
  },
};

export default [profile, userinfo, serverinfo, role, setup];
