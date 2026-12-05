import { q } from '../../lib/db.js';

/** Provider: recommendations entered by admins with /buildmeta. Returns a normalized build or null. */
const pair = (en, ar) => ({ en: en || null, ar: ar || null });
const item = (name, en, ar, extra = {}) => (name ? { name, why: pair(en, ar), ...extra } : null);
const gear = (g) => (g?.name ? { name: g.name, icon: g.icon || null, why: pair(g.why_en, g.why_ar) } : null);

export const manual = {
  name: 'manual',
  async get(brawlerId) {
    const { rows } = await q('SELECT * FROM build_meta WHERE brawler_id=$1', [brawlerId]);
    const r = rows[0];
    if (!r) return null;
    const { rows: maps } = await q('SELECT * FROM build_maps WHERE brawler_id=$1 ORDER BY rank, map_name', [brawlerId]);
    return {
      provider: 'manual',
      source: r.source,
      updatedAt: r.updated_at,
      gadget: item(r.gadget, r.gadget_why_en, r.gadget_why_ar),
      starPower: item(r.star_power, r.sp_why_en, r.sp_why_ar),
      gears: [gear(r.gear1), gear(r.gear2)],
      hypercharge: r.hyper?.name ? { name: r.hyper.name, icon: r.hyper.icon || null, why: pair(r.hyper.why_en, r.hyper.why_ar) } : null,
      maps: maps.map((m) => ({ name: m.map_name, mode: m.mode, why: pair(m.reason_en, m.reason_ar) })),
      note: pair(r.note_en, r.note_ar),
    };
  },
};
