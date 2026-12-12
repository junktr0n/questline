import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EXAMPLE_PLAYERS } from '../src/data/exampleResults';
import { exampleResult } from '../src/exampleCards';
import { compassPoint, quadrantOf } from '../src/compass';
import type { Game } from '../src/types';

describe('home example result cards', () => {
  const games: Game[] = JSON.parse(readFileSync('public/games.json', 'utf8'));
  const results = EXAMPLE_PLAYERS.map((p) => exampleResult(p, games));

  it('shows three players with different titles in different compass quadrants', () => {
    expect(results).toHaveLength(3);
    expect(new Set(results.map((r) => r.title)).size).toBe(3);
    expect(new Set(results.map((r) => quadrantOf(compassPoint(r.profile.scores, r.profile.unanswered)).id)).size).toBe(3);
  });

  it('gives each a top 3 with cover art', () => {
    for (const r of results) for (const m of r.matches.slice(0, 3)) expect(m.game.cover).toBeTruthy();
  });
});
