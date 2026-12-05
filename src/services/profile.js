import { hasAccess } from '../lib/access.js';
import { q } from '../lib/db.js';
import { brand } from '../lib/embeds.js';
import { levelFor, ts } from '../lib/util.js';
import { getMemberRank } from './ranks.js';
import { rankByKey, rankName } from '../lib/ranks.js';

export async function xpRow(guildId, userId) {
  const { rows } = await q('SELECT xp,level,messages FROM member_xp WHERE guild_id=$1 AND user_id=$2', [guildId, userId]);
  return rows[0] ?? { xp: 0, level: 0, messages: 0 };
}

export function bar(into, need, len = 12) {
  const f = Math.max(0, Math.min(len, Math.round((into / need) * len)));
  return '▰'.repeat(f) + '▱'.repeat(len - f);
}

export async function profileEmbed(member, i) {
  const row = await xpRow(member.guild.id, member.id);
  const { into, need } = levelFor(row.xp);
  const rank = await getMemberRank(member.guild.id, member.id);
  const { rows: w } = await q('SELECT count(*)::int n FROM warnings WHERE guild_id=$1 AND user_id=$2', [member.guild.id, member.id]);
  const e = brand(member.displayName)
    .setThumbnail(member.displayAvatarURL({ size: 256 }))
    .addFields(
      { name: i.tr('rank'), value: rank ? `${rankByKey(rank).emoji} ${rankName(rank, i.lang)}` : i.tr('noRank'), inline: true },
      { name: i.tr('level'), value: `${row.level}`, inline: true },
      { name: i.tr('messages'), value: `${row.messages}`, inline: true },
      { name: i.tr('xp'), value: `${bar(into, need)}\n${into} / ${need}  (${row.xp} total)` },
      { name: i.tr('joined'), value: member.joinedAt ? ts(member.joinedAt) : '-', inline: true },
      { name: i.tr('created'), value: ts(member.user.createdAt), inline: true },
    );
  if (rank) e.setColor(rankByKey(rank).color);
  // Warning count is staff-only information
  if (w[0].n && (await hasAccess(i.member, 'mod'))) e.addFields({ name: i.tr('warningsLabel'), value: `${w[0].n}`, inline: true });
  return e;
}
