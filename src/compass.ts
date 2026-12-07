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
