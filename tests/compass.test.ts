import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { compassPoint, findLandmarks, isCentrist, quadrantOf, sideLabel, COMPASS_LANDMARKS } from '../src/compass';
import { neutralScores } from '../src/data/axes';
import type { AxisScores, Game } from '../src/types';

const s = (o: Partial<AxisScores>) => ({ ...neutralScores(), ...o });

describe('gaming compass', () => {
  it('puts a neutral player in the middle as a centrist', () => {
    const p = compassPoint(neutralScores());
    expect(p).toEqual({ x: 0, y: 0 });
    expect(isCentrist(p)).toBe(true);
  });
  it('maps each corner to its quadrant', () => {
    expect(quadrantOf(compassPoint(s({ challenge: 10, mood: 10, narrative: 90, freedom: 10 }))).id).toBe('storybook');
    expect(quadrantOf(compassPoint(s({ challenge: 90, mood: 90, narrative: 90, freedom: 10 }))).id).toBe('gauntlet');
    expect(quadrantOf(compassPoint(s({ challenge: 10, mood: 10, freedom: 90, replay: 90 }))).id).toBe('homestead');
    expect(quadrantOf(compassPoint(s({ challenge: 90, rivalry: 90, freedom: 90, replay: 90 }))).id).toBe('battleground');
  });
  it('stays on the chart at the extremes', () => {
    const p = compassPoint(s({ challenge: 100, mood: 100, rivalry: 100, narrative: 0, freedom: 100, replay: 100, modding: 100 }));
    expect(p.x).toBeGreaterThan(45);
    expect(p.x).toBeLessThan(50);
    expect(p.y).toBeLessThan(-45);
    expect(p.y).toBeGreaterThan(-50);
  });
  it('ignores unanswered axes instead of pulling toward the middle', () => {
    const scores = s({ challenge: 90, mood: 50 });
    expect(compassPoint(scores, ['mood']).x).toBeGreaterThan(compassPoint(scores).x);
    expect(compassPoint(scores, ['challenge', 'mood', 'rivalry']).x).toBe(0);
  });
  it('labels sides', () => {
    expect(sideLabel(20, 'Chill', 'Hardcore')).toBe('40% Hardcore');
    expect(sideLabel(-10, 'Chill', 'Hardcore')).toBe('20% Chill');
    expect(sideLabel(1, 'Chill', 'Hardcore')).toBe('Balanced');
  });
  it('finds every landmark in the game data, and each sits in a sensible quadrant', () => {
    const games: Game[] = JSON.parse(readFileSync('public/games.json', 'utf8'));
    const marks = findLandmarks(games);
    expect(marks.map((m) => m.game.name)).toEqual(COMPASS_LANDMARKS.map((l) => l.name));
    const q = (name: string) => quadrantOf(marks.find((m) => m.game.name === name)!.point).id;
    expect(q('Stardew Valley')).toBe('homestead');
    expect(q('The Last of Us')).toBe('gauntlet');
    expect(q('Elden Ring')).toBe('battleground');
    expect(q('It Takes Two')).toBe('storybook');
  });
});

describe('compass placement reasons', () => {
  it('names the axes that actually push a point its way', async () => {
    const { compassReasons, reasonText } = await import('../src/compass');
    const r = compassReasons(s({ challenge: 95, mood: 90, narrative: 90, freedom: 15 }));
    expect(reasonText(r.x)).toMatch(/Hardcore: punishing difficulty and an intense mood/);
    expect(reasonText(r.y)).toMatch(/Authored: a strong story and guided|Authored: a strong story and linear paths/);
  });
  it('never gives a reason that pulls the other way, for every archetype', async () => {
    const { compassReasons, DRIVER_PHRASES } = await import('../src/compass');
    const { ARCHETYPES } = await import('../src/data/archetypes');
    const pullsTo = (phrase: string) => {
      for (const [axis, [lo, hi]] of Object.entries(DRIVER_PHRASES)) {
        if (phrase === hi || phrase === lo) {
          const up = phrase === hi;
          const x = ['challenge', 'mood', 'rivalry'].includes(axis);
          const sign = axis === 'narrative' || x ? 1 : -1;
          return { x, dir: up ? sign : -sign };
        }
      }
      throw new Error(`unknown phrase ${phrase}`);
    };
    for (const a of ARCHETYPES) {
      const p = compassPoint(a.scores);
      const r = compassReasons(a.scores);
      for (const [side, v] of [['x', p.x], ['y', p.y]] as const) {
        const reason = r[side];
        if (reason.label === 'Balanced' || !reason.because) continue;
        for (const phrase of reason.because.split(/, | and /)) {
          const d = pullsTo(phrase);
          expect(d.x).toBe(side === 'x');
          expect(d.dir).toBe(Math.sign(v));
        }
      }
    }
  });
  it('calls a centered point balanced', async () => {
    const { compassReasons, reasonText } = await import('../src/compass');
    expect(reasonText(compassReasons(neutralScores()).x)).toBe('Balanced: nothing pulls it far either way');
  });
});
