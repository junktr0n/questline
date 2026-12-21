import type { Match } from './scoring';
import type { Game } from './types';

/*
 * Pure helpers for the game galaxy (#/galaxy): star colors, the orbit camera and its projection,
 * filters, series trails and the player's own spot. Drawing and input live in src/galaxy.ts;
 * star positions are made by scripts/build-galaxy.ts.
 */

// ---------- Genres ----------

export interface GalaxyGenre { name: string; short: string; hue: number }

/** Checked in this order, so a game's broad tags (Adventure) only decide its color when nothing sharper fits. */
export const GALAXY_GENRES: GalaxyGenre[] = [
  { name: 'Shooter', short: 'Shooter', hue: 8 },
  { name: 'Role-playing (RPG)', short: 'RPG', hue: 275 },
  { name: 'Platform', short: 'Platform', hue: 95 },
  { name: 'Puzzle', short: 'Puzzle', hue: 185 },
  { name: 'Strategy', short: 'Strategy', hue: 215 },
  { name: 'Simulator', short: 'Simulator', hue: 145 },
  { name: 'Sport', short: 'Sport', hue: 50 },
  { name: 'Racing', short: 'Racing', hue: 28 },
  { name: 'Fighting', short: 'Fighting', hue: 345 },
  { name: 'Arcade', short: 'Arcade', hue: 310 },
  { name: "Hack and slash/Beat 'em up", short: "Beat 'em up", hue: 0 },
  { name: 'Point-and-click', short: 'Point-and-click', hue: 165 },
  { name: 'Visual Novel', short: 'Visual novel', hue: 325 },
  { name: 'Music', short: 'Music', hue: 300 },
  { name: 'Adventure', short: 'Adventure', hue: 235 },
];

/** The one genre that colors a game's star. */
export function mainGenre(game: Pick<Game, 'genres'>): GalaxyGenre {
  return GALAXY_GENRES.find((g) => game.genres.includes(g.name)) ?? GALAXY_GENRES[GALAXY_GENRES.length - 1];
}

// ---------- Star positions ----------

export type Vec3 = [number, number, number];

/** public/galaxy.json: positions in hundredths, keyed by game id, and where each genre is densest. */
export interface GalaxyData {
  stars: Record<string, Vec3>;
  labels: Record<string, Vec3>;
}

export const unpack = (p: Vec3): Vec3 => [p[0] / 100, p[1] / 100, p[2] / 100];

export const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// ---------- Camera ----------

/** Orbits `target`: yaw turns around the vertical, pitch is the height angle above the plane. */
export interface Camera { target: Vec3; yaw: number; pitch: number; dist: number }

export const FOV = (44 * Math.PI) / 180;
export const MIN_DIST = 1.2;
export const MAX_DIST = 44;
const NEAR = 0.1;
const FAR = 200;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Keeps the camera above the plane, inside the zoom range and near the stars. */
export function clampCamera(c: Camera): Camera {
  return {
    target: [clamp(c.target[0], -16, 16), clamp(c.target[1], -4, 4), clamp(c.target[2], -16, 16)],
    yaw: c.yaw,
    pitch: clamp(c.pitch, 0.15, 1.5),
    dist: clamp(c.dist, MIN_DIST, MAX_DIST),
  };
}

function basis(c: Camera) {
  const cp = Math.cos(c.pitch);
  const back: Vec3 = [Math.sin(c.yaw) * cp, Math.sin(c.pitch), Math.cos(c.yaw) * cp];
  const right: Vec3 = [Math.cos(c.yaw), 0, -Math.sin(c.yaw)];
  const up: Vec3 = [
    back[1] * right[2] - back[2] * right[1],
    back[2] * right[0] - back[0] * right[2],
    back[0] * right[1] - back[1] * right[0],
  ];
  const eye: Vec3 = [c.target[0] + back[0] * c.dist, c.target[1] + back[1] * c.dist, c.target[2] + back[2] * c.dist];
  return { back, right, up, eye };
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * World to clip space, column-major for WebGL. `shift` moves the picture by a share of the screen
 * (x right, y up, 0-1), so a flown-to star is not hidden behind a panel.
 */
export function viewProjection(c: Camera, aspect: number, shift: [number, number] = [0, 0]): Float32Array {
  const { back, right, up, eye } = basis(c);
  const f = 1 / Math.tan(FOV / 2);
  const r = [...right, -dot(right, eye)];
  const u = [...up, -dot(up, eye)];
  const b = [...back, -dot(back, eye)];
  const za = (FAR + NEAR) / (NEAR - FAR);
  const zb = (2 * FAR * NEAR) / (NEAR - FAR);
  const m = new Float32Array(16);
  for (let i = 0; i < 4; i++) {
    m[i * 4] = (f / aspect) * r[i] - 2 * shift[0] * b[i];
    m[i * 4 + 1] = f * u[i] - 2 * shift[1] * b[i];
    m[i * 4 + 2] = za * b[i] + (i === 3 ? zb : 0);
    m[i * 4 + 3] = -b[i];
  }
  return m;
}

/** Screen position in pixels plus depth (distance from the camera plane); null when behind the camera. */
export function project(m: Float32Array, p: Vec3, w: number, h: number): { x: number; y: number; depth: number } | null {
  const depth = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  if (depth <= NEAR) return null;
  const x = (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / depth;
  const y = (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / depth;
  return { x: ((x + 1) / 2) * w, y: ((1 - y) / 2) * h, depth };
}

/** Where the ray through a screen point meets the plane at the target's height; null when it misses or is too far off. */
export function groundPoint(c: Camera, x: number, y: number, w: number, h: number, shift: [number, number] = [0, 0]): Vec3 | null {
  const { back, right, up, eye } = basis(c);
  const t = Math.tan(FOV / 2);
  const nx = ((x / w) * 2 - 1 - 2 * shift[0]) * t * (w / h);
  const ny = (1 - (y / h) * 2 - 2 * shift[1]) * t;
  const dir: Vec3 = [0, 1, 2].map((i) => right[i] * nx + up[i] * ny - back[i]) as Vec3;
  if (dir[1] > -0.05) return null;
  const k = (c.target[1] - eye[1]) / dir[1];
  if (k > c.dist * 4) return null;
  return [eye[0] + dir[0] * k, c.target[1], eye[2] + dir[2] * k];
}

/** Zooms by `factor` (below 1 is closer) while keeping the ground under the pointer in place. */
export function zoomAt(c: Camera, factor: number, ground: Vec3 | null): Camera {
  const dist = clamp(c.dist * factor, MIN_DIST, MAX_DIST);
  const k = 1 - dist / c.dist;
  const target: Vec3 = ground ? [c.target[0] + (ground[0] - c.target[0]) * k, c.target[1], c.target[2] + (ground[2] - c.target[2]) * k] : c.target;
  return clampCamera({ ...c, target, dist });
}

/** Slides the target along the plane by a drag in pixels. */
export function pan(c: Camera, dx: number, dy: number, h: number): Camera {
  const unit = (2 * Math.tan(FOV / 2) * c.dist) / h;
  const sin = Math.sin(c.yaw);
  const cos = Math.cos(c.yaw);
  const fwd = (dy * unit) / Math.max(0.35, Math.sin(c.pitch));
  return clampCamera({ ...c, target: [c.target[0] - dx * unit * cos - fwd * sin, c.target[1], c.target[2] + dx * unit * sin - fwd * cos] });
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** A point on the flight between two cameras, `t` 0-1. Turns the short way round; zoom is even to the eye. */
export function flight(a: Camera, b: Camera, t: number): Camera {
  const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
  const turn = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
  return {
    target: [mix(a.target[0], b.target[0], e), mix(a.target[1], b.target[1], e), mix(a.target[2], b.target[2], e)],
    yaw: a.yaw + turn * e,
    pitch: mix(a.pitch, b.pitch, e),
    dist: Math.exp(mix(Math.log(a.dist), Math.log(b.dist), e)),
  };
}

/** Center and distance that fit a set of points on screen. */
export function frame(points: Vec3[], c: Camera, aspect: number): Camera {
  if (!points.length) return c;
  const mid = [0, 1, 2].map((k) => (Math.min(...points.map((p) => p[k])) + Math.max(...points.map((p) => p[k]))) / 2) as Vec3;
  const radius = Math.max(0.8, ...points.map((p) => distance(p, mid)));
  return clampCamera({ ...c, target: mid, dist: (radius * 1.25) / Math.tan(FOV / 2) / Math.min(1, aspect) });
}

// ---------- What to light up ----------

export interface GalaxyFilter {
  genre: string;
  decade: string;
  series: string;
  /** Only the player's best matches. */
  mine: boolean;
  /** Only games few people have rated. */
  rare: boolean;
}

export const NO_FILTER: GalaxyFilter = { genre: '', decade: '', series: '', mine: false, rare: false };
export const MY_MATCHES = 100;

export const isFiltering = (f: GalaxyFilter) => !!(f.genre || f.decade || f.series || f.mine || f.rare);

/** The rating count a quarter of the library sits at or below. */
export function rareLimit(games: Game[]): number {
  const counts = games.map((g) => g.ratingCount).sort((a, b) => a - b);
  return counts[Math.floor(counts.length / 4)] ?? 0;
}

/** True for every game that passes all chosen filters. */
export function lit(games: Game[], f: GalaxyFilter, matches: Match[] | null): boolean[] {
  const mine = f.mine && matches ? new Set(matches.slice(0, MY_MATCHES).map((m) => m.game.id)) : null;
  const limit = f.rare ? rareLimit(games) : 0;
  return games.map((g) =>
    (!f.genre || g.genres.includes(f.genre))
    && (!f.decade || (g.year !== null && Math.floor(g.year / 10) * 10 === Number(f.decade)))
    && (!f.series || g.series === f.series)
    && (!mine || mine.has(g.id))
    && (!f.rare || g.ratingCount <= limit));
}

/** A series in release order; undated games go last. */
export function seriesTrail(games: Game[], series: string): Game[] {
  return games.filter((g) => g.series === series).sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999) || b.ratingCount - a.ratingCount);
}

/**
 * The player's spot: just above whichever of their top matches is most central to the others.
 * (A plain average can land in the empty space between two clusters.)
 */
export function playerSpot(top: Vec3[]): Vec3 | null {
  let best: Vec3 | null = null;
  let bestSum = Infinity;
  for (const p of top) {
    const sum = top.reduce((s, q) => s + distance(p, q), 0);
    if (sum < bestSum) { bestSum = sum; best = p; }
  }
  return best && [best[0], best[1] + 0.6, best[2]];
}
