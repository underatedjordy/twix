import { cmd } from '../lib/command.js';
import { brand, success, failure } from '../lib/embeds.js';
import { q } from '../lib/db.js';
import { RANKS, rankChoices, rankByKey, rankName } from '../lib/ranks.js';
import { setMemberRank, getMemberRank } from '../services/ranks.js';
import { sendLog } from '../services/logger.js';
import { clubLeaderboard } from './brawl.js';
import { logEmbed } from '../lib/embeds.js';

const rankOpt = (o) => o.setName('rank').setDescription('Brawl Stars rank / الرتبة').setRequired(true).addChoices(...rankChoices);
const userReq = (o) => o.setName('user').setDescription('Member / العضو').setRequired(true);

const rank = {
  accessSubs: { assign: 'admin', remove: 'admin' },
  data: cmd('rank', 'Your Brawl Stars rank', ['رتبة', 'رتبتك في براول ستارز'])
    .addSubcommand((s) => s.setName('view').setDescription('View a member rank').addUserOption((o) => o.setName('user').setDescription('Member')))
    .addSubcommand((s) => s.setName('set').setDescription('Set or update your rank').addStringOption(rankOpt))
    .addSubcommand((s) => s.setName('assign').setDescription('Staff: assign a rank to a member').addUserOption(userReq).addStringOption(rankOpt))
    .addSubcommand((s) => s.setName('remove').setDescription('Staff: remove a member rank').addUserOption(userReq)),
  async execute(i) {
    const sub = i.options.getSubcommand();
    if (sub === 'view') {
      const user = i.options.getUser('user') || i.user;
      const r = await getMemberRank(i.guildId, user.id);
      const e = brand(user.displayName ?? user.username).setThumbnail(user.displayAvatarURL());
      if (r) e.setColor(rankByKey(r).color).setDescription(`${rankByKey(r).emoji} **${rankName(r, i.lang)}**`);
      else e.setDescription(i.tr('noRank'));
      return i.reply({ embeds: [e] });
    }
    if (sub === 'set') {
      const key = i.options.getString('rank');
      await setMemberRank(i.member, key);
      return i.reply({ embeds: [success(i.tr('rankSet', { rank: rankName(key, i.lang) }))], ephemeral: true });
    }
    const member = i.options.getMember('user');
    if (!member) return i.reply({ embeds: [failure(i.tr('notFound'))], ephemeral: true });
    if (sub === 'assign') {
      const key = i.options.getString('rank');
      await setMemberRank(member, key);
      sendLog(i.guild, 'mod', logEmbed('🏅 Rank assigned', `${member} → ${rankByKey(key).en} by <@${i.user.id}>`));
      return i.reply({ embeds: [success(i.tr('rankAssigned', { user: `${member}`, rank: rankName(key, i.lang) }))] });
    }
    await setMemberRank(member, null);
    sendLog(i.guild, 'mod', logEmbed('🏅 Rank removed', `${member} by <@${i.user.id}>`));
    return i.reply({ embeds: [success(i.tr('rankRemoved', { user: `${member}` }))] });
  },
};

const leaderboard = {
  data: cmd('leaderboard', 'XP and rank leaderboards', ['الترتيب', 'لوحة المتصدرين'])
    .addStringOption((o) => o.setName('type').setDescription('Leaderboard type / النوع').addChoices(
      { name: 'XP / الخبرة', value: 'xp' }, { name: 'Ranks / الرتب', value: 'rank' }, { name: 'Club / النادي', value: 'club' }))
    .addStringOption((o) => o.setName('tag').setDescription('Club tag for type club / وسم النادي').setMaxLength(16)),
  async execute(i) {
    await i.deferReply();
    if (i.options.getString('type') === 'club') return clubLeaderboard(i);
    if (i.options.getString('type') === 'rank') {
      const { rows } = await q('SELECT rank, count(*)::int n FROM member_ranks WHERE guild_id=$1 GROUP BY rank', [i.guildId]);
      const counts = Object.fromEntries(rows.map((r) => [r.rank, r.n]));
      const lines = [...RANKS].reverse().map((r) => `${r.emoji} **${rankName(r.key, i.lang)}** — ${counts[r.key] || 0}`);
      const top = [...RANKS].reverse().find((r) => counts[r.key]);
      let extra = '';
      if (top) {
        const { rows: m } = await q('SELECT user_id FROM member_ranks WHERE guild_id=$1 AND rank=$2 ORDER BY updated_at LIMIT 5', [i.guildId, top.key]);
        extra = `\n\n${top.emoji} ${m.map((x) => `<@${x.user_id}>`).join(' ')}`;
      }
      return i.editReply({ embeds: [brand(`🏆 ${i.tr('leaderboardRank')}`, lines.join('\n') + extra)] });
    }
    const { rows } = await q('SELECT user_id,xp,level FROM member_xp WHERE guild_id=$1 ORDER BY xp DESC LIMIT 10', [i.guildId]);
    const medals = ['🥇', '🥈', '🥉'];
    const desc = rows.length
      ? rows.map((r, n) => `${medals[n] || `**${n + 1}.**`} <@${r.user_id}> — ${i.tr('level')} ${r.level} • ${r.xp} ${i.tr('xp')}`).join('\n')
      : i.tr('emptyBoard');
    await i.editReply({ embeds: [brand(`🏆 ${i.tr('leaderboardXp')}`, desc)] });
  },
};

export default [rank, leaderboard];
