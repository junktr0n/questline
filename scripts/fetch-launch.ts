/**
 * Adds `launch` to every game in public/games.json without re-scoring anything: the IGDB platform ids the
 * game launched on (see scripts/launch-platforms.ts). Fun facts use it for the console generation and PC.
 *
 *   IGDB_CLIENT_ID=... IGDB_CLIENT_SECRET=... npm run fetch-launch
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { Game } from '../src/types';
import { MOBILE_PLATFORMS, query, token } from './fetch-igdb';
import { launchPlatforms, type IgdbReleaseDate } from './launch-platforms';

const gamesPath = new URL('../public/games.json', import.meta.url);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const clientId = process.env.IGDB_CLIENT_ID;
  const secret = process.env.IGDB_CLIENT_SECRET;
  if (!clientId || !secret) throw new Error('Set IGDB_CLIENT_ID and IGDB_CLIENT_SECRET');
  const accessToken = await token(clientId, secret);
  const games = JSON.parse(readFileSync(gamesPath, 'utf8')) as Game[];

  const launch = new Map<number, number[] | null>();
  for (let i = 0; i < games.length; i += 500) {
    const ids = games.slice(i, i + 500).map((g) => g.id);
    const rows = (await query(clientId, accessToken, `fields first_release_date,release_dates.platform,release_dates.date,release_dates.date_format,release_dates.status.name; where id = (${ids.join(',')}); limit 500;`)) as unknown as { id: number; first_release_date?: number; release_dates?: IgdbReleaseDate[] }[];
    for (const row of rows) launch.set(row.id, launchPlatforms(row.release_dates, row.first_release_date, (p) => !MOBILE_PLATFORMS.has(p)));
    console.log(`fetched ${Math.min(i + 500, games.length)} / ${games.length}`);
    await sleep(300);
  }

  // Launch platforms must be ones the game lists; with no usable dates, every platform counts.
  const out = games.map((g) => {
    const all = g.platforms ?? [];
    const found = (launch.get(g.id) ?? []).filter((p) => all.includes(p));
    return { ...g, launch: found.length ? found : all };
  });
  writeFileSync(gamesPath, JSON.stringify(out));
  const fewer = out.filter((g) => g.launch.length < (g.platforms ?? []).length).length;
  console.log(`Launch platforms set for ${out.length} games; ${fewer} had later ports or re-releases dropped.`);
}

main().catch((err) => { console.error(err); process.exit(1); });
