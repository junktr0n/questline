/**
 * Adds a `link` to every game in public/games.json without re-scoring anything: a store page where the
 * game is still sold, else a wiki page about it (see pickLink in scripts/game-links.ts).
 *
 *   IGDB_CLIENT_ID=... IGDB_CLIENT_SECRET=... npm run fetch-links
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { Game } from '../src/types';
import { query, token } from './fetch-igdb';
import { pickLink, type IgdbWebsite } from './game-links';

const gamesPath = new URL('../public/games.json', import.meta.url);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const clientId = process.env.IGDB_CLIENT_ID;
  const secret = process.env.IGDB_CLIENT_SECRET;
  if (!clientId || !secret) throw new Error('Set IGDB_CLIENT_ID and IGDB_CLIENT_SECRET');
  const accessToken = await token(clientId, secret);
  const games = JSON.parse(readFileSync(gamesPath, 'utf8')) as Game[];

  const websites = new Map<number, IgdbWebsite[]>();
  for (let i = 0; i < games.length; i += 500) {
    const ids = games.slice(i, i + 500).map((g) => g.id);
    const rows = (await query(clientId, accessToken, `fields websites.url,websites.type,websites.trusted; where id = (${ids.join(',')}); limit 500;`)) as unknown as { id: number; websites?: IgdbWebsite[] }[];
    for (const row of rows) websites.set(row.id, row.websites ?? []);
    console.log(`fetched ${Math.min(i + 500, games.length)} / ${games.length}`);
    await sleep(300);
  }

  const out = games.map((g) => ({ ...g, link: pickLink(websites.get(g.id), g.platforms, g.slug) }));
  writeFileSync(gamesPath, JSON.stringify(out));
  const counts: Record<string, number> = {};
  for (const g of out) counts[g.link.site] = (counts[g.link.site] ?? 0) + 1;
  console.log('Links by site:', counts);
}

main().catch((err) => { console.error(err); process.exit(1); });
