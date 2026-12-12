import type { AxisId } from '../types';

/**
 * Made-up players whose result cards the home page shows as examples.
 * Each takes the quick quiz with a lean from -2 (left pole) to +2 (right pole) per axis,
 * so their title, compass and top games come from the real scoring and the real library.
 * Picked to land in three different compass quadrants.
 */
export interface ExamplePlayer { label: string; lean: Partial<Record<AxisId, number>> }

export const EXAMPLE_PLAYERS: ExamplePlayer[] = [
  {
    label: 'A cozy creator',
    lean: { social: -1, rivalry: -1, freedom: 2, challenge: -2, art: 2, commitment: 1, pace: 1, replay: 1, mood: -2 },
  },
  {
    label: 'A boss-fight fan',
    lean: { social: -1, freedom: 1, challenge: 2, art: -1, commitment: 1, pace: -1, setting: 2, mood: 2 },
  },
  {
    label: 'A horror fan',
    lean: { social: -2, narrative: 1, freedom: -1, challenge: 1, art: -2, commitment: -1, pace: -1, replay: -1, setting: -1, mood: 2 },
  },
];
