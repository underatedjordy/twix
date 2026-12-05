// Validates that every command builds and satisfies Discord's naming rules.
import { payload } from '../src/commands/index.js';
const p = payload();
const names = new Set();
for (const c of p) {
  if (names.has(c.name)) throw new Error(`duplicate ${c.name}`);
  names.add(c.name);
  if (!/^[-_\p{L}\p{N}]{1,32}$/u.test(c.name) || c.name !== c.name.toLowerCase()) throw new Error(`bad name ${c.name}`);
}
console.log(`${p.length} commands OK:`, [...names].join(' '));
