/**
 * Pulls the most-rated games from IGDB, scores them on the 12 axes and writes public/games.json.
 *
 *   IGDB_CLIENT_ID=... IGDB_CLIENT_SECRET=... npm run fetch-games
 *
 * Options (env): GAME_LIMIT (default 5000).
 * Overrides for hand-checked games live in scripts/overrides.json (by IGDB slug), genre corrections in
 * scripts/narrow-genres.json.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AxisId, Game } from '../src/types';
import { cleanGenres, narrowGenres } from './genres';
import { scoreTags } from './tag-map';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'games.json');
const OVERRIDES = join(ROOT, 'scripts', 'overrides.json');
/** Raw IGDB rows, kept locally (gitignored) so tag-map changes can be re-applied with USE_CACHE=1 and no new pull. */
const CACHE = join(ROOT, 'scripts', '.cache', 'igdb-raw.json');

const GAME_LIMIT = Number(process.env.GAME_LIMIT ?? 5000);
const PAGE = 500; // IGDB max per request
/** Phone/tablet platforms. A game only on these is excluded. */
export const MOBILE_PLATFORMS = new Set([34 /* Android */, 39 /* iOS */, 55 /* Legacy mobile */, 73 /* BlackBerry */, 74 /* Windows Phone */]);
/** IGDB game types to keep: main game, remake, remaster, expanded game, port, standalone expansion. */
const GAME_TYPES = [0, 4, 8, 9, 10, 11];

interface IgdbNamed { name: string }
interface IgdbImage { image_id: string; width?: number; height?: number; alpha_channel?: boolean }

export interface IgdbGame {
  id: number;
  name: string;
  slug: string;
  first_release_date?: number;
  total_rating_count?: number;
  genres?: IgdbNamed[];
  themes?: IgdbNamed[];
  game_modes?: IgdbNamed[];
  player_perspectives?: IgdbNamed[];
  keywords?: IgdbNamed[];
  franchises?: IgdbNamed[];
  collections?: IgdbNamed[];
  platforms?: number[];
  cover?: { image_id: string };
  artworks?: IgdbImage[];
  screenshots?: IgdbImage[];
}

export async function token(clientId: string, secret: string): Promise<string> {
  const url = `https://id.twitch.tv/oauth2/token?client_id=${encodeURIComponent(clientId)}&client_secret=${encodeURIComponent(secret)}&grant_type=client_credentials`;
  const res = await fetch(url, { method: 'POST' });
  if (!res.ok) throw new Error(`Twitch auth failed: ${res.status} ${await res.text()}`);
  return ((await res.json()) as { access_token: string }).access_token;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function query(clientId: string, accessToken: string, body: string): Promise<IgdbGame[]> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch('https://api.igdb.com/v4/games', {
      method: 'POST',
      headers: { 'Client-ID': clientId, Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
      body,
    });
    if (res.status === 429) { await sleep(1000 * (attempt + 1)); continue; }
    if (!res.ok) throw new Error(`IGDB query failed: ${res.status} ${await res.text()}`);
    return (await res.json()) as IgdbGame[];
  }
  throw new Error('IGDB rate limit: gave up after retries');
}

/** Landscape image id: first artwork, else first screenshot. */
/**
 * True when an artwork can fill a 16:9 banner: wide enough and opaque. IGDB artworks also include
 * transparent logos and tall posters, which turn into a zoomed-in slice of a logo when cropped.
 */
export function isSceneArt(a: IgdbImage): boolean {
  if (a.alpha_channel) return false;
  if (!a.width || !a.height) return false;
  return a.width / a.height >= 1.3;
}

/** Landscape art candidates for the series card, best first: scene-like artworks, then screenshots, then any artwork. */
export function artCandidates(g: Pick<IgdbGame, 'artworks' | 'screenshots'>): string[] {
  const ids = [
    ...(g.artworks ?? []).filter(isSceneArt),
    ...(g.screenshots ?? []),
    ...(g.artworks ?? []),
  ].map((a) => a.image_id);
  return [...new Set(ids)];
}

export function pickArt(g: Pick<IgdbGame, 'artworks' | 'screenshots'>): string | null {
  return artCandidates(g)[0] ?? null;
}

const names = (xs?: IgdbNamed[]) => (xs ?? []).map((x) => x.name);

/** A game's genres (src/data/genres.ts) and axis scores, worked out from its IGDB tags. */
export function sortAndScore(g: IgdbGame): Pick<Game, 'genres' | 'axes' | 'confidence'> {
  const [themes, modes, perspectives, keywords] = [g.themes, g.game_modes, g.player_perspectives, g.keywords].map(names);
  const genres = narrowGenres({ slug: g.slug, genres: cleanGenres(g.slug, names(g.genres)), themes, modes, perspectives, keywords });
  return { genres, ...scoreTags([...themes, ...modes, ...perspectives, ...keywords], genres) };
}

export function toGame(g: IgdbGame): Game | null {
  const platforms = g.platforms ?? [];
  if (platforms.length > 0 && platforms.every((p) => MOBILE_PLATFORMS.has(p))) return null;
  const { genres, axes, confidence } = sortAndScore(g);
  return {
    id: g.id,
    name: g.name,
    slug: g.slug,
    year: g.first_release_date ? new Date(g.first_release_date * 1000).getUTCFullYear() : null,
    cover: g.cover ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${g.cover.image_id}.jpg` : null,
    art: pickArt(g),
    genres,
    platforms: platforms.filter((p) => !MOBILE_PLATFORMS.has(p)),
    series: g.franchises?.[0]?.name ?? g.collections?.[0]?.name ?? null,
    ratingCount: g.total_rating_count ?? 0,
    axes,
    confidence,
  };
}

async function fetchRaw(): Promise<IgdbGame[]> {
  if (process.env.USE_CACHE && existsSync(CACHE)) {
    console.log(`Using cached IGDB rows from ${CACHE}`);
    return JSON.parse(readFileSync(CACHE, 'utf8')) as IgdbGame[];
  }
  const clientId = process.env.IGDB_CLIENT_ID;
  const secret = process.env.IGDB_CLIENT_SECRET;
  if (!clientId || !secret) throw new Error('Set IGDB_CLIENT_ID and IGDB_CLIENT_SECRET');
  const accessToken = await token(clientId, secret);

  const fields = 'name,slug,first_release_date,total_rating_count,genres.name,themes.name,game_modes.name,player_perspectives.name,keywords.name,franchises.name,collections.name,platforms,cover.image_id,artworks.image_id,artworks.width,artworks.height,artworks.alpha_channel,screenshots.image_id';
  const raw: IgdbGame[] = [];
  let kept = 0;
  for (let offset = 0; kept < GAME_LIMIT; offset += PAGE) {
    const body = `fields ${fields}; where total_rating_count > 0 & version_parent = null & game_type = (${GAME_TYPES.join(',')}); sort total_rating_count desc; limit ${PAGE}; offset ${offset};`;
    const page = await query(clientId, accessToken, body);
    if (page.length === 0) break;
    raw.push(...page);
    kept += page.filter((g) => toGame(g) !== null).length;
    console.log(`fetched ${offset + page.length}, keepable ${kept}`);
    await sleep(300); // IGDB allows 4 requests/second
  }
  mkdirSync(dirname(CACHE), { recursive: true });
  writeFileSync(CACHE, JSON.stringify(raw));
  return raw;
}

async function main() {
  const games: Game[] = [];
  for (const g of await fetchRaw()) {
    const game = toGame(g);
    if (game && games.length < GAME_LIMIT) games.push(game);
  }

  if (existsSync(OVERRIDES)) {
    const overrides = JSON.parse(readFileSync(OVERRIDES, 'utf8')) as Record<string, Partial<Record<AxisId, number>>>;
    for (const game of games) {
      const o = overrides[game.slug];
      if (!o) continue;
      for (const [axis, value] of Object.entries(o) as [AxisId, number][]) {
        game.axes[axis] = value;
        game.confidence[axis] = 1;
      }
    }
  }

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(games));
  const threshold = games.at(-1)?.ratingCount ?? 0;
  console.log(`Wrote ${games.length} games to ${OUT}. Popularity threshold: ${threshold} ratings.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
