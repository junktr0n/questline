import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  MAX_DIST, MIN_DIST, NO_FILTER, flight, frame, groundPoint, lit, mainFamily, pan, playerSpot, project, rareLimit,
  seriesTrail, unpack, viewProjection, zoomAt, distance, type Camera, type GalaxyData, type Vec3,
} from '../src/galaxyMath';
import type { Match } from '../src/scoring';
import type { Game } from '../src/types';

const read = (name: string) => JSON.parse(readFileSync(new URL(`../public/${name}`, import.meta.url), 'utf8'));
const library = read('games.json') as Game[];
const data = read('galaxy.json') as GalaxyData;
const W = 1200;
const H = 800;
const cam: Camera = { target: [1, 0, -2], yaw: 0.6, pitch: 0.6, dist: 12 };
const game = (id: number, extra: Partial<Game> = {}) => ({ id, name: `G${id}`, genres: ['Action-adventure'], year: 2005, series: null, ratingCount: 100, ...extra }) as Game;

describe('galaxy.json', () => {
  it('has a star for every game in the library (run npm run build-galaxy if this fails)', () => {
    expect(library.filter((g) => !data.stars[g.id]).map((g) => g.name)).toEqual([]);
    expect(Object.keys(data.stars)).toHaveLength(library.length);
  });
  it('puts games that play alike closer than games that do not', () => {
    const at = (slug: string) => unpack(data.stars[library.find((g) => g.slug === slug)!.id]);
    const souls = at('dark-souls');
    expect(distance(souls, at('dark-souls-iii'))).toBeLessThan(distance(souls, at('stardew-valley')));
    expect(distance(souls, at('dark-souls-iii'))).toBeLessThan(distance(souls, at('fifa-15')));
  });
});

describe('camera', () => {
  it('draws the target in the middle, moved by the shift', () => {
    const p = project(viewProjection(cam, W / H), cam.target, W, H)!;
    expect(p.x).toBeCloseTo(W / 2, 1);
    expect(p.y).toBeCloseTo(H / 2, 1);
    expect(p.depth).toBeCloseTo(cam.dist, 3);
    const s = project(viewProjection(cam, W / H, [0.1, 0.2]), cam.target, W, H)!;
    expect(s.x).toBeCloseTo(W * 0.6, 1);
    expect(s.y).toBeCloseTo(H * 0.3, 1);
  });
  it('hides points behind the camera', () => {
    expect(project(viewProjection({ ...cam, pitch: 0.2 }, W / H), [1 + 40 * Math.sin(0.6), 8, -2 + 40 * Math.cos(0.6)], W, H)).toBeNull();
  });
  it('finds the ground under a screen point (the reverse of project)', () => {
    for (const shift of [[0, 0], [-0.1, 0.15]] as [number, number][]) {
      const g = groundPoint(cam, 700, 520, W, H, shift)!;
      const p = project(viewProjection(cam, W / H, shift), g, W, H)!;
      expect(p.x).toBeCloseTo(700, 0);
      expect(p.y).toBeCloseTo(520, 0);
    }
  });
  it('zooms toward the pointer and stays in range', () => {
    const g = groundPoint(cam, 900, 500, W, H)!;
    const p = project(viewProjection(zoomAt(cam, 0.6, g), W / H), g, W, H)!;
    expect(p.x).toBeCloseTo(900, 0);
    expect(p.y).toBeCloseTo(500, 0);
    expect(zoomAt(cam, 0.0001, null).dist).toBe(MIN_DIST);
    expect(zoomAt(cam, 9999, null).dist).toBe(MAX_DIST);
  });
  it('pans so the stars follow the drag', () => {
    const before = project(viewProjection(cam, W / H), cam.target, W, H)!;
    const after = project(viewProjection(pan(cam, 50, 30, H), W / H), cam.target, W, H)!;
    expect(after.x - before.x).toBeGreaterThan(30);
    expect(after.y - before.y).toBeGreaterThan(15);
  });
  it('flies from one view to the other and turns the short way', () => {
    const to: Camera = { target: [5, 0, 5], yaw: 2 * Math.PI + 0.5, pitch: 0.4, dist: 4 };
    expect(flight(cam, to, 0)).toEqual(cam);
    const end = flight(cam, to, 1);
    expect(end.target).toEqual([5, 0, 5]);
    expect(end.dist).toBeCloseTo(4);
    expect(end.yaw).toBeCloseTo(0.5);
  });
  it('frames a set of points on screen', () => {
    const pts: Vec3[] = [[-5, 0, 0], [6, 1, 3], [0, 0, -7]];
    const m = viewProjection(frame(pts, cam, 0.5), 0.5);
    for (const p of pts) {
      const s = project(m, p, 400, 800)!;
      expect(s.x).toBeGreaterThan(0); expect(s.x).toBeLessThan(400);
      expect(s.y).toBeGreaterThan(0); expect(s.y).toBeLessThan(800);
    }
  });
});

describe('what lights up', () => {
  const games = [
    game(1, { genres: ['First-person shooter'], year: 1999, ratingCount: 30, series: 'A' }),
    game(2, { genres: ['Puzzle', 'Action-adventure'], year: 1991, series: 'A' }),
    game(3, { year: null, series: 'A', ratingCount: 500 }),
    game(4, { genres: ['Puzzle'], year: 2011 }),
  ];
  it('combines filters', () => {
    expect(lit(games, NO_FILTER, null)).toEqual([true, true, true, true]);
    expect(lit(games, { ...NO_FILTER, genre: 'Puzzle' }, null)).toEqual([false, true, false, true]);
    expect(lit(games, { ...NO_FILTER, genre: 'Puzzle', decade: '1990' }, null)).toEqual([false, true, false, false]);
    expect(lit(games, { ...NO_FILTER, mine: true }, [{ game: games[3], match: 90 } as Match])).toEqual([false, false, false, true]);
  });
  it('counts about a quarter of the real library as lesser known', () => {
    const limit = rareLimit(library);
    const n = library.filter((g) => g.ratingCount <= limit).length;
    expect(n / library.length).toBeGreaterThan(0.2);
    expect(n / library.length).toBeLessThan(0.35);
  });
  it('orders a series by year with undated games last', () => {
    expect(seriesTrail(games, 'A').map((g) => g.id)).toEqual([2, 1, 3]);
  });
  it('colors a game by the family of its sharpest genre', () => {
    expect(mainFamily(games[1]).name).toBe('Puzzle games');
    expect(mainFamily(game(9, { genres: [] })).name).toBe('Action');
  });
});

describe('places', () => {
  it('puts the player above their most central match, not in empty space', () => {
    expect(playerSpot([[0, 0, 0], [0.5, 0, 0], [1, 0, 0], [20, 0, 0]])).toEqual([0.5, 0.6, 0]);
    expect(playerSpot([])).toBeNull();
  });
});
