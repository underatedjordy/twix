import { Events } from 'discord.js';
import { getSettings } from '../lib/settings.js';
import { t, publicLang } from '../lib/i18n.js';
import { brand, logEmbed, COLORS } from '../lib/embeds.js';
import { q } from '../lib/db.js';
import { ts } from '../lib/util.js';
import { sendLog } from '../services/logger.js';

const bump = (gid, col) => q(
  `INSERT INTO member_stats (guild_id,day,${col}) VALUES ($1,CURRENT_DATE,1)
   ON CONFLICT (guild_id,day) DO UPDATE SET ${col}=member_stats.${col}+1`, [gid]).catch(() => {});

/** Bilingual welcome embed built from the real member data. Every field has a fallback so a missing value never throws. */
export function welcomeEmbed(m, s, lang, client = m.client) {
  const user = m.user;
  const name = user?.username ?? m.displayName ?? 'member';
  const joined = Math.floor((m.joinedTimestamp ?? Date.now()) / 1000);
  const count = m.guild?.memberCount;
  const custom = s.welcomeMessage
    ? s.welcomeMessage.replaceAll('{user}', `${m}`).replaceAll('{server}', m.guild?.name ?? 'TWIX').replaceAll('{count}', `${count ?? ''}`)
    : null;
  const ar = '\u200F';
  const body = custom || [
    `${m}`,
    '',
    `${ar}**أهلاً وسهلاً بك في مجتمع TWIX!**`,
    `${ar}سعداء بانضمامك إلينا. نتمنى لك وقتاً ممتعاً معنا!`,
    '',
    '**Welcome to TWIX!**',
    "We're happy to have you here. Enjoy your stay!",
  ].join('\n');
  const e = brand('🎉 مرحباً • Welcome', body)
    .setThumbnail(m.displayAvatarURL?.({ size: 256 }) ?? user?.displayAvatarURL?.({ size: 256 }) ?? null)
    .addFields(
      { name: '👤 Username • اسم المستخدم', value: `\`${name}\``, inline: true },
      { name: '🔢 Member • رقم العضو', value: count ? `#${count}` : '-', inline: true },
      { name: '📅 Joined • تاريخ الانضمام', value: `<t:${joined}:D>`, inline: true },
    );
  const bot = client?.user;
  if (bot) e.setAuthor({ name: bot.username, iconURL: bot.displayAvatarURL() });
  return e;
}

const channelOf = (g, id) => (id ? g.channels.cache.get(id) : null);

export function register(client) {
  client.on(Events.GuildMemberAdd, async (m) => {
    try {
      bump(m.guild.id, 'joins');
      const s = await getSettings(m.guild.id);
      const lang = publicLang(s);
      const ch = channelOf(m.guild, s.channels.welcome)
        || m.guild.channels.cache.find((c) => c.isTextBased() && !c.isThread() && /(^|[^a-z])welcome$/.test(c.name.toLowerCase()));
      if (ch?.isTextBased()) {
        ch.send({ content: `${m}`, embeds: [welcomeEmbed(m, s, lang)], allowedMentions: { users: [m.id] } })
          .catch((e) => console.error('[welcome] send failed:', e.message));
      }
      sendLog(m.guild, 'general', logEmbed('📥 Member joined', `${m} (${m.user.tag})\nAccount created ${ts(m.user.createdAt)}\nMembers: ${m.guild.memberCount}`, COLORS.success));
    } catch (e) { console.error('[memberAdd]', e.message); }
  });

  client.on(Events.GuildMemberRemove, async (m) => {
    try {
      bump(m.guild.id, 'leaves');
      const s = await getSettings(m.guild.id);
      const lang = publicLang(s);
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
