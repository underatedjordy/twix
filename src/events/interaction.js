import { Events } from 'discord.js';
import { getSettings } from '../lib/settings.js';
import { resolveLang, t } from '../lib/i18n.js';
import { failure, logEmbed } from '../lib/embeds.js';
import { isStaff } from '../lib/util.js';
import { sendLog } from '../services/logger.js';
import { handleEnter } from '../services/giveaways.js';
import { openTicket, closeTicket } from '../services/tickets.js';
import { handleSuggestionVote } from '../commands/community.js';
import { setMemberRank } from '../services/ranks.js';
import { rankName } from '../lib/ranks.js';
import { commands, ARABIC_NAMES } from '../commands/index.js';
import { PermissionFlagsBits as P } from 'discord.js';

async function decorate(i) {
  const s = i.guildId ? await getSettings(i.guildId) : null;
  const viaArabic = i.isChatInputCommand?.() && ARABIC_NAMES.has(i.commandName);
  i.lang = resolveLang(s, viaArabic && (s?.lang ?? 'auto') === 'auto' ? 'ar' : i.locale);
  i.tr = (k, v) => t(i.lang, k, v);
}

async function safeReply(i, text) {
  const payload = { embeds: [failure(text)], ephemeral: true };
  try {
    if (i.deferred || i.replied) await i.followUp(payload);
    else await i.reply(payload);
  } catch { /* interaction expired */ }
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
      if (i.isAutocomplete()) {
        const c = commands.get(i.commandName);
        return c?.autocomplete?.(i);
      }
      if (i.isChatInputCommand()) {
        const c = commands.get(i.commandName);
        if (!c) return;
        const sub = i.options.getSubcommand(false);
        i.isStaffUser = await isStaff(i.member);
        if ((c.staff || c.staffSubs?.includes(sub)) && !i.isStaffUser) {
          return i.reply({ embeds: [failure(i.tr('noPerm'))], ephemeral: true });
        }
        sendLog(i.guild, 'general', logEmbed('⌨️ Command used', `${i.user} used \`/${i.commandName}${sub ? ` ${sub}` : ''}\` in ${i.channel}`));
        return await c.execute(i);
      }
      if (i.isButton() || i.isStringSelectMenu()) {
        i.isStaffUser = false;
        return await handleComponent(i);
      }
    } catch (e) {
      console.error(`[interaction] ${i.commandName || i.customId}:`, e);
      if (i.isRepliable()) await safeReply(i, i.tr ? i.tr('error') : 'Error / خطأ');
    }
  });
}
