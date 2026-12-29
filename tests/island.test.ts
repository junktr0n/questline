import { describe, expect, it } from 'vitest';
import { AXIS_IDS, neutralScores } from '../src/data/axes';
import { distanceToPath, heightAt, planIsland, random, shoreRadius } from '../src/island';
import type { PlayerProfile } from '../src/scoring';
import type { AxisId, AxisScores } from '../src/types';

const player = (scores: Partial<AxisScores> = {}, unanswered: AxisId[] = []): PlayerProfile => ({ scores: { ...neutralScores(), ...scores }, unanswered });

/** Players with every axis pushed to one side or the other, in many mixes. */
const extremes = Array.from({ length: 150 }, (_, n) => {
  const rnd = random(n);
  return player(Object.fromEntries(AXIS_IDS.map((id) => [id, rnd() < 0.5 ? Math.round(rnd() * 25) : Math.round(75 + rnd() * 25)])));
});

describe('island', () => {
  it('is the same for the same scores and different for others', () => {
    expect(planIsland(player({ mood: 80, social: 20 }))).toEqual(planIsland(player({ mood: 80, social: 20 })));
    expect(planIsland(player({ mood: 80 })).seed).not.toBe(planIsland(player({ mood: 81 })).seed);
  });

  it('says something about all 12 axes, in order', () => {
    for (const p of extremes) {
      const { traits } = planIsland(p);
      expect(traits.map((t) => t.axis)).toEqual(AXIS_IDS);
      expect(traits.every((t) => t.pole && t.text)).toBe(true);
    }
  });

  it('gives a balanced player no landmarks, and tells skipped axes apart', () => {
    const { sites, traits } = planIsland(player({}, ['mood']));
    expect(sites).toEqual([]);
    expect(traits.every((t) => t.pole === null && !t.spot)).toBe(true);
    expect(traits.find((t) => t.axis === 'mood')!.text).toMatch(/not answered/);
    expect(traits.find((t) => t.axis === 'social')!.text).toMatch(/balanced/);
  });

  it('puts every landmark on dry, level ground without piling them up', () => {
    let crowded = 0;
    for (const p of extremes) {
      const plan = planIsland(p);
      for (const [i, s] of plan.sites.entries()) {
        expect(heightAt(plan, s.x, s.z)).toBeGreaterThan(0.1);
        expect(Math.hypot(s.x, s.z)).toBeLessThan(shoreRadius(plan, s.x, s.z));
        for (const o of plan.sites.slice(i + 1)) {
          const gap = Math.hypot(s.x - o.x, s.z - o.z) - s.r - o.r;
          expect(gap).toBeGreaterThan(-0.6);
          if (gap < -0.15) crowded++;
        }
        if (plan.trail.length && distanceToPath(plan.trail, s.x, s.z) < s.r * 0.5) crowded++;
      }
    }
    expect(crowded).toBeLessThan(extremes.length * 0.05);
  });

  it('turns the axes into land', () => {
    const height = (challenge: number) => { const p = planIsland(player({ challenge })); return heightAt(p, p.peak.x, p.peak.z); };
    expect(height(100)).toBeGreaterThan(height(0) + 2);
    expect(planIsland(player({ freedom: 100 })).islets.length).toBe(5);
    expect(planIsland(player({ freedom: 0 })).trail.length).toBeGreaterThan(10);
    expect(planIsland(player({ challenge: 90, mood: 90 })).volcano).toBe(true);
    expect(planIsland(player({ challenge: 90, mood: 10 })).volcano).toBe(false);
    expect(planIsland(player({ social: 90 })).sites.map((s) => s.kind)).toEqual(['village']);
    expect(planIsland(player({ social: 10 })).sites.map((s) => s.kind)).toEqual(['cabin']);
  });
});
