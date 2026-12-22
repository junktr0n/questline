import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cleanGenres, GENRE_FIXES, scoringGenres } from '../scripts/genres';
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
  it('scores without wrong genres that would skew the profile, but keeps secondary ones', () => {
    const fixes = { x: { remove: ['Fighting', 'Puzzle'], add: ['Arcade'] } };
    expect(scoringGenres('x', ['Fighting', 'Puzzle', 'Shooter'], fixes)).toEqual(['Puzzle', 'Shooter', 'Arcade']);
  });
});

describe('games.json genres', () => {
  it('has the rules and fixes applied to every game', () => {
    const stale = games.filter((g) => [...cleanGenres(g.slug, g.genres)].sort().join() !== [...g.genres].sort().join());
    expect(stale.map((g) => g.slug)).toEqual([]);
  });
  it('only has fixes for games in the library', () => {
    const slugs = new Set(games.map((g) => g.slug));
    expect(Object.keys(GENRE_FIXES).filter((s) => !slugs.has(s))).toEqual([]);
  });
  it('sorts the reported games correctly', () => {
    expect(genresOf('everspace')).not.toContain('Fighting');
    expect(genresOf('everspace')).toContain('Shooter');
    expect(genresOf('mass-effect-3')).not.toContain('Strategy');
    expect(genresOf('mafia')).not.toContain('Fighting');
    expect(genresOf('street-fighter-ii')).toContain('Fighting');
  });
});
