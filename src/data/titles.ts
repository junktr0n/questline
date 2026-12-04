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

/** [left pole, right pole] phrases for the one-line title description. */
export const POLE_PHRASES: Record<AxisId, [string, string]> = {
  social: ['happiest playing on your own', 'at your best with other people around'],
  rivalry: ['in it to team up, not to win', 'driven to beat other players'],
  narrative: ['here for the gameplay first', 'pulled in by story and characters'],
  freedom: ['a fan of a clear, focused path', 'drawn to open worlds and freedom'],
  challenge: ['playing to unwind, not to suffer', 'hungry for a real challenge'],
  art: ['into lifelike, cinematic visuals', 'drawn to bold, stylized art'],
  commitment: ['into quick sessions you can drop in and out of', 'ready to sink hundreds of hours in'],
  pace: ['quick on the trigger', 'a planner who thinks a few moves ahead'],
  replay: ['happy to finish a game and move on', 'always coming back for one more run'],
  modding: ['happy with games as their makers intended', 'itching to mod, tweak and build'],
  setting: ['at home in real-world settings', 'drawn to fantasy and sci-fi worlds'],
  mood: ['after calm, cozy vibes', 'chasing tension and adrenaline'],
};

export interface ShowcaseTitle {
  title: string;
  /** Short line about the pole that gives the adjective. */
  blurb: string;
  /** Axis that gives the adjective, used for the chip color. */
  axis: AxisId;
  /** Pole of that axis (0 = left, 1 = right), used for the chip icon. */
  pole?: 0 | 1;
}

/**
 * A spread of real, earnable titles for the home page banner. Every pole's adjective appears once,
 * paired with a noun from a pole 3.5 axes away, so adjective and noun always come from different axes
 * (which is how resultTitle builds them).
 */
export function showcaseTitles(): ShowcaseTitle[] {
  const ids = Object.keys(TITLE_WORDS) as AxisId[];
  const poles = ids.flatMap((axis) => [0, 1].map((pole) => ({ axis, pole })));
  return poles.map(({ axis, pole }, k) => {
    const other = poles[(k + 7) % poles.length];
    const phrase = POLE_PHRASES[axis][pole];
    return {
      title: `The ${TITLE_WORDS[axis][pole].adjective} ${TITLE_WORDS[other.axis][other.pole].noun}`,
      blurb: phrase.charAt(0).toUpperCase() + phrase.slice(1),
      axis,
      pole: pole as 0 | 1,
    };
  });
}
