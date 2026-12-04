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

describe('home page title banner', () => {
  it('shows 24 distinct titles built like real results', async () => {
    const { showcaseTitles, TITLE_WORDS } = await import('../src/data/titles');
    const titles = showcaseTitles();
    expect(titles).toHaveLength(24);
    expect(new Set(titles.map((t) => t.title)).size).toBe(24);
    for (const t of titles) {
      const [, adjective, noun] = t.title.match(/^The (\S+) (\S+)$/)!;
      const adjAxis = Object.entries(TITLE_WORDS).find(([, p]) => p.some((w) => w.adjective === adjective))![0];
      const nounAxis = Object.entries(TITLE_WORDS).find(([, p]) => p.some((w) => w.noun === noun))![0];
      expect(adjAxis).toBe(t.axis);
      expect(nounAxis).not.toBe(adjAxis);
    }
  });
});

describe('pickShowcase', () => {
  it('returns distinct games with covers only', async () => {
    const { pickShowcase } = await import('../src/data/showcase');
    const games = Array.from({ length: 50 }, (_, i) => ({ name: `G${i}`, cover: i % 5 === 0 ? null : `c${i}.jpg` }));
    const picked = pickShowcase(games, 12);
    expect(picked).toHaveLength(12);
    expect(new Set(picked.map((g) => g.name)).size).toBe(12);
    expect(picked.every((g) => g.cover)).toBe(true);
  });
  it('gives different picks on different calls', async () => {
    const { pickShowcase } = await import('../src/data/showcase');
    const games = Array.from({ length: 5000 }, (_, i) => ({ name: `G${i}`, cover: `c${i}.jpg` }));
    const a = pickShowcase(games).map((g) => g.name).join();
    const b = pickShowcase(games).map((g) => g.name).join();
    expect(a).not.toBe(b);
  });
});
