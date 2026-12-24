import type { AxisId } from '../src/types';

/** What each genre (src/data/genres.ts) says about how a game plays: axis values 0-100, see TAG_MAP. */
export const GENRE_AXES: Record<string, Partial<Record<AxisId, number>>> = {
  // Shooters
  'First-person shooter': { pace: 15, mood: 72, art: 30 },
  'Third-person shooter': { pace: 20, mood: 70, art: 30 },
  'Tactical shooter': { pace: 40, mood: 75, challenge: 75, setting: 15, art: 15, narrative: 20 },
  'Hero & arena shooter': { pace: 10, rivalry: 92, social: 90, narrative: 10, replay: 92, commitment: 50 },
  'Co-op shooter': { social: 88, rivalry: 15, pace: 18, replay: 80, mood: 80, narrative: 25 },
  'Looter shooter': { pace: 20, commitment: 80, replay: 85, social: 60, freedom: 60 },
  'Battle royale & extraction': { social: 80, rivalry: 92, pace: 25, replay: 92, mood: 75, narrative: 8 },
  'Top-down shooter': { pace: 12, challenge: 70, commitment: 30, replay: 60 },
  "Shoot 'em up": { pace: 5, challenge: 85, narrative: 8, commitment: 10, freedom: 10, replay: 75 },
  'Run and gun': { pace: 8, challenge: 80, narrative: 20, commitment: 25, freedom: 12, art: 78 },
  'Rail & light-gun shooter': { pace: 5, narrative: 20, commitment: 12, freedom: 5, replay: 60 },
  // Action
  'Open-world action': { freedom: 88, commitment: 70, narrative: 65, pace: 28, art: 22 },
  'Cinematic adventure': { narrative: 90, freedom: 32, art: 12, commitment: 50, replay: 25, social: 15, pace: 25, mood: 50, challenge: 45 },
  'Action-adventure': { narrative: 68, freedom: 48, pace: 38, commitment: 55 },
  Stealth: { pace: 62, challenge: 65, narrative: 60, social: 15 },
  'Immersive sim': { freedom: 72, narrative: 72, pace: 50, replay: 60, social: 5, mood: 72 },
  'Hack and slash': { pace: 10, challenge: 68, narrative: 45, freedom: 25, mood: 70 },
  "Beat 'em up": { pace: 12, narrative: 25, commitment: 28, freedom: 15 },
  // Story & horror
  'Interactive story': { narrative: 95, pace: 65, challenge: 12, commitment: 22, replay: 25, rivalry: 30, social: 10 },
  'Point-and-click': { narrative: 88, pace: 80, challenge: 45, freedom: 28, replay: 12, social: 8 },
  'Visual novel': { narrative: 97, pace: 70, art: 90, challenge: 10, freedom: 20, social: 8 },
  'Survival horror': { mood: 95, narrative: 65, replay: 32, freedom: 30, commitment: 38, challenge: 70, pace: 42, social: 10 },
  'Psychological horror': { mood: 97, narrative: 75, replay: 20, freedom: 22, commitment: 22, challenge: 45, pace: 58, social: 6 },
  'Multiplayer horror': { mood: 88, social: 92, narrative: 12, replay: 85, commitment: 40, pace: 35 },
  // RPGs
  'Action RPG': { narrative: 75, commitment: 82, pace: 40, setting: 80, freedom: 60 },
  'Open-world RPG': { narrative: 78, commitment: 92, freedom: 92, pace: 45, setting: 75, social: 12 },
  'Turn-based RPG': { narrative: 85, commitment: 85, pace: 85, setting: 85, art: 80, social: 12 },
  'Classic PC RPG': { narrative: 88, commitment: 88, pace: 82, setting: 80, freedom: 72, replay: 60, social: 15 },
  'Tactical RPG': { narrative: 70, commitment: 82, pace: 95, setting: 80, challenge: 68 },
  'Loot RPG': { commitment: 82, replay: 88, pace: 20, setting: 88, mood: 75, narrative: 40 },
  'Monster-catching RPG': { commitment: 80, pace: 80, setting: 85, art: 88, mood: 25, replay: 68 },
  MMORPG: { social: 90, commitment: 95, replay: 92, setting: 82, freedom: 78 },
  Soulslike: { challenge: 97, mood: 85, setting: 88, commitment: 78, pace: 28, freedom: 60 },
  Roguelike: { replay: 95, challenge: 85, narrative: 25, commitment: 35 },
  // Platformers
  '2D platformer': { pace: 15, freedom: 12, art: 82, narrative: 25, commitment: 28, setting: 78 },
  '3D platformer': { pace: 22, freedom: 42, art: 80, mood: 28, setting: 78 },
  'Puzzle platformer': { pace: 52, freedom: 12, art: 82, social: 20, commitment: 22, replay: 22 },
  Metroidvania: { pace: 22, freedom: 60, challenge: 75, art: 80, commitment: 58, setting: 82, social: 8 },
  // Strategy
  'Real-time strategy': { pace: 72, rivalry: 72, commitment: 68, replay: 75, narrative: 30 },
  'Turn-based strategy': { pace: 95, commitment: 72, replay: 78, narrative: 25 },
  '4X & grand strategy': { pace: 97, commitment: 95, replay: 95, freedom: 82, narrative: 15, modding: 72 },
  'Turn-based tactics': { pace: 95, challenge: 75, commitment: 65, replay: 65 },
  'Tower defense': { pace: 75, commitment: 28, replay: 70, narrative: 12 },
  MOBA: { social: 92, rivalry: 97, replay: 97, commitment: 80, pace: 42, narrative: 8, challenge: 78 },
  'Card & board game': { pace: 90, replay: 80, rivalry: 65, narrative: 20 },
  // Simulation
  'City builder & tycoon': { pace: 88, freedom: 85, commitment: 75, replay: 82, narrative: 8, mood: 28, social: 12 },
  'Life & farming sim': { mood: 10, freedom: 82, commitment: 72, replay: 82, challenge: 10, art: 75, pace: 65, rivalry: 20 },
  'Vehicle & job sim': { setting: 10, art: 18, mood: 22, pace: 65, narrative: 10, challenge: 28, replay: 70 },
  'Sandbox & building': { freedom: 96, modding: 85, replay: 90, narrative: 8, mood: 28 },
  'Survival & crafting': { freedom: 88, challenge: 70, replay: 80, commitment: 78, narrative: 22 },
  'Flight & space combat': { pace: 28, freedom: 45, art: 20, narrative: 42 },
  // Puzzle
  Puzzle: { pace: 85, mood: 22, social: 18, commitment: 25, rivalry: 38 },
  // Racing
  'Arcade racing': { pace: 5, narrative: 8, setting: 30, commitment: 28, replay: 70 },
  'Sim racing': { pace: 18, narrative: 4, setting: 5, art: 5, challenge: 72, replay: 80, commitment: 50 },
  'Kart racing': { pace: 10, social: 85, rivalry: 80, narrative: 4, commitment: 12, mood: 15, art: 85 },
  'Vehicle combat': { pace: 12, rivalry: 75, narrative: 12, commitment: 35, mood: 65 },
  // Sports
  Sport: { rivalry: 80, setting: 5, narrative: 8, replay: 80, social: 62, art: 20 },
  'Extreme sports': { pace: 8, setting: 25, narrative: 15, replay: 72, commitment: 25, challenge: 55 },
  // Fighting
  Fighting: { rivalry: 90, pace: 6, commitment: 32, narrative: 18, social: 68, challenge: 65, replay: 78 },
  // Party & arcade
  Party: { social: 92, commitment: 10, challenge: 20, mood: 20, narrative: 10, replay: 75 },
  Arcade: { pace: 8, commitment: 6, narrative: 5, replay: 80, challenge: 60 },
  'Quiz & trivia': { pace: 55, commitment: 6, social: 85, rivalry: 65, narrative: 5, mood: 18 },
  Pinball: { pace: 6, commitment: 6, narrative: 4, replay: 78 },
  // Music
  Music: { pace: 8, commitment: 18, narrative: 10, art: 75, replay: 72, mood: 30 },
};
