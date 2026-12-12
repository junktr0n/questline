import type { AxisId, AxisScores, Game } from './types';

/**
 * The gaming compass: a political-compass-style 2D map built from the 12 axes.
 *
 * Horizontal (like economic left/right): Chill (left) vs Hardcore (right).
 *   How much friction you want: difficulty, intensity, and beating other players.
 * Vertical (like authoritarian/libertarian): Authored (top) vs Sandbox (bottom).
 *   Who is in charge of the experience: the designer's hand-crafted story and path,
 *   or the player's freedom to roam, replay forever and mod.
 *
 * Each side is a weighted mean of axis leans (score - 50), so it runs -50..50,
 * then a tanh curve spreads out the crowded middle (most games sit within +-25)
 * while keeping extreme players on the chart.
 */
type Part = { axis: AxisId; sign: 1 | -1; weight: number };

export const COMPASS_X: Part[] = [
  { axis: 'challenge', sign: 1, weight: 1 },
  { axis: 'mood', sign: 1, weight: 1 },
  { axis: 'rivalry', sign: 1, weight: 0.5 },
];

export const COMPASS_Y: Part[] = [
  { axis: 'narrative', sign: 1, weight: 1 },
  { axis: 'freedom', sign: -1, weight: 1 },
  { axis: 'replay', sign: -1, weight: 0.75 },
  { axis: 'modding', sign: -1, weight: 0.5 },
];

const SPREAD_X = 1.7;
const SPREAD_Y = 2;

function side(parts: Part[], scores: AxisScores, skip: AxisId[], spread: number): number {
  let num = 0;
  let den = 0;
  for (const { axis, sign, weight } of parts) {
    if (skip.includes(axis)) continue;
    num += sign * weight * (scores[axis] - 50);
    den += weight;
  }
  if (!den) return 0;
  return 50 * Math.tanh((spread * num) / den / 50);
}

export interface CompassPoint {
  /** -50 Chill .. 50 Hardcore. */
  x: number;
  /** -50 Sandbox .. 50 Authored. */
  y: number;
}

/** Where a player or game sits. Unanswered axes are left out of the mean. */
export function compassPoint(scores: AxisScores, unanswered: AxisId[] = []): CompassPoint {
  return { x: side(COMPASS_X, scores, unanswered, SPREAD_X), y: side(COMPASS_Y, scores, unanswered, SPREAD_Y) };
}

export type QuadrantId = 'storybook' | 'gauntlet' | 'homestead' | 'battleground';

export interface Quadrant {
  id: QuadrantId;
  name: string;
  /** Short one-liner shown in the corner of the map. */
  tag: string;
  blurb: string;
}

export const QUADRANTS: Record<QuadrantId, Quadrant> = {
  storybook: {
    id: 'storybook',
    name: 'Storybook',
    tag: 'Authored · Chill',
    blurb: 'You like hand-crafted journeys at a gentle pace: puzzles, cozy adventures and stories you can savor without a fight.',
  },
  gauntlet: {
    id: 'gauntlet',
    name: 'Gauntlet',
    tag: 'Authored · Hardcore',
    blurb: 'You want the designer to throw their best at you: tense set pieces, brutal bosses, horror and cinematic action.',
  },
  homestead: {
    id: 'homestead',
    name: 'Homestead',
    tag: 'Sandbox · Chill',
    blurb: 'You like a world of your own to build, farm and tinker in, with no clock and no one telling you where to go.',
  },
  battleground: {
    id: 'battleground',
    name: 'Battleground',
    tag: 'Sandbox · Hardcore',
    blurb: 'You want open, endless and fierce: survival, open-world bosses and arenas where every run or match is different.',
  },
};

/** Within this distance of the middle on both sides you are a centrist. */
export const CENTER_RADIUS = 8;

export function quadrantOf(p: CompassPoint): Quadrant {
  if (p.y >= 0) return p.x >= 0 ? QUADRANTS.gauntlet : QUADRANTS.storybook;
  return p.x >= 0 ? QUADRANTS.battleground : QUADRANTS.homestead;
}

export const isCentrist = (p: CompassPoint) => Math.abs(p.x) < CENTER_RADIUS && Math.abs(p.y) < CENTER_RADIUS;

/** "38% Hardcore", "Balanced" and so on, for one side of the compass. */
export function sideLabel(v: number, neg: string, pos: string): string {
  const pct = Math.round(Math.abs(v) * 2);
  if (pct < 6) return 'Balanced';
  return `${pct}% ${v > 0 ? pos : neg}`;
}

/**
 * Well-known landmark games, two or three per quadrant, plotted from their own data.
 * `flip` puts the label on the left of the dot to avoid the edge or a neighbor.
 */
export const COMPASS_LANDMARKS: { name: string; short?: string; flip?: boolean }[] = [
  { name: 'Unpacking' },
  { name: 'It Takes Two' },
  { name: 'Professor Layton and the Curious Village', short: 'Professor Layton' },
  { name: 'The Last of Us', flip: true },
  { name: 'Celeste' },
  { name: 'Sekiro: Shadows Die Twice', short: 'Sekiro', flip: true },
  { name: 'Stardew Valley' },
  { name: 'The Sims 4' },
  { name: 'Mario Kart 8 Deluxe', short: 'Mario Kart 8' },
  { name: 'Elden Ring', flip: true },
  { name: 'Fortnite', flip: true },
  { name: 'Disco Elysium' },
];

export interface Landmark { label: string; flip: boolean; point: CompassPoint; game: Game }

/** Finds each landmark in the game list (the most-rated game with that exact name). */
export function findLandmarks(games: Game[]): Landmark[] {
  const out: Landmark[] = [];
  for (const l of COMPASS_LANDMARKS) {
    let best: Game | undefined;
    for (const g of games) if (g.name === l.name && (!best || g.ratingCount > best.ratingCount)) best = g;
    if (best) out.push({ label: l.short ?? l.name, flip: !!l.flip, point: compassPoint(best.axes), game: best });
  }
  return out;
}

/**
 * Short noun phrases for the axis poles that drive the compass, used to explain why a
 * point sits where it does: [left pole, right pole].
 */
export const DRIVER_PHRASES: Partial<Record<AxisId, [string, string]>> = {
  challenge: ['relaxed difficulty', 'punishing difficulty'],
  mood: ['a cozy mood', 'an intense mood'],
  rivalry: ['co-op over competition', 'competitive play'],
  narrative: ['little focus on story', 'a strong story'],
  freedom: ['linear paths', 'open-ended freedom'],
  replay: ['one-and-done play', 'endless replay'],
  modding: ['no mods', 'heavy modding'],
};

/** An axis counts as a reason only if it leans at least this far from the middle. */
const DRIVER_MIN_LEAN = 12;

export interface SideReason {
  /** "62% Hardcore" or "Balanced". */
  label: string;
  /** "punishing difficulty and a tense, intense mood", or "" when nothing stands out. */
  because: string;
  /** The biggest pull the other way, when it is sizable, e.g. "competitive play". */
  despite?: string;
}

function list(items: string[]): string {
  return items.length < 3 ? items.join(' and ') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/**
 * Why a point sits where it does on one side of the compass, from the same weighted axis
 * leans that place it, so the text always agrees with the dot.
 */
function sideReason(parts: Part[], scores: AxisScores, skip: AxisId[], v: number, neg: string, pos: string): SideReason {
  const label = sideLabel(v, neg, pos);
  const pulls = parts
    .filter((p) => !skip.includes(p.axis))
    .map((p) => {
      const lean = scores[p.axis] - 50;
      return { axis: p.axis, lean, pull: p.sign * p.weight * lean, phrase: DRIVER_PHRASES[p.axis]![lean >= 0 ? 1 : 0] };
    })
    .filter((d) => Math.abs(d.lean) >= DRIVER_MIN_LEAN)
    .sort((a, b) => Math.abs(b.pull) - Math.abs(a.pull));
  if (label === 'Balanced') {
    const up = pulls.find((d) => d.pull > 0);
    const down = pulls.find((d) => d.pull < 0);
    if (up && down) return { label, because: `${down.phrase} offsets ${up.phrase}` };
    return { label, because: '' };
  }
  const dir = Math.sign(v);
  const pro = pulls.filter((d) => Math.sign(d.pull) === dir).slice(0, 3);
  const con = pulls.find((d) => Math.sign(d.pull) === -dir && pro.length && Math.abs(d.pull) >= 0.5 * Math.abs(pro[0].pull) && Math.abs(d.lean) >= 20);
  return { label, because: list(pro.map((d) => d.phrase)), despite: con?.phrase };
}

/** Plain-language reasons for a spot on the compass: one for each side. */
export function compassReasons(scores: AxisScores, unanswered: AxisId[] = []): { x: SideReason; y: SideReason } {
  const p = compassPoint(scores, unanswered);
  return {
    x: sideReason(COMPASS_X, scores, unanswered, p.x, 'Chill', 'Hardcore'),
    y: sideReason(COMPASS_Y, scores, unanswered, p.y, 'Sandbox', 'Authored'),
  };
}

/** One sentence for a side, e.g. "62% Hardcore: punishing difficulty and competitive play". */
export function reasonText(r: SideReason): string {
  if (!r.because) return r.label === 'Balanced' ? 'Balanced: nothing pulls it far either way' : r.label;
  return `${r.label}: ${r.because}${r.despite ? `, despite ${r.despite}` : ''}`;
}
