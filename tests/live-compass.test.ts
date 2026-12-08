import { describe, expect, it } from 'vitest';
import { SHORT_QUIZ } from '../src/data/questions';
import { interleave } from '../src/quizOrder';
import { compassPath, easeOutBack, liveCaption, planeXY } from '../src/liveCompass';
import { compassPoint } from '../src/compass';
import { scoreAnswers, type Answers } from '../src/scoring';

const ORDER = interleave(SHORT_QUIZ);

describe('live compass', () => {
  it('starts in the middle with no answers', () => {
    const path = compassPath(SHORT_QUIZ, ORDER, {}, 0);
    expect(path).toEqual([{ x: 0, y: 0 }]);
    expect(liveCaption(path)).toBe('Answer to start drifting');
    expect(planeXY(path[0])).toEqual([50, 50]);
  });

  it('adds one point per answered question and ends exactly where the results compass will', () => {
    const answers: Answers = {};
    ORDER.forEach((q, i) => { answers[q.id] = i % 3 === 0 ? 2 : i % 3 === 1 ? -1 : null; });
    const path = compassPath(SHORT_QUIZ, ORDER, answers, ORDER.length);
    expect(path).toHaveLength(ORDER.length + 1);
    const final = scoreAnswers(SHORT_QUIZ, answers);
    const end = path[path.length - 1];
    const res = compassPoint(final.scores, final.unanswered);
    expect(Math.hypot(end.x - res.x, end.y - res.y)).toBeLessThan(0.001);
  });

  it('nudges the dot on the first answer instead of flinging it to the edge', () => {
    const i = ORDER.findIndex((q) => q.effects.some((e) => e.axis === 'challenge'));
    const path = compassPath(SHORT_QUIZ, ORDER, { [ORDER[i].id]: 2 }, i + 1);
    const p = path[i + 1];
    expect(Math.hypot(p.x, p.y)).toBeGreaterThan(0);
    expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeLessThan(25);
  });

  it('ignores answers past the current question (kept after going back)', () => {
    const answers: Answers = {};
    ORDER.forEach((q) => { answers[q.id] = 2; });
    const two = compassPath(SHORT_QUIZ, ORDER, answers, 2);
    const onlyTwo = compassPath(SHORT_QUIZ, ORDER, { [ORDER[0].id]: 2, [ORDER[1].id]: 2 }, 2);
    expect(two).toEqual(onlyTwo);
  });

  it('keeps the dot on the plane and names the quadrant', () => {
    expect(planeXY({ x: 50, y: -50 })).toEqual([96, 96]);
    expect(liveCaption([{ x: 0, y: 0 }, { x: -30, y: 30 }])).toBe('Drifting to Storybook');
    expect(liveCaption([{ x: 0, y: 0 }, { x: 2, y: -3 }])).toBe('Holding the middle');
  });

  it('eases from 0 to 1 with a small overshoot', () => {
    expect(easeOutBack(0)).toBeCloseTo(0);
    expect(easeOutBack(1)).toBeCloseTo(1);
    expect(Math.max(...Array.from({ length: 50 }, (_, i) => easeOutBack(i / 49)))).toBeGreaterThan(1);
  });
});
