import { PermissionFlagsBits as P, ChannelType } from 'discord.js';
import { cmd } from '../lib/command.js';
import { brand, failure, info } from '../lib/embeds.js';
import { brawl, BrawlError } from '../services/brawl.js';
import { getSettings } from '../lib/settings.js';

const ERR = {
  badtag: ['That is not a valid player tag. Example: `#ABC123`', 'الوسم غير صالح. مثال: `#ABC123`'],
  notfound: ['Nothing found for that tag.', 'لم يتم العثور على نتيجة لهذا الوسم.'],
  nokey: ['Brawl Stars data is not configured yet.', 'بيانات براول ستارز غير مفعلة بعد.'],
  ratelimit: ['Too many requests. Try again in a moment.', 'طلبات كثيرة. حاول بعد قليل.'],
  forbidden: ['Brawl Stars API access was refused. Staff have been notified in the logs.', 'تم رفض الوصول إلى واجهة براول ستارز. تم تسجيل المشكلة.'],
  unavailable: ['Brawl Stars is not responding. Try again later.', 'براول ستارز لا يستجيب. حاول لاحقاً.'],
};
const L = (i, en, ar) => (i.lang === 'ar' ? ar : en);
const tagOpt = (label, labelAr) => (o) => o.setName('tag').setDescription(`${label} / ${labelAr}`).setRequired(true).setMaxLength(16);
const playerTag = tagOpt('Player tag, e.g. #ABC123', 'وسم اللاعب');
const clubTag = tagOpt('Club tag, e.g. #ABC123', 'وسم النادي');
const cut = (s, n = 1024) => (s.length > n ? `${s.slice(0, n - 1)}…` : s) || '-';
const bar = (v, max, n = 10) => { const f = Math.max(0, Math.min(n, Math.round((v / (max || 1)) * n))); return '▰'.repeat(f) + '▱'.repeat(n - f); };
const TIERS = [[0, 0x95a5a6, 'Rookie'], [1000, 0x2ecc71, 'Rising'], [10000, 0x3498db, 'Pro'], [20000, 0x9b59b6, 'Elite'], [30000, 0xf1c40f, 'Legend'], [50000, 0xe74c3c, 'Mythic']];
const tier = (t) => [...TIERS].reverse().find(([min]) => t >= min);
const icon = (p) => (p.icon?.id ? `https://cdn-old.brawlify.com/profile-icon/${p.icon.id}.png` : null);
const header = (p) => ({ name: `${p.name}  •  ${p.tag}`, iconURL: icon(p) || undefined });
const num = (n) => Number(n ?? 0).toLocaleString('en-US');

/** Fetch and reply; API failures become a short localized error. */
async function run(i, fn) {
  await i.deferReply();
  try { return await fn(); } catch (e) {
    if (!(e instanceof BrawlError)) throw e;
    const [en, ar] = ERR[e.code] || ERR.unavailable;
    return i.editReply({ embeds: [failure(L(i, en, ar))] });
  }
}

const player = {
  data: cmd('player', "View a player's profile", ['لاعب', 'عرض ملف لاعب'], ).addStringOption(playerTag),
  execute: (i) => run(i, async () => {
    const p = await brawl('/players/{tag}', i.options.getString('tag'));
    const [, color, rankName] = tier(p.trophies || 0);
    const e = brand(null, `${p.club?.name ? `🏠 **${p.club.name}** \`${p.club.tag ?? ''}\`` : L(i, '🏠 No club', '🏠 بدون نادي')}\n\n🏆 **${num(p.trophies)}**  ${bar(p.trophies, p.highestTrophies)}  ${L(i, 'best', 'الأعلى')} ${num(p.highestTrophies)}`)
      .setColor(color).setAuthor(header(p)).setThumbnail(icon(p)).addFields(
      { name: L(i, '⭐ Level', '⭐ المستوى'), value: `\`${p.expLevel}\``, inline: true },
      { name: L(i, '🔥 Tier', '🔥 الفئة'), value: `\`${rankName}\``, inline: true },
      { name: L(i, '🦸 Brawlers', '🦸 الأبطال'), value: `\`${p.brawlers?.length ?? 0}\``, inline: true },
      { name: '⚔️ 3v3', value: `\`${num(p['3vs3Victories'])}\``, inline: true },
      { name: '🎯 Solo', value: `\`${num(p.soloVictories)}\``, inline: true },
      { name: '🤝 Duo', value: `\`${num(p.duoVictories)}\``, inline: true });
    return i.editReply({ embeds: [e] });
  }),
};

const stats = {
  data: cmd('stats', 'Check player statistics', ['احصائيات', 'إحصائيات لاعب']).addStringOption(playerTag),
  execute: (i) => run(i, async () => {
    const p = await brawl('/players/{tag}', i.options.getString('tag'));
    const bs = p.brawlers || [];
    const top = [...bs].sort((a, b) => b.trophies - a.trophies)[0];
    const maxed = bs.filter((b) => b.power === 11).length;
    const [, color] = tier(p.trophies || 0);
    const e = brand(L(i, '📊 Player statistics', '📊 إحصائيات اللاعب'), `🏆 **${num(p.trophies)}** / ${num(p.highestTrophies)}\n${bar(p.trophies, p.highestTrophies, 16)}`)
      .setColor(color).setAuthor(header(p)).setThumbnail(icon(p)).addFields(
      { name: L(i, '🏅 Total victories', '🏅 مجموع الانتصارات'), value: `\`${num((p['3vs3Victories'] || 0) + (p.soloVictories || 0) + (p.duoVictories || 0))}\``, inline: true },
      { name: L(i, '💎 Power 11', '💎 قوة 11'), value: `\`${maxed}/${bs.length}\` ${bar(maxed, bs.length, 8)}`, inline: true },
      { name: L(i, '👑 Top brawler', '👑 أفضل بطل'), value: top ? `**${top.name}** — ${num(top.trophies)} 🏆` : '-', inline: true },
      { name: L(i, '🤖 Robo Rumble', '🤖 روبو رامبل'), value: `\`${p.bestRoboRumbleTime ?? '-'}\``, inline: true });
    return i.editReply({ embeds: [e] });
  }),
};

const brawlers = {
  data: cmd('brawlers', "View a player's brawlers", ['ابطال', 'عرض أبطال لاعب']).addStringOption(playerTag),
  execute: (i) => run(i, async () => {
    const p = await brawl('/players/{tag}', i.options.getString('tag'));
    const list = [...(p.brawlers || [])].sort((a, b) => b.trophies - a.trophies);
    const lines = list.map((b, n) => `${['🥇', '🥈', '🥉'][n] || '▫️'} **${b.name}** \`P${b.power}\` ${bar(b.power, 11, 5)} ${num(b.trophies)} 🏆`);
    const e = brand(`🦸 ${L(i, 'Brawlers', 'الأبطال')}`, cut(lines.slice(0, 40).join('\n'), 4000) + (lines.length > 40 ? `\n… +${lines.length - 40}` : '')).setAuthor(header(p)).setThumbnail(icon(p)).setColor(tier(p.trophies || 0)[1]);
    return i.editReply({ embeds: [e] });
  }),
};

const RESULT = { victory: '✅', defeat: '❌', draw: '➖' };
const battlelog = {
  data: cmd('battlelog', 'Check recent battles', ['سجل_المعارك', 'آخر المعارك']).addStringOption(playerTag),
  execute: (i) => run(i, async () => {
    const tag = i.options.getString('tag');
    const log = await brawl('/players/{tag}/battlelog', tag);
    const lines = (log.items || []).slice(0, 10).map((b) => {
      const r = b.battle?.result || (b.battle?.rank != null ? `#${b.battle.rank}` : '?');
      return `${RESULT[r] || `**${r}**`} ${b.event?.mode || b.battle?.mode || '-'} • ${b.event?.map || '-'}${b.battle?.trophyChange != null ? ` • ${b.battle.trophyChange > 0 ? '+' : ''}${b.battle.trophyChange} 🏆` : ''}`;
    });
    return i.editReply({ embeds: [brand(`⚔️ ${L(i, 'Recent battles', 'آخر المعارك')} ${tag.toUpperCase()}`, lines.join('\n') || L(i, 'No recent battles.', 'لا توجد معارك حديثة.'))] });
  }),
};

const club = {
  data: cmd('club', 'View club information', ['نادي', 'عرض معلومات نادي']).addStringOption(clubTag),
  execute: (i) => run(i, async () => {
    const c = await brawl('/clubs/{tag}', i.options.getString('tag'));
    const e = brand(`🏠 ${c.name}`, `\`${c.tag}\`\n${c.description || ''}`).setColor(tier(c.trophies || 0)[1]).addFields(
      { name: L(i, 'Trophies', 'الكؤوس'), value: num(c.trophies), inline: true },
      { name: L(i, 'Required', 'المطلوب'), value: num(c.requiredTrophies), inline: true },
      { name: L(i, 'Members', 'الأعضاء'), value: `${c.members?.length ?? 0}/30 ${bar(c.members?.length ?? 0, 30, 8)}`, inline: true },
      { name: L(i, 'Type', 'النوع'), value: `${c.type ?? '-'}`, inline: true });
    return i.editReply({ embeds: [e] });
  }),
};

const clubmembers = {
  data: cmd('clubmembers', 'View club members', ['اعضاء_النادي', 'عرض أعضاء نادي']).addStringOption(clubTag),
  execute: (i) => run(i, async () => {
    const tag = i.options.getString('tag');
    const { items = [] } = await brawl('/clubs/{tag}/members', tag);
    const lines = items.map((m) => `**${m.name}** (${m.role}) — ${num(m.trophies)} 🏆`);
    return i.editReply({ embeds: [brand(`👥 ${L(i, 'Club members', 'أعضاء النادي')} ${tag.toUpperCase()}`, cut(lines.join('\n'), 4000))] });
  }),
};

/** Club trophy leaderboard, used by /leaderboard type:club. */
export async function clubLeaderboard(i) {
  const tag = i.options.getString('tag');
  if (!tag) return i.editReply({ embeds: [failure(L(i, 'Add the club tag: `/leaderboard type:club tag:#ABC123`', 'أضف وسم النادي: `/leaderboard type:club tag:#ABC123`'))] });
  try {
    const { items = [] } = await brawl('/clubs/{tag}/members', tag);
    const medals = ['🥇', '🥈', '🥉'];
    const lines = [...items].sort((a, b) => b.trophies - a.trophies).slice(0, 10).map((m, n) => `${medals[n] || `**${n + 1}.**`} ${m.name} — ${num(m.trophies)} 🏆`);
    return i.editReply({ embeds: [brand(`🏆 ${L(i, 'Club leaderboard', 'ترتيب النادي')}`, lines.join('\n') || '-')] });
  } catch (e) {
    if (!(e instanceof BrawlError)) throw e;
    const [en, ar] = ERR[e.code] || ERR.unavailable;
    return i.editReply({ embeds: [failure(L(i, en, ar))] });
  }
}

// ---- Social commands ----
export const SOCIALS = {
  tiktok: { label: 'TikTok', emoji: '🎵' },
  youtube: { label: 'YouTube', emoji: '▶️' },
  instagram: { label: 'Instagram', emoji: '📸' },
  twitter: { label: 'X / Twitter', emoji: '🐦' },
  discord: { label: 'Discord invite', emoji: '💬' },
};
const socialReply = async (i, keys) => {
  const s = await getSettings(i.guildId);
  const lines = keys.filter((k) => s.socials?.[k]).map((k) => `${SOCIALS[k].emoji} **${SOCIALS[k].label}**: ${s.socials[k]}`);
  if (!lines.length) return i.reply({ embeds: [failure(L(i, 'This link has not been set yet.', 'لم يتم تعيين هذا الرابط بعد.'))], ephemeral: true });
  return i.reply({ embeds: [brand(keys.length > 1 ? L(i, 'TWIX Socials', 'روابط TWIX') : SOCIALS[keys[0]].label, lines.join('\n'))] });
};
const tiktok = { data: cmd('tiktok', 'Visit our TikTok', ['تيك_توك', 'زيارة حسابنا على تيك توك']), execute: (i) => socialReply(i, ['tiktok']) };
const youtube = { data: cmd('youtube', 'Visit our YouTube', ['يوتيوب', 'زيارة قناتنا على يوتيوب']), execute: (i) => socialReply(i, ['youtube']) };
const socials = { data: cmd('socials', 'View our social media links', ['روابط', 'عرض روابط التواصل الاجتماعي']), execute: (i) => socialReply(i, Object.keys(SOCIALS)) };

export default [player, stats, brawlers, battlelog, club, clubmembers, tiktok, youtube, socials];
