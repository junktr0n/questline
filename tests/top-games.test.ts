import { describe, expect, it } from 'vitest';
import { emptyTopNote, NO_FILTER, TOP_COUNT, topGames, topNote } from '../src/topGames';
import { favorites, type Match } from '../src/scoring';
import { AXIS_IDS } from '../src/data/axes';
import type { AxisScores, Game } from '../src/types';

const PC = 6, PS4 = 48, SWITCH = 130;
const fifty = Object.fromEntries(AXIS_IDS.map((id) => [id, 50])) as AxisScores;
let nextId = 1;
const m = (name: string, platforms: number[] | undefined, series: string | null = null): Match => ({
  game: { id: nextId++, name, slug: name, year: 2010, cover: null, genres: ['Adventure'], platforms, series, ratingCount: 1, axes: fifty, confidence: fifty } as Game,
  match: 100 - nextId / 100,
});
const names = (list: Match[]) => list.map((x) => x.game.name);

describe('top 20 filters', () => {
  it('shows the plain ranking without filters', () => {
    const all = Array.from({ length: 30 }, (_, i) => m(`g${i}`, [PC]));
    expect(topGames(all, NO_FILTER)).toEqual(all.slice(0, TOP_COUNT));
  });

  it('fills the list back up to 20 from further down the ranking', () => {
    const all = Array.from({ length: 60 }, (_, i) => m(`g${i}`, [i % 2 ? PS4 : PC]));
    const list = topGames(all, { platform: 'playstation', onePerSeries: false });
    expect(list).toHaveLength(20);
    expect(names(list).slice(0, 3)).toEqual(['g1', 'g3', 'g5']);
  });

  it('keeps only the best match of each series, and every game without a series', () => {
    const all = [m('Zelda 2', [SWITCH], 'Zelda'), m('Solo A', [PC]), m('Zelda 1', [SWITCH], 'Zelda'), m('Solo B', [PC])];
    expect(names(topGames(all, { platform: '', onePerSeries: true }))).toEqual(['Zelda 2', 'Solo A', 'Solo B']);
  });

  it('picks the best game of a series on the chosen platform, not the best overall', () => {
    const all = [m('Halo PC', [PC], 'Halo'), m('Halo Switch', [SWITCH], 'Halo'), m('Halo Switch 2', [SWITCH], 'Halo')];
    expect(names(topGames(all, { platform: 'nintendo', onePerSeries: true }))).toEqual(['Halo Switch']);
  });

  it('leaves out games with no known platform when a platform is chosen', () => {
    expect(topGames([m('Unknown', undefined)], { platform: 'pc', onePerSeries: false })).toEqual([]);
  });

  it('does not touch the ranking the favorites are read from', () => {
    const all = Array.from({ length: 40 }, (_, i) => m(`g${i}`, [i % 2 ? PS4 : PC], i < 10 ? 'Saga' : null));
    const before = favorites(all);
    topGames(all, { platform: 'pc', onePerSeries: true });
    expect(favorites(all)).toEqual(before);
  });

  it('explains an empty list by naming the platform', () => {
    expect(emptyTopNote({ platform: 'sega', onePerSeries: false })).toContain('Sega');
  });

  it('says what a filtered list holds, and nothing without filters', () => {
    expect(topNote(NO_FILTER, 20)).toBe('');
    expect(topNote({ platform: 'xbox', onePerSeries: true }, 12)).toBe('Your best 12 on Xbox, one per series.');
    expect(topNote({ platform: '', onePerSeries: true }, 20)).toBe('Your best 20, one per series.');
  });
});
