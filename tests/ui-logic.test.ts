import { describe, expect, it } from 'vitest';
import { neutralScores } from '../src/data/axes';
import { SHORT_QUIZ } from '../src/data/questions';
import { interleave } from '../src/quizOrder';
import { resultDescription } from '../src/scoring';
import { decodeScores, encodeScores } from '../src/share';

describe('interleave', () => {
  it('keeps every question and never repeats an axis back to back', () => {
    const order = interleave(SHORT_QUIZ);
    expect(order.map((q) => q.id).sort((a, b) => a - b)).toEqual(SHORT_QUIZ.map((q) => q.id));
    for (let i = 1; i < order.length; i++) {
      expect(order[i].effects[0].axis).not.toBe(order[i - 1].effects[0].axis);
    }
  });
});

describe('share codes', () => {
  it('round-trips scores and unanswered axes', () => {
    const scores = { ...neutralScores(), social: 92, mood: 0, art: 100, pace: 33.4 };
    const code = encodeScores(scores, ['modding']);
    expect(code).toHaveLength(24);
    const back = decodeScores(code)!;
    expect(back.scores.social).toBe(92);
    expect(back.scores.mood).toBe(0);
    expect(back.scores.art).toBe(100);
    expect(back.scores.pace).toBe(33);
    expect(back.unanswered).toEqual(['modding']);
  });
  it('rejects bad codes', () => {
    expect(decodeScores('nope')).toBeNull();
    expect(decodeScores('zz'.repeat(11) + '9z')).toBeNull(); // 9z = 359 > 100
  });
});

describe('resultDescription', () => {
  it('describes the two strongest poles', () => {
    expect(resultDescription({ ...neutralScores(), mood: 5, freedom: 80 })).toBe(
      "You're after calm, cozy vibes, and drawn to open worlds and freedom.",
    );
  });
});
