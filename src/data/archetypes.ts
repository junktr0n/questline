import type { AxisId, AxisScores } from '../types';

/**
 * Gamer archetypes plotted on the results compass. They are made-up player types,
 * not real people, so nobody's taste is being guessed at.
 *
 * To add, remove or tweak one, edit this list only:
 * - `scores`: 0-100 toward the right pole of each axis (see src/data/axes.ts).
 *   Their spot on the compass and the player's "closest archetype" come from these.
 * - `icon`: which title icon to show, as an axis and pole (0 = left pole, 1 = right pole)
 *   from src/data/titleIcons.ts.
 * - `games`: three favorites shown on the results card, spelled exactly as in public/games.json.
 * - `short`: the label on the map. `flip` puts it on the left of the marker.
 * tests/archetypes.test.ts checks that each one lands in the quadrant named in `expect`.
 */
export interface Archetype {
  id: string;
  name: string;
  short: string;
  blurb: string;
  icon: { axis: AxisId; pole: 0 | 1 };
  scores: AxisScores;
  /** Three games they would play, by exact name in public/games.json. */
  games: [string, string, string];
  flip?: boolean;
  /** Quadrant the archetype should land in, or 'center'. Only used by the tests. */
  expect: 'storybook' | 'gauntlet' | 'homestead' | 'battleground' | 'center';
}

export const ARCHETYPES: Archetype[] = [
  {
    id: 'speedrunner',
    name: 'The Speedrunner',
    short: 'Speedrunner',
    blurb: 'Knows every skip, every frame and every route. Plays the same levels hundreds of times to shave off a tenth of a second.',
    icon: { axis: 'commitment', pole: 0 },
    scores: { social: 35, rivalry: 80, narrative: 15, freedom: 10, challenge: 95, art: 60, commitment: 75, pace: 5, replay: 40, modding: 40, setting: 55, mood: 75 },
    games: ['Celeste', 'Super Meat Boy', 'Super Mario 64'],
    flip: true,
    expect: 'gauntlet',
  },
  {
    id: 'cozy-streamer',
    name: 'The Cozy Streamer',
    short: 'Cozy Streamer',
    blurb: 'Tea in hand, lo-fi on, chat full of friends. Builds pretty farms and decorates tiny houses for hours with no rush at all.',
    icon: { axis: 'mood', pole: 0 },
    scores: { social: 70, rivalry: 10, narrative: 40, freedom: 80, challenge: 5, art: 90, commitment: 60, pace: 60, replay: 80, modding: 45, setting: 60, mood: 5 },
    games: ['Stardew Valley', 'Animal Crossing: New Horizons', 'Unpacking'],
    expect: 'homestead',
  },
  {
    id: 'lore-hunter',
    name: 'The Lore Hunter',
    short: 'Lore Hunter',
    blurb: 'Reads every item description and every note on every desk, then watches two-hour video essays about what it all means.',
    icon: { axis: 'narrative', pole: 1 },
    scores: { social: 10, rivalry: 20, narrative: 98, freedom: 45, challenge: 55, art: 55, commitment: 85, pace: 65, replay: 20, modding: 25, setting: 92, mood: 50 },
    games: ['Outer Wilds', 'Hollow Knight', 'Disco Elysium'],
    expect: 'storybook',
  },
  {
    id: 'esports-grinder',
    name: 'The Esports Grinder',
    short: 'Esports Grinder',
    blurb: 'Ranked queue, aim trainer, VOD review, repeat. Every match is a chance to climb, and every loss is a lesson.',
    icon: { axis: 'rivalry', pole: 1 },
    scores: { social: 85, rivalry: 98, narrative: 5, freedom: 35, challenge: 85, art: 45, commitment: 90, pace: 20, replay: 98, modding: 15, setting: 45, mood: 85 },
    games: ['Valorant', 'League of Legends', 'Counter-Strike 2'],
    flip: true,
    expect: 'battleground',
  },
  {
    id: 'boss-slayer',
    name: 'The Boss Slayer',
    short: 'Boss Slayer',
    blurb: 'Died 80 times to the same boss and loved every one of them. Lives for hard-won victories in dark, beautiful worlds.',
    icon: { axis: 'challenge', pole: 1 },
    scores: { social: 15, rivalry: 35, narrative: 65, freedom: 35, challenge: 98, art: 25, commitment: 85, pace: 30, replay: 35, modding: 25, setting: 92, mood: 88 },
    flip: true,
    games: ['Elden Ring', 'Sekiro: Shadows Die Twice', 'Bloodborne'],
    expect: 'gauntlet',
  },
  {
    id: 'tinkerer',
    name: 'The Modder',
    short: 'Modder',
    blurb: 'Has 300 mods installed and a load order to match. Half the fun is breaking the game, the other half is fixing it.',
    icon: { axis: 'modding', pole: 1 },
    scores: { social: 35, rivalry: 25, narrative: 35, freedom: 92, challenge: 45, art: 50, commitment: 92, pace: 80, replay: 90, modding: 99, setting: 65, mood: 40 },
    games: ['The Elder Scrolls V: Skyrim', 'RimWorld', 'Factorio'],
    flip: true,
    expect: 'homestead',
  },
  {
    id: 'party-host',
    name: 'The Party Host',
    short: 'Party Host',
    blurb: 'Owns four controllers and a big couch. Picks games anyone can learn in a minute and everyone shouts at by round three.',
    icon: { axis: 'social', pole: 1 },
    scores: { social: 99, rivalry: 60, narrative: 10, freedom: 35, challenge: 20, art: 90, commitment: 10, pace: 30, replay: 85, modding: 15, setting: 70, mood: 35 },
    games: ['Mario Kart 8 Deluxe', 'Overcooked! 2', 'Super Smash Bros. Ultimate'],
    expect: 'homestead',
  },
  {
    id: 'movie-buff',
    name: 'The Movie Buff',
    short: 'Movie Buff',
    blurb: 'Wants to be moved. Plays big cinematic stories on normal difficulty, lights off and sound up, and cries at the credits.',
    icon: { axis: 'art', pole: 0 },
    scores: { social: 10, rivalry: 15, narrative: 95, freedom: 20, challenge: 25, art: 10, commitment: 50, pace: 45, replay: 10, modding: 10, setting: 40, mood: 50 },
    flip: true,
    games: ['The Last of Us', 'Red Dead Redemption 2', 'God of War'],
    expect: 'storybook',
  },
  {
    id: 'puzzle-sage',
    name: 'The Puzzle Sage',
    short: 'Puzzle Sage',
    blurb: 'Keeps a notebook next to the keyboard. Would rather think for an hour than react for a second, and never looks up a hint.',
    icon: { axis: 'pace', pole: 1 },
    scores: { social: 15, rivalry: 10, narrative: 60, freedom: 20, challenge: 50, art: 75, commitment: 40, pace: 98, replay: 25, modding: 20, setting: 60, mood: 10 },
    games: ['Portal 2', 'The Witness', 'Baba Is You'],
    expect: 'storybook',
  },
  {
    id: 'survivalist',
    name: 'The Survivalist',
    short: 'Survivalist',
    blurb: 'Dropped into the wild with nothing, and loving it. Gathers, crafts, builds a base and fights off whatever comes at night.',
    icon: { axis: 'freedom', pole: 1 },
    scores: { social: 55, rivalry: 35, narrative: 20, freedom: 96, challenge: 80, art: 35, commitment: 90, pace: 55, replay: 88, modding: 75, setting: 60, mood: 80 },
    games: ['Valheim', 'Subnautica', 'Rust'],
    expect: 'battleground',
  },
  {
    id: 'thrill-seeker',
    name: 'The Thrill Seeker',
    short: 'Thrill Seeker',
    blurb: 'Plays horror games with headphones on at 2 a.m. on purpose. If the heart is not pounding, it is not a game.',
    icon: { axis: 'mood', pole: 1 },
    scores: { social: 25, rivalry: 20, narrative: 75, freedom: 25, challenge: 60, art: 15, commitment: 40, pace: 45, replay: 20, modding: 20, setting: 65, mood: 99 },
    games: ['Resident Evil 2', 'Outlast', 'Dead Space'],
    expect: 'gauntlet',
  },
  {
    id: 'completionist',
    name: 'The Completionist',
    short: 'Completionist',
    blurb: 'Every map marker cleared, every collectible found, every achievement unlocked. Not done until it says 100%.',
    icon: { axis: 'commitment', pole: 1 },
    scores: { social: 25, rivalry: 20, narrative: 60, freedom: 70, challenge: 60, art: 60, commitment: 99, pace: 65, replay: 55, modding: 35, setting: 75, mood: 50 },
    games: ['The Witcher 3: Wild Hunt', 'The Legend of Zelda: Breath of the Wild', 'Super Mario Odyssey'],
    expect: 'center',
  },
];

/** How close a player is to an archetype, 0-100, over the axes the player answered. */
export function archetypeMatch(scores: AxisScores, a: Archetype, unanswered: AxisId[] = []): number {
  let sum = 0;
  let n = 0;
  for (const id of Object.keys(a.scores) as AxisId[]) {
    if (unanswered.includes(id)) continue;
    sum += (scores[id] - a.scores[id]) ** 2;
    n += 1;
  }
  return n ? 100 - Math.sqrt(sum / n) : 0;
}

/** Every archetype ranked by how closely the player matches it, best first. */
export function rankArchetypes(scores: AxisScores, unanswered: AxisId[] = []): { archetype: Archetype; match: number }[] {
  return ARCHETYPES.map((archetype) => ({ archetype, match: archetypeMatch(scores, archetype, unanswered) }))
    .sort((a, b) => b.match - a.match);
}
