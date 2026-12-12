import { AXIS_IDS, neutralScores } from './data/axes';
import { ALL_ROUNDER, POLE_PHRASES, TITLE_MIN_LEAN, TITLE_WORDS } from './data/titles';
import { TRAIT_IDS } from './data/traits';
import type { AnswerValue, AxisId, AxisScores, Game, Question, TraitScores } from './types';

export type Answers = Record<number, AnswerValue>;

export interface PlayerProfile {
  scores: AxisScores;
  /** Axes where every statement was skipped. */
  unanswered: AxisId[];
  /** Long-quiz side traits, 0-100 toward the right pole. Missing when not asked or all skipped. */
  traits?: TraitScores;
}

function rankedLeans(scores: AxisScores) {
  return [...AXIS_IDS]
    .map((id) => ({ id, lean: Math.abs(scores[id] - 50) }))
    .sort((a, b) => b.lean - a.lean);
}

const poleIndex = (scores: AxisScores, id: AxisId): 0 | 1 => (scores[id] >= 50 ? 1 : 0);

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
  const traits = scoreTraits(questions, answers);
  return Object.keys(traits).length ? { scores, unanswered, traits } : { scores, unanswered };
}

/** Same formula as the axes, for trait statements. Unanswered traits are left out. */
export function scoreTraits(questions: Question[], answers: Answers): TraitScores {
  const num: Record<string, number> = {};
  const den: Record<string, number> = {};
  for (const question of questions) {
    const a = answers[question.id];
    if (a === null || a === undefined) continue;
    for (const { trait, direction, weight } of question.traits ?? []) {
      num[trait] = (num[trait] ?? 0) + a * direction * weight;
      den[trait] = (den[trait] ?? 0) + 2 * weight;
    }
  }
  const out: TraitScores = {};
  for (const id of TRAIT_IDS) if (den[id]) out[id] = 50 + (50 * num[id]) / den[id];
  return out;
}

export interface TitleWord { word: string; axis: AxisId; pole: 0 | 1 }

/** The two words of the title and the axis pole each came from, or null for the All-Rounder. */
export function titleParts(scores: AxisScores): { adjective: TitleWord; noun: TitleWord } | null {
  const [first, second] = rankedLeans(scores);
  if (!first || first.lean < TITLE_MIN_LEAN) return null;
  const a = poleIndex(scores, first.id);
  // The second axis may be near neutral; it still gives the noun.
  const n = poleIndex(scores, second.id);
  return {
    adjective: { word: TITLE_WORDS[first.id][a].adjective, axis: first.id, pole: a },
    noun: { word: TITLE_WORDS[second.id][n].noun, axis: second.id, pole: n },
  };
}

/** Adjective from the strongest-leaning axis + noun from the second strongest. */
export function resultTitle(scores: AxisScores): string {
  const parts = titleParts(scores);
  return parts ? `The ${parts.adjective.word} ${parts.noun.word}` : ALL_ROUNDER;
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
  /** Top matches in the favorite genre / series, best first. */
  genreGames: Match[];
  seriesGames: Match[];
}

/** A genre needs at least this many games in the top matches to be the favorite. */
const MIN_GENRE_GAMES = 3;

/**
 * Favorite genre and series from the top matches.
 * Genre: sum the match % of the top games listed under each genre, then divide by that genre's share
 * of the whole library (`matches` holds every game), so broad genres like Adventure don't win every time.
 * Only genres with at least 3 games in the top matches count.
 * Series: the highest summed match %, counting a series only if at least 2 of its games are in the top matches.
 */
export function favorites(matches: Match[], topN = 50, minGenreGames = MIN_GENRE_GAMES): Favorites {
  const top = matches.slice(0, topN);
  const libraryCounts = new Map<string, number>();
  for (const { game } of matches) for (const g of game.genres) libraryCounts.set(g, (libraryCounts.get(g) ?? 0) + 1);

  const genreTotals = new Map<string, { total: number; count: number }>();
  const seriesTotals = new Map<string, { total: number; count: number }>();
  const add = (map: Map<string, { total: number; count: number }>, key: string, match: number) => {
    const t = map.get(key) ?? { total: 0, count: 0 };
    t.total += match;
    t.count += 1;
    map.set(key, t);
  };

  for (const { game, match } of top) {
    for (const genre of game.genres) add(genreTotals, genre, match);
    if (game.series) add(seriesTotals, game.series, match);
  }

  const best = (entries: [string, number][]) => entries.sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  const genre = best(
    [...genreTotals.entries()]
      .filter(([, t]) => t.count >= minGenreGames)
      .map(([name, t]): [string, number] => [name, t.total / ((libraryCounts.get(name) ?? 1) / matches.length)]),
  );
  const series = best(
    [...seriesTotals.entries()].filter(([, t]) => t.count >= 2).map(([name, t]): [string, number] => [name, t.total]),
  );
  return {
    genre,
    series,
    genreGames: genre ? top.filter((m) => m.game.genres.includes(genre)) : [],
    seriesGames: series ? top.filter((m) => m.game.series === series) : [],
  };
}

/** 12axes-style strength label for a score: how far it leans from the middle. */
export function leanStrength(score: number): 'Balanced' | 'Leaning' | 'Strong' | 'Very strong' {
  const pct = Math.max(score, 100 - score);
  if (pct < 60) return 'Balanced';
  if (pct < 75) return 'Leaning';
  if (pct < 90) return 'Strong';
  return 'Very strong';
}

/** Axes ordered by how strongly the player leans, strongest first. */
export function strongestAxes(profile: PlayerProfile): AxisId[] {
  return rankedLeans(profile.scores)
    .filter(({ id }) => !profile.unanswered.includes(id))
    .map(({ id }) => id);
}
