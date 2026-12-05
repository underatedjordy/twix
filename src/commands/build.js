import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { cmd } from '../lib/command.js';
import { brand, failure, success } from '../lib/embeds.js';
import { q } from '../lib/db.js';
import { findBrawler, searchBrawlers, searchMaps, getMeta, getMaps } from '../services/builds.js';

const L = (i, en, ar) => (i.lang === 'ar' ? ar : en);
const RLM = '\u200F';
const trim = (s, n = 1000) => { const t = String(s ?? ''); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const clean = (html) => String(html ?? '').replace(/<[^>]+>/g, '');
const RARITY_COLOR = (b) => parseInt(String(b.rarity?.color || '#f5a623').replace('#', ''), 16) || 0xf5a623;
const byName = (list, name) => list?.find((x) => x.name.toLowerCase() === String(name || '').toLowerCase());
const date = (d) => new Date(d).toISOString().slice(0, 10);

const TABS = [['build', '🛠️', 'Build', 'التجهيز'], ['maps', '🗺️', 'Maps', 'الخرائط'], ['options', '🔁', 'Alternatives', 'البدائل']];

function tabRow(i, active, id, owner) {
  return new ActionRowBuilder().addComponents(...TABS.map(([key, emoji, en, ar]) =>
    new ButtonBuilder().setCustomId(`build:${key}:${id}:${owner}`).setEmoji(emoji).setLabel(L(i, en, ar))
      .setStyle(key === active ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(key === active)));
}

const head = (i, b) => brand(null, null).setColor(RARITY_COLOR(b)).setAuthor({ name: b.name, iconURL: b.imageUrl3 || undefined, url: b.link })
  .setThumbnail(b.imageUrl2 || b.imageUrl);

const noStats = (i) => L(i, '⚠️ No reliable competitive statistics are available for this brawler yet, so no build is recommended. The official gadgets and star powers are listed under Alternatives.',
  '⚠️ لا توجد إحصائيات تنافسية موثوقة لهذا البطل حتى الآن، لذلك لا يوجد تجهيز موصى به. الأدوات وقوى النجم الرسمية موجودة في تبويب البدائل.');

function footer(i, e, meta) {
  if (!meta) return e;
  const old = meta.stale ? L(i, ' • ⚠️ may be outdated after balance changes', ' • ⚠️ قد يكون قديماً بعد تغييرات التوازن') : '';
  return e.setFooter({ text: `${L(i, 'Updated', 'آخر تحديث')} ${date(meta.updated_at)} • ${meta.source}${old}`.slice(0, 2000) });
}

function buildEmbeds(i, b, meta) {
  const info = brand(`${b.name}`, [
    `${L(i, 'Rarity', 'الندرة')}: **${b.rarity?.name ?? '-'}**  •  ${L(i, 'Class', 'الفئة')}: **${b.class?.name ?? '-'}**`,
    '', trim(clean(b.description), 400),
  ].join('\n')).setColor(RARITY_COLOR(b)).setImage(b.imageUrl2 || b.imageUrl).setAuthor({ name: L(i, 'Best build', 'أفضل تجهيز'), iconURL: b.imageUrl3 || undefined });
  if (!meta || (!meta.gadget && !meta.star_power)) return [info.addFields({ name: '\u200B', value: noStats(i) })];
  const out = [info];
  const g = byName(b.gadgets, meta.gadget);
  const sp = byName(b.starPowers, meta.star_power);
  if (g) out.push(brand(`🔧 ${L(i, 'Gadget', 'الأداة')}: ${g.name}`, trim(clean(g.description))).setColor(RARITY_COLOR(b)).setThumbnail(g.imageUrl));
  if (sp) out.push(brand(`⭐ ${L(i, 'Star Power', 'قوة النجم')}: ${sp.name}`, trim(clean(sp.description))).setColor(RARITY_COLOR(b)).setThumbnail(sp.imageUrl));
  const extra = [];
  if (meta.gears?.length) extra.push(`⚙️ **${L(i, 'Gears', 'الأدوات المساعدة')}**: ${meta.gears.join(' • ')}`);
  if (meta.hypercharge) extra.push(`⚡ **${L(i, 'Hypercharge', 'الشحن الفائق')}**: ${meta.hypercharge}`);
  extra.push(`✅ **${L(i, 'Combination', 'التجهيز الموصى به')}**: ${[g?.name, sp?.name, ...(meta.gears || [])].filter(Boolean).join(' + ')}`);
  const note = i.lang === 'ar' ? (meta.note_ar || meta.note_en) : (meta.note_en || meta.note_ar);
  if (note) extra.push('', `💪 **${L(i, 'Strengths', 'نقاط القوة')}**`, trim(note, 800));
  out.push(footer(i, brand(null, extra.join('\n')).setColor(RARITY_COLOR(b)), meta));
  return out;
}

function mapsEmbeds(i, b, meta) {
  const e = head(i, b).setTitle(`🗺️ ${L(i, 'Best maps', 'أفضل الخرائط')} — ${b.name}`);
  if (!meta?.maps?.length) return [e.setDescription(L(i, '⚠️ No reliable map statistics are available for this brawler yet.', '⚠️ لا توجد إحصائيات موثوقة للخرائط لهذا البطل حتى الآن.'))];
  const medals = ['🥇', '🥈', '🥉'];
  e.setDescription(meta.maps.slice(0, 10).map((m, n) => {
    const why = i.lang === 'ar' ? (m.reason_ar || m.reason_en) : (m.reason_en || m.reason_ar);
    return `${medals[n] || `**${n + 1}.**`} **${m.map_name}** — ${m.mode}${why ? `\n${i.lang === 'ar' ? RLM : ''}${trim(why, 200)}` : ''}`;
  }).join('\n\n'));
  return [footer(i, e, meta)];
}

function optionsEmbeds(i, b, meta) {
  const mark = (name, rec) => (rec && rec.toLowerCase() === name.toLowerCase() ? ' ✅' : '');
  const e = head(i, b).setTitle(`🔁 ${L(i, 'All options', 'جميع الخيارات')} — ${b.name}`).addFields(
    { name: `🔧 ${L(i, 'Gadgets', 'الأدوات')}`, value: trim((b.gadgets || []).map((g) => `**${g.name}**${mark(g.name, meta?.gadget)} — ${trim(clean(g.description), 140)}`).join('\n') || '-') },
    { name: `⭐ ${L(i, 'Star Powers', 'قوى النجم')}`, value: trim((b.starPowers || []).map((s) => `**${s.name}**${mark(s.name, meta?.star_power)} — ${trim(clean(s.description), 140)}`).join('\n') || '-') });
  e.setFooter({ text: L(i, 'Descriptions come from the official game data (English). ✅ = recommended', 'الأوصاف من بيانات اللعبة الرسمية (بالإنجليزية). ✅ = موصى به' ) });
  return [e];
}

const VIEWS = { build: buildEmbeds, maps: mapsEmbeds, options: optionsEmbeds };

async function render(i, brawlerId, tab, owner) {
  const { brawler } = await findBrawler(brawlerId);
  if (!brawler) return { embeds: [failure(L(i, 'Brawler data is unavailable right now. Try again later.', 'بيانات الأبطال غير متاحة حالياً. حاول لاحقاً.'))], components: [] };
  const meta = await getMeta(brawler.id).catch(() => null);
  return { embeds: VIEWS[tab](i, brawler, meta), components: [tabRow(i, tab, brawler.id, owner)] };
}

/** Tab buttons. Only the member who ran /build can switch tabs. */
export async function handleBuildTab(i) {
  const [, tab, id, owner] = i.customId.split(':');
  if (owner !== i.user.id) return i.reply({ embeds: [failure(L(i, 'Run /build yourself to browse builds.', 'استخدم الأمر /build بنفسك لتصفح التجهيزات.'))], ephemeral: true });
  if (!VIEWS[tab]) return;
  return i.update(await render(i, Number(id), tab, owner));
}

const autoBrawler = async (i) => {
  const list = await searchBrawlers(i.options.getFocused());
  return i.respond(list.map((b) => ({ name: b.name, value: String(b.id) })));
};

const build = {
  data: cmd('build', 'Best competitive build for a brawler', ['تجهيز', 'أفضل تجهيز تنافسي لبطل'])
    .addStringOption((o) => o.setName('brawler').setDescription('Brawler / البطل').setRequired(true).setAutocomplete(true)),
  autocomplete: autoBrawler,
  async execute(i) {
    await i.deferReply();
    const r = await findBrawler(i.options.getString('brawler'));
    if (r.error === 'notfound') return i.editReply({ embeds: [failure(L(i, 'I could not find that brawler. Pick one from the suggestions.', 'لم أجد هذا البطل. اختر من الاقتراحات.'))] });
    if (r.error) return i.editReply({ embeds: [failure(L(i, 'Brawler data is unavailable right now. Try again later.', 'بيانات الأبطال غير متاحة حالياً. حاول لاحقاً.'))] });
    return i.editReply(await render(i, r.brawler.id, 'build', i.user.id));
  },
};

// ---- Admin: maintain the competitive recommendations ----
const brawlerOpt = (o) => o.setName('brawler').setDescription('Brawler').setRequired(true).setAutocomplete(true);
const buildmeta = {
  access: 'admin',
  data: cmd('buildmeta', 'Manage the recommendations shown by /build', ['ادارة_التجهيز', 'إدارة توصيات التجهيز'])
    .addSubcommand((s) => s.setName('set').setDescription('Set the recommended build for a brawler')
      .addStringOption(brawlerOpt)
      .addStringOption((o) => o.setName('source').setDescription('Where the stats come from, e.g. "Brawl Time Ninja, patch 62"').setRequired(true).setMaxLength(100))
      .addStringOption((o) => o.setName('gadget').setDescription('Best gadget').setAutocomplete(true))
      .addStringOption((o) => o.setName('starpower').setDescription('Best star power').setAutocomplete(true))
      .addStringOption((o) => o.setName('gears').setDescription('Gear names, comma separated (max 2)').setMaxLength(100))
      .addStringOption((o) => o.setName('hypercharge').setDescription('Hypercharge recommendation').setMaxLength(200))
      .addStringOption((o) => o.setName('note_en').setDescription('Strengths of this build (English)').setMaxLength(800))
      .addStringOption((o) => o.setName('note_ar').setDescription('Strengths of this build (Arabic)').setMaxLength(800)))
    .addSubcommand((s) => s.setName('map').setDescription('Add or update a recommended map for a brawler')
      .addStringOption(brawlerOpt)
      .addStringOption((o) => o.setName('map').setDescription('Map').setRequired(true).setAutocomplete(true))
      .addIntegerOption((o) => o.setName('rank').setDescription('1 = strongest').setRequired(true).setMinValue(1).setMaxValue(10))
      .addStringOption((o) => o.setName('reason_en').setDescription('Why it works (English)').setMaxLength(200))
      .addStringOption((o) => o.setName('reason_ar').setDescription('Why it works (Arabic)').setMaxLength(200)))
    .addSubcommand((s) => s.setName('clear').setDescription('Remove the recommendation for a brawler').addStringOption(brawlerOpt)),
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
    if (!b) return fail('Unknown brawler / بطل غير معروف');
    if (sub === 'clear') {
      await q('DELETE FROM build_meta WHERE brawler_id=$1', [b.id]); await q('DELETE FROM build_maps WHERE brawler_id=$1', [b.id]);
      return i.reply({ embeds: [success(`${b.name}: ${i.tr('settingsSaved')}`)], ephemeral: true });
    }
    if (sub === 'set') {
      const g = i.options.getString('gadget'); const sp = i.options.getString('starpower');
      const gadget = g ? byName(b.gadgets, g) : null; const power = sp ? byName(b.starPowers, sp) : null;
      if (g && !gadget) return fail(`${b.name} has no gadget "${g}"`);
      if (sp && !power) return fail(`${b.name} has no star power "${sp}"`);
      const gears = (i.options.getString('gears') || '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 2);
      await q(`INSERT INTO build_meta (brawler_id,gadget,star_power,gears,hypercharge,note_en,note_ar,source,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,now())
        ON CONFLICT (brawler_id) DO UPDATE SET gadget=EXCLUDED.gadget, star_power=EXCLUDED.star_power, gears=EXCLUDED.gears, hypercharge=EXCLUDED.hypercharge,
        note_en=EXCLUDED.note_en, note_ar=EXCLUDED.note_ar, source=EXCLUDED.source, updated_at=now()`,
      [b.id, gadget?.name ?? null, power?.name ?? null, gears, i.options.getString('hypercharge'), i.options.getString('note_en'), i.options.getString('note_ar'), i.options.getString('source')]);
      return i.reply({ embeds: [success(`${b.name}: ${i.tr('settingsSaved')}`)], ephemeral: true });
    }
    const maps = await getMaps();
    const m = byName(maps, i.options.getString('map'));
    if (!m) return fail('Unknown map / خريطة غير معروفة');
    const { rows } = await q('SELECT 1 FROM build_meta WHERE brawler_id=$1', [b.id]);
    if (!rows.length) return fail('Run /buildmeta set for this brawler first.');
    await q(`INSERT INTO build_maps (brawler_id,map_name,mode,rank,reason_en,reason_ar) VALUES ($1,$2,$3,$4,$5,$6)
      ON CONFLICT (brawler_id,map_name) DO UPDATE SET mode=EXCLUDED.mode, rank=EXCLUDED.rank, reason_en=EXCLUDED.reason_en, reason_ar=EXCLUDED.reason_ar`,
    [b.id, m.name, m.mode, i.options.getInteger('rank'), i.options.getString('reason_en'), i.options.getString('reason_ar')]);
    await q('UPDATE build_meta SET updated_at=now() WHERE brawler_id=$1', [b.id]);
    return i.reply({ embeds: [success(`${b.name}: ${m.name} — ${i.tr('settingsSaved')}`)], ephemeral: true });
  },
};

export default [build, buildmeta];
