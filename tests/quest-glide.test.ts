import { describe, expect, it } from 'vitest';
import { springStep } from '../src/questMap';

const run = (x: number, v: number, target: number, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) [x, v] = springStep(x, v, target, 1 / 60);
  return [x, v];
};

describe('minimap orb spring', () => {
  it('settles on the target without overshooting', () => {
    let x = 0, v = 0, max = 0;
    for (let i = 0; i < 120; i++) { [x, v] = springStep(x, v, 10, 1 / 60); max = Math.max(max, x); }
    expect(max).toBeLessThanOrEqual(10.01);
    expect(x).toBeCloseTo(10, 1);
  });

  it('keeps its speed when the target moves mid-walk', () => {
    const [x, v] = run(0, 0, 3, 0.15);
    expect(v).toBeGreaterThan(0);
    const [, v2] = springStep(x, v, 6, 1 / 60);
    expect(v2).toBeGreaterThan(v); // pushed further along, never reset to a standstill
  });

  it('caps the speed on long trips', () => {
    const [, v] = springStep(0, 0, 100, 1 / 60);
    const [, v2] = run(0, v, 100, 0.5);
    expect(Math.abs(v2)).toBeLessThanOrEqual(55);
  });
});
