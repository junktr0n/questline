/**
 * Refreshes only the `art` image id of every game in public/games.json (see artCandidates), leaving
 * everything else untouched. Candidates whose image is nearly empty (a blank or all-white artwork
 * compresses to a few KB) are skipped.
 *
 *   IGDB_CLIENT_ID=... IGDB_CLIENT_SECRET=... npm run fetch-art
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { Game } from '../src/types';
import { artCandidates, query, token } from './fetch-igdb';

const gamesPath = new URL('../public/games.json', import.meta.url);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const clientId = process.env.IGDB_CLIENT_ID;
  const secret = process.env.IGDB_CLIENT_SECRET;
  if (!clientId || !secret) throw new Error('Set IGDB_CLIENT_ID and IGDB_CLIENT_SECRET');
  const accessToken = await token(clientId, secret);
  const games = JSON.parse(readFileSync(gamesPath, 'utf8')) as Game[];

  const candidates = new Map<number, string[]>();
  for (let i = 0; i < games.length; i += 500) {
    const ids = games.slice(i, i + 500).map((g) => g.id);
    const rows = await query(clientId, accessToken,
      `fields artworks.image_id,artworks.width,artworks.height,artworks.alpha_channel,screenshots.image_id; where id = (${ids.join(',')}); limit 500;`);
    for (const row of rows) candidates.set(row.id, artCandidates(row));
    console.log(`fetched ${Math.min(i + 500, games.length)} / ${games.length}`);
    await sleep(300);
  }

  // Check each game's candidates in order and keep the first with a real picture in it.
  const art = new Map<number, string | null>();
  const entries = [...candidates];
  let next = 0;
  const worker = async () => {
    while (next < entries.length) {
      const [id, ids] = entries[next++];
      let chosen: string | null = null;
      for (const imageId of ids.slice(0, 4)) {
        if (await hasPicture(imageId)) { chosen = imageId; break; }
      }
      art.set(id, chosen ?? ids[0] ?? null);
    }
  };
  await Promise.all(Array.from({ length: 16 }, worker));

  let changed = 0;
  const out = games.map((g) => {
    if (!art.has(g.id)) return g;
    const next = art.get(g.id) ?? null;
    if (next !== g.art) changed++;
    return { ...g, art: next };
  });
  writeFileSync(gamesPath, JSON.stringify(out));
  console.log(`Art changed for ${changed} of ${out.length} games; ${out.filter((g) => g.art).length} have art.`);
}

/** Nearly blank images (solid white or empty) come back tiny; real art at this size is tens of KB. */
const MIN_BYTES = 6000;
async function hasPicture(imageId: string): Promise<boolean> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`https://images.igdb.com/igdb/image/upload/t_screenshot_med/${imageId}.jpg`);
      if (!res.ok) return false;
      return (await res.arrayBuffer()).byteLength >= MIN_BYTES;
    } catch {
      await sleep(500 * (attempt + 1));
    }
  }
  return true; // network trouble: don't drop art we couldn't check
}

main().catch((err) => { console.error(err); process.exit(1); });
