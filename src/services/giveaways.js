import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { q } from '../lib/db.js';
import { getSettings } from '../lib/settings.js';
import { publicLang, t } from '../lib/i18n.js';
import { brand, COLORS } from '../lib/embeds.js';
import { ts } from '../lib/util.js';
import { sendLog } from './logger.js';
import { logEmbed } from '../lib/embeds.js';

export async function giveawayLang(guildId) {
  return publicLang(await getSettings(guildId));
}

export function giveawayMessage(g, lang, entries = 0) {
  const e = brand(`🎉 ${t(lang, 'gwTitle')}: ${g.prize}`).setDescription([
    `**${t(lang, 'gwWinners')}:** ${g.winners}`,
    `**${t(lang, 'gwEnds')}:** ${ts(g.ends_at, 'R')} (${ts(g.ends_at, 'f')})`,
    `**${t(lang, 'gwHost')}:** <@${g.host_id}>`,
    `**${t(lang, 'gwEntries')}:** ${entries}`,
  ].join('\n'));
  if (g.ended) {
    e.setColor(COLORS.log).setTitle(`🎉 ${t(lang, 'gwEndedLabel')}: ${g.prize}`);
  }
  const btn = new ButtonBuilder().setCustomId(`gw:enter:${g.id}`).setLabel(t('en', 'gwEnter') + ' / ' + t('ar', 'gwEnter').replace('\u200F', '')).setEmoji('🎉')
    .setStyle(ButtonStyle.Primary).setDisabled(!!g.ended);
  return { embeds: [e], components: [new ActionRowBuilder().addComponents(btn)] };
}

function pick(arr, n) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}

async function validEntries(guild, id) {
  const { rows } = await q('SELECT user_id FROM giveaway_entries WHERE giveaway_id=$1', [id]);
  // only members still in the server can win
  const ok = [];
  for (const r of rows) {
    const m = guild.members.cache.get(r.user_id) || (await guild.members.fetch(r.user_id).catch(() => null));
    if (m) ok.push(r.user_id);
  }
  return ok;
}

/** Ends a giveaway (idempotent via atomic update) and announces winners. */
export async function endGiveaway(client, id, { force = false } = {}) {
  const { rows } = await q('UPDATE giveaways SET ended=true WHERE id=$1 AND ended=false RETURNING *', [id]);
  if (!rows[0]) return null;
  const g = rows[0];
  const guild = client.guilds.cache.get(g.guild_id);
  if (!guild) return g;
  const lang = await giveawayLang(g.guild_id);
  const winners = pick(await validEntries(guild, id), g.winners);
  await q('UPDATE giveaways SET winner_ids=$2 WHERE id=$1', [id, winners]);
  g.winner_ids = winners;
  const ch = guild.channels.cache.get(g.channel_id);
  if (ch) {
    const msg = g.message_id ? await ch.messages.fetch(g.message_id).catch(() => null) : null;
    const { rows: c } = await q('SELECT count(*)::int n FROM giveaway_entries WHERE giveaway_id=$1', [id]);
    if (msg) await msg.edit(giveawayMessage(g, lang, c[0].n)).catch(() => {});
    const text = winners.length
      ? `🎉 ${t(lang, 'gwWinnersLine', { w: winners.map((w) => `<@${w}>`).join(', ') })} — **${g.prize}**`
      : `${t(lang, 'gwNoEntries')} — **${g.prize}**`;
    await ch.send({ content: text, reply: msg ? { messageReference: msg.id, failIfNotExists: false } : undefined }).catch(() => {});
  }
  sendLog(guild, 'giveaway', logEmbed('🎉 Giveaway ended', `#${g.id} **${g.prize}**\nWinners: ${winners.map((w) => `<@${w}>`).join(', ') || '-'}`));
  return g;
}

export async function rerollGiveaway(client, id, guildId) {
  const { rows } = await q('SELECT * FROM giveaways WHERE id=$1 AND guild_id=$2', [id, guildId]);
  const g = rows[0];
  if (!g) return { error: 'notFound' };
  if (!g.ended) return { error: 'gwNotEnded' };
  const guild = client.guilds.cache.get(guildId);
  const winners = pick(await validEntries(guild, id), g.winners);
  await q('UPDATE giveaways SET winner_ids=$2 WHERE id=$1', [id, winners]);
  const ch = guild.channels.cache.get(g.channel_id);
  const lang = await giveawayLang(guildId);
  if (ch && winners.length) await ch.send(`🎉 ${t(lang, 'gwRerolled', { w: winners.map((w) => `<@${w}>`).join(', ') })} — **${g.prize}**`).catch(() => {});
  sendLog(guild, 'giveaway', logEmbed('🎉 Giveaway rerolled', `#${g.id} **${g.prize}**\nWinners: ${winners.map((w) => `<@${w}>`).join(', ') || '-'}`));
  return { winners };
}

/** Handles the Enter button. Primary key prevents duplicate entries. */
export async function handleEnter(i, id) {
  const { rows } = await q('SELECT * FROM giveaways WHERE id=$1', [id]);
  const g = rows[0];
  if (!g || g.ended || new Date(g.ends_at) <= new Date()) return i.reply({ content: i.tr('gwClosed'), ephemeral: true });
  const r = await q('INSERT INTO giveaway_entries (giveaway_id,user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [id, i.user.id]);
  if (!r.rowCount) return i.reply({ content: i.tr('gwAlready'), ephemeral: true });
  await i.reply({ content: i.tr('gwEntered'), ephemeral: true });
  const { rows: c } = await q('SELECT count(*)::int n FROM giveaway_entries WHERE giveaway_id=$1', [id]);
  // update count at most every few entries to avoid needless API calls
  if (c[0].n <= 10 || c[0].n % 5 === 0) i.message.edit(giveawayMessage(g, await giveawayLang(g.guild_id), c[0].n)).catch(() => {});
}

export function startGiveawayScheduler(client) {
  const tick = async () => {
    try {
      const { rows } = await q('SELECT id FROM giveaways WHERE ended=false AND ends_at <= now()');
      for (const r of rows) await endGiveaway(client, r.id).catch((e) => console.error('[giveaway] end failed', e.message));
    } catch (e) { console.error('[giveaway] tick', e.message); }
  };
  tick();
  return setInterval(tick, 15000);
}
