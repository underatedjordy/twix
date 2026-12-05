import 'dotenv/config';
import { Client, GatewayIntentBits as I, Partials, REST, Routes, Events } from 'discord.js';
import { initDb, pool } from './lib/db.js';
import { payload } from './commands/index.js';
import { register as regInteraction } from './events/interaction.js';
import { register as regMessages } from './events/messages.js';
import { register as regMembers, startMemberCountUpdater } from './events/members.js';
import { register as regAudit } from './events/audit.js';
import { startGiveawayScheduler } from './services/giveaways.js';

const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;
if (!DISCORD_TOKEN || !CLIENT_ID) {
  console.error('Missing DISCORD_TOKEN or CLIENT_ID. Set them in the environment (see .env.example).');
  process.exit(1);
}

await initDb();

const client = new Client({
  intents: [I.Guilds, I.GuildMembers, I.GuildMessages, I.MessageContent],
  partials: [Partials.Message, Partials.Channel],
  allowedMentions: { parse: ['users'], repliedUser: false },
});

regInteraction(client); regMessages(client); regMembers(client); regAudit(client);

client.once(Events.ClientReady, async (c) => {
  console.log(`TWIX online as ${c.user.tag} in ${c.guilds.cache.size} server(s)`);
  try {
    const rest = new REST().setToken(DISCORD_TOKEN);
    const route = GUILD_ID ? Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID) : Routes.applicationCommands(CLIENT_ID);
    await rest.put(route, { body: payload() });
    console.log(`Registered ${payload().length} slash commands`);
  } catch (e) { console.error('Command registration failed:', e.message); }
  startGiveawayScheduler(c);
  startMemberCountUpdater(c);
});

client.on(Events.Error, (e) => console.error('[client]', e.message));
process.on('unhandledRejection', (e) => console.error('[unhandledRejection]', e));
const shutdown = async () => { await client.destroy(); await pool.end().catch(() => {}); process.exit(0); };
process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);

await client.login(DISCORD_TOKEN);
