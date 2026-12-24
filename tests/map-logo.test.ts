import { describe, expect, it } from 'vitest';
import { SUMMIT, TRAIL, groundHeight, project } from '../src/mapLogo';

describe('map logo', () => {
  it('keeps the quest trail on dry land from the shore to the summit', () => {
    for (let i = 1; i < TRAIL.length; i++) {
      for (let t = 0; t <= 1; t += 0.1) {
        const x = TRAIL[i - 1][0] + (TRAIL[i][0] - TRAIL[i - 1][0]) * t;
        const z = TRAIL[i - 1][1] + (TRAIL[i][1] - TRAIL[i - 1][1]) * t;
        expect(groundHeight(x, z)).toBeGreaterThan(0);
      }
    }
    expect(groundHeight(...TRAIL[0])).toBeLessThan(0.1);
  });

  it('puts the marker on the highest ground', () => {
    let top = -1;
    for (let x = -1; x <= 1; x += 0.05) for (let z = -1; z <= 1; z += 0.05) top = Math.max(top, groundHeight(x, z));
    expect(groundHeight(...SUMMIT)).toBeGreaterThan(top - 0.05);
  });

  it('stays inside its canvas at every angle', () => {
    for (let a = 0; a < Math.PI * 2; a += 0.05) {
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) expect(Math.abs(project(x, 0, z, a).x)).toBeLessThan(1.46);
    }
  });
});
