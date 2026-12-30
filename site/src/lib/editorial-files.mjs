// Reads the editorial files (src/data/editorial/<category-slug>.json) from disk, for astro.config.mjs and the tests.
// The pages load the same files through Vite (src/lib/data.ts). Rules and checks are in editorial.mjs.
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const DIR = new URL('../data/editorial/', import.meta.url);

/** Map of category slug -> parsed editorial file. A file that is not valid JSON throws, naming the file. */
export function readEditorialFiles(dir = DIR) {
  const out = new Map();
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.json')) continue;
    const text = readFileSync(new URL(f, dir), 'utf8');
    try {
      out.set(f.slice(0, -'.json'.length), JSON.parse(text));
    } catch (e) {
      throw new Error(`src/data/editorial/${f} is not valid JSON: ${e.message}`);
    }
  }
  return out;
}
