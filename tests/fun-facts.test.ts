import { describe, expect, it } from 'vitest';
import { funFacts, homePlatforms, inputLean, ordinal } from '../src/funFacts';
import { launchPlatforms } from '../scripts/launch-platforms';
import { neutralScores, AXIS_IDS } from '../src/data/axes';
import type { Game } from '../src/types';

const game = (name: string, platforms: number[], genres: string[], year = 2015, ratingCount = 100, launch?: number[]): Game => ({
  id: name.length, name, slug: name, year, cover: null, genres, platforms, launch, series: null, ratingCount,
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
      ...Array.from({ length: 12 }, (_, i) => ({ game: game(`PC game ${i}`, [6, 48], ['Adventure'], 2016, 500 + i, [6]), match: 90 })),
      { game: game('Old one', [7], ['Platform'], 1998, 40), match: 85 },
    ];
    const facts = Object.fromEntries(funFacts(matches).map((f) => [f.id, f.value]));
    expect(facts.platform).toBe('PC');
    expect(facts.console).toBe('PlayStation 4');
    expect(facts.generation).toBe('5th gen'); // PS4 ports of PC games don't count, the PS1 launch does
    expect(facts.era).toBe('The 2010s');
    expect(facts.gem).toBe('Old one');
    expect(facts.input).toBeDefined();
  });
  it('counts the generation a game launched in, not later re-releases', () => {
    // Launched on PS3 + Xbox 360, re-released on PS4/Xbox One/PS5/Series X|S.
    const gta = (i: number) => game(`GTA ${i}`, [9, 12, 48, 49, 167, 169, 6], ['Shooter'], 2013, 100, [9, 12]);
    const matches = Array.from({ length: 12 }, (_, i) => ({ game: gta(i), match: 90 }));
    const facts = Object.fromEntries(funFacts(matches).map((f) => [f.id, f.value]));
    expect(facts.generation).toBe('7th gen');
    expect(facts.platform).not.toBe('PC');
  });
  it('counts PC only for games that launched PC-only or are still PC-only', () => {
    expect(homePlatforms(game('Stardew', [6, 14, 3, 48, 130], ['Simulator'], 2016, 100, [6, 3]))).toEqual(['PC']);
    expect(homePlatforms(game('Still PC', [6, 14], ['Strategy'], 2016, 100, [6]))).toEqual(['PC']);
    expect(homePlatforms(game('Multi launch', [6, 48, 49], ['Shooter'], 2016, 100, [6, 48, 49]))).toEqual(['PlayStation 4', 'Xbox One']);
    expect(homePlatforms(game('Console first', [48, 6], ['Action'], 2016, 100, [48]))).toEqual(['PlayStation 4']);
  });
  it('picks launch platforms from IGDB release dates', () => {
    const day = 86400, launch = 1_600_000_000;
    const releases = [
      { platform: 6, date: launch - 600 * day, status: { name: 'Early Access' } },
      { platform: 6, date: launch, status: { name: 'Full Release' } },
      { platform: 130, date: launch + 30 * day },
      { platform: 48, date: launch + 330 * day },
      { platform: 41, date: launch, status: { name: 'Cancelled' } },
      { platform: 167, date_format: 7 },
    ];
    expect(launchPlatforms(releases, launch)).toEqual([6, 130]);
    expect(launchPlatforms([], launch)).toBeNull();
  });
  it('uses the quiz answer for input when there is one', () => {
    const matches = Array.from({ length: 12 }, (_, i) => ({ game: game(`G${i}`, [48], ['Fighting']), match: 90 }));
    const input = funFacts(matches, { input: 90 }).find((f) => f.id === 'input')!;
    expect(input.value).toBe('Mouse & keyboard');
    expect(input.detail).toMatch(/answers/);
  });
});
