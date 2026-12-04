/**
 * Adds a landscape image (IGDB artwork, else screenshot) to every game in public/games.json,
 * without re-scoring anything.
 *
 *   IGDB_CLIENT_ID=... IGDB_CLIENT_SECRET=... npm run fetch-art
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { Game } from '../src/types';
import { pickArt, query, token } from './fetch-igdb';

const gamesPath = new URL('../public/games.json', import.meta.url);

async function main() {
  const clientId = process.env.IGDB_CLIENT_ID;
  const secret = process.env.IGDB_CLIENT_SECRET;
  if (!clientId || !secret) throw new Error('Set IGDB_CLIENT_ID and IGDB_CLIENT_SECRET');
  const accessToken = await token(clientId, secret);
  const games = JSON.parse(readFileSync(gamesPath, 'utf8')) as Game[];
  const art = new Map<number, string | null>();
  for (let i = 0; i < games.length; i += 500) {
    const ids = games.slice(i, i + 500).map((g) => g.id);
    const rows = await query(clientId, accessToken, `fields artworks.image_id,screenshots.image_id; where id = (${ids.join(',')}); limit 500;`);
    for (const row of rows) art.set(row.id, pickArt(row));
    console.log(`fetched ${Math.min(i + 500, games.length)} / ${games.length}`);
    await new Promise((r) => setTimeout(r, 300));
  }
  // Keep key order stable: put art right after cover.
  const out = games.map(({ id, name, slug, year, cover, art: _old, ...rest }) => ({ id, name, slug, year, cover, art: art.get(id) ?? null, ...rest }));
  writeFileSync(gamesPath, JSON.stringify(out));
  console.log(`Art found for ${out.filter((g) => g.art).length} of ${out.length} games.`);
}

main().catch((err) => { console.error(err); process.exit(1); });
