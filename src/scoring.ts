import { AXIS_IDS, neutralScores } from './data/axes';
import { ALL_ROUNDER, POLE_PHRASES, TITLE_MIN_LEAN, TITLE_WORDS } from './data/titles';
import type { AnswerValue, AxisId, AxisScores, Game, Question } from './types';

export type Answers = Record<number, AnswerValue>;

export interface PlayerProfile {
  scores: AxisScores;
  /** Axes where every statement was skipped. */
  unanswered: AxisId[];
}

function rankedLeans(scores: AxisScores) {
  return [...AXIS_IDS]
    .map((id) => ({ id, lean: Math.abs(scores[id] - 50) }))
    .sort((a, b) => b.lean - a.lean);
}

const poleIndex = (scores: AxisScores, id: AxisId) => (scores[id] >= 50 ? 1 : 0);

/**
 * score = 50 + 50 * sum(a * d * w) / sum(2 * w), over answered statements on each axis.
 */
export function scoreAnswers(questions: Question[], answers: Answers): PlayerProfile {
  const num = Object.fromEntries(AXIS_IDS.map((id) => [id, 0])) as Record<AxisId, number>;
  const den = Object.fromEntries(AXIS_IDS.map((id) => [id, 0])) as Record<AxisId, number>;

  for (const question of questions) {
    const a = answers[question.id];
    if (a === null || a === undefined) continue;
    for (const { axis, direction, weight } of question.effects) {
      num[axis] += a * direction * weight;
      den[axis] += 2 * weight;
    }
  }

  const scores = neutralScores();
  const unanswered: AxisId[] = [];
  for (const id of AXIS_IDS) {
    if (den[id] === 0) unanswered.push(id);
    else scores[id] = 50 + (50 * num[id]) / den[id];
  }
  return { scores, unanswered };
}

/** Adjective from the strongest-leaning axis + noun from the second strongest. */
export function resultTitle(scores: AxisScores): string {
  const [first, second] = rankedLeans(scores);
  if (!first || first.lean < TITLE_MIN_LEAN) return ALL_ROUNDER;
  const pole = (id: AxisId) => TITLE_WORDS[id][poleIndex(scores, id)];
  const adjective = pole(first.id).adjective;
  // The second axis may be near neutral; it still gives the noun.
  const noun = pole(second.id).noun;
  return `The ${adjective} ${noun}`;
}

/** One-line description to go under the result title. */
export function resultDescription(scores: AxisScores): string {
  const [first, second] = rankedLeans(scores);
  if (!first || first.lean < TITLE_MIN_LEAN) {
    return "You don't lean hard in any direction, so you can find something to love in almost any game.";
  }
  const a = POLE_PHRASES[first.id][poleIndex(scores, first.id)];
  const b = POLE_PHRASES[second.id][poleIndex(scores, second.id)];
  return `You're ${a}, and ${b}.`;
}

/** Axes the player feels strongly about count more; this floor keeps neutral axes from vanishing. */
const MIN_AXIS_WEIGHT = 0.2;
/** Low-evidence game axes count at half weight. */
const MIN_CONFIDENCE = 0.5;
/** Well-known games get up to this many match points, so results stay recognizable. */
const POPULARITY_BONUS = 6;
/** 2 = root-mean-square gap, so one big mismatch hurts more than several small ones. */
const GAP_POWER = 2;
// Tuned against scripts/personas.ts with `npm run eval-personas`.

export interface Match {
  game: Game;
  /** 0-100 */
  match: number;
}

export interface MatchOptions {
  minAxisWeight?: number;
  minConfidence?: number;
  /** 1 = average gap, 2 = root-mean-square gap (punishes big mismatches more). */
  power?: number;
  popularityBonus?: number;
}

export function matchGames(profile: PlayerProfile, games: Game[], opts: MatchOptions = {}): Match[] {
  const minAxisWeight = opts.minAxisWeight ?? MIN_AXIS_WEIGHT;
  const minConfidence = opts.minConfidence ?? MIN_CONFIDENCE;
  const power = opts.power ?? GAP_POWER;
  const popularityBonus = opts.popularityBonus ?? POPULARITY_BONUS;
  const maxCount = games.reduce((m, g) => Math.max(m, g.ratingCount), 1);
  const logMax = Math.log1p(maxCount);

  return games
    .map((game) => {
      let gapSum = 0;
      let weightSum = 0;
      for (const id of AXIS_IDS) {
        if (profile.unanswered.includes(id)) continue;
        const user = profile.scores[id];
        const strength = Math.max(minAxisWeight, Math.abs(user - 50) / 50);
        const conf = Math.max(minConfidence, game.confidence[id]);
        const w = strength * conf;
        gapSum += w * Math.abs(user - game.axes[id]) ** power;
        weightSum += w;
      }
      const base = weightSum === 0 ? 50 : 100 - (gapSum / weightSum) ** (1 / power);
      const popularity = (Math.log1p(game.ratingCount) / logMax) * popularityBonus;
      return { game, match: Math.min(100, base + popularity) };
    })
    .sort((a, b) => b.match - a.match);
}

export interface Favorites {
  genre: string | null;
  series: string | null;
}

/** Sum match % by genre / series over the top matches; a series needs at least 2 games there. */
export function favorites(matches: Match[], topN = 50): Favorites {
  const top = matches.slice(0, topN);
  const genreTotals = new Map<string, number>();
  const seriesTotals = new Map<string, { total: number; count: number }>();

  for (const { game, match } of top) {
    for (const genre of game.genres) genreTotals.set(genre, (genreTotals.get(genre) ?? 0) + match);
    if (game.series) {
      const s = seriesTotals.get(game.series) ?? { total: 0, count: 0 };
      s.total += match;
      s.count += 1;
      seriesTotals.set(game.series, s);
    }
  }

  const best = <T>(entries: [string, T][], value: (t: T) => number) =>
    entries.sort((a, b) => value(b[1]) - value(a[1]))[0]?.[0] ?? null;

  return {
    genre: best([...genreTotals.entries()], (t) => t),
    series: best(
      [...seriesTotals.entries()].filter(([, s]) => s.count >= 2),
      (s) => s.total,
    ),
  };
}
