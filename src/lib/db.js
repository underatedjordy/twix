import pg from 'pg';

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const ssl = process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined;
export const pool = new pg.Pool({ connectionString: url, ssl, max: 10 });
pool.on('error', (e) => console.error('[db] idle client error', e.message));

export const q = (text, params) => pool.query(text, params);

export async function initDb() {
  if (!url) throw new Error('DATABASE_URL is not set');
  await q(`
CREATE TABLE IF NOT EXISTS guild_settings (guild_id TEXT PRIMARY KEY, data JSONB NOT NULL DEFAULT '{}');
CREATE TABLE IF NOT EXISTS user_lang (user_id TEXT PRIMARY KEY, lang TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS warnings (
  id SERIAL PRIMARY KEY, guild_id TEXT NOT NULL, user_id TEXT NOT NULL, mod_id TEXT NOT NULL,
  reason TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS warnings_user ON warnings (guild_id, user_id);
CREATE TABLE IF NOT EXISTS member_xp (
  guild_id TEXT NOT NULL, user_id TEXT NOT NULL, xp INT NOT NULL DEFAULT 0, level INT NOT NULL DEFAULT 0,
  messages INT NOT NULL DEFAULT 0, PRIMARY KEY (guild_id, user_id));
CREATE TABLE IF NOT EXISTS level_roles (guild_id TEXT NOT NULL, level INT NOT NULL, role_id TEXT NOT NULL, PRIMARY KEY (guild_id, level));
CREATE TABLE IF NOT EXISTS member_ranks (guild_id TEXT NOT NULL, user_id TEXT NOT NULL, rank TEXT NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (guild_id, user_id));
CREATE TABLE IF NOT EXISTS giveaways (
  id SERIAL PRIMARY KEY, guild_id TEXT NOT NULL, channel_id TEXT NOT NULL, message_id TEXT,
  prize TEXT NOT NULL, winners INT NOT NULL DEFAULT 1, host_id TEXT NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL, ended BOOLEAN NOT NULL DEFAULT false, winner_ids TEXT[] NOT NULL DEFAULT '{}');
CREATE TABLE IF NOT EXISTS giveaway_entries (giveaway_id INT NOT NULL REFERENCES giveaways(id) ON DELETE CASCADE, user_id TEXT NOT NULL, PRIMARY KEY (giveaway_id, user_id));
CREATE TABLE IF NOT EXISTS tickets (
  id SERIAL PRIMARY KEY, guild_id TEXT NOT NULL, channel_id TEXT NOT NULL, user_id TEXT NOT NULL,
  topic TEXT, status TEXT NOT NULL DEFAULT 'open', created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS suggestions (
  id SERIAL PRIMARY KEY, guild_id TEXT NOT NULL, user_id TEXT NOT NULL, message_id TEXT, content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS suggestion_votes (suggestion_id INT NOT NULL REFERENCES suggestions(id) ON DELETE CASCADE, user_id TEXT NOT NULL, vote SMALLINT NOT NULL, PRIMARY KEY (suggestion_id, user_id));
CREATE TABLE IF NOT EXISTS faqs (
  id SERIAL PRIMARY KEY, guild_id TEXT NOT NULL, question_en TEXT NOT NULL, answer_en TEXT NOT NULL,
  question_ar TEXT, answer_ar TEXT);
CREATE TABLE IF NOT EXISTS build_meta (
  brawler_id INT PRIMARY KEY, gadget TEXT, star_power TEXT, gears TEXT[] NOT NULL DEFAULT '{}', hypercharge TEXT,
  note_en TEXT, note_ar TEXT, source TEXT NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
ALTER TABLE build_meta ADD COLUMN IF NOT EXISTS gadget_why_en TEXT, ADD COLUMN IF NOT EXISTS gadget_why_ar TEXT,
  ADD COLUMN IF NOT EXISTS sp_why_en TEXT, ADD COLUMN IF NOT EXISTS sp_why_ar TEXT,
  ADD COLUMN IF NOT EXISTS gear1 JSONB, ADD COLUMN IF NOT EXISTS gear2 JSONB, ADD COLUMN IF NOT EXISTS hyper JSONB;
CREATE TABLE IF NOT EXISTS build_maps (
  brawler_id INT NOT NULL, map_name TEXT NOT NULL, mode TEXT NOT NULL, rank INT NOT NULL DEFAULT 1,
  reason_en TEXT, reason_ar TEXT, PRIMARY KEY (brawler_id, map_name));
CREATE TABLE IF NOT EXISTS member_stats (guild_id TEXT NOT NULL, day DATE NOT NULL, joins INT NOT NULL DEFAULT 0, leaves INT NOT NULL DEFAULT 0, PRIMARY KEY (guild_id, day));
`);
}
