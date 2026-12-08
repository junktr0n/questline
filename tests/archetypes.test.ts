import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ARCHETYPES, archetypeMatch, rankArchetypes } from '../src/data/archetypes';
import { compassPoint, isCentrist, quadrantOf } from '../src/compass';
import { AXIS_IDS, neutralScores } from '../src/data/axes';
import { POLE_ICONS } from '../src/data/titleIcons';
import type { Game } from '../src/types';

describe('gamer archetypes', () => {
  it('have unique ids, every axis scored 0-100, and a real icon', () => {
    expect(new Set(ARCHETYPES.map((a) => a.id)).size).toBe(ARCHETYPES.length);
    for (const a of ARCHETYPES) {
      expect(Object.keys(a.scores).sort()).toEqual([...AXIS_IDS].sort());
      for (const v of Object.values(a.scores)) expect(v).toBeGreaterThanOrEqual(0), expect(v).toBeLessThanOrEqual(100);
      expect(POLE_ICONS[a.icon.axis][a.icon.pole]).toBeTruthy();
    }
  });
  it('each land where they are meant to on the compass', () => {
    for (const a of ARCHETYPES) {
      const p = compassPoint(a.scores);
      expect(isCentrist(p) ? 'center' : quadrantOf(p).id, a.name).toBe(a.expect);
    }
  });
  it('cover all four quadrants', () => {
    expect(new Set(ARCHETYPES.map((a) => a.expect))).toEqual(new Set(['storybook', 'gauntlet', 'homestead', 'battleground', 'center']));
  });
  it('name games that are in the game data', () => {
    const names = new Set((JSON.parse(readFileSync('public/games.json', 'utf8')) as Game[]).map((g) => g.name));
    for (const a of ARCHETYPES) for (const n of a.games) expect(names.has(n), `${a.name}: ${n}`).toBe(true);
  });
  it('rank a player who matches an archetype exactly first, at 100%', () => {
    for (const a of ARCHETYPES) {
      const [top] = rankArchetypes(a.scores);
      expect(top.archetype.id).toBe(a.id);
      expect(top.match).toBe(100);
    }
  });
  it('ignore unanswered axes', () => {
    const a = ARCHETYPES[0];
    const scores = { ...a.scores, mood: 100 - a.scores.mood };
    expect(archetypeMatch(scores, a, ['mood'])).toBe(100);
    expect(archetypeMatch(scores, a)).toBeLessThan(100);
    expect(archetypeMatch(neutralScores(), a, [...AXIS_IDS])).toBe(0);
  });
});
