import type { AxisId } from '../src/types';

/** Test player types: a lean from -2 (left pole) to +2 (right pole) per axis, and games they should get. */
export interface Persona { name: string; lean: Partial<Record<AxisId, number>>; expect: string[] }

export const PERSONAS: Persona[] = [
  {
    name: 'Cozy creator',
    lean: { social: -1, rivalry: -1, freedom: 2, challenge: -2, art: 2, commitment: 1, pace: 1, replay: 1, mood: -2 },
    expect: ['Stardew Valley', 'Animal Crossing: New Horizons', 'Spiritfarer', 'Unpacking', 'A Short Hike'],
  },
  {
    name: 'Competitive shooter',
    lean: { social: 2, rivalry: 2, narrative: -2, freedom: -1, challenge: 1, art: -1, commitment: 1, pace: -2, replay: 2, setting: -1, mood: 1 },
    expect: ['Counter-Strike: Global Offensive', 'Valorant', 'Overwatch', 'Apex Legends', 'Call of Duty: Modern Warfare'],
  },
  {
    name: 'Souls fan',
    lean: { social: -1, freedom: 1, challenge: 2, art: -1, commitment: 1, pace: -1, setting: 2, mood: 2 },
    expect: ['Dark Souls', 'Elden Ring', 'Bloodborne', 'Sekiro: Shadows Die Twice', 'Hollow Knight'],
  },
  {
    name: 'Story RPG',
    lean: { social: -2, rivalry: -1, narrative: 2, freedom: 2, art: -1, commitment: 2, pace: 1, replay: -1, modding: 1, setting: 2 },
    expect: ['The Witcher 3: Wild Hunt', 'Mass Effect 2', 'The Elder Scrolls V: Skyrim', 'Fallout: New Vegas', 'Disco Elysium'],
  },
  {
    name: 'Strategist',
    lean: { social: -1, rivalry: 1, narrative: -1, freedom: 1, challenge: 1, commitment: 2, pace: 2, replay: 2, modding: 1 },
    expect: ["Sid Meier's Civilization V", 'XCOM: Enemy Unknown', 'StarCraft II: Wings of Liberty', 'Stellaris', 'RimWorld'],
  },
  {
    name: 'Horror fan',
    lean: { social: -2, narrative: 1, freedom: -1, challenge: 1, art: -2, commitment: -1, pace: -1, replay: -1, setting: -1, mood: 2 },
    expect: ['Resident Evil 4', 'Silent Hill 2', 'Dead Space', 'Outlast', 'Amnesia: The Dark Descent'],
  },
  {
    name: 'Builder and modder',
    lean: { rivalry: -1, narrative: -2, freedom: 2, art: 1, commitment: 2, pace: 1, replay: 2, modding: 2, setting: 1, mood: -1 },
    expect: ['Minecraft', 'Terraria', 'Factorio', 'RimWorld', 'Cities: Skylines'],
  },
  {
    name: 'Roguelike runner',
    lean: { social: -1, narrative: -1, freedom: -1, challenge: 2, art: 2, commitment: -1, replay: 2, setting: 1, mood: 1 },
    expect: ['Hades', 'The Binding of Isaac: Rebirth', 'Slay the Spire', 'Dead Cells', 'Enter the Gungeon'],
  },
];
