export const RANKS = [
  { key: 'bronze', en: 'Bronze', ar: 'برونزي', color: 0xcd7f32, emoji: '🥉' },
  { key: 'silver', en: 'Silver', ar: 'فضي', color: 0xc0c0c0, emoji: '⚪' },
  { key: 'gold', en: 'Gold', ar: 'ذهبي', color: 0xffd700, emoji: '🥇' },
  { key: 'diamond', en: 'Diamond', ar: 'دايموند', color: 0x4fc3f7, emoji: '💎' },
  { key: 'mythic', en: 'Mythic', ar: 'ميثيك', color: 0xe53935, emoji: '🔴' },
  { key: 'legendary', en: 'Legendary', ar: 'ليجندري', color: 0xff7043, emoji: '🔥' },
  { key: 'masters', en: 'Masters', ar: 'ماسترز', color: 0x8e24aa, emoji: '🟣' },
  { key: 'pro', en: 'Pro', ar: 'برو', color: 0x212121, emoji: '👑' },
];
export const rankByKey = (k) => RANKS.find((r) => r.key === k);
export const rankName = (k, lang) => {
  const r = rankByKey(k);
  if (!r) return k;
  return lang === 'ar' ? r.ar : lang === 'both' ? `${r.en} / ${r.ar}` : r.en;
};
export const rankChoices = RANKS.map((r) => ({ name: `${r.en} / ${r.ar}`, value: r.key }));
