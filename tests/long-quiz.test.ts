import { describe, expect, it } from 'vitest';
import { AXIS_IDS, neutralScores } from '../src/data/axes';
import { LONG_QUIZ, SHORT_QUIZ } from '../src/data/questions';
import { TRAIT_IDS } from '../src/data/traits';
import { interleave, mainKey } from '../src/quizOrder';
import { scoreAnswers, type Answers } from '../src/scoring';
import { decodeScores, encodeScores } from '../src/share';

describe('long quiz data', () => {
  it('has 100 statements with unique ids and unique wording', () => {
    expect(LONG_QUIZ).toHaveLength(100);
    expect(new Set(LONG_QUIZ.map((q) => q.id)).size).toBe(100);
    expect(new Set(LONG_QUIZ.map((q) => q.text.toLowerCase())).size).toBe(100);
  });
  it('includes every short-quiz statement unchanged', () => {
    for (const q of SHORT_QUIZ) expect(LONG_QUIZ).toContainEqual(q);
  });
  it('asks about every axis at least 7 times, from both directions', () => {
    for (const id of AXIS_IDS) {
      const main = LONG_QUIZ.filter((q) => q.effects.some((e) => e.axis === id && e.weight === 1));
      expect(main.length, id).toBeGreaterThanOrEqual(7);
      expect(new Set(main.map((q) => q.effects.find((e) => e.axis === id)!.direction)).size, id).toBe(2);
    }
  });
  it('asks about every trait at least 4 times, from both directions', () => {
    for (const id of TRAIT_IDS) {
      const main = LONG_QUIZ.filter((q) => q.traits?.some((t) => t.trait === id && t.weight === 1));
      expect(main.length, id).toBeGreaterThanOrEqual(4);
      expect(new Set(main.map((q) => q.traits!.find((t) => t.trait === id)!.direction)).size, id).toBe(2);
    }
  });
  it('never puts the same axis or trait back to back', () => {
    const order = interleave(LONG_QUIZ);
    expect(order.map((q) => q.id).sort((a, b) => a - b)).toEqual(LONG_QUIZ.map((q) => q.id));
    for (let i = 1; i < order.length; i++) expect(mainKey(order[i]), `position ${i}`).not.toBe(mainKey(order[i - 1]));
  });
});

describe('trait scoring', () => {
  it('scores traits like axes and leaves skipped traits out', () => {
    // 86: controller (-1), 87: mouse aim (+1). Strongly disagree with 86, agree with 87 -> (2 + 1) / 4.
    const answers: Answers = { 86: -2, 87: 1, 92: null };
    const profile = scoreAnswers(LONG_QUIZ, answers);
    expect(profile.traits?.input).toBeCloseTo(50 + (50 * 3) / 4);
    expect(profile.traits?.era).toBeUndefined();
    expect(profile.traits?.portable).toBeUndefined();
  });
  it('applies half-weight trait extras on axis statements', () => {
    const profile = scoreAnswers(LONG_QUIZ, { 54: 2 }); // pixel art: art +1, era -0.5
    expect(profile.scores.art).toBe(100);
    expect(profile.traits?.era).toBe(0);
  });
  it('gives short-quiz profiles no traits', () => {
    expect(scoreAnswers(SHORT_QUIZ, { 1: 2 }).traits).toBeUndefined();
  });
});

describe('share codes with traits', () => {
  it('keeps short-quiz codes at 24 characters', () => {
    expect(encodeScores(neutralScores(), [], {})).toHaveLength(24);
  });
  it('round-trips traits, with zz for unanswered ones', () => {
    const code = encodeScores({ ...neutralScores(), social: 80 }, [], { input: 12.6, portable: 100 });
    expect(code).toMatch(/^[0-9a-z]{24}-[0-9a-z]{6}$/);
    const back = decodeScores(code)!;
    expect(back.scores.social).toBe(80);
    expect(back.traits).toEqual({ input: 13, portable: 100 });
  });
  it('reads an all-skipped trait part as an empty set', () => {
    expect(decodeScores(`${'1e'.repeat(12)}-zzzzzz`)!.traits).toEqual({});
  });
  it('rejects malformed trait parts', () => {
    const base = '1e'.repeat(12);
    expect(decodeScores(`${base}-zz`)).toBeNull();
    expect(decodeScores(`${base}-9z0000`)).toBeNull();
    expect(decodeScores(`${base}-000000-00`)).toBeNull();
  });
});
