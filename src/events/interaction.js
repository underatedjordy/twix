import { Events } from 'discord.js';
import { getSettings } from '../lib/settings.js';
import { t } from '../lib/i18n.js';
import { getUserLang, setUserLang, languagePrompt } from '../lib/userlang.js';
import { failure, success, logEmbed } from '../lib/embeds.js';
import { hasAccess } from '../lib/access.js';
import { checkZone, zoneOfCommand, zoneOfComponent } from '../lib/channels.js';
import { sendLog } from '../services/logger.js';
import { handleEnter } from '../services/giveaways.js';
import { openTicket, closeTicket } from '../services/tickets.js';
import { handleSuggestionVote } from '../commands/community.js';
import { setMemberRank } from '../services/ranks.js';
import { rankName } from '../lib/ranks.js';
import { handleBuildTab } from '../commands/build.js';
import { commands } from '../commands/index.js';
import { PermissionFlagsBits as P } from 'discord.js';

/** Every user has their own saved language; null until they pick one. */
async function decorate(i) {
  const saved = await getUserLang(i.user.id);
  i.hasLang = !!saved;
  i.lang = saved || 'en';
  i.tr = (k, v) => t(i.lang, k, v);
}

async function handleLanguage(i) {
  const lang = i.customId.split(':')[2];
  await setUserLang(i.user.id, lang);
  i.lang = lang;
  i.tr = (k, v) => t(lang, k, v);
  return i.update({ embeds: [success(i.tr('langSet'))], components: [] });
}

/** Required access tier for a slash command (and subcommand), or null for public commands. */
const tierOf = (c, sub) => c.accessSubs?.[sub] ?? c.access ?? null;

async function safeReply(i, text) {
  const payload = { embeds: [failure(text)], ephemeral: true };
  try {
    if (i.deferred || i.replied) await i.followUp(payload);
    else await i.reply(payload);
  } catch { /* interaction expired */ }
}

/** Backend channel gate. Returns true when the interaction was refused (and answered). */
async function blockedByChannel(i, zone) {
  const r = await checkZone(i, zone);
  if (r.ok) return false;
  const text = i.tr('wrongChannel', { channels: r.channels.slice(0, 5).map((id) => `<#${id}>`).join(' ') });
  if (i.isAutocomplete()) await i.respond([]);
  else await i.reply({ embeds: [failure(text)], ephemeral: true });
  return true;
}

async function handleSelect(i) {
  const g = i.guild;
  const s = await getSettings(g.id);
  if (i.customId === 'self:gender') {
    if (!s.roles.male || !s.roles.female) return i.reply({ content: i.tr('rolesNotSetup'), ephemeral: true });
    const pick = i.values[0];
    const add = s.roles[pick];
    const drop = s.roles[pick === 'male' ? 'female' : 'male'];
    if (!g.members.me.permissions.has(P.ManageRoles)) return i.reply({ content: i.tr('botNoPerm'), ephemeral: true });
    await i.deferReply({ ephemeral: true });
    if (i.member.roles.cache.has(drop)) await i.member.roles.remove(drop);
    if (!i.member.roles.cache.has(add)) await i.member.roles.add(add);
    return i.editReply({ content: i.tr('genderSet', { role: `<@&${add}>` }) });
  }
  if (i.customId === 'self:rank') {
    await i.deferReply({ ephemeral: true });
    await setMemberRank(i.member, i.values[0]);
    return i.editReply({ content: i.tr('rankSet', { rank: rankName(i.values[0], i.lang) }) });
  }
}

async function handleComponent(i) {
  const id = i.customId;
  if (id.startsWith('gw:enter:')) return handleEnter(i, Number(id.split(':')[2]));
  if (id.startsWith('sug:')) { const [, v, n] = id.split(':'); return handleSuggestionVote(i, Number(v), Number(n)); }
  if (id.startsWith('build:')) return handleBuildTab(i);
  if (id === 'ticket:open') return openTicket(i);
  if (id === 'ticket:close') return closeTicket(i);
  if (i.isStringSelectMenu()) return handleSelect(i);
}

export function register(client) {
  client.on(Events.InteractionCreate, async (i) => {
    try {
      if (!i.guild) {
        if (i.isRepliable()) await i.reply({ content: t('both', 'guildOnly'), ephemeral: true });
        return;
      }
      await decorate(i);
      if (i.isButton() && i.customId.startsWith('lang:set:')) return await handleLanguage(i);
      if (!i.hasLang) { // first interaction: ask for a language before anything else runs
        if (i.isAutocomplete()) return i.respond([]);
        return await i.reply(languagePrompt());
      }
      if (i.isAutocomplete()) {
        const c = commands.get(i.commandName);
        if (!c) return;
        if (await blockedByChannel(i, zoneOfCommand(c, i.options.getSubcommand(false)))) return;
        return c.autocomplete?.(i);
      }
      if (i.isChatInputCommand()) {
        const c = commands.get(i.commandName);
        if (!c) return;
        const sub = i.options.getSubcommand(false);
        const tier = tierOf(c, sub);
        if (tier && !(await hasAccess(i.member, tier))) {
          return i.reply({ embeds: [failure(i.tr('noPerm'))], ephemeral: true });
        }
        if (await blockedByChannel(i, zoneOfCommand(c, sub))) return;
        sendLog(i.guild, 'general', logEmbed('⌨️ Command used', `${i.user} used \`/${i.commandName}${sub ? ` ${sub}` : ''}\` in ${i.channel}`));
        return await c.execute(i);
      }
      if (i.isButton() || i.isStringSelectMenu()) {
        if (await blockedByChannel(i, zoneOfComponent(i.customId))) return;
        return await handleComponent(i);
      }
    } catch (e) {
      console.error(`[interaction] ${i.commandName || i.customId}:`, e);
      if (i.isRepliable()) await safeReply(i, i.tr ? i.tr('error') : 'Error / خطأ');
    }
  });
}
