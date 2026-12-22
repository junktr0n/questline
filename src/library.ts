import { inGenre } from './data/genres';
import { AXIS_IDS } from './data/axes';
import type { Match } from './scoring';
import type { AxisId, AxisScores, Game } from './types';

/*
 * Pure data helpers for the insight pages: the game browser's search and filters,
 * per-genre statistics, and "games like this one".
 */

// ---------- Text search ----------

/** Lowercase, no accents, punctuation turned into spaces: "Pokémon: Red" -> "pokemon red". */
export function normalize(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Every word of the query must start a word in the game's name, series or genres. */
export function matchesQuery(game: Game, query: string): boolean {
  const words = normalize(query).split(' ').filter(Boolean);
  if (!words.length) return true;
  const hay = ` ${normalize([game.name, game.series ?? '', ...game.genres].join(' '))}`;
  return words.every((w) => hay.includes(` ${w}`));
}

// ---------- Platform families ----------

export interface PlatformFamily { id: string; name: string; ids: number[] }

/** Platform groups for the browser filter, built from IGDB platform ids (src/data/platforms.json). */
export const PLATFORM_FAMILIES: PlatformFamily[] = [
  { id: 'pc', name: 'PC', ids: [6, 3, 14, 13] },
  { id: 'playstation', name: 'PlayStation', ids: [7, 8, 9, 48, 167, 38, 46, 165, 390] },
  { id: 'xbox', name: 'Xbox', ids: [11, 12, 49, 169] },
  { id: 'nintendo', name: 'Nintendo', ids: [4, 5, 18, 19, 20, 21, 22, 24, 33, 37, 41, 51, 58, 99, 130, 137, 159, 416, 508] },
  { id: 'sega', name: 'Sega', ids: [23, 29, 30, 32, 35, 64, 78, 84] },
];

export function onFamily(game: Game, familyId: string): boolean {
  const fam = PLATFORM_FAMILIES.find((f) => f.id === familyId);
  if (!fam) return true;
  return (game.platforms ?? []).some((id) => fam.ids.includes(id));
}

// ---------- Browser query ----------

export type SortKey = 'popular' | 'match' | 'newest' | 'oldest' | 'name';
export const SORTS: { id: SortKey; name: string }[] = [
  { id: 'popular', name: 'Most rated' },
  { id: 'match', name: 'Best match for you' },
  { id: 'newest', name: 'Newest' },
  { id: 'oldest', name: 'Oldest' },
  { id: 'name', name: 'A to Z' },
];

export interface BrowseQuery {
  q: string;
  genre: string;
  platform: string;
  decade: string;
  series: string;
  sort: SortKey;
}

export const EMPTY_QUERY: BrowseQuery = { q: '', genre: '', platform: '', decade: '', series: '', sort: 'popular' };

/** Reads the part after "?" in #/games?q=zelda&genre=Puzzle. Unknown keys are ignored. */
export function parseQuery(search: string): BrowseQuery {
  const p = new URLSearchParams(search);
  const sort = p.get('sort') as SortKey | null;
  return {
    q: p.get('q') ?? '',
    genre: p.get('genre') ?? '',
    platform: p.get('platform') ?? '',
    decade: p.get('decade') ?? '',
    series: p.get('series') ?? '',
    sort: sort && SORTS.some((s) => s.id === sort) ? sort : 'popular',
  };
}

/** The reverse of parseQuery, leaving out empty and default values. */
export function queryString(q: BrowseQuery): string {
  const p = new URLSearchParams();
  for (const key of ['q', 'genre', 'platform', 'decade', 'series'] as const) if (q[key]) p.set(key, q[key]);
  if (q.sort !== 'popular') p.set('sort', q.sort);
  const s = p.toString();
  return s ? `?${s}` : '';
}

export const decadeOf = (year: number | null) => (year ? Math.floor(year / 10) * 10 : null);

/**
 * Filters and sorts the library. `matchOf` gives the player's match % for a game when they have a
 * saved result; without it, the "match" sort falls back to most rated.
 */
export function browse(games: Game[], q: BrowseQuery, matchOf?: (g: Game) => number): Game[] {
  const decade = q.decade ? Number(q.decade) : null;
  const list = games.filter((g) =>
    (!q.genre || inGenre(g, q.genre))
    && (!q.series || g.series === q.series)
    && (!q.platform || onFamily(g, q.platform))
    && (decade === null || decadeOf(g.year) === decade)
    && matchesQuery(g, q.q));
  const byPopular = (a: Game, b: Game) => b.ratingCount - a.ratingCount;
  const cmp: Record<SortKey, (a: Game, b: Game) => number> = {
    popular: byPopular,
    match: matchOf ? (a, b) => matchOf(b) - matchOf(a) || byPopular(a, b) : byPopular,
    newest: (a, b) => (b.year ?? 0) - (a.year ?? 0) || byPopular(a, b),
    oldest: (a, b) => (a.year ?? 9999) - (b.year ?? 9999) || byPopular(a, b),
    name: (a, b) => a.name.localeCompare(b.name),
  };
  // A search ranks exact and starts-with title hits first, then the chosen order.
  const words = normalize(q.q);
  const hit = (g: Game) => {
    if (!words) return 0;
    const n = normalize(g.name);
    return n === words ? 0 : n.startsWith(words) ? 1 : 2;
  };
  return list.sort((a, b) => hit(a) - hit(b) || cmp[q.sort](a, b));
}

/** Decades present in the library, oldest first. */
export function decades(games: Game[]): number[] {
  return [...new Set(games.map((g) => decadeOf(g.year)).filter((d): d is number => d !== null))].sort((a, b) => a - b);
}

// ---------- Genres ----------

export const genreSlug = (genre: string) => normalize(genre).replace(/ /g, '-');

export interface GenreStats {
  name: string;
  slug: string;
  count: number;
  /** Share of the whole library, 0-1. */
  share: number;
  /** Average axis scores of the genre's games. */
  axes: AxisScores;
  /** Axes where the genre differs most from the library average, strongest first (signed gap). */
  signature: { axis: AxisId; gap: number }[];
  /** Most-rated games first. */
  games: Game[];
  /** Series with the most games in the genre. */
  series: { name: string; count: number }[];
  /** Decade with the most games. */
  peakDecade: number | null;
}

function average(games: Game[]): AxisScores {
  const sums = Object.fromEntries(AXIS_IDS.map((id) => [id, 0])) as AxisScores;
  for (const g of games) for (const id of AXIS_IDS) sums[id] += g.axes[id];
  for (const id of AXIS_IDS) sums[id] = games.length ? sums[id] / games.length : 50;
  return sums;
}

/** Statistics for every genre with at least `minGames` games, biggest first. */
export function genreStats(games: Game[], minGames = 5): GenreStats[] {
  const all = average(games);
  const byGenre = new Map<string, Game[]>();
  for (const g of games) for (const genre of g.genres) {
    const list = byGenre.get(genre) ?? [];
    list.push(g);
    byGenre.set(genre, list);
  }
  const out: GenreStats[] = [];
  for (const [name, list] of byGenre) {
    if (list.length < minGames) continue;
    const axes = average(list);
    const signature = AXIS_IDS.map((axis) => ({ axis, gap: axes[axis] - all[axis] }))
      .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));
    const seriesCounts = new Map<string, number>();
    for (const g of list) if (g.series) seriesCounts.set(g.series, (seriesCounts.get(g.series) ?? 0) + 1);
    const decadeCounts = new Map<number, number>();
    for (const g of list) { const d = decadeOf(g.year); if (d !== null) decadeCounts.set(d, (decadeCounts.get(d) ?? 0) + 1); }
    out.push({
      name,
      slug: genreSlug(name),
      count: list.length,
      share: list.length / games.length,
      axes,
      signature,
      games: [...list].sort((a, b) => b.ratingCount - a.ratingCount),
      series: [...seriesCounts].map(([n, count]) => ({ name: n, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 6),
      peakDecade: [...decadeCounts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
    });
  }
  return out.sort((a, b) => b.count - a.count);
}

export const libraryAverage = average;

export interface GenreFit { genre: string; slug: string; fit: number; best: Match[] }

/**
 * How well each genre suits a player: the average match % of the genre's `topK` best matches for them.
 * Using the best few (not all games) keeps big genres from being dragged to the middle.
 */
export function genreFit(matches: Match[], minGames = 5, topK = 10): GenreFit[] {
  const best = new Map<string, Match[]>();
  for (const m of matches) for (const genre of m.game.genres) {
    const list = best.get(genre) ?? [];
    if (list.length < topK) list.push(m); // matches are sorted best first
    best.set(genre, list);
  }
  const counts = new Map<string, number>();
  for (const m of matches) for (const genre of m.game.genres) counts.set(genre, (counts.get(genre) ?? 0) + 1);
  return [...best]
    .filter(([genre]) => (counts.get(genre) ?? 0) >= minGames)
    .map(([genre, list]) => ({ genre, slug: genreSlug(genre), fit: list.reduce((s, m) => s + m.match, 0) / list.length, best: list }))
    .sort((a, b) => b.fit - a.fit);
}

// ---------- Similar games ----------

/**
 * Games whose 12-axis profile sits closest to this one (root-mean-square gap, each axis weighted by how much
 * tag evidence backs both scores), nudged toward games that share its genres and toward well-known games. Same-series games are left out
 * so the list finds new things; they have their own row.
 */
export function similarGames(game: Game, games: Game[], n = 8): { game: Game; similarity: number }[] {
  const maxLog = Math.log1p(games.reduce((m, g) => Math.max(m, g.ratingCount), 1));
  return games
    .filter((g) => g.id !== game.id && (!game.series || g.series !== game.series))
    .map((g) => {
      let num = 0;
      let den = 0;
      for (const id of AXIS_IDS) {
        const w = Math.max(0.3, Math.min(game.confidence[id], g.confidence[id]));
        num += w * (game.axes[id] - g.axes[id]) ** 2;
        den += w;
      }
      const similarity = 100 - Math.sqrt(num / den);
      const sharedGenres = g.genres.filter((x) => game.genres.includes(x)).length / Math.max(1, game.genres.length);
      return { game: g, similarity, rank: similarity + 6 * sharedGenres + 8 * (Math.log1p(g.ratingCount) / maxLog) };
    })
    .sort((a, b) => b.rank - a.rank)
    .slice(0, n)
    .map(({ game: g, similarity }) => ({ game: g, similarity }));
}
