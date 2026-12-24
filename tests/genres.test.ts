import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GENRES, inGenre } from '../src/data/genres';
import { cleanGenres, GENRE_FIXES, NARROW_GENRES, narrowGenres, type TaggedForGenre } from '../scripts/genres';
import { GENRE_AXES } from '../scripts/genre-axes';
import type { Game } from '../src/types';

const games = JSON.parse(readFileSync(new URL('../public/games.json', import.meta.url), 'utf8')) as Game[];
const genresOf = (slug: string) => games.find((g) => g.slug === slug)!.genres;

describe('cleanGenres', () => {
  it('removes and adds hand-checked genres', () => {
    expect(cleanGenres('x', ['Fighting', 'Shooter'], { x: { remove: ['Fighting'], add: ['Arcade'] } })).toEqual(['Shooter', 'Arcade']);
  });
  it('lists sports, racing and fighting games under what they are', () => {
    expect(cleanGenres('fifa', ['Sport', 'Simulator'], {})).toEqual(['Sport']);
    expect(cleanGenres('dirt', ['Racing', 'Sport', 'Simulator'], {})).toEqual(['Racing', 'Simulator']);
    expect(cleanGenres('tekken', ['Fighting', 'Adventure'], {})).toEqual(['Fighting']);
  });
  it('lets a hand-checked genre beat the rules', () => {
    expect(cleanGenres('fm', ['Sport', 'Simulator'], { fm: { add: ['Simulator'] } })).toEqual(['Sport', 'Simulator']);
  });
  it('puts every RTS and turn-based strategy game under Strategy', () => {
    expect(cleanGenres('rts', ['Real Time Strategy (RTS)'], {})).toContain('Strategy');
  });
  it('never leaves a game without a genre', () => {
    expect(cleanGenres('x', ['Fighting'], { x: { remove: ['Fighting'] } })).toEqual(['Fighting']);
  });
});

describe('narrowGenres', () => {
  const tagged = (extra: Partial<TaggedForGenre>): TaggedForGenre => ({ slug: 'x', genres: [], themes: [], modes: [], perspectives: [], keywords: [], ...extra });
  it('splits shooters by how they play', () => {
    const shooter = (extra: Partial<TaggedForGenre>) => narrowGenres(tagged({ genres: ['Shooter', 'Indie'], ...extra }));
    expect(shooter({ perspectives: ['First person'] })).toEqual(['First-person shooter']);
    expect(shooter({ perspectives: ['Third person'] })).toEqual(['Third-person shooter']);
    expect(shooter({ genres: ['Shooter', 'Platform'], perspectives: ['Side view'] })).toEqual(['Run and gun']);
  });
  it('uses Adventure only when nothing sharper fits', () => {
    expect(narrowGenres(tagged({ genres: ['Adventure', 'Point-and-click'] }))).toEqual(['Point-and-click']);
    expect(narrowGenres(tagged({ genres: ['Adventure'], themes: ['Action'] }))).toEqual(['Action-adventure']);
  });
  it('lets a hand-checked list win', () => {
    expect(narrowGenres(tagged({ genres: ['Shooter'] }), { x: ['Stealth'] })).toEqual(['Stealth']);
  });
});

describe('games.json genres', () => {
  it('only uses known genres, one to three per game', () => {
    const odd = games.filter((g) => g.genres.length < 1 || g.genres.length > 3 || g.genres.some((x) => !GENRES.includes(x)));
    expect(odd.map((g) => g.slug)).toEqual([]);
  });
  it('has every hand-checked list applied, and none for games outside the library', () => {
    const bySlug = new Map(games.map((g) => [g.slug, g.genres.join()]));
    expect(Object.entries(NARROW_GENRES).filter(([slug, list]) => bySlug.get(slug) !== list.join())).toEqual([]);
    expect(Object.keys(GENRE_FIXES).filter((s) => !bySlug.has(s))).toEqual([]);
  });
  it('keeps every genre narrow, but big enough for a page', () => {
    for (const genre of GENRES) {
      const share = games.filter((g) => g.genres.includes(genre)).length;
      expect(share, genre).toBeGreaterThanOrEqual(5);
      expect(share / games.length, genre).toBeLessThan(0.1);
    }
  });
  it('gives every genre axis values', () => {
    expect(Object.keys(GENRE_AXES).sort()).toEqual([...GENRES].sort());
  });
  it('sorts well-known games correctly', () => {
    expect(genresOf('everspace')).toEqual(['Roguelike', 'Flight & space combat']);
    expect(genresOf('hollow-knight')).toEqual(['Metroidvania']);
    expect(genresOf('stardew-valley')).toEqual(['Life & farming sim']);
    expect(genresOf('street-fighter-ii')).toEqual(['Fighting']);
    expect(genresOf('the-last-of-us')).toEqual(['Cinematic adventure', 'Third-person shooter']);
    expect(genresOf('resident-evil-2')).toEqual(['Survival horror']);
    expect(genresOf('soma')).toEqual(['Psychological horror']);
    expect(genresOf('dead-by-daylight')).toEqual(['Multiplayer horror']);
  });
});

describe('genre families', () => {
  it('finds a game by genre or by family', () => {
    expect(inGenre({ genres: ['Tactical shooter'] }, 'Shooters')).toBe(true);
    expect(inGenre({ genres: ['Tactical shooter'] }, 'Tactical shooter')).toBe(true);
    expect(inGenre({ genres: ['Tactical shooter'] }, 'RPGs')).toBe(false);
  });
});
