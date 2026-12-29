import { AXES, AXIS_IDS } from './data/axes';
import { leanStrength, type PlayerProfile } from './scoring';
import type { AxisId } from './types';

/*
 * Your island: the plan of a small world shaped by the 12 axis scores. This file only decides
 * what stands where and how high the ground is, so it has no 3D code and can be tested.
 * src/islandScene.ts draws it. The same scores always give the same island.
 */

/** Things that need a flat spot of their own. */
export type LandmarkKind =
  | 'village' | 'cabin' | 'arena' | 'bonfire' | 'temple' | 'platforms' | 'castle' | 'lighthouse'
  | 'greattree' | 'jetty' | 'chess' | 'portal' | 'windmill' | 'meadow' | 'farm';

export interface Site {
  kind: LandmarkKind;
  axis: AxisId;
  x: number;
  y: number;
  z: number;
  /** Radius of the flat ground around it. */
  r: number;
  /** Height of what stands there. */
  tall: number;
  /** 0-1: how strongly the player leans that way. Sets the size of the landmark. */
  strength: number;
}

/** Somewhere the camera can go. */
export type Spot = Pick<Site, 'x' | 'y' | 'z' | 'r' | 'tall'>;

const TALL: Record<LandmarkKind, number> = {
  village: 0.9, cabin: 1.4, arena: 1.5, bonfire: 0.9, temple: 1.8, platforms: 2.6, castle: 3.9, lighthouse: 3,
  greattree: 3.4, jetty: 1.1, chess: 1.1, portal: 1.9, windmill: 2.6, meadow: 0.6, farm: 0.6,
};

export interface Islet { x: number; z: number; r: number }

/** What one axis did to the island. */
export interface IslandTrait {
  axis: AxisId;
  /** The side the player leans to, or null when balanced or not answered. */
  pole: string | null;
  strength: number;
  text: string;
  /** Where the camera should look to see it. Missing when it changes the whole island. */
  spot?: Spot;
}

export interface IslandPlan {
  seed: number;
  radius: number;
  peak: { x: number; z: number; r: number; height: number };
  volcano: boolean;
  /** Each 0-1. */
  mood: number;
  art: number;
  fantasy: number;
  track: boolean;
  trail: [number, number][];
  flag: boolean;
  islets: Islet[];
  sites: Site[];
  traits: IslandTrait[];
}

/** Small repeatable random generator (mulberry32). */
export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function noise(x: number, y: number): number {
  const at = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
}
const hills = (x: number, y: number) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3) * 0.17;

type Shape = Pick<IslandPlan, 'seed' | 'radius' | 'peak' | 'volcano' | 'track' | 'islets' | 'sites'>;

/** How far the shore is from the middle in the direction of a point. */
export function shoreRadius(plan: Pick<Shape, 'seed' | 'radius'>, x: number, z: number): number {
  const a = Math.atan2(z, x), s = (plan.seed % 97) + 9;
  return plan.radius * (0.86 + 0.28 * noise(Math.cos(a) * 1.5 + s, Math.sin(a) * 1.5 + s));
}

/** The racing track runs around the island at this share of the way to the shore. */
export const TRACK_AT = 0.85;
export const TRACK_HALF = 0.3;
const TRACK_HEIGHT = 0.5;

function bareGround(plan: Shape, x: number, z: number): number {
  const shore = shoreRadius(plan, x, z);
  const from = Math.hypot(x, z);
  const d = from / shore;
  const s = plan.seed % 53;
  const land = Math.max(0, 1 - d ** 3.2);
  const { peak } = plan;
  let h = land * (0.75 + hills(x * 0.32 + s, z * 0.32 + 8) * 1.3);
  const m = Math.hypot(x - peak.x, z - peak.z);
  h += land * Math.max(0, 1 - m / peak.r) ** 1.5 * peak.height * (0.78 + 0.44 * hills(x * 0.9 + s, z * 0.9));
  if (plan.volcano && m < 0.8) h -= (0.8 - m) * 2.4;
  h = d > 1.3 ? -1.5 : h - 0.32 - (d > 1 ? (d - 1) * 3.9 : 0);
  if (plan.track) {
    const off = Math.abs(from - shore * TRACK_AT);
    h += (TRACK_HEIGHT - h) * (1 - smooth(TRACK_HALF + 0.08, TRACK_HALF + 0.6, off));
  }
  for (const i of plan.islets) {
    const di = Math.hypot(x - i.x, z - i.z) / (i.r * (0.85 + 0.3 * noise(x * 1.3 + s, z * 1.3)));
    if (di < 1.6) h = Math.max(h, (1 - di ** 2.2) * 0.75 - 0.05);
  }
  return h;
}

/** Ground height at a point; the sea is at 0. Every site stands on level ground. */
export function heightAt(plan: Shape, x: number, z: number): number {
  let h = bareGround(plan, x, z);
  for (const s of plan.sites) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < s.r * 1.7) h += (s.y - h) * (1 - smooth(s.r, s.r * 1.7, d));
  }
  return h;
}

/** Steepness of the ground, as rise over run. */
export function slopeAt(plan: Shape, x: number, z: number): number {
  const e = 0.3;
  return Math.hypot(heightAt(plan, x + e, z) - heightAt(plan, x - e, z), heightAt(plan, x, z + e) - heightAt(plan, x, z - e)) / (2 * e);
}

/** Distance from a point to a line of points. */
export function distanceToPath(path: readonly (readonly [number, number])[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i];
    const dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

/** Houses in the village of a social player. */
export const villageSize = (strength: number) => Math.round(4 + strength * 8);

export function planIsland(profile: PlayerProfile): IslandPlan {
  const { scores, unanswered } = profile;
  const at = (id: AxisId) => scores[id] / 100;
  const lean = (id: AxisId): -1 | 0 | 1 =>
    unanswered.includes(id) || leanStrength(scores[id]) === 'Balanced' ? 0 : scores[id] > 50 ? 1 : -1;
  const strength = (id: AxisId) => Math.abs(scores[id] - 50) / 50;

  // Links store whole percentages, so the seed uses those too: a shared link shows the same island.
  const seed = AXIS_IDS.reduce((h, id) => Math.imul(h ^ Math.round(scores[id]), 16777619) >>> 0, 2166136261);
  const rnd = random(seed);

  const radius = 6.2 + at('freedom') * 2;
  const hard = at('challenge');
  const volcano = lean('challenge') > 0 && hard > 0.66 && at('mood') > 0.58;
  const plan: IslandPlan = {
    seed,
    radius,
    peak: { x: -radius * 0.3, z: -radius * 0.36, r: radius * 0.38 + hard * 1.6, height: 0.9 + hard * 4.6 },
    volcano,
    mood: at('mood'),
    art: at('art'),
    fantasy: at('setting'),
    track: lean('pace') < 0,
    trail: [],
    flag: lean('replay') < 0,
    islets: [],
    sites: [],
    traits: [],
  };
  const { peak } = plan;

  // Open-ended players get more places to go: islets off the coast.
  if (lean('freedom') > 0) {
    const count = Math.round(1 + strength('freedom') * 4);
    for (let i = 0; i < count; i++) {
      const a = 0.1 + (i / count) * Math.PI * 2 + rnd() * 0.35;
      const r = 0.85 + rnd() * 0.5;
      const far = shoreRadius(plan, Math.cos(a), Math.sin(a)) + r + 0.9 + rnd() * 0.6;
      plan.islets.push({ x: Math.cos(a) * far, z: Math.sin(a) * far, r });
    }
  }

  // Guided players get one clear way: a winding trail from the beach to the top.
  if (lean('freedom') < 0) {
    const a = Math.atan2(-peak.z, -peak.x);
    const start = shoreRadius(plan, Math.cos(a), Math.sin(a)) * 0.93;
    const end = volcano ? 1.6 : 0.5;
    const sx = Math.cos(a) * start, sz = Math.sin(a) * start;
    const length = Math.hypot(sx - peak.x, sz - peak.z);
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      const along = length + (end - length) * t;
      const side = Math.sin(t * Math.PI * 3.2) * 0.85 * Math.sin(t * Math.PI);
      plan.trail.push([peak.x + Math.cos(a) * along - Math.sin(a) * side, peak.z + Math.sin(a) * along + Math.cos(a) * side]);
    }
  }

  const place = (kind: LandmarkKind, axis: AxisId, r: number, atShore = false): Site | null => {
    let best: Site | null = null;
    let bestCost = Infinity;
    for (let t = 0; t < 420; t++) {
      const a = rnd() * Math.PI * 2;
      const ux = Math.cos(a), uz = Math.sin(a);
      const shore = shoreRadius(plan, ux, uz);
      const edge = (plan.track && !atShore ? shore * TRACK_AT - TRACK_HALF - 0.1 : shore * 0.93) - r;
      const from = atShore ? shore * 0.97 : Math.sqrt(rnd()) * edge;
      const x = ux * from, z = uz * from;
      const y = atShore ? 0.22 : Math.min(2.2, Math.max(0.42, bareGround(plan, x, z)));
      // Overlap is worst, then the trail, then building on a mountainside.
      let cost = 0;
      for (const s of plan.sites) cost += Math.max(0, s.r + r + 0.12 - Math.hypot(s.x - x, s.z - z)) * 12;
      if (plan.trail.length) cost += Math.max(0, r + 0.25 - distanceToPath(plan.trail, x, z)) * 7;
      cost += Math.max(0, peak.r * (0.35 + hard * 0.4) + r * 0.6 - Math.hypot(x - peak.x, z - peak.z)) * 5;
      if (atShore) for (const i of plan.islets) cost += Math.max(0, i.r + 2.6 - Math.hypot(i.x - x, i.z - z)) * 5;
      if (!atShore) cost += slopeAt(plan, x, z) * 0.8;
      // Prefer the side away from the mountain, which the camera sees first.
      cost += (x * peak.x + z * peak.z) / (radius * radius) * 0.4;
      if (cost < bestCost) { bestCost = cost; best = { kind, axis, x, y, z, r, tall: TALL[kind], strength: strength(axis) }; }
    }
    if (best) plan.sites.push(best);
    return best;
  };

  const traits = new Map<AxisId, Omit<IslandTrait, 'axis' | 'pole' | 'strength'>>();
  const say = (axis: AxisId, text: string, spot?: IslandTrait['spot'] | null) => { traits.set(axis, spot ? { text, spot } : { text }); };
  const grow = (id: AxisId, small: number, big: number) => small + (big - small) * strength(id);

  // Biggest first, so they find room.
  if (lean('setting') > 0) say('setting', 'a castle and glowing crystals', place('castle', 'setting', 1.35));
  if (lean('social') > 0) {
    const n = villageSize(strength('social'));
    say('social', `a village of ${NUMBERS[n]} houses`, place('village', 'social', grow('social', 1.2, 1.65)));
  }
  if (lean('rivalry') > 0) say('rivalry', 'an arena with rival banners', place('arena', 'rivalry', grow('rivalry', 1.05, 1.3)));
  if (lean('mood') < 0) say('mood', 'sunny skies and crop fields', place('farm', 'mood', 1.3));
  if (lean('pace') > 0) say('pace', 'a giant chessboard', place('chess', 'pace', 1.1));
  if (lean('narrative') > 0) say('narrative', 'an ancient temple', place('temple', 'narrative', 1.1));
  if (lean('narrative') < 0) say('narrative', 'a jump course full of coins', place('platforms', 'narrative', 1));
  if (lean('commitment') > 0) say('commitment', 'a great tree, ages old', place('greattree', 'commitment', 0.85));
  if (lean('replay') > 0) say('replay', 'a portal that never closes', place('portal', 'replay', 0.85));
  if (lean('modding') > 0) {
    const n = 1 + Math.round(strength('modding') * 2);
    let first: Site | null = null;
    for (let i = 0; i < n; i++) { const s = place('windmill', 'modding', 0.6); first ??= s; }
    say('modding', n === 1 ? 'a windmill you built yourself' : `${NUMBERS[n]} windmills you built yourself`, first);
  }
  if (lean('modding') < 0) say('modding', 'a flower meadow, left as it grew', place('meadow', 'modding', 0.95));
  if (lean('rivalry') < 0) say('rivalry', 'a bonfire with a seat for everyone', place('bonfire', 'rivalry', 0.75));
  if (lean('setting') < 0) say('setting', 'a working lighthouse', place('lighthouse', 'setting', 0.6));
  if (lean('social') < 0) say('social', 'a single quiet cabin', place('cabin', 'social', 0.7));
  if (lean('commitment') < 0) say('commitment', 'a jetty for quick visits', place('jetty', 'commitment', 0.5, true));

  if (plan.track) {
    const a = Math.atan2(-peak.z, -peak.x) + 0.5;
    const d = shoreRadius(plan, Math.cos(a), Math.sin(a)) * TRACK_AT;
    say('pace', 'a race track around the coast', { x: Math.cos(a) * d, y: TRACK_HEIGHT, z: Math.sin(a) * d, r: 1.4, tall: 1.2 });
  }
  const top = { x: peak.x, y: heightAt(plan, peak.x, peak.z), z: peak.z };
  if (plan.flag) say('replay', 'a finish flag at the summit', { ...top, y: top.y + (volcano ? 0.9 : 0), r: 1.1, tall: 1.6 });
  if (lean('challenge')) {
    say('challenge', volcano ? 'a towering, smoking volcano' : lean('challenge') > 0 ? 'a steep, towering peak' : 'low, gentle hills',
      lean('challenge') > 0 ? { ...top, y: top.y * 0.5, r: 2.4, tall: top.y * 0.5 + 0.8 } : null);
  }
  if (lean('freedom') > 0) {
    const i = plan.islets[0];
    say('freedom', plan.islets.length === 1 ? 'a wide island with an islet to explore' : `a wide island with ${NUMBERS[plan.islets.length]} islets to explore`, { x: i.x, y: 0.5, z: i.z, r: 1.3, tall: 1.4 });
  } else if (lean('freedom') < 0) {
    const [x, z] = plan.trail[9];
    say('freedom', 'one lantern-lit trail to the top', { x, y: heightAt(plan, x, z), z, r: 1.7, tall: 0.9 });
  }
  if (lean('mood') > 0) say('mood', volcano ? 'an ember sky and rivers of lava' : 'a stormy ember sky');
  if (lean('art')) say('art', lean('art') > 0 ? 'candy colors and toy-like trees' : 'natural colors and wild pines');

  plan.traits = AXES.map(({ id, left, right }) => {
    const pole = lean(id);
    return {
      axis: id,
      pole: pole ? (pole > 0 ? right : left) : null,
      strength: pole ? strength(id) : 0,
      ...(traits.get(id) ?? { text: unanswered.includes(id) ? 'not answered, so nature decided' : 'balanced, so nothing stands out' }),
    };
  });
  return plan;
}
