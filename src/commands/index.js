import moderation from './moderation.js';
import members from './members.js';
import ranks from './ranks.js';
import giveaway from './giveaway.js';
import brawl from './brawl.js';
import build from './build.js';
import community from './community.js';

export const list = [...moderation, ...members, ...ranks, ...giveaway, ...community, ...brawl, ...build];

/** Every command is registered under its English name and an Arabic alias that runs the same handler. */
export const commands = new Map();
for (const c of list) {
  commands.set(c.data.name, c);
  if (c.data.arabic) commands.set(c.data.arabic.name, c);
}
export const ARABIC_NAMES = new Set(list.filter((c) => c.data.arabic).map((c) => c.data.arabic.name));

export const payload = () => list.flatMap((c) => {
  const json = c.data.toJSON();
  const out = [json];
  if (c.data.arabic) out.push({ ...json, name: c.data.arabic.name, description: c.data.arabic.description });
  return out;
});
