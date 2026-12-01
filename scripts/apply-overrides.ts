/**
 * Re-applies scripts/overrides.json to public/games.json without a new IGDB pull.
 *   npm run apply-overrides
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { AxisId, Game } from '../src/types';

const gamesPath = new URL('../public/games.json', import.meta.url);
const games = JSON.parse(readFileSync(gamesPath, 'utf8')) as Game[];
const overrides = JSON.parse(readFileSync(new URL('./overrides.json', import.meta.url), 'utf8')) as Record<string, Partial<Record<AxisId, number>>>;

const bySlug = new Map(games.map((g) => [g.slug, g]));
const unknown: string[] = [];
for (const [slug, axes] of Object.entries(overrides)) {
  const game = bySlug.get(slug);
  if (!game) { unknown.push(slug); continue; }
  for (const [axis, value] of Object.entries(axes) as [AxisId, number][]) {
    game.axes[axis] = value;
    game.confidence[axis] = 1;
  }
}
writeFileSync(gamesPath, JSON.stringify(games));
console.log(`Applied ${Object.keys(overrides).length - unknown.length} overrides.${unknown.length ? ` Unknown slugs: ${unknown.join(', ')}` : ''}`);
