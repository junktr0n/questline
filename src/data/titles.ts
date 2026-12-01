import type { AxisId } from '../types';

export interface PoleWords { adjective: string; noun: string }

/** [left pole, right pole] words for each axis. */
export const TITLE_WORDS: Record<AxisId, [PoleWords, PoleWords]> = {
  social: [{ adjective: 'Lone', noun: 'Wanderer' }, { adjective: 'Social', noun: 'Squadmate' }],
  rivalry: [{ adjective: 'Loyal', noun: 'Ally' }, { adjective: 'Ruthless', noun: 'Rival' }],
  narrative: [{ adjective: 'Hands-on', noun: 'Mechanic' }, { adjective: 'Storybound', noun: 'Storyteller' }],
  freedom: [{ adjective: 'Focused', noun: 'Pathfinder' }, { adjective: 'Free-roaming', noun: 'Explorer' }],
  challenge: [{ adjective: 'Laid-back', noun: 'Sightseer' }, { adjective: 'Relentless', noun: 'Challenger' }],
  art: [{ adjective: 'Cinematic', noun: 'Realist' }, { adjective: 'Artful', noun: 'Artist' }],
  commitment: [{ adjective: 'Quick-fire', noun: 'Drifter' }, { adjective: 'Devoted', noun: 'Completionist' }],
  pace: [{ adjective: 'Lightning', noun: 'Duelist' }, { adjective: 'Calculating', noun: 'Strategist' }],
  replay: [{ adjective: 'Fleeting', noun: 'Traveler' }, { adjective: 'Restless', noun: 'Grinder' }],
  modding: [{ adjective: 'Classic', noun: 'Purist' }, { adjective: 'Inventive', noun: 'Tinkerer' }],
  setting: [{ adjective: 'Grounded', noun: 'Veteran' }, { adjective: 'Mythic', noun: 'Dreamer' }],
  mood: [{ adjective: 'Cozy', noun: 'Homebody' }, { adjective: 'Fearless', noun: 'Thrillseeker' }],
};

export const ALL_ROUNDER = 'The All-Rounder';
/** Minimum distance from 50% before an axis can name the title. */
export const TITLE_MIN_LEAN = 10;
