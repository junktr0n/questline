import { describe, expect, it } from 'vitest';
import { AXIS_IDS, neutralScores } from '../src/data/axes';
import { SHORT_QUIZ } from '../src/data/questions';
import { favorites, matchGames, resultTitle, scoreAnswers, type Answers } from '../src/scoring';
import type { Game } from '../src/types';

describe('short quiz data', () => {
  it('has 30 statements with unique ids', () => {
    expect(SHORT_QUIZ).toHaveLength(30);
    expect(new Set(SHORT_QUIZ.map((q) => q.id)).size).toBe(30);
  });
  it('covers every axis at least twice', () => {
    for (const id of AXIS_IDS) {
      const n = SHORT_QUIZ.filter((q) => q.effects.some((e) => e.axis === id && e.weight === 1)).length;
      expect(n, id).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('scoreAnswers', () => {
  it('matches the worked example in the design doc (92% Social)', () => {
    const answers: Answers = { 1: -1, 2: 2, 3: 2 };
    const { scores } = scoreAnswers(SHORT_QUIZ, answers);
    expect(scores.social).toBeCloseTo(50 + (50 * 5) / 6);
    expect(Math.round(scores.social)).toBe(92);
  });
  it('treats skipped axes as 50 and reports them unanswered', () => {
    const { scores, unanswered } = scoreAnswers(SHORT_QUIZ, { 1: null });
    expect(scores.social).toBe(50);
    expect(unanswered).toContain('social');
  });
  it('applies half-weight extras', () => {
    const { scores } = scoreAnswers(SHORT_QUIZ, { 11: 2 });
    expect(scores.freedom).toBe(100);
    expect(scores.replay).toBe(100);
  });
});

describe('resultTitle', () => {
  it('uses the adjective of the strongest axis and noun of the second', () => {
    const s = { ...neutralScores(), mood: 5, freedom: 80 };
    expect(resultTitle(s)).toBe('The Cozy Explorer');
  });
  it('falls back to All-Rounder when nothing leans', () => {
    expect(resultTitle({ ...neutralScores(), pace: 55 })).toBe('The All-Rounder');
  });
});

const game = (name: string, axes: Partial<Game['axes']>, genres: string[], series: string | null = null): Game => ({
  id: name.length, name, slug: name, year: 2020, cover: null, genres, series, ratingCount: 100,
  axes: { ...neutralScores(), ...axes },
  confidence: Object.fromEntries(AXIS_IDS.map((id) => [id, 1])) as Game['axes'],
});

describe('matchGames and favorites', () => {
  const games = [
    game('Cozy Farm', { mood: 5, freedom: 85 }, ['Simulator'], 'Farm'),
    game('Cozy Farm 2', { mood: 10, freedom: 80 }, ['Simulator'], 'Farm'),
    game('Horror Shooter', { mood: 95, pace: 15 }, ['Shooter']),
  ];
  const profile = { scores: { ...neutralScores(), mood: 10, freedom: 85 }, unanswered: [] };
  it('ranks closer games higher', () => {
    const ranked = matchGames(profile, games).map((m) => m.game.name);
    expect(ranked.at(-1)).toBe('Horror Shooter');
  });
  it('picks favorite genre and series from top matches', () => {
    const fav = favorites(matchGames(profile, games), 2, 2);
    expect({ genre: fav.genre, series: fav.series }).toEqual({ genre: 'Simulator', series: 'Farm' });
    expect(fav.seriesGames.map((m) => m.game.series)).toEqual(['Farm', 'Farm']);
  });
});

describe('favorite genre scaling', () => {
  const m = (name: string, genres: string[], match = 80) => ({ game: game(name, {}, genres), match });
  // A library of 20, best match first: Adventure is on 16 games (80%), Puzzle on 4 (20%).
  const library = [
    m('Adv 0', ['Adventure'], 95),
    ...Array.from({ length: 4 }, (_, i) => m(`AdvPuz ${i}`, ['Adventure', 'Puzzle'], 90 - i)),
    ...Array.from({ length: 11 }, (_, i) => m(`Adv ${i + 1}`, ['Adventure'], 80 - i)),
    ...Array.from({ length: 4 }, (_, i) => m(`Other ${i}`, ['Racing'], 10)),
  ];
  it('divides by how common a genre is, so broad genres do not always win', () => {
    // Top 5: Adventure on all 5 but common; Puzzle on 4 and rare, so Puzzle wins despite the lower raw total.
    const fav = favorites(library, 5);
    expect(fav.genre).toBe('Puzzle');
    expect(fav.genreGames).toHaveLength(4);
  });
  it('only counts genres with at least 3 games in the top matches', () => {
    // Top 3 holds 2 Puzzle games, so Puzzle does not qualify and Adventure wins.
    expect(favorites(library, 3).genre).toBe('Adventure');
  });
  it('returns no genre when none has 3 games in the top matches', () => {
    expect(favorites(library, 2).genre).toBeNull();
  });
});
