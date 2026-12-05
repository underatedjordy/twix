import { Events } from 'discord.js';
import { getSettings } from '../lib/settings.js';
import { t, resolveLang } from '../lib/i18n.js';
import { brand, logEmbed, COLORS } from '../lib/embeds.js';
import { q } from '../lib/db.js';
import { ts } from '../lib/util.js';
import { sendLog } from '../services/logger.js';

const bump = (gid, col) => q(
  `INSERT INTO member_stats (guild_id,day,${col}) VALUES ($1,CURRENT_DATE,1)
   ON CONFLICT (guild_id,day) DO UPDATE SET ${col}=member_stats.${col}+1`, [gid]).catch(() => {});

const channelOf = (g, id) => (id ? g.channels.cache.get(id) : null);

export function register(client) {
  client.on(Events.GuildMemberAdd, async (m) => {
    try {
      bump(m.guild.id, 'joins');
      const s = await getSettings(m.guild.id);
      const lang = resolveLang(s, m.guild.preferredLocale);
      const ch = channelOf(m.guild, s.channels.welcome);
      if (ch?.isTextBased()) {
        const text = (s.welcomeMessage || t(lang === 'auto' ? 'en' : lang, 'welcomeDefault'))
          .replaceAll('{user}', `${m}`).replaceAll('{server}', m.guild.name).replaceAll('{count}', `${m.guild.memberCount}`);
        ch.send({ content: `${m}`, embeds: [brand('👋', text).setThumbnail(m.displayAvatarURL({ size: 256 }))] }).catch(() => {});
      }
      sendLog(m.guild, 'general', logEmbed('📥 Member joined', `${m} (${m.user.tag})\nAccount created ${ts(m.user.createdAt)}\nMembers: ${m.guild.memberCount}`, COLORS.success));
    } catch (e) { console.error('[memberAdd]', e.message); }
  });

  client.on(Events.GuildMemberRemove, async (m) => {
    try {
      bump(m.guild.id, 'leaves');
      const s = await getSettings(m.guild.id);
      const lang = resolveLang(s, m.guild.preferredLocale);
      const ch = channelOf(m.guild, s.channels.goodbye);
      if (ch?.isTextBased()) ch.send({ embeds: [brand('👋', t(lang, 'goodbye', { user: `**${m.user.tag}**`, count: m.guild.memberCount }))] }).catch(() => {});
      sendLog(m.guild, 'general', logEmbed('📤 Member left', `${m.user.tag} (${m.id})\nMembers: ${m.guild.memberCount}`, COLORS.error));
    } catch (e) { console.error('[memberRemove]', e.message); }
  });

  client.on(Events.GuildMemberUpdate, (a, b) => {
    const added = b.roles.cache.filter((r) => !a.roles.cache.has(r.id));
    const removed = a.roles.cache.filter((r) => !b.roles.cache.has(r.id));
    if (!added.size && !removed.size) return;
    const lines = [`${b} (${b.user.tag})`];
    if (added.size) lines.push(`➕ ${added.map((r) => r.toString()).join(' ')}`);
    if (removed.size) lines.push(`➖ ${removed.map((r) => r.toString()).join(' ')}`);
    sendLog(b.guild, 'general', logEmbed('🏷️ Roles changed', lines.join('\n')));
  });
}

/** Keep a voice channel named with the live member count (Discord limits renames, so poll sparsely). */
export function startMemberCountUpdater(client) {
  const last = new Map();
  const run = async () => {
    for (const g of client.guilds.cache.values()) {
      try {
        const s = await getSettings(g.id);
        const ch = channelOf(g, s.channels.memberCount);
        if (!ch || last.get(g.id) === g.memberCount) continue;
        await ch.setName(`👥 Members: ${g.memberCount}`);
        last.set(g.id, g.memberCount);
      } catch (e) { console.error('[membercount]', e.message); }
    }
  };
  run();
  return setInterval(run, 6 * 60e3);
}
