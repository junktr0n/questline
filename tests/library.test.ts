import { describe, expect, it } from 'vitest';
import { browse, EMPTY_QUERY, genreFit, genreStats, matchesQuery, normalize, parseQuery, queryString, similarGames } from '../src/library';
import { placeLabels } from '../src/pages';
import type { AxisScores, Game } from '../src/types';

const axes = (v: number, over: Partial<AxisScores> = {}): AxisScores => ({
  social: v, rivalry: v, narrative: v, freedom: v, challenge: v, art: v,
  commitment: v, pace: v, replay: v, modding: v, setting: v, mood: v, ...over,
});
let nextId = 1;
const game = (name: string, extra: Partial<Game> = {}): Game => ({
  id: nextId++, name, slug: normalize(name).replace(/ /g, '-'), year: 2010, cover: null, genres: ['Adventure'],
  series: null, ratingCount: 100, axes: axes(50), confidence: axes(1), ...extra,
});

describe('search', () => {
  it('ignores accents, case and punctuation, and matches word starts', () => {
    const g = game('Pokémon: Red Version', { series: 'Pokémon' });
    expect(matchesQuery(g, 'pokemon red')).toBe(true);
    expect(matchesQuery(g, 'POKE')).toBe(true);
    expect(matchesQuery(g, 'emon')).toBe(false);
    expect(matchesQuery(g, '')).toBe(true);
  });
  it('ranks exact and starts-with title hits first', () => {
    const list = [game('Super Zelda Fan Game', { ratingCount: 900 }), game('Zelda II', { ratingCount: 10 }), game('Zelda', { ratingCount: 5 })];
    expect(browse(list, { ...EMPTY_QUERY, q: 'zelda' }).map((g) => g.name)).toEqual(['Zelda', 'Zelda II', 'Super Zelda Fan Game']);
  });
});

describe('filters', () => {
  const list = [
    game('A', { genres: ['Puzzle'], platforms: [6], year: 1995, ratingCount: 5 }),
    game('B', { genres: ['Shooter'], platforms: [48], year: 2015, ratingCount: 50, series: 'Bee' }),
    game('C', { genres: ['Puzzle', 'Indie'], platforms: [130], year: 2018, ratingCount: 500 }),
  ];
  it('filters by genre, platform family, decade and series', () => {
    expect(browse(list, { ...EMPTY_QUERY, genre: 'Puzzle' }).map((g) => g.name)).toEqual(['C', 'A']);
    expect(browse(list, { ...EMPTY_QUERY, platform: 'playstation' }).map((g) => g.name)).toEqual(['B']);
    expect(browse(list, { ...EMPTY_QUERY, decade: '2010' }).map((g) => g.name)).toEqual(['C', 'B']);
    expect(browse(list, { ...EMPTY_QUERY, series: 'Bee' }).map((g) => g.name)).toEqual(['B']);
  });
  it('sorts by year, name and match', () => {
    expect(browse(list, { ...EMPTY_QUERY, sort: 'oldest' }).map((g) => g.name)).toEqual(['A', 'B', 'C']);
    expect(browse(list, { ...EMPTY_QUERY, sort: 'name' }).map((g) => g.name)).toEqual(['A', 'B', 'C']);
    const match = new Map([[list[0].id, 90], [list[1].id, 70], [list[2].id, 80]]);
    expect(browse(list, { ...EMPTY_QUERY, sort: 'match' }, (g) => match.get(g.id)!).map((g) => g.name)).toEqual(['A', 'C', 'B']);
  });
  it('round-trips the query through the URL', () => {
    const q = { ...EMPTY_QUERY, q: 'dark souls', genre: "Hack and slash/Beat 'em up", sort: 'newest' as const };
    expect(parseQuery(queryString(q).slice(1))).toEqual(q);
    expect(queryString(EMPTY_QUERY)).toBe('');
    expect(parseQuery('sort=bogus').sort).toBe('popular');
  });
});

describe('genres', () => {
  const list = [
    ...Array.from({ length: 6 }, (_, i) => game(`Hard ${i}`, { genres: ['Soulslike'], axes: axes(50, { challenge: 95 }), series: i < 3 ? 'Souls' : null })),
    ...Array.from({ length: 6 }, (_, i) => game(`Cozy ${i}`, { genres: ['Farming'], axes: axes(50, { mood: 5 }) })),
    game('Lonely', { genres: ['Rare'] }),
  ];
  it('computes counts, averages and the standout axis, skipping tiny genres', () => {
    const stats = genreStats(list);
    expect(stats.map((s) => s.name).sort()).toEqual(['Farming', 'Soulslike']);
    const souls = stats.find((s) => s.name === 'Soulslike')!;
    expect(souls.count).toBe(6);
    expect(souls.slug).toBe('soulslike');
    expect(souls.axes.challenge).toBe(95);
    expect(souls.signature[0]).toMatchObject({ axis: 'challenge' });
    expect(souls.signature[0].gap).toBeGreaterThan(0);
    expect(souls.series[0]).toEqual({ name: 'Souls', count: 3 });
    expect(souls.peakDecade).toBe(2010);
  });
  it('ranks genre fit by the average of each genre\'s best matches', () => {
    const matches = list.map((g) => ({ game: g, match: g.genres[0] === 'Farming' ? 90 : 60 })).sort((a, b) => b.match - a.match);
    const fit = genreFit(matches);
    expect(fit.map((f) => f.genre)).toEqual(['Farming', 'Soulslike']);
    expect(fit[0].fit).toBe(90);
  });
});

describe('similar games', () => {
  it('finds the closest profiles, leaving out the game itself and its series', () => {
    const base = game('Base', { axes: axes(50, { challenge: 90 }), series: 'X' });
    const sameSeries = game('Base 2', { axes: axes(50, { challenge: 90 }), series: 'X' });
    const close = game('Close', { axes: axes(50, { challenge: 85 }) });
    const far = game('Far', { axes: axes(50, { challenge: 10, mood: 0 }) });
    const out = similarGames(base, [base, sameSeries, close, far], 2);
    expect(out.map((s) => s.game.name)).toEqual(['Close', 'Far']);
    expect(out[0].similarity).toBeGreaterThan(out[1].similarity);
  });
});

describe('genre map labels', () => {
  it('moves a label off a neighbor sitting right of its dot', () => {
    const sides = placeLabels([{ x: 0, y: 0 }, { x: 6, y: 0 }], ['Adventure', 'RPG']);
    expect(sides[0]).not.toBe('right');
  });
  it('keeps labels inside the plane at the right edge', () => {
    expect(placeLabels([{ x: 48, y: 0 }], ['Shooter'])[0]).not.toBe('right');
  });
});
