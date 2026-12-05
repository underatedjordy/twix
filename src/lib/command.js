import { SlashCommandBuilder } from 'discord.js';

/** Build a slash command with optional Arabic name/description. ar = [name, description] */
export function cmd(name, description, ar, perms) {
  const full = ar ? `${description} | ${ar[1]}` : description;
  const b = new SlashCommandBuilder().setName(name).setDescription(full.slice(0, 100));
  // Discord has no Arabic locale for localizations, so Arabic is exposed as a separate alias command.
  b.arabic = ar ? { name: ar[0], description: ar[1] } : null;
  // Access is enforced at runtime from Discord roles (src/lib/access.js); Discord permission flags are not used.
  b.setContexts(0); // guild only
  return b;
}
