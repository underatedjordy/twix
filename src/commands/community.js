import { PermissionFlagsBits as P, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { cmd } from '../lib/command.js';
import { brand, success, failure, info } from '../lib/embeds.js';
import { q } from '../lib/db.js';
import { getSettings, updateSettings } from '../lib/settings.js';
import { languagePrompt } from '../lib/userlang.js';
import { ROLE_KEYS } from '../lib/access.js';
import { SOCIALS } from './brawl.js';
import { ZONES, zoneChannels } from '../lib/channels.js';
import { openTicket, closeTicket, ticketMember } from '../services/tickets.js';

const HELP = {
  en: [
    ['👤 Members', '`/profile` `/userinfo` `/serverinfo` `/rank view|set` `/leaderboard`'],
    ['🎮 Brawl Stars', '`/player` `/stats` `/brawlers` `/battlelog` `/club` `/clubmembers` `/build` `/tiktok` `/youtube` `/socials`'],
    ['🎫 Community', '`/suggest` `/ticket open|close` `/faq list|ask` `/language`'],
    ['🛡️ Moderation (Chat Staff)', '`/warn` `/warnings` `/clearwarnings` `/timeout` `/untimeout` `/kick` `/ban` `/unban`'],
    ['⚙️ Management (Owner / Twix)', '`/setup` `/settings` `/giveaway` `/role` `/rank assign|remove` `/levelrole`'],
  ],
  ar: [
    ['👤 الأعضاء', '`/profile` `/userinfo` `/serverinfo` `/rank view|set` `/leaderboard`'],
    ['🎮 Brawl Stars', '`/player` `/stats` `/brawlers` `/battlelog` `/club` `/clubmembers` `/build` `/tiktok` `/youtube` `/socials`'],
    ['🎫 المجتمع', '`/suggest` `/ticket open|close` `/faq list|ask` `/language`'],
    ['🛡️ الإشراف (Chat Staff)', '`/warn` `/warnings` `/clearwarnings` `/timeout` `/untimeout` `/kick` `/ban` `/unban`'],
    ['⚙️ الإدارة (Owner / Twix)', '`/setup` `/settings` `/giveaway` `/role` `/rank assign|remove` `/levelrole`'],
  ],
};

const GUIDE = [
  brand('TWIX BOT COMMANDS', 'Check Brawl Stars profiles, player statistics, club information and more.\nتحقق من ملفات براول ستارز والإحصائيات ومعلومات الأندية والمزيد.')
    .addFields(
      { name: 'Brawl Stars', value: '`/player` Player profile\n`/stats` Player statistics\n`/brawlers` Player brawlers\n`/battlelog` Recent battles\n`/club` Club information\n`/clubmembers` Club members\n`/leaderboard type:club` Club leaderboard' },
      { name: 'Social', value: '`/tiktok` `/youtube` `/socials`' },
      { name: 'How to use / طريقة الاستخدام', value: '1. Open Brawl Stars.\n2. Find your player profile.\n3. Copy your Player Tag.\n4. Enter the command and provide your tag.\n\nExample: `/player tag:#ABC123`\nالرجاء استخدام هذه القناة لجميع أوامر البوت.' },
    ),
];

const help = {
  data: cmd('help', 'Show TWIX commands', ['مساعدة', 'عرض أوامر TWIX']),
  async execute(i) {
    const langs = i.lang === 'both' ? ['en', 'ar'] : [i.lang];
    const e = brand('TWIX — Help / مساعدة', 'Brawl Stars community bot • بوت مجتمع براول ستارز');
    for (const l of langs) for (const [n, v] of HELP[l]) e.addFields({ name: n, value: v });
    await i.reply({ embeds: [e], ephemeral: true });
  },
};

const suggest = {
  data: cmd('suggest', 'Send a suggestion to the community', ['اقتراح', 'أرسل اقتراحاً للمجتمع'])
    .addStringOption((o) => o.setName('text').setDescription('Your suggestion / اقتراحك').setRequired(true).setMaxLength(1500)),
  async execute(i) {
    const s = await getSettings(i.guildId);
    const ch = s.channels.suggestions && i.guild.channels.cache.get(s.channels.suggestions);
    if (!ch) return i.reply({ embeds: [failure(i.tr('suggestNoChannel'))], ephemeral: true });
    const text = i.options.getString('text');
    const { rows } = await q('INSERT INTO suggestions (guild_id,user_id,content) VALUES ($1,$2,$3) RETURNING id', [i.guildId, i.user.id, text]);
    const id = rows[0].id;
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`sug:1:${id}`).setLabel('0').setEmoji('👍').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`sug:-1:${id}`).setLabel('0').setEmoji('👎').setStyle(ButtonStyle.Danger));
    const msg = await ch.send({
      embeds: [brand(`💡 ${i.tr('suggestion')} #${id}`, text).setAuthor({ name: i.user.tag, iconURL: i.user.displayAvatarURL() })],
      components: [row],
    }).catch(() => null);
    if (!msg) return i.reply({ embeds: [failure(i.tr('botNoPerm'))], ephemeral: true });
    await q('UPDATE suggestions SET message_id=$2 WHERE id=$1', [id, msg.id]);
    await i.reply({ embeds: [success(i.tr('suggestSent'))], ephemeral: true });
  },
};

export async function handleSuggestionVote(i, vote, id) {
  const { rows: s } = await q('SELECT 1 FROM suggestions WHERE id=$1 AND guild_id=$2', [id, i.guildId]);
  if (!s[0]) return i.reply({ content: i.tr('notFound'), ephemeral: true });
  await q(`INSERT INTO suggestion_votes (suggestion_id,user_id,vote) VALUES ($1,$2,$3)
           ON CONFLICT (suggestion_id,user_id) DO UPDATE SET vote=EXCLUDED.vote`, [id, i.user.id, vote]);
  const { rows } = await q('SELECT vote, count(*)::int n FROM suggestion_votes WHERE suggestion_id=$1 GROUP BY vote', [id]);
  const n = (v) => rows.find((r) => r.vote === v)?.n ?? 0;
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`sug:1:${id}`).setLabel(`${n(1)}`).setEmoji('👍').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`sug:-1:${id}`).setLabel(`${n(-1)}`).setEmoji('👎').setStyle(ButtonStyle.Danger));
  await i.update({ components: [row] });
}

export async function ticketPanel(i, channel) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ticket:open').setLabel('Open a ticket / فتح تذكرة').setEmoji('🎫').setStyle(ButtonStyle.Primary));
  await channel.send({ embeds: [brand('🎫 Support / الدعم', i.tr('ticketPanel'))], components: [row] });
}

const ticket = {
  zone: 'support',
  data: cmd('ticket', 'Support tickets', ['تذكرة', 'تذاكر الدعم'])
    .addSubcommand((s) => s.setName('open').setDescription('Open a support ticket')
      .addStringOption((o) => o.setName('topic').setDescription('What do you need help with?').setMaxLength(200)))
    .addSubcommand((s) => s.setName('close').setDescription('Close this ticket'))
    .addSubcommand((s) => s.setName('add').setDescription('Support: add a member to this ticket').addUserOption((o) => o.setName('user').setDescription('Member').setRequired(true)))
    .addSubcommand((s) => s.setName('remove').setDescription('Support: remove a member from this ticket').addUserOption((o) => o.setName('user').setDescription('Member').setRequired(true))),
  accessSubs: { add: 'support', remove: 'support' },
  async execute(i) {
    const sub = i.options.getSubcommand();
    if (sub === 'open') return openTicket(i, i.options.getString('topic') || '-');
    if (sub === 'add' || sub === 'remove') return ticketMember(i, i.options.getUser('user'), sub === 'add');
    return closeTicket(i);
  },
};

const faq = {
  accessSubs: { add: 'support', remove: 'support' },
  data: cmd('faq', 'Frequently asked questions', ['الاسئلة', 'الأسئلة الشائعة'])
    .addSubcommand((s) => s.setName('list').setDescription('Show all FAQs'))
    .addSubcommand((s) => s.setName('ask').setDescription('Show one FAQ answer')
      .addIntegerOption((o) => o.setName('id').setDescription('FAQ').setRequired(true).setAutocomplete(true)))
    .addSubcommand((s) => s.setName('add').setDescription('Staff: add a FAQ')
      .addStringOption((o) => o.setName('question').setDescription('Question (English)').setRequired(true).setMaxLength(200))
      .addStringOption((o) => o.setName('answer').setDescription('Answer (English)').setRequired(true).setMaxLength(1500))
      .addStringOption((o) => o.setName('question_ar').setDescription('السؤال بالعربية').setMaxLength(200))
      .addStringOption((o) => o.setName('answer_ar').setDescription('الإجابة بالعربية').setMaxLength(1500)))
    .addSubcommand((s) => s.setName('remove').setDescription('Staff: remove a FAQ').addIntegerOption((o) => o.setName('id').setDescription('FAQ').setRequired(true).setAutocomplete(true))),
  async autocomplete(i) {
    const { rows } = await q('SELECT * FROM faqs WHERE guild_id=$1 ORDER BY id LIMIT 100', [i.guildId]);
    const focus = i.options.getFocused().toLowerCase();
    const ar = i.locale?.startsWith('ar');
    await i.respond(rows.map((r) => ({ name: `#${r.id} ${(ar && r.question_ar) || r.question_en}`.slice(0, 100), value: r.id }))
      .filter((o) => o.name.toLowerCase().includes(focus)).slice(0, 25));
  },
  async execute(i) {
    const sub = i.options.getSubcommand();
    const pickQ = (r) => (i.lang === 'ar' && r.question_ar ? r.question_ar : r.question_en);
    const pickA = (r) => (i.lang === 'ar' && r.answer_ar ? r.answer_ar : r.answer_en)
      + (i.lang === 'both' && r.answer_ar ? `\n${r.answer_ar}` : '');
    if (sub === 'list') {
      const { rows } = await q('SELECT * FROM faqs WHERE guild_id=$1 ORDER BY id LIMIT 25', [i.guildId]);
      const e = brand(`❓ ${i.tr('faqTitle')}`);
      if (!rows.length) e.setDescription(i.tr('faqEmpty'));
      for (const r of rows) e.addFields({ name: `#${r.id} ${pickQ(r)}`.slice(0, 256), value: pickA(r).slice(0, 1024) });
      return i.reply({ embeds: [e] });
    }
    if (sub === 'ask') {
      const { rows } = await q('SELECT * FROM faqs WHERE id=$1 AND guild_id=$2', [i.options.getInteger('id'), i.guildId]);
      if (!rows[0]) return i.reply({ embeds: [failure(i.tr('notFound'))], ephemeral: true });
      return i.reply({ embeds: [brand(`❓ ${pickQ(rows[0])}`, pickA(rows[0]))] });
    }
    if (sub === 'add') {
      const { rows } = await q('INSERT INTO faqs (guild_id,question_en,answer_en,question_ar,answer_ar) VALUES ($1,$2,$3,$4,$5) RETURNING id',
        [i.guildId, i.options.getString('question'), i.options.getString('answer'), i.options.getString('question_ar'), i.options.getString('answer_ar')]);
      return i.reply({ embeds: [success(i.tr('faqAdded', { id: rows[0].id }))], ephemeral: true });
    }
    const id = i.options.getInteger('id');
    const r = await q('DELETE FROM faqs WHERE id=$1 AND guild_id=$2', [id, i.guildId]);
    return i.reply({ embeds: [r.rowCount ? success(i.tr('faqRemoved', { id })) : failure(i.tr('notFound'))], ephemeral: true });
  },
};

const CHANNEL_KEYS = [
  ['Moderation logs', 'modLog'], ['Server logs', 'log'], ['Giveaway logs', 'giveawayLog'], ['Welcome', 'welcome'], ['Goodbye', 'goodbye'],
  ['Suggestions', 'suggestions'], ['Level-up notices', 'levelUp'], ['Member count (voice channel)', 'memberCount'],
].map(([name, value]) => ({ name, value }));

const settings = {
  access: 'admin',
  data: cmd('settings', 'Configure TWIX', ['الاعدادات', 'إعدادات البوت'])
    .addSubcommand((s) => s.setName('show').setDescription('Show current settings'))
    .addSubcommand((s) => s.setName('channel').setDescription('Set a channel')
      .addStringOption((o) => o.setName('type').setDescription('Which channel').setRequired(true).addChoices(...CHANNEL_KEYS))
      .addChannelOption((o) => o.setName('channel').setDescription('Channel (leave empty to unset)')))
    .addSubcommand((s) => s.setName('role').setDescription('Set which Discord role holds an access level')
      .addStringOption((o) => o.setName('level').setDescription('Access level').setRequired(true).addChoices(...Object.entries(ROLE_KEYS).map(([value, v]) => ({ name: v.label, value }))))
      .addRoleOption((o) => o.setName('role').setDescription('Discord role').setRequired(true)))
    .addSubcommand((s) => s.setName('zone').setDescription('Set which channels may run a group of commands')
      .addStringOption((o) => o.setName('zone').setDescription('Command group').setRequired(true).addChoices(...Object.entries(ZONES).map(([value, v]) => ({ name: v.label, value }))))
      .addStringOption((o) => o.setName('action').setDescription('What to do').setRequired(true).addChoices({ name: 'Add channel', value: 'add' }, { name: 'Remove channel', value: 'remove' }, { name: 'Reset to default names', value: 'clear' }))
      .addChannelOption((o) => o.setName('channel').setDescription('Channel (for add / remove)').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
    .addSubcommand((s) => s.setName('social').setDescription('Set a social media link used by /tiktok /youtube /socials')
      .addStringOption((o) => o.setName('platform').setDescription('Platform').setRequired(true).addChoices(...Object.entries(SOCIALS).map(([value, v]) => ({ name: v.label, value }))))
      .addStringOption((o) => o.setName('url').setDescription('https:// link, or "reset"').setRequired(true).setMaxLength(200)))
    .addSubcommand((s) => s.setName('guide').setDescription('Post the bot commands guide in the public commands channel')
      .addChannelOption((o) => o.setName('channel').setDescription('Channel (default: the public commands channel)').addChannelTypes(ChannelType.GuildText)))
    .addSubcommand((s) => s.setName('restrictions').setDescription('Turn channel restrictions on or off')
      .addBooleanOption((o) => o.setName('enabled').setDescription('Enforce channel restrictions').setRequired(true)))
    .addSubcommand((s) => s.setName('language').setDescription('Bot language').addStringOption((o) => o.setName('lang').setDescription('Language').setRequired(true).addChoices(
      { name: 'Auto (user locale) / تلقائي', value: 'auto' }, { name: 'English', value: 'en' }, { name: 'العربية', value: 'ar' }, { name: 'Both / الاثنان', value: 'both' })))
    .addSubcommand((s) => s.setName('xp').setDescription('Leveling XP settings')
      .addBooleanOption((o) => o.setName('enabled').setDescription('Enable leveling'))
      .addIntegerOption((o) => o.setName('min').setDescription('Min XP per message').setMinValue(1).setMaxValue(500))
      .addIntegerOption((o) => o.setName('max').setDescription('Max XP per message').setMinValue(1).setMaxValue(500))
      .addIntegerOption((o) => o.setName('cooldown').setDescription('Seconds between XP gains').setMinValue(0).setMaxValue(3600)))
    .addSubcommand((s) => s.setName('spam').setDescription('Automatic spam detection')
      .addBooleanOption((o) => o.setName('enabled').setDescription('Enable spam detection'))
      .addIntegerOption((o) => o.setName('repeats').setDescription('Identical messages before action').setMinValue(2).setMaxValue(20))
      .addIntegerOption((o) => o.setName('mentions').setDescription('Max mentions per message').setMinValue(2).setMaxValue(50))
      .addIntegerOption((o) => o.setName('timeout_minutes').setDescription('Timeout length').setMinValue(1).setMaxValue(1440)))
    .addSubcommand((s) => s.setName('welcome').setDescription('Custom welcome text ({user} {server} {count})').addStringOption((o) => o.setName('text').setDescription('Text, or "reset"').setRequired(true).setMaxLength(500)))
    .addSubcommand((s) => s.setName('ticketcategory').setDescription('Category for ticket channels').addChannelOption((o) => o.setName('category').setDescription('Category').addChannelTypes(ChannelType.GuildCategory).setRequired(true))),
  async execute(i) {
    const sub = i.options.getSubcommand();
    const done = () => i.reply({ embeds: [success(i.tr('settingsSaved'))], ephemeral: true });
    if (sub === 'show') {
      const s = await getSettings(i.guildId);
      const ch = (k) => (s.channels[k] ? `<#${s.channels[k]}>` : '-');
      const e = info('⚙️ TWIX Settings', null).addFields(
        { name: 'Language', value: s.lang, inline: true },
        { name: 'Access roles', value: Object.entries(ROLE_KEYS).map(([k, v]) => `${v.label}: ${s.roles[k] ? `<@&${s.roles[k]}>` : `by name "${v.label}"`}`).join('\n') },
        { name: `Channel restrictions: ${s.channelRestrictions === false ? 'off' : 'on'}`, value: Object.entries(ZONES).map(([k, v]) => {
          const ids = zoneChannels(i.guild, s, k);
          return `${v.label}: ${ids.length ? ids.map((id) => `<#${id}>`).join(' ') : 'not enforced (no channel found)'}`;
        }).join('\n') },
        { name: 'Channels', value: CHANNEL_KEYS.map((c) => `${c.name}: ${ch(c.value)}`).join('\n') },
        { name: 'XP', value: `${s.xp.enabled ? 'on' : 'off'} • ${s.xp.min}-${s.xp.max} • ${s.xp.cooldown}s`, inline: true },
        { name: 'Spam', value: `${s.spam.enabled ? 'on' : 'off'} • ${s.spam.repeats} repeats • ${s.spam.mentions} mentions • ${s.spam.timeoutMin}m`, inline: true },
      );
      return i.reply({ embeds: [e], ephemeral: true });
    }
    if (sub === 'channel') {
      const ch = i.options.getChannel('channel');
      await updateSettings(i.guildId, { channels: { [i.options.getString('type')]: ch?.id ?? null } });
      return done();
    }
    if (sub === 'social') {
      const url = i.options.getString('url').trim();
      const reset = url.toLowerCase() === 'reset';
      if (!reset && !/^https:\/\/\S+$/i.test(url)) return i.reply({ embeds: [failure('https://…')], ephemeral: true });
      await updateSettings(i.guildId, { socials: { [i.options.getString('platform')]: reset ? null : url } });
      return done();
    }
    if (sub === 'guide') {
      const s = await getSettings(i.guildId);
      const ch = i.options.getChannel('channel') || i.guild.channels.cache.get(zoneChannels(i.guild, s, 'public')[0]);
      if (!ch) return i.reply({ embeds: [failure(i.tr('zoneNoChannel'))], ephemeral: true });
      await ch.send({ embeds: GUIDE }).catch(() => null) || await i.reply({ embeds: [failure(i.tr('botNoPerm'))], ephemeral: true });
      return i.replied || i.reply({ embeds: [success(`${i.tr('settingsSaved')} ${ch}`)], ephemeral: true });
    }
    if (sub === 'restrictions') { await updateSettings(i.guildId, { channelRestrictions: i.options.getBoolean('enabled') }); return done(); }
    if (sub === 'zone') {
      const zone = i.options.getString('zone'); const action = i.options.getString('action'); const ch = i.options.getChannel('channel');
      const cur = (await getSettings(i.guildId)).channelZones[zone] || [];
      if (action !== 'clear' && !ch) return i.reply({ embeds: [failure(i.tr('zoneNoChannel'))], ephemeral: true });
      const next = action === 'clear' ? [] : action === 'add' ? [...new Set([...cur, ch.id])] : cur.filter((id) => id !== ch.id);
      await updateSettings(i.guildId, { channelZones: { [zone]: next } });
      return done();
    }
    if (sub === 'role') { await updateSettings(i.guildId, { roles: { [i.options.getString('level')]: i.options.getRole('role').id } }); return done(); }
    if (sub === 'language') { await updateSettings(i.guildId, { lang: i.options.getString('lang') }); return done(); }
    if (sub === 'ticketcategory') { await updateSettings(i.guildId, { ticketCategory: i.options.getChannel('category').id }); return done(); }
    if (sub === 'welcome') {
      const t = i.options.getString('text');
      await updateSettings(i.guildId, { welcomeMessage: t.toLowerCase() === 'reset' ? null : t });
      return done();
    }
    const patch = {};
    const cur = await getSettings(i.guildId);
    const set = (key, opt, name = opt) => { const v = i.options.get(opt)?.value; if (v !== undefined) patch[name] = v; };
    if (sub === 'xp') {
      for (const k of ['enabled', 'min', 'max', 'cooldown']) set(k, k);
      if ((patch.min ?? cur.xp.min) > (patch.max ?? cur.xp.max)) return i.reply({ embeds: [failure('min > max')], ephemeral: true });
      await updateSettings(i.guildId, { xp: patch });
    } else {
      set('enabled', 'enabled'); set('repeats', 'repeats'); set('mentions', 'mentions'); set('timeoutMin', 'timeout_minutes');
      await updateSettings(i.guildId, { spam: patch });
    }
    return done();
  },
};

const levelrole = {
  access: 'admin',
  data: cmd('levelrole', 'Role rewards for levels', ['مكافأة_المستوى', 'رتب مكافأة للمستويات'])
    .addSubcommand((s) => s.setName('add').setDescription('Give a role at a level')
      .addIntegerOption((o) => o.setName('level').setDescription('Level').setRequired(true).setMinValue(1).setMaxValue(500))
      .addRoleOption((o) => o.setName('role').setDescription('Role').setRequired(true)))
    .addSubcommand((s) => s.setName('remove').setDescription('Remove a level reward').addIntegerOption((o) => o.setName('level').setDescription('Level').setRequired(true)))
    .addSubcommand((s) => s.setName('list').setDescription('List level rewards')),
  async execute(i) {
    const sub = i.options.getSubcommand();
    if (sub === 'list') {
      const { rows } = await q('SELECT * FROM level_roles WHERE guild_id=$1 ORDER BY level', [i.guildId]);
      return i.reply({ embeds: [brand('🎖️ Level roles / رتب المستويات', rows.length ? rows.map((r) => `**${r.level}** → <@&${r.role_id}>`).join('\n') : i.tr('pageEmpty'))], ephemeral: true });
    }
    const level = i.options.getInteger('level');
    if (sub === 'add') {
      const role = i.options.getRole('role');
      if (role.managed || role.position >= i.guild.members.me.roles.highest.position) return i.reply({ embeds: [failure(i.tr('roleTooHigh'))], ephemeral: true });
      await q('INSERT INTO level_roles (guild_id,level,role_id) VALUES ($1,$2,$3) ON CONFLICT (guild_id,level) DO UPDATE SET role_id=EXCLUDED.role_id', [i.guildId, level, role.id]);
      return i.reply({ embeds: [success(i.tr('levelRoleSet', { level, role: `${role}` }))], ephemeral: true });
    }
    await q('DELETE FROM level_roles WHERE guild_id=$1 AND level=$2', [i.guildId, level]);
    return i.reply({ embeds: [success(i.tr('levelRoleRemoved', { level }))], ephemeral: true });
  },
};

const language = {
  data: cmd('language', 'Change your language', ['لغة', 'تغيير لغتك']),
  async execute(i) { return i.reply(languagePrompt()); },
};

export default [language, help, suggest, ticket, faq, settings, levelrole];
