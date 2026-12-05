import { PermissionFlagsBits as P } from 'discord.js';
import { cmd } from '../lib/command.js';
import { q } from '../lib/db.js';
import { success, failure, brand } from '../lib/embeds.js';
import { parseDuration, fmtDuration, ts } from '../lib/util.js';
import { logModAction } from '../services/logger.js';

const reasonOpt = (o) => o.setName('reason').setDescription('Reason / السبب').setMaxLength(400);
const userOpt = (o) => o.setName('user').setDescription('Member / العضو').setRequired(true);

/** Shared target checks: not self, not bot owner-level, hierarchy for both the moderator and the bot. */
async function checkTarget(i, member) {
  if (!member) { await i.reply({ embeds: [failure(i.tr('notFound'))], ephemeral: true }); return false; }
  if (member.id === i.user.id) { await i.reply({ embeds: [failure(i.tr('selfAction'))], ephemeral: true }); return false; }
  const modTop = i.member.roles.highest.position;
  if (i.guild.ownerId !== i.user.id && (member.id === i.guild.ownerId || member.roles.highest.position >= modTop)) {
    await i.reply({ embeds: [failure(i.tr('hierarchy'))], ephemeral: true }); return false;
  }
  return true;
}
const botCan = async (i, member, flag, key = 'botHierarchy') => {
  const me = i.guild.members.me;
  if (!me.permissions.has(flag)) { await i.reply({ embeds: [failure(i.tr('botNoPerm'))], ephemeral: true }); return false; }
  if (member && (member.id === i.guild.ownerId || member.roles.highest.position >= me.roles.highest.position)) {
    await i.reply({ embeds: [failure(i.tr(key))], ephemeral: true }); return false;
  }
  return true;
};
const dm = (user, text) => user.send({ embeds: [brand('TWIX', text)] }).catch(() => {});

const warn = {
  staff: true,
  data: cmd('warn', 'Warn a member', ['تحذير', 'تحذير عضو'], P.ModerateMembers)
    .addUserOption(userOpt).addStringOption(reasonOpt),
  async execute(i) {
    const member = i.options.getMember('user');
    const reason = i.options.getString('reason') || i.tr('noReason');
    if (!(await checkTarget(i, member))) return;
    if (member.user.bot) return i.reply({ embeds: [failure(i.tr('noPerm'))], ephemeral: true });
    await q('INSERT INTO warnings (guild_id,user_id,mod_id,reason) VALUES ($1,$2,$3,$4)', [i.guildId, member.id, i.user.id, reason]);
    const { rows } = await q('SELECT count(*)::int n FROM warnings WHERE guild_id=$1 AND user_id=$2', [i.guildId, member.id]);
    await i.reply({ embeds: [success(i.tr('warned', { user: `${member}`, n: rows[0].n }))] });
    dm(member.user, i.tr('warnDm', { guild: i.guild.name, reason }));
    logModAction(i.guild, { action: 'Warn', target: member.user, mod: i.user, reason, extra: `**Total:** ${rows[0].n}` });
  },
};

const warnings = {
  staff: true,
  data: cmd('warnings', 'Show warnings of a member', ['التحذيرات', 'عرض تحذيرات عضو'], P.ModerateMembers).addUserOption(userOpt),
  async execute(i) {
    const user = i.options.getUser('user');
    const { rows } = await q('SELECT * FROM warnings WHERE guild_id=$1 AND user_id=$2 ORDER BY id DESC LIMIT 15', [i.guildId, user.id]);
    const e = brand(i.tr('warningsTitle', { user: user.tag }));
    e.setDescription(rows.length
      ? rows.map((w) => `**#${w.id}** ${ts(w.created_at)} <@${w.mod_id}>\n${w.reason}`).join('\n\n')
      : i.tr('noWarnings'));
    await i.reply({ embeds: [e], ephemeral: true });
  },
};

const clearwarnings = {
  staff: true,
  data: cmd('clearwarnings', 'Clear all warnings of a member', ['مسح_التحذيرات', 'مسح كل تحذيرات عضو'], P.ModerateMembers).addUserOption(userOpt),
  async execute(i) {
    const user = i.options.getUser('user');
    const r = await q('DELETE FROM warnings WHERE guild_id=$1 AND user_id=$2', [i.guildId, user.id]);
    await i.reply({ embeds: [success(i.tr('warningsCleared', { n: r.rowCount, user: `${user}` }))] });
    logModAction(i.guild, { action: 'Clear warnings', target: user, mod: i.user, extra: `**Removed:** ${r.rowCount}` });
  },
};

const timeout = {
  staff: true,
  data: cmd('timeout', 'Timeout a member', ['اسكات', 'إسكات عضو لفترة'], P.ModerateMembers)
    .addUserOption(userOpt)
    .addStringOption((o) => o.setName('duration').setDescription('e.g. 10m, 2h, 1d / المدة').setRequired(true))
    .addStringOption(reasonOpt),
  async execute(i) {
    const member = i.options.getMember('user');
    const ms = parseDuration(i.options.getString('duration'));
    if (!ms || ms > 28 * 864e5) return i.reply({ embeds: [failure(i.tr('badDuration'))], ephemeral: true });
    if (!(await checkTarget(i, member)) || !(await botCan(i, member, P.ModerateMembers))) return;
    const reason = i.options.getString('reason') || i.tr('noReason');
    await member.timeout(ms, `${i.user.tag}: ${reason}`);
    await i.reply({ embeds: [success(i.tr('timedOut', { user: `${member}`, dur: fmtDuration(ms) }))] });
    dm(member.user, `${i.guild.name}: timeout ${fmtDuration(ms)} — ${reason}`);
    logModAction(i.guild, { action: 'Timeout', target: member.user, mod: i.user, reason, extra: `**Duration:** ${fmtDuration(ms)}` });
  },
};

const untimeout = {
  staff: true,
  data: cmd('untimeout', 'Remove a timeout', ['فك_الاسكات', 'إلغاء إسكات عضو'], P.ModerateMembers).addUserOption(userOpt).addStringOption(reasonOpt),
  async execute(i) {
    const member = i.options.getMember('user');
    if (!member) return i.reply({ embeds: [failure(i.tr('notFound'))], ephemeral: true });
    if (!member.isCommunicationDisabled()) return i.reply({ embeds: [failure(i.tr('notTimedOut'))], ephemeral: true });
    if (!(await botCan(i, member, P.ModerateMembers))) return;
    const reason = i.options.getString('reason') || i.tr('noReason');
    await member.timeout(null, `${i.user.tag}: ${reason}`);
    await i.reply({ embeds: [success(i.tr('untimedOut', { user: `${member}` }))] });
    logModAction(i.guild, { action: 'Untimeout', target: member.user, mod: i.user, reason });
  },
};

const kick = {
  staff: true,
  data: cmd('kick', 'Kick a member', ['طرد', 'طرد عضو'], P.KickMembers).addUserOption(userOpt).addStringOption(reasonOpt),
  async execute(i) {
    const member = i.options.getMember('user');
    if (!(await checkTarget(i, member)) || !(await botCan(i, member, P.KickMembers))) return;
    const reason = i.options.getString('reason') || i.tr('noReason');
    await dm(member.user, `${i.guild.name}: kicked — ${reason}`);
    await member.kick(`${i.user.tag}: ${reason}`);
    await i.reply({ embeds: [success(i.tr('kicked', { user: member.user.tag }))] });
    logModAction(i.guild, { action: 'Kick', target: member.user, mod: i.user, reason });
  },
};

const ban = {
  staff: true,
  data: cmd('ban', 'Ban a user', ['حظر', 'حظر مستخدم'], P.BanMembers)
    .addUserOption(userOpt).addStringOption(reasonOpt)
    .addIntegerOption((o) => o.setName('delete_days').setDescription('Delete message history (0-7 days)').setMinValue(0).setMaxValue(7)),
  async execute(i) {
    const user = i.options.getUser('user');
    const member = i.options.getMember('user');
    if (member && !(await checkTarget(i, member))) return;
    if (!member && user.id === i.user.id) return i.reply({ embeds: [failure(i.tr('selfAction'))], ephemeral: true });
    if (!(await botCan(i, member, P.BanMembers))) return;
    const reason = i.options.getString('reason') || i.tr('noReason');
    if (member) await dm(user, `${i.guild.name}: banned — ${reason}`);
    await i.guild.members.ban(user, { reason: `${i.user.tag}: ${reason}`, deleteMessageSeconds: (i.options.getInteger('delete_days') || 0) * 86400 });
    await i.reply({ embeds: [success(i.tr('banned', { user: user.tag }))] });
    logModAction(i.guild, { action: 'Ban', target: user, mod: i.user, reason });
  },
};

const unban = {
  staff: true,
  data: cmd('unban', 'Unban a user by ID', ['فك_الحظر', 'فك حظر مستخدم'], P.BanMembers)
    .addStringOption((o) => o.setName('user_id').setDescription('User ID / آيدي المستخدم').setRequired(true))
    .addStringOption(reasonOpt),
  async execute(i) {
    const id = i.options.getString('user_id').trim();
    if (!/^\d{15,22}$/.test(id)) return i.reply({ embeds: [failure(i.tr('notFound'))], ephemeral: true });
    if (!i.guild.members.me.permissions.has(P.BanMembers)) return i.reply({ embeds: [failure(i.tr('botNoPerm'))], ephemeral: true });
    const b = await i.guild.bans.fetch(id).catch(() => null);
    if (!b) return i.reply({ embeds: [failure(i.tr('notBanned'))], ephemeral: true });
    const reason = i.options.getString('reason') || i.tr('noReason');
    await i.guild.members.unban(id, `${i.user.tag}: ${reason}`);
    await i.reply({ embeds: [success(i.tr('unbanned', { user: b.user.tag }))] });
    logModAction(i.guild, { action: 'Unban', target: b.user, mod: i.user, reason });
  },
};

export default [warn, warnings, clearwarnings, timeout, untimeout, kick, ban, unban];
