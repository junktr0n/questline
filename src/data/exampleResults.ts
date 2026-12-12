import type { AxisId } from '../types';

/**
 * Made-up players whose result cards the home page shows as examples.
 * Each takes the quick quiz with a lean from -2 (left pole) to +2 (right pole) per axis
 * (fractions are spread over the axis's statements), so their title, axes, compass and top
 * games come from the real scoring and the real library.
 * Picked to land in three different compass quadrants (tests/example-cards.test.ts).
 */
export interface ExamplePlayer { label: string; lean: Partial<Record<AxisId, number>> }

export const EXAMPLE_PLAYERS: ExamplePlayer[] = [
  {
    label: 'A cozy builder',
    lean: { social: -1.2, rivalry: -0.6, narrative: -0.3, freedom: 1.9, challenge: -1.5, art: 1.3, commitment: 1.6, pace: 0.8, replay: 1.3, modding: 1.1, setting: 0.6, mood: -1.6 },
  },
  {
    label: 'A boss-fight fan',
    lean: { social: -0.9, rivalry: 0.4, narrative: 0.5, freedom: 0.8, challenge: 1.9, art: -0.7, commitment: 1.3, pace: -0.8, replay: 0.6, modding: -0.5, setting: 1.7, mood: 1.6 },
  },
  {
    label: 'A horror fan',
    lean: { social: -1.7, rivalry: -0.4, narrative: 1.2, freedom: -0.9, challenge: 0.9, art: -1.6, commitment: -0.6, pace: -0.7, replay: -1.1, modding: -0.6, setting: -0.8, mood: 1.9 },
  },
];
