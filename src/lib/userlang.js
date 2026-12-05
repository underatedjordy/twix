import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { q } from './db.js';
import { brand } from './embeds.js';

const cache = new Map();

export async function getUserLang(userId) {
  if (cache.has(userId)) return cache.get(userId);
  const { rows } = await q('SELECT lang FROM user_lang WHERE user_id=$1', [userId]);
  const lang = rows[0]?.lang ?? null;
  if (lang) cache.set(userId, lang);
  return lang;
}

export async function setUserLang(userId, lang) {
  if (!['en', 'ar'].includes(lang)) throw new Error('bad lang');
  await q('INSERT INTO user_lang (user_id,lang) VALUES ($1,$2) ON CONFLICT (user_id) DO UPDATE SET lang=EXCLUDED.lang', [userId, lang]);
  cache.set(userId, lang);
}

export function languagePrompt() {
  return {
    embeds: [brand('🌐', 'Please select your language / الرجاء اختيار لغتك')],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('lang:set:en').setLabel('English').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('lang:set:ar').setLabel('العربية').setStyle(ButtonStyle.Primary))],
    ephemeral: true,
  };
}
