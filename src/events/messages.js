import { Events, PermissionFlagsBits as P } from 'discord.js';
import { getSettings } from '../lib/settings.js';
import { t, resolveLang } from '../lib/i18n.js';
import { isStaff, levelFor } from '../lib/util.js';
import { q } from '../lib/db.js';
import { logModAction } from '../services/logger.js';

const recent = new Map(); // guild:user -> [{c, t, id}]
const lastXp = new Map();

async function automod(msg, s) {
  const sp = s.spam;
  if (!sp.enabled || msg.member.permissions.has(P.ManageMessages) || (await isStaff(msg.member))) return false;
  const key = `${msg.guildId}:${msg.author.id}`;
  const now = Date.now();
  const list = (recent.get(key) || []).filter((m) => now - m.t < sp.intervalSec * 1000);
  list.push({ c: msg.content.trim().toLowerCase(), t: now, id: msg.id });
  recent.set(key, list);
  const mentions = msg.mentions.users.size + msg.mentions.roles.size + (msg.mentions.everyone ? 5 : 0);
  const same = msg.content.trim() ? list.filter((m) => m.c === list[list.length - 1].c) : [];
  let why = null;
  if (mentions >= sp.mentions) why = 'spamMention';
  else if (same.length >= sp.repeats) why = 'spamRepeat';
  if (!why) return false;
  recent.delete(key);
  const me = msg.guild.members.me;
  const lang = resolveLang(s, msg.guild.preferredLocale);
  if (me.permissions.has(P.ManageMessages)) {
    const ids = why === 'spamRepeat' ? same.map((m) => m.id) : [msg.id];
    await msg.channel.bulkDelete(ids, true).catch(() => msg.delete().catch(() => {}));
  }
  const canTimeout = me.permissions.has(P.ModerateMembers) && msg.member.moderatable;
  if (canTimeout) await msg.member.timeout(sp.timeoutMin * 60000, 'TWIX automod').catch(() => {});
  await msg.channel.send(t(lang, 'spamAction', { user: `${msg.author}`, why: t(lang, why).split('\n')[0] })).then((m) => setTimeout(() => m.delete().catch(() => {}), 8000)).catch(() => {});
  logModAction(msg.guild, { action: 'Automod: spam', target: msg.author, reason: t('en', why), extra: `**Timeout:** ${canTimeout ? `${sp.timeoutMin}m` : 'not applied'}\n**Channel:** ${msg.channel}` });
  return true;
}

async function giveXp(msg, s) {
  const x = s.xp;
  if (!x.enabled) return;
  const key = `${msg.guildId}:${msg.author.id}`;
  const now = Date.now();
  if (now - (lastXp.get(key) || 0) < x.cooldown * 1000) {
    q('UPDATE member_xp SET messages=messages+1 WHERE guild_id=$1 AND user_id=$2', [msg.guildId, msg.author.id]).catch(() => {});
    return;
  }
  lastXp.set(key, now);
  const gain = x.min + Math.floor(Math.random() * (x.max - x.min + 1));
  const { rows } = await q(
    `INSERT INTO member_xp (guild_id,user_id,xp,messages) VALUES ($1,$2,$3,1)
     ON CONFLICT (guild_id,user_id) DO UPDATE SET xp=member_xp.xp+$3, messages=member_xp.messages+1
     RETURNING xp, level`, [msg.guildId, msg.author.id, gain]);
  const { level } = levelFor(rows[0].xp);
  if (level === rows[0].level) return;
  await q('UPDATE member_xp SET level=$3 WHERE guild_id=$1 AND user_id=$2', [msg.guildId, msg.author.id, level]);
  if (level < rows[0].level) return;
  const lang = resolveLang(s, msg.guild.preferredLocale);
  const target = (s.channels.levelUp && msg.guild.channels.cache.get(s.channels.levelUp)) || msg.channel;
  target.send(t(lang, 'levelUp', { user: `${msg.author}`, level })).catch(() => {});
  const { rows: rewards } = await q('SELECT role_id FROM level_roles WHERE guild_id=$1 AND level<=$2', [msg.guildId, level]);
  const me = msg.guild.members.me;
  const add = rewards.map((r) => r.role_id).filter((id) => {
    const r = msg.guild.roles.cache.get(id);
    return r && !msg.member.roles.cache.has(id) && r.position < me.roles.highest.position;
  });
  if (add.length && me.permissions.has(P.ManageRoles)) await msg.member.roles.add(add, 'TWIX level reward').catch(() => {});
}

export function register(client) {
  client.on(Events.MessageCreate, async (msg) => {
    try {
      if (!msg.guild || msg.author.bot || msg.system || !msg.member) return;
      const s = await getSettings(msg.guildId);
      if (await automod(msg, s)) return;
      await giveXp(msg, s);
    } catch (e) { console.error('[messageCreate]', e.message); }
  });
  setInterval(() => { // keep memory bounded
    const cut = Date.now() - 3600e3;
    for (const [k, v] of lastXp) if (v < cut) lastXp.delete(k);
    for (const [k, v] of recent) if (!v.length || v[v.length - 1].t < cut) recent.delete(k);
  }, 600e3).unref();
}
