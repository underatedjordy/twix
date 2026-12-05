/**
 * Provider: Brawl Time Ninja statistics (NOT IMPLEMENTED YET).
 *
 * Brawl Time Ninja only gives API access to approved projects (see https://brawltime.ninja/about). When a key is
 * available, implement `get` here and set BRAWLTIME_NINJA_KEY. Nothing else has to change: index.js already prefers
 * fresh admin entries, then this provider, then stale admin entries.
 *
 * `get(brawlerId)` must return the same normalized shape as manual.js, or null when the data is unavailable:
 *   { provider, source, updatedAt, gadget, starPower, gears: [g1, g2], hypercharge, maps: [{name, mode, why}], note }
 * where gadget/starPower are { name, why: {en, ar} } and gears/hypercharge also carry an optional icon URL.
 * Never fabricate fields the API does not return; leave them null.
 */
export const ninja = {
  name: 'ninja',
  enabled: () => Boolean(process.env.BRAWLTIME_NINJA_KEY),
  async get() { return null; },
};
