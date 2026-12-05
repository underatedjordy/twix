import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { cmd } from '../lib/command.js';
import { brand, failure, success, info } from '../lib/embeds.js';
import { q } from '../lib/db.js';
import { findBrawler, searchBrawlers, searchMaps, getMaps, getBuild } from '../services/builds/index.js';

const L = (i, en, ar) => (i.lang === 'ar' ? ar : en);
const RLM = '\u200F';
const trim = (s, n = 1000) => { const t = String(s ?? ''); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const clean = (html) => String(html ?? '').replace(/<[^>]+>/g, '');
const color = (b) => parseInt(String(b.rarity?.color || '#f5a623').replace('#', ''), 16) || 0xf5a623;
const byName = (list, name) => list?.find((x) => x.name.toLowerCase() === String(name || '').toLowerCase());
const date = (d) => new Date(d).toISOString().slice(0, 10);
/** Text in the user's language, falling back to the other one. */
const text = (i, v) => (v ? (i.lang === 'ar' ? v.ar || v.en : v.en || v.ar) : null);
const unavailable = (i) => failure(L(i, 'Brawler data is unavailable right now. Try again later.', 'بيانات الأبطال غير متاحة حالياً. حاول لاحقاً.'));

const TABS = [['build', '🛠️', 'Build', 'التجهيز'], ['maps', '🗺️', 'Maps & modes', 'الخرائط والأطوار']];
const tabRow = (i, active, id, owner) => new ActionRowBuilder().addComponents(...TABS.map(([key, emoji, en, ar]) =>
  new ButtonBuilder().setCustomId(`build:${key}:${id}:${owner}`).setEmoji(emoji).setLabel(L(i, en, ar))
    .setStyle(key === active ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(key === active)));

const stamp = (i, e, b) => e.setFooter({ text: `${L(i, 'Updated', 'آخر تحديث')} ${date(b.updatedAt)} • ${b.source}${b.stale ? L(i, ' • ⚠️ may be outdated', ' • ⚠️ قد يكون قديماً') : ''}`.slice(0, 2000) });
const why = (i, w) => { const t = text(i, w); return t ? `\n\n**${L(i, 'Why', 'السبب')}:** ${i.lang === 'ar' ? RLM : ''}${trim(t, 500)}` : ''; };

const NO_DATA = (i) => L(i, '⚠️ No reliable competitive statistics are available for this brawler yet, so no build is recommended.',
  '⚠️ لا توجد إحصائيات تنافسية موثوقة لهذا البطل حتى الآن، لذلك لا يوجد تجهيز موصى به.');

function header(i, br, build) {
  const lines = [`${L(i, 'Rarity', 'الندرة')}: **${br.rarity?.name ?? '-'}**  •  ${L(i, 'Class', 'الفئة')}: **${br.class?.name ?? '-'}**`];
  if (build?.modes?.length) lines.push(`🎮 **${L(i, 'Best modes', 'أفضل الأطوار')}**: ${build.modes.join(' • ')}`);
  const missing = build ? [!build.gadget && L(i, 'Gadget', 'الأداة'), !build.starPower && L(i, 'Star Power', 'قوة النجم'),
    !build.gears[0] && L(i, 'Gear 1', 'أداة مساعدة 1'), !build.gears[1] && L(i, 'Gear 2', 'أداة مساعدة 2')].filter(Boolean) : [];
  if (missing.length) lines.push(`⚠️ ${L(i, 'Not set yet', 'غير محدد بعد')}: ${missing.join('، ')}`);
  return brand(br.name, lines.join('\n')).setColor(color(br)).setImage(br.imageUrl2 || br.imageUrl)
    .setAuthor({ name: L(i, 'Best build', 'أفضل تجهيز'), iconURL: br.imageUrl3 || undefined, url: br.link });
}

const itemEmbed = (i, br, label, it, official) => {
  const e = brand(`${label}: ${it.name}`, `${official ? trim(clean(official.description), 400) : ''}${why(i, it.why)}`.trim() || null).setColor(color(br));
  const icon = official?.imageUrl || it.icon;
  return icon ? e.setThumbnail(icon) : e;
};

function buildEmbeds(i, br, build) {
  if (!build) return [header(i, br, null).addFields({ name: '\u200B', value: NO_DATA(i) })];
  const out = [stamp(i, header(i, br, build), build)];
  if (build.gadget) out.push(itemEmbed(i, br, `🔧 ${L(i, 'Gadget', 'الأداة')}`, build.gadget, byName(br.gadgets, build.gadget.name)));
  if (build.starPower) out.push(itemEmbed(i, br, `⭐ ${L(i, 'Star Power', 'قوة النجم')}`, build.starPower, byName(br.starPowers, build.starPower.name)));
  build.gears.forEach((g, n) => g && out.push(itemEmbed(i, br, `⚙️ ${L(i, 'Gear', 'أداة مساعدة')} ${n + 1}`, g, null)));
  if (build.hypercharge) out.push(itemEmbed(i, br, `⚡ ${L(i, 'Hypercharge', 'الشحن الفائق')}`, build.hypercharge, null));
  const combo = [build.gadget?.name, build.starPower?.name, ...build.gears.map((g) => g?.name)].filter(Boolean);
  const note = text(i, build.note);
  if (combo.length > 1 || note) out.push(stamp(i, brand(null, [combo.length > 1 && `✅ **${L(i, 'Combination', 'التجهيز الموصى به')}**: ${combo.join(' + ')}`, note && `💪 ${trim(note, 700)}`].filter(Boolean).join('\n\n')).setColor(color(br)), build));
  return out.slice(0, 10);
}

function mapsEmbeds(i, br, build) {
  const e = brand(`🗺️ ${L(i, 'Best maps', 'أفضل الخرائط')} — ${br.name}`, null).setColor(color(br)).setThumbnail(br.imageUrl2 || br.imageUrl);
  if (!build?.maps?.length) return [e.setDescription(L(i, '⚠️ No reliable map statistics are available for this brawler yet.', '⚠️ لا توجد إحصائيات موثوقة للخرائط لهذا البطل حتى الآن.'))];
  const medals = ['🥇', '🥈', '🥉'];
  e.setDescription(`🎮 **${L(i, 'Best modes', 'أفضل الأطوار')}**: ${build.modes.join(' • ')}\n\n` + build.maps.slice(0, 10).map((m, n) => {
    const w = text(i, m.why);
    return `${medals[n] || `**${n + 1}.**`} **${m.name}** — ${m.mode}${w ? `\n${i.lang === 'ar' ? RLM : ''}${trim(w, 200)}` : ''}`;
  }).join('\n\n'));
  return [stamp(i, e, build)];
}

const VIEWS = { build: buildEmbeds, maps: mapsEmbeds };

async function render(i, brawlerId, tab, owner) {
  const { brawler } = await findBrawler(brawlerId);
  if (!brawler) return { embeds: [unavailable(i)], components: [] };
  return { embeds: VIEWS[tab](i, brawler, await getBuild(brawler.id)), components: [tabRow(i, tab, brawler.id, owner)] };
}

/** Tab buttons. Only the member who ran /build can switch tabs. */
export async function handleBuildTab(i) {
  const [, tab, id, owner] = i.customId.split(':');
  if (owner !== i.user.id) return i.reply({ embeds: [failure(L(i, 'Run /build yourself to browse builds.', 'استخدم الأمر /build بنفسك لتصفح التجهيزات.'))], ephemeral: true });
  if (!VIEWS[tab]) return;
  return i.update(await render(i, Number(id), tab, owner));
}

const autoBrawler = async (i) => i.respond((await searchBrawlers(i.options.getFocused())).map((b) => ({ name: b.name, value: String(b.id) })));

const build = {
  data: cmd('build', 'Best competitive build for a brawler', ['تجهيز', 'أفضل تجهيز تنافسي لبطل'])
    .addStringOption((o) => o.setName('brawler').setDescription('Brawler / البطل').setRequired(true).setAutocomplete(true)),
  autocomplete: autoBrawler,
  async execute(i) {
    await i.deferReply();
    const r = await findBrawler(i.options.getString('brawler'));
    if (r.error === 'notfound') return i.editReply({ embeds: [failure(L(i, 'I could not find that brawler. Pick one from the suggestions.', 'لم أجد هذا البطل. اختر من الاقتراحات.'))] });
    if (r.error) return i.editReply({ embeds: [unavailable(i)] });
    return i.editReply(await render(i, r.brawler.id, 'build', i.user.id));
  },
};

// ---- Admin: maintain the recommendations (manual provider) ----
const brawlerOpt = (o) => o.setName('brawler').setDescription('Brawler').setRequired(true).setAutocomplete(true);
const str = (name, desc, max = 200, req = false) => (o) => o.setName(name).setDescription(desc).setMaxLength(max).setRequired(req);
const GEAR_COLS = { 1: 'gear1', 2: 'gear2' };
const httpsUrl = (u) => /^https:\/\/\S+$/i.test(u || '');

async function upsert(id, cols) {
  await q('INSERT INTO build_meta (brawler_id, source) VALUES ($1, $2) ON CONFLICT (brawler_id) DO NOTHING', [id, 'TWIX staff']);
  const keys = Object.keys(cols);
  if (keys.length) await q(`UPDATE build_meta SET ${keys.map((k, n) => `${k}=$${n + 2}`).join(', ')}, updated_at=now() WHERE brawler_id=$1`, [id, ...keys.map((k) => cols[k])]);
  else await q('UPDATE build_meta SET updated_at=now() WHERE brawler_id=$1', [id]);
}

const buildmeta = {
  access: 'admin',
  data: cmd('buildmeta', 'Manage the recommendations shown by /build', ['ادارة_التجهيز', 'إدارة توصيات التجهيز'])
    .addSubcommand((s) => s.setName('set').setDescription('Set gadget, star power, notes and source for a brawler')
      .addStringOption(brawlerOpt)
      .addStringOption((o) => o.setName('gadget').setDescription('Best gadget').setAutocomplete(true))
      .addStringOption(str('gadget_why_en', 'Why this gadget (English)')).addStringOption(str('gadget_why_ar', 'Why this gadget (Arabic)'))
      .addStringOption((o) => o.setName('starpower').setDescription('Best star power').setAutocomplete(true))
      .addStringOption(str('starpower_why_en', 'Why this star power (English)')).addStringOption(str('starpower_why_ar', 'Why this star power (Arabic)'))
      .addStringOption(str('note_en', 'Strengths of this build (English)', 700)).addStringOption(str('note_ar', 'Strengths of this build (Arabic)', 700))
      .addStringOption(str('source', 'Where the stats come from, e.g. "Brawl Time Ninja, patch 62"', 100)))
    .addSubcommand((s) => s.setName('gear').setDescription('Set gear 1 or 2 for a brawler')
      .addStringOption(brawlerOpt)
      .addIntegerOption((o) => o.setName('slot').setDescription('Gear slot').setRequired(true).addChoices({ name: 'Gear 1', value: 1 }, { name: 'Gear 2', value: 2 }))
      .addStringOption(str('name', 'Official gear name', 50, true))
      .addStringOption(str('why_en', 'Why this gear (English)')).addStringOption(str('why_ar', 'Why this gear (Arabic)'))
      .addStringOption(str('icon', 'https:// link to the gear icon', 300)))
    .addSubcommand((s) => s.setName('hypercharge').setDescription('Set the hypercharge for a brawler, or leave the name empty to remove it')
      .addStringOption(brawlerOpt)
      .addStringOption(str('name', 'Hypercharge name', 50))
      .addStringOption(str('why_en', 'Why (English)')).addStringOption(str('why_ar', 'Why (Arabic)'))
      .addStringOption(str('icon', 'https:// link to the icon', 300)))
    .addSubcommand((s) => s.setName('map').setDescription('Add or update a recommended map for a brawler')
      .addStringOption(brawlerOpt)
      .addStringOption((o) => o.setName('map').setDescription('Map').setRequired(true).setAutocomplete(true))
      .addIntegerOption((o) => o.setName('rank').setDescription('1 = strongest').setRequired(true).setMinValue(1).setMaxValue(10))
      .addStringOption(str('reason_en', 'Why it works (English)')).addStringOption(str('reason_ar', 'Why it works (Arabic)')))
    .addSubcommand((s) => s.setName('removemap').setDescription('Remove a recommended map').addStringOption(brawlerOpt)
      .addStringOption((o) => o.setName('map').setDescription('Map').setRequired(true).setAutocomplete(true)))
    .addSubcommand((s) => s.setName('show').setDescription('Show what is saved for a brawler').addStringOption(brawlerOpt))
    .addSubcommand((s) => s.setName('clear').setDescription('Remove the whole recommendation for a brawler').addStringOption(brawlerOpt)),
  async autocomplete(i) {
    const f = i.options.getFocused(true);
    if (f.name === 'brawler') return autoBrawler(i);
    if (f.name === 'map') return i.respond((await searchMaps(f.value)).map((m) => ({ name: `${m.name} — ${m.mode}`.slice(0, 100), value: m.name })));
    const { brawler } = await findBrawler(i.options.getString('brawler'));
    const pool = (f.name === 'gadget' ? brawler?.gadgets : brawler?.starPowers) || [];
    return i.respond(pool.filter((x) => x.name.toLowerCase().includes(f.value.toLowerCase())).slice(0, 25).map((x) => ({ name: x.name, value: x.name })));
  },
  async execute(i) {
    const sub = i.options.getSubcommand();
    const { brawler: b } = await findBrawler(i.options.getString('brawler'));
    const fail = (t) => i.reply({ embeds: [failure(t)], ephemeral: true });
    const ok = (extra = '') => i.reply({ embeds: [success(`${b.name}${extra}: ${i.tr('settingsSaved')}`)], ephemeral: true });
    const opt = (n) => i.options.get(n)?.value;
    if (!b) return fail('Unknown brawler / بطل غير معروف');
    const { rows: [cur] } = await q('SELECT * FROM build_meta WHERE brawler_id=$1', [b.id]);

    if (sub === 'clear') { await q('DELETE FROM build_meta WHERE brawler_id=$1', [b.id]); await q('DELETE FROM build_maps WHERE brawler_id=$1', [b.id]); return ok(); }

    if (sub === 'show') {
      const build = await getBuild(b.id);
      if (!build) return i.reply({ embeds: [info(b.name, 'Nothing saved yet.')], ephemeral: true });
      const g = (x) => (x ? `${x.name}${x.why.en || x.why.ar ? ' ✔ why' : ' (no explanation)'}` : '—');
      return i.reply({ embeds: [info(b.name, [
        `Gadget: ${g(build.gadget)}`, `Star Power: ${g(build.starPower)}`, `Gear 1: ${g(build.gears[0])}`, `Gear 2: ${g(build.gears[1])}`,
        `Hypercharge: ${g(build.hypercharge)}`, `Maps: ${build.maps.map((m) => `${m.name} (${m.mode})`).join(', ') || '—'}`,
        `Source: ${build.source} • updated ${date(build.updatedAt)}${build.stale ? ' • stale' : ''}`].join('\n'))], ephemeral: true });
    }

    if (sub === 'set') {
      const cols = {};
      for (const [key, nameCol, whyEn, whyAr, pool, label] of [['gadget', 'gadget', 'gadget_why_en', 'gadget_why_ar', b.gadgets, 'gadget'], ['starpower', 'star_power', 'sp_why_en', 'sp_why_ar', b.starPowers, 'star power']]) {
        const v = opt(key);
        if (v) {
          const hit = byName(pool, v);
          if (!hit) return fail(`${b.name} has no ${label} "${v}"`);
          cols[nameCol] = hit.name;
          if (hit.name !== cur?.[nameCol]) { cols[whyEn] = null; cols[whyAr] = null; } // new pick: old explanation no longer applies
        }
        const wk = key === 'gadget' ? 'gadget_why' : 'starpower_why';
        if (opt(`${wk}_en`)) cols[whyEn] = opt(`${wk}_en`);
        if (opt(`${wk}_ar`)) cols[whyAr] = opt(`${wk}_ar`);
      }
      for (const k of ['note_en', 'note_ar', 'source']) if (opt(k)) cols[k] = opt(k);
      await upsert(b.id, cols);
      return ok();
    }

    if (sub === 'gear' || sub === 'hypercharge') {
      const col = sub === 'gear' ? GEAR_COLS[opt('slot')] : 'hyper';
      const icon = opt('icon');
      if (icon && !httpsUrl(icon)) return fail('icon must be an https:// link');
      if (sub === 'hypercharge' && !opt('name')) { await upsert(b.id, { hyper: null }); return ok(' hypercharge'); }
      const old = cur?.[col] || {};
      const name = opt('name');
      const same = old.name?.toLowerCase() === name.toLowerCase();
      const next = { name, icon: icon || (same ? old.icon : null), why_en: opt('why_en') || (same ? old.why_en : null), why_ar: opt('why_ar') || (same ? old.why_ar : null) };
      await upsert(b.id, { [col]: JSON.stringify(next) });
      return ok(sub === 'gear' ? ` gear ${opt('slot')}` : ' hypercharge');
    }

    if (sub === 'removemap') { await q('DELETE FROM build_maps WHERE brawler_id=$1 AND lower(map_name)=lower($2)', [b.id, opt('map')]); await upsert(b.id, {}); return ok(); }

    const m = byName(await getMaps(), opt('map'));
    if (!m) return fail('Unknown map / خريطة غير معروفة');
    await q(`INSERT INTO build_maps (brawler_id,map_name,mode,rank,reason_en,reason_ar) VALUES ($1,$2,$3,$4,$5,$6)
      ON CONFLICT (brawler_id,map_name) DO UPDATE SET mode=EXCLUDED.mode, rank=EXCLUDED.rank, reason_en=EXCLUDED.reason_en, reason_ar=EXCLUDED.reason_ar`,
    [b.id, m.name, m.mode, opt('rank'), opt('reason_en') ?? null, opt('reason_ar') ?? null]);
    await upsert(b.id, {});
    return ok(` ${m.name}`);
  },
};

export default [build, buildmeta];
