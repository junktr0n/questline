/**
 * Re-sorts every game in public/games.json into genres (scripts/genres.ts) and re-scores it, from IGDB's
 * current tags, without a full pull. Run it after changing the genre rules, scripts/narrow-genres.json,
 * scripts/genre-axes.ts or scripts/tag-map.ts; overrides.json still wins.
 * Run `npm run build-galaxy` afterwards.
 *
 *   IGDB_CLIENT_ID=... IGDB_CLIENT_SECRET=... npm run fix-genres
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { AxisId, Game } from '../src/types';
import { query, sortAndScore, token, type IgdbGame } from './fetch-igdb';

const gamesPath = new URL('../public/games.json', import.meta.url);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const FIELDS = 'name,slug,genres.name,themes.name,game_modes.name,player_perspectives.name,keywords.name';

async function main() {
  const clientId = process.env.IGDB_CLIENT_ID;
  const secret = process.env.IGDB_CLIENT_SECRET;
  if (!clientId || !secret) throw new Error('Set IGDB_CLIENT_ID and IGDB_CLIENT_SECRET');
  const accessToken = await token(clientId, secret);
  const games = JSON.parse(readFileSync(gamesPath, 'utf8')) as Game[];
  const overrides = JSON.parse(readFileSync(new URL('./overrides.json', import.meta.url), 'utf8')) as Record<string, Partial<Record<AxisId, number>>>;

  const rows = new Map<number, IgdbGame>();
  for (let i = 0; i < games.length; i += 500) {
    const ids = games.slice(i, i + 500).map((g) => g.id);
    for (const row of await query(clientId, accessToken, `fields ${FIELDS}; where id = (${ids.join(',')}); limit 500;`)) rows.set(row.id, row);
    await sleep(300);
  }

  let changed = 0;
  for (const game of games) {
    const row = rows.get(game.id);
    if (!row) { console.log(`No IGDB row for ${game.slug}; left as it was`); continue; }
    const before = game.genres.join();
    Object.assign(game, sortAndScore({ ...row, slug: game.slug }));
    if (game.genres.join() !== before) changed++;
    for (const [axis, value] of Object.entries(overrides[game.slug] ?? {}) as [AxisId, number][]) {
      game.axes[axis] = value;
      game.confidence[axis] = 1;
    }
  }
  writeFileSync(gamesPath, JSON.stringify(games));
  console.log(`Re-scored ${games.length} games; ${changed} changed genres.`);
}

main().catch((err) => { console.error(err); process.exit(1); });
