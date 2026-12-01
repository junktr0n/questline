import { AXIS_IDS } from '../src/data/axes';
import type { AxisId, AxisScores } from '../src/types';

type Effects = Partial<Record<AxisId, number>>;

/**
 * IGDB genres, themes, game modes, player perspectives and keywords -> axis values (0-100).
 * Keys are lowercase. A game's axis score is the mean of the values its tags give that axis.
 */
export const TAG_MAP: Record<string, Effects> = {
  // Game modes
  'single player': { social: 20 },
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
  moba: { social: 90, rivalry: 95, replay: 95, commitment: 80, pace: 45, narrative: 15 },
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

  // Keywords added after the first full pull (2026-12-01): IGDB's own spellings of common tags
  'single-player only': { social: 5 },
  'pixel graphics': { art: 95 },
  '8-bit': { art: 90 },
  '16-bit': { art: 90 },
  cartoony: { art: 85 },
  stylized: { art: 85 },
  cute: { art: 85, mood: 20 },
  abstract: { art: 90 },
  realism: { art: 15, setting: 15 },
  'story rich': { narrative: 90 },
  'dialogue trees': { narrative: 85 },
  'branching storyline': { narrative: 90, replay: 60 },
  'moral decisions': { narrative: 85 },
  'linear gameplay': { freedom: 15 },
  'side quests': { freedom: 65, commitment: 70 },
  'fast traveling': { freedom: 70 },
  metroidvania: { freedom: 50, challenge: 70, commitment: 60 },
  'precision platforming': { challenge: 90, pace: 10 },
  'precision platformer': { challenge: 90, pace: 10 },
  'survival horror': { mood: 95, challenge: 65 },
  'jump scare moment': { mood: 90 },
  gore: { mood: 85 },
  'extreme violence': { mood: 85 },
  bloody: { mood: 75 },
  violence: { mood: 75 },
  brutal: { mood: 85, challenge: 75 },
  dark: { mood: 80 },
  'dark fantasy': { mood: 80, setting: 90 },
  casual: { challenge: 15, commitment: 15, mood: 25 },
  'free-to-play': { replay: 80 },
  microtransaction: { replay: 80 },
  leaderboard: { replay: 70, rivalry: 70 },
  'high score': { replay: 75, pace: 15 },
  'team deathmatch': { rivalry: 95, pace: 10, social: 85 },
  'death match': { rivalry: 95, pace: 10, social: 85 },
  'player vs player': { rivalry: 85 },
  '4 player co-op': { social: 85, rivalry: 15 },
  'split-screen multiplayer': { social: 80 },
  'multiplayer online battle arena': { rivalry: 95, narrative: 15 },
  'in-game map editor': { modding: 90 },
  'user generated content': { modding: 90 },
  'tactical turn-based combat': { pace: 95 },
  'turn-based combat': { pace: 90 },
  'turn-based': { pace: 90 },
  'real-time combat': { pace: 25 },
  'run and gun': { pace: 10 },
  jrpg: { narrative: 85, commitment: 85, art: 85, setting: 90 },
  'open world survival craft': { freedom: 90, replay: 80, challenge: 65 },
  'randomly generated maps': { replay: 85 },
  management: { pace: 85 },
  micromanagement: { pace: 90, commitment: 75 },
  'new game plus': { replay: 65 },
  cyberpunk: { setting: 85 },
  futuristic: { setting: 80 },
  aliens: { setting: 85 },
  dragons: { setting: 90 },
  'greek mythology': { setting: 85 },
  'modern military': { setting: 20 },
  'world war ii - ww2': { setting: 10, mood: 80 },
  soccer: { setting: 10 },
  football: { setting: 10 },
  motorsports: { setting: 15 },
};

/**
 * In a game that has a single-player mode, multiplayer tags describe an extra mode, not the core
 * experience: they pull Social only to the middle and say nothing about Rivalry.
 */
const MIXED_MODE: Record<string, Effects> = {
  multiplayer: { social: 50 },
  'co-operative': { social: 50 },
  'split screen': { social: 50, commitment: 35 },
};

export interface TaggedGame {
  tags: string[];
}

/** Evidence needed before an axis counts as fully confident. */
const FULL_CONFIDENCE_TAGS = 2;

export function scoreTags(tags: string[]): { axes: AxisScores; confidence: AxisScores } {
  const values = Object.fromEntries(AXIS_IDS.map((id) => [id, [] as number[]])) as Record<AxisId, number[]>;
  const unique = new Set(tags.map((t) => t.toLowerCase().trim()));
  const hasSinglePlayer = unique.has('single player');
  for (const tag of unique) {
    const effects = (hasSinglePlayer && MIXED_MODE[tag]) || TAG_MAP[tag];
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
