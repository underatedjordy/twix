import { q } from '../lib/db.js';
import { getSettings } from '../lib/settings.js';
import { RANKS } from '../lib/ranks.js';

/** Store the member's rank and swap the Discord rank roles to match. rank=null clears it. */
export async function setMemberRank(member, rank) {
  const g = member.guild;
  if (rank) {
    await q(`INSERT INTO member_ranks (guild_id,user_id,rank) VALUES ($1,$2,$3)
             ON CONFLICT (guild_id,user_id) DO UPDATE SET rank=EXCLUDED.rank, updated_at=now()`, [g.id, member.id, rank]);
  } else {
    await q('DELETE FROM member_ranks WHERE guild_id=$1 AND user_id=$2', [g.id, member.id]);
  }
  const s = await getSettings(g.id);
  const me = g.members.me;
  const manageable = (id) => { const r = g.roles.cache.get(id); return r && r.position < me.roles.highest.position && !r.managed; };
  const remove = RANKS.map((r) => s.rankRoles[r.key]).filter((id) => id && id !== s.rankRoles[rank] && member.roles.cache.has(id) && manageable(id));
  const add = rank && s.rankRoles[rank] && !member.roles.cache.has(s.rankRoles[rank]) && manageable(s.rankRoles[rank]) ? s.rankRoles[rank] : null;
  if (remove.length) await member.roles.remove(remove, 'TWIX rank update').catch(() => {});
  if (add) await member.roles.add(add, 'TWIX rank update').catch(() => {});
}

export async function getMemberRank(guildId, userId) {
  const { rows } = await q('SELECT rank FROM member_ranks WHERE guild_id=$1 AND user_id=$2', [guildId, userId]);
  return rows[0]?.rank ?? null;
}
