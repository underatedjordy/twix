import { getSettings } from './settings.js';

/**
 * Role-based access control. Access is decided from Discord roles on every command and component use.
 *   admin   -> guild owner, Owner role, Twix role   (configuration, giveaways, roles, ranks)
 *   mod     -> Chat Staff (+ admin)                 (moderation)
 *   support -> Support (+ admin)                    (tickets, FAQ, member assistance)
 * Roles are matched by the IDs set with /settings role, falling back to the role names below.
 * Subscriber and everyone else have no administrative access. Discord permissions such as
 * Administrator deliberately grant nothing here.
 */
export const ROLE_KEYS = {
  owner: { name: 'owner', label: 'Owner' },
  twix: { name: 'twix', label: 'Twix' },
  chatStaff: { name: 'chat staff', label: 'Chat Staff' },
  support: { name: 'support', label: 'Support' },
};
const TIER_ROLES = { admin: ['owner', 'twix'], mod: ['chatStaff', 'owner', 'twix'], support: ['support', 'owner', 'twix'] };

/** Resolve the role IDs that belong to a role key in this guild. */
function roleIds(guild, settings, key) {
  const configured = settings.roles[key];
  if (configured) return guild.roles.cache.has(configured) ? [configured] : [];
  return guild.roles.cache.filter((r) => r.name.trim().toLowerCase() === ROLE_KEYS[key].name && r.id !== guild.id).map((r) => r.id);
}

export async function tierRoleIds(guild, tier) {
  const s = await getSettings(guild.id);
  return [...new Set(TIER_ROLES[tier].flatMap((k) => roleIds(guild, s, k)))];
}

export async function hasAccess(member, tier) {
  if (!member || !member.guild) return false;
  if (member.id === member.guild.ownerId) return true;
  const ids = await tierRoleIds(member.guild, tier);
  return ids.some((id) => member.roles.cache.has(id));
}

/** Any staff tier (used for spam exemption). */
export async function isAnyStaff(member) {
  return (await hasAccess(member, 'mod')) || (await hasAccess(member, 'support'));
}
