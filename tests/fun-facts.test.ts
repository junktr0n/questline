import { describe, expect, it } from 'vitest';
import { funFacts, inputLean, ordinal } from '../src/funFacts';
import { neutralScores, AXIS_IDS } from '../src/data/axes';
import type { Game } from '../src/types';

const game = (name: string, platforms: number[], genres: string[], year = 2015, ratingCount = 100): Game => ({
  id: name.length, name, slug: name, year, cover: null, genres, platforms, series: null, ratingCount,
  axes: neutralScores(), confidence: Object.fromEntries(AXIS_IDS.map((id) => [id, 1])) as Game['axes'],
});

describe('fun facts', () => {
  it('formats ordinals', () => {
    expect([1, 2, 3, 4, 8, 11, 12, 13, 21].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '8th', '11th', '12th', '13th', '21st']);
  });
  it('leans mouse for PC-only strategy and controller for console fighting games', () => {
    expect(inputLean(game('RTS', [6], ['Real Time Strategy (RTS)']))).toBeGreaterThan(1);
    expect(inputLean(game('Fighter', [48, 130], ['Fighting']))).toBeLessThan(-1);
  });
  it('finds platform, console, generation, era and gem', () => {
    const matches = [
      ...Array.from({ length: 12 }, (_, i) => ({ game: game(`PS4 game ${i}`, [6, 48], ['Adventure'], 2016, 500 + i), match: 90 })),
      { game: game('Old one', [7], ['Platform'], 1998, 40), match: 85 },
    ];
    const facts = Object.fromEntries(funFacts(matches).map((f) => [f.id, f.value]));
    expect(facts.platform).toBe('PC');
    expect(facts.console).toBe('PlayStation 4');
    expect(facts.generation).toBe('8th gen');
    expect(facts.era).toBe('The 2010s');
    expect(facts.gem).toBe('Old one');
    expect(facts.input).toBeDefined();
  });
  it('uses the quiz answer for input when there is one', () => {
    const matches = Array.from({ length: 12 }, (_, i) => ({ game: game(`G${i}`, [48], ['Fighting']), match: 90 }));
    const input = funFacts(matches, { input: 90 }).find((f) => f.id === 'input')!;
    expect(input.value).toBe('Mouse & keyboard');
    expect(input.detail).toMatch(/answers/);
  });
});
