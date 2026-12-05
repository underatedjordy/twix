import { SlashCommandBuilder } from 'discord.js';

/** Build a slash command with optional Arabic name/description. ar = [name, description] */
export function cmd(name, description, ar, perms) {
  const b = new SlashCommandBuilder().setName(name).setDescription(description);
  // Discord has no Arabic locale for localizations, so Arabic is exposed as a separate alias command.
  b.arabic = ar ? { name: ar[0], description: ar[1] } : null;
  if (perms !== undefined) b.setDefaultMemberPermissions(perms);
  b.setContexts(0); // guild only
  return b;
}
