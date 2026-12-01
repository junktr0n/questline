import type { Axis, AxisId } from '../types';

export const AXES: Axis[] = [
  { id: 'social', name: 'Social', left: 'Solo', right: 'Social', description: 'Playing alone vs with other people' },
  { id: 'rivalry', name: 'Rivalry', left: 'Cooperative', right: 'Competitive', description: 'Teaming up vs beating other players' },
  { id: 'narrative', name: 'Narrative', left: 'Gameplay-first', right: 'Story-first', description: 'How much story and characters matter' },
  { id: 'freedom', name: 'Freedom', left: 'Guided', right: 'Open-ended', description: 'Linear paths vs open worlds and sandboxes' },
  { id: 'challenge', name: 'Challenge', left: 'Relaxed', right: 'Punishing', description: 'Preferred difficulty' },
  { id: 'art', name: 'Art style', left: 'Realistic', right: 'Stylized', description: 'Photoreal vs pixel, cel-shaded, hand-drawn' },
  { id: 'commitment', name: 'Commitment', left: 'Pick-up-and-play', right: 'Deep dive', description: 'Short sessions vs 100-hour games' },
  { id: 'pace', name: 'Pace', left: 'Reflex', right: 'Tactical', description: 'Fast reactions vs planning and systems' },
  { id: 'replay', name: 'Replay', left: 'One-and-done', right: 'Endless', description: 'Finished stories vs roguelikes and live games' },
  { id: 'modding', name: 'Modding', left: 'Vanilla', right: 'Tinkerer', description: 'Interest in mods and making content' },
  { id: 'setting', name: 'Setting', left: 'Grounded', right: 'Fantastical', description: 'Real-world or historical vs fantasy and sci-fi' },
  { id: 'mood', name: 'Mood', left: 'Cozy', right: 'Intense', description: 'Calm and relaxing vs tense, dark, heart-pounding' },
];

export const AXIS_IDS: AxisId[] = AXES.map((a) => a.id);

export function neutralScores(): Record<AxisId, number> {
  return Object.fromEntries(AXIS_IDS.map((id) => [id, 50])) as Record<AxisId, number>;
}
