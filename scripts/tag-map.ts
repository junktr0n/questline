import { AXIS_IDS } from '../src/data/axes';
import type { AxisId, AxisScores } from '../src/types';

type Effects = Partial<Record<AxisId, number>>;

/**
 * IGDB genres, themes, game modes, player perspectives and keywords -> axis values (0-100).
 * Keys are lowercase. A game's axis score is the mean of the values its tags give that axis.
 */
export const TAG_MAP: Record<string, Effects> = {
  // Game modes
  'single player': { social: 25 },
  multiplayer: { social: 75 },
  'co-operative': { social: 80, rivalry: 20 },
  'split screen': { social: 80, commitment: 35 },
  'massively multiplayer online (mmo)': { social: 90, commitment: 90, replay: 85 },
  'battle royale': { social: 85, rivalry: 95, pace: 25, replay: 90, mood: 75 },

  // Genres
  fighting: { rivalry: 85, pace: 15, commitment: 35, narrative: 20 },
  shooter: { pace: 20, mood: 70 },
  music: { pace: 15, commitment: 25, narrative: 20, art: 70 },
  platform: { pace: 30, freedom: 25, art: 70 },
  puzzle: { pace: 80, mood: 25, social: 20 },
  racing: { pace: 20, narrative: 15, setting: 25, commitment: 35 },
  'real time strategy (rts)': { pace: 70, rivalry: 70, commitment: 70 },
  'role-playing (rpg)': { narrative: 75, commitment: 85, pace: 65, setting: 75 },
  simulator: { art: 30, setting: 20, pace: 65, mood: 30 },
  sport: { rivalry: 75, setting: 15, narrative: 10, replay: 75 },
  strategy: { pace: 90, commitment: 75 },
  'turn based strategy (tbs)': { pace: 95, commitment: 75 },
  tactical: { pace: 85 },
  "hack and slash/beat 'em up": { pace: 15, narrative: 35 },
  'quiz/trivia': { pace: 50, commitment: 10, social: 70 },
  pinball: { pace: 15, commitment: 10, narrative: 5 },
  adventure: { narrative: 70, freedom: 55 },
  arcade: { pace: 15, commitment: 15, narrative: 15, replay: 70 },
  'visual novel': { narrative: 95, pace: 60, art: 85, challenge: 15 },
  'card & board game': { pace: 85, replay: 75, rivalry: 65 },
  moba: { social: 90, rivalry: 95, replay: 95, commitment: 80, pace: 45 },
  "point-and-click": { narrative: 85, pace: 70, challenge: 35, freedom: 30 },
  indie: { art: 70 },

  // Themes
  action: { pace: 25 },
  fantasy: { setting: 90 },
  'science fiction': { setting: 85 },
  horror: { mood: 95 },
  thriller: { mood: 85, narrative: 70 },
  survival: { challenge: 75, mood: 75, freedom: 70, replay: 65 },
  historical: { setting: 15 },
  stealth: { pace: 65, challenge: 60 },
  comedy: { mood: 25 },
  business: { pace: 85, setting: 25, mood: 25 },
  drama: { narrative: 85 },
  'non-fiction': { setting: 10 },
  sandbox: { freedom: 95, modding: 70, replay: 80 },
  educational: { challenge: 15, mood: 20 },
  kids: { challenge: 10, mood: 10, art: 80 },
  'open world': { freedom: 90, commitment: 80 },
  warfare: { setting: 25, mood: 80 },
  party: { social: 90, commitment: 10, challenge: 20, mood: 30 },
  '4x (explore, expand, exploit, and exterminate)': { pace: 95, commitment: 90, replay: 85 },
  mystery: { narrative: 80 },
  romance: { narrative: 80, mood: 25 },

  // Player perspectives
  'first person': { art: 35 },
  'bird view / isometric': { pace: 65 },
  'side view': { art: 70 },
  text: { narrative: 85, art: 50 },
  'virtual reality': { art: 40 },

  // Keywords (IGDB keywords are free text; these are the common ones that matter)
  roguelike: { replay: 95, challenge: 80 },
  roguelite: { replay: 90, challenge: 70 },
  'procedural generation': { replay: 90 },
  permadeath: { challenge: 90, replay: 75 },
  'souls-like': { challenge: 95, mood: 80, setting: 85 },
  soulslike: { challenge: 95, mood: 80, setting: 85 },
  difficult: { challenge: 90 },
  'bullet hell': { challenge: 90, pace: 10 },
  'pixel art': { art: 95 },
  'cel shading': { art: 90 },
  'cel-shaded': { art: 90 },
  'hand-drawn': { art: 95 },
  cartoon: { art: 85 },
  'anime': { art: 90 },
  'photorealistic': { art: 5 },
  'realistic graphics': { art: 10 },
  'mod support': { modding: 95 },
  modding: { modding: 95 },
  'level editor': { modding: 90 },
  'steam workshop': { modding: 95 },
  'user-generated content': { modding: 90 },
  'cozy': { mood: 5, challenge: 15 },
  relaxing: { mood: 10, challenge: 15 },
  farming: { mood: 15, freedom: 75, commitment: 75, replay: 75 },
  'base building': { freedom: 85, replay: 70, pace: 70 },
  'city builder': { freedom: 85, pace: 85, mood: 25 },
  crafting: { freedom: 75, commitment: 70 },
  'story-driven': { narrative: 90 },
  'choices matter': { narrative: 90, replay: 60 },
  'multiple endings': { narrative: 80, replay: 60 },
  linear: { freedom: 15 },
  'pvp': { rivalry: 90, social: 80 },
  'e-sports': { rivalry: 95, replay: 90 },
  esports: { rivalry: 95, replay: 90 },
  competitive: { rivalry: 90 },
  'local co-op': { social: 80, rivalry: 20 },
  'online co-op': { social: 85, rivalry: 20 },
  'psychological horror': { mood: 95, narrative: 75 },
  'zombies': { mood: 80 },
  'post-apocalyptic': { mood: 75, setting: 65 },
  'world war ii': { setting: 15, mood: 80 },
  'mythology': { setting: 85 },
  'magic': { setting: 90 },
  'space': { setting: 85 },
  'short': { commitment: 15 },
  'grinding': { commitment: 85, replay: 80 },
  'speedrun': { challenge: 75, replay: 75 },
};

export interface TaggedGame {
  tags: string[];
}

/** Evidence needed before an axis counts as fully confident. */
const FULL_CONFIDENCE_TAGS = 2;

export function scoreTags(tags: string[]): { axes: AxisScores; confidence: AxisScores } {
  const values = Object.fromEntries(AXIS_IDS.map((id) => [id, [] as number[]])) as Record<AxisId, number[]>;
  for (const tag of new Set(tags.map((t) => t.toLowerCase().trim()))) {
    const effects = TAG_MAP[tag];
    if (!effects) continue;
    for (const [axis, value] of Object.entries(effects) as [AxisId, number][]) values[axis].push(value);
  }
  const axes = {} as AxisScores;
  const confidence = {} as AxisScores;
  for (const id of AXIS_IDS) {
    const v = values[id];
    axes[id] = v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length) : 50;
    confidence[id] = Math.min(1, v.length / FULL_CONFIDENCE_TAGS);
  }
  return { axes, confidence };
}
