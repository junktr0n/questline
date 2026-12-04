/**
 * Adds display-only extras to every game in public/games.json without re-scoring anything:
 *   - art: a landscape image id (IGDB artwork, else screenshot)
 *   - platforms: IGDB platform ids (phone/tablet platforms dropped)
 * and writes src/data/platforms.json (name, short name, console generation, type) for every platform used.
 *
 *   IGDB_CLIENT_ID=... IGDB_CLIENT_SECRET=... npm run fetch-extras
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { Game, PlatformInfo } from '../src/types';
import { MOBILE_PLATFORMS, pickArt, query, token } from './fetch-igdb';

const gamesPath = new URL('../public/games.json', import.meta.url);
const platformsPath = new URL('../src/data/platforms.json', import.meta.url);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface IgdbPlatform { id: number; name: string; abbreviation?: string; generation?: number; platform_type?: number }

async function main() {
  const clientId = process.env.IGDB_CLIENT_ID;
  const secret = process.env.IGDB_CLIENT_SECRET;
  if (!clientId || !secret) throw new Error('Set IGDB_CLIENT_ID and IGDB_CLIENT_SECRET');
  const accessToken = await token(clientId, secret);
  const games = JSON.parse(readFileSync(gamesPath, 'utf8')) as Game[];

  const art = new Map<number, string | null>();
  const platforms = new Map<number, number[]>();
  for (let i = 0; i < games.length; i += 500) {
    const ids = games.slice(i, i + 500).map((g) => g.id);
    const rows = await query(clientId, accessToken, `fields artworks.image_id,artworks.width,artworks.height,artworks.alpha_channel,screenshots.image_id,platforms; where id = (${ids.join(',')}); limit 500;`);
    for (const row of rows) {
      art.set(row.id, pickArt(row));
      platforms.set(row.id, (row.platforms ?? []).filter((p) => !MOBILE_PLATFORMS.has(p)));
    }
    console.log(`fetched ${Math.min(i + 500, games.length)} / ${games.length}`);
    await sleep(300);
  }

  // Keep key order stable: art after cover, platforms after genres.
  const out = games.map(({ id, name, slug, year, cover, art: _a, genres, platforms: _p, ...rest }) => ({
    id, name, slug, year, cover, art: art.get(id) ?? null, genres, platforms: platforms.get(id) ?? [], ...rest,
  }));
  writeFileSync(gamesPath, JSON.stringify(out));
  console.log(`Art for ${out.filter((g) => g.art).length}, platforms for ${out.filter((g) => g.platforms.length).length} of ${out.length} games.`);

  const used = [...new Set(out.flatMap((g) => g.platforms))].sort((a, b) => a - b);
  const table: Record<number, PlatformInfo> = {};
  for (let i = 0; i < used.length; i += 500) {
    const res = await fetch('https://api.igdb.com/v4/platforms', {
      method: 'POST',
      headers: { 'Client-ID': clientId, Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
      body: `fields name,abbreviation,generation,platform_type; where id = (${used.slice(i, i + 500).join(',')}); limit 500;`,
    });
    if (!res.ok) throw new Error(`IGDB platforms failed: ${res.status} ${await res.text()}`);
    for (const p of (await res.json()) as IgdbPlatform[]) {
      table[p.id] = { name: p.name, short: p.abbreviation ?? p.name, generation: p.generation ?? null, type: p.platform_type ?? null };
    }
  }
  writeFileSync(platformsPath, JSON.stringify(table, null, 1) + '\n');
  console.log(`Wrote ${Object.keys(table).length} platforms to src/data/platforms.json`);
}

main().catch((err) => { console.error(err); process.exit(1); });
