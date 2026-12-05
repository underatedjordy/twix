import { EmbedBuilder } from 'discord.js';

export const COLORS = { brand: 0xf5a623, success: 0x2ecc71, error: 0xe74c3c, info: 0x3498db, log: 0x7f8c8d, warn: 0xf1c40f };
const FOOTER = { text: 'TWIX • Brawl Stars Community' };

const base = (color) => new EmbedBuilder().setColor(color).setFooter(FOOTER).setTimestamp();
export const brand = (title, desc) => base(COLORS.brand).setTitle(title ?? null).setDescription(desc ?? null);
export const success = (text) => base(COLORS.success).setDescription(`✅ ${text}`);
export const failure = (text) => base(COLORS.error).setDescription(`❌ ${text}`);
export const info = (title, desc) => base(COLORS.info).setTitle(title ?? null).setDescription(desc ?? null);
export const logEmbed = (title, desc, color = COLORS.log) => base(color).setTitle(title).setDescription(desc ?? null);
