/**
 * Re-applies the genre rules and scripts/genre-fixes.json to public/games.json without a full IGDB pull.
 * A game is only re-scored when a correction changes its scoring genres (see scoringGenres), from its current
 * IGDB tags; overrides.json still wins.
 * Run `npm run build-galaxy` afterwards.
 *
 *   IGDB_CLIENT_ID=... IGDB_CLIENT_SECRET=... npm run fix-genres
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { AxisId, Game } from '../src/types';
import { gameTags, query, token, type IgdbGame } from './fetch-igdb';
import { cleanGenres, scoringGenres } from './genres';
import { scoreTags } from './tag-map';

const gamesPath = new URL('../public/games.json', import.meta.url);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const clientId = process.env.IGDB_CLIENT_ID;
  const secret = process.env.IGDB_CLIENT_SECRET;
  if (!clientId || !secret) throw new Error('Set IGDB_CLIENT_ID and IGDB_CLIENT_SECRET');
  const accessToken = await token(clientId, secret);
  const games = JSON.parse(readFileSync(gamesPath, 'utf8')) as Game[];
  const overrides = JSON.parse(readFileSync(new URL('./overrides.json', import.meta.url), 'utf8')) as Record<string, Partial<Record<AxisId, number>>>;

  const changed = games.filter((g) => {
    const next = cleanGenres(g.slug, g.genres);
    return next.length !== g.genres.length || next.some((x) => !g.genres.includes(x));
  });
  const rows = new Map<number, IgdbGame>();
  for (let i = 0; i < changed.length; i += 500) {
    const ids = changed.slice(i, i + 500).map((g) => g.id);
    for (const row of await query(clientId, accessToken, `fields name,slug,genres.name,themes.name,game_modes.name,player_perspectives.name,keywords.name; where id = (${ids.join(',')}); limit 500;`)) rows.set(row.id, row);
    await sleep(300);
  }

  let rescored = 0;
  for (const game of changed) {
    const row = rows.get(game.id);
    // IGDB's tags may have moved on since the pull, so judge by the genres the game was scored with too.
    const raw = [...new Set([...(row?.genres ?? []).map((x) => x.name), ...game.genres])];
    game.genres = cleanGenres(game.slug, game.genres);
    const scoring = scoringGenres(game.slug, raw);
    if (scoring.length === raw.length && scoring.every((x) => raw.includes(x))) continue;
    if (!row) { console.log(`No IGDB row for ${game.slug}; scores kept`); continue; }
    const { axes, confidence } = scoreTags(gameTags(row, raw));
    game.axes = axes;
    game.confidence = confidence;
    for (const [axis, value] of Object.entries(overrides[game.slug] ?? {}) as [AxisId, number][]) {
      game.axes[axis] = value;
      game.confidence[axis] = 1;
    }
    rescored++;
  }
  writeFileSync(gamesPath, JSON.stringify(games));
  console.log(`Corrected ${changed.length} of ${games.length} games; re-scored ${rescored}.`);
}

main().catch((err) => { console.error(err); process.exit(1); });
