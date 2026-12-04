/** How many example covers the home page shows. */
export const SHOWCASE_COUNT = 12;

export interface ShowcaseGame { name: string; cover: string }

/**
 * Picks `n` distinct games with cover art, uniformly at random (partial Fisher-Yates).
 * Called on every home page render, so the examples change on each visit.
 */
export function pickShowcase(games: { name: string; cover?: string | null }[], n = SHOWCASE_COUNT, rand: () => number = Math.random): ShowcaseGame[] {
  const pool = games.filter((g): g is ShowcaseGame => typeof g.cover === 'string' && g.cover.length > 0);
  const count = Math.min(n, pool.length);
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(rand() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).map(({ name, cover }) => ({ name, cover }));
}

/** Shown only if games.json can't be loaded, so the section is never empty. */
export const FALLBACK_SHOWCASE: ShowcaseGame[] = [
  { name: 'Stardew Valley', cover: 'coa93h' },
  { name: 'Elden Ring', cover: 'co4jni' },
  { name: 'Hades', cover: 'cob9kr' },
  { name: 'The Witcher 3: Wild Hunt', cover: 'coaarl' },
  { name: 'Portal 2', cover: 'co1rs4' },
  { name: 'Hollow Knight', cover: 'cobfzp' },
  { name: "Baldur's Gate III", cover: 'co670h' },
  { name: 'Rocket League', cover: 'cocyri' },
  { name: 'Disco Elysium', cover: 'co1sfj' },
  { name: 'Red Dead Redemption 2', cover: 'co1q1f' },
  { name: 'Celeste', cover: 'cob9dh' },
  { name: 'Factorio', cover: 'co1tfy' },
].map((g) => ({ ...g, cover: `https://images.igdb.com/igdb/image/upload/t_cover_big/${g.cover}.jpg` }));
