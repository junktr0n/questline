import { describe, expect, it } from 'vitest';
import { IDLE_SPEED, SUMMIT, Spin, TOP_SPEED, TRAIL, groundHeight, project } from '../src/mapLogo';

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

describe('spinning the map logo', () => {
  const run = (spin: Spin, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 60) spin.step(1 / 60); };
  /** Drag at a steady speed for 200 ms, then let go after `pause` ms. */
  const flick = (spin: Spin, speed: number, pause = 0) => {
    spin.grab(0);
    for (let t = 10; t <= 200; t += 10) spin.drag(speed * 0.01, t);
    spin.release(200 + pause);
  };

  it('goes faster with every click, up to a limit, then settles', () => {
    const spin = new Spin();
    spin.push();
    const once = spin.speed;
    spin.push();
    expect(spin.speed).toBeGreaterThan(once);
    for (let i = 0; i < 30; i++) spin.push();
    expect(spin.speed).toBe(TOP_SPEED);
    run(spin, 25);
    expect(spin.speed).toBeCloseTo(IDLE_SPEED, 1);
  });

  it('keeps the speed and direction of a flick', () => {
    const spin = new Spin();
    flick(spin, -8);
    expect(spin.speed).toBeCloseTo(-8, 1);
    run(spin, 25);
    expect(spin.speed).toBeCloseTo(-IDLE_SPEED, 1);
  });

  it('stops when it is held still before letting go', () => {
    const spin = new Spin();
    for (let i = 0; i < 5; i++) spin.push();
    flick(spin, 8, 200);
    expect(spin.speed).toBe(0);
  });

  it('stands still while it is held, and a quick click carries on from before', () => {
    const spin = new Spin();
    spin.push();
    const { angle, speed } = spin;
    spin.grab(0);
    run(spin, 1);
    expect(spin.angle).toBe(angle);
    spin.resume();
    expect(spin.speed).toBe(speed);
  });
});
