import { describe, expect, it } from 'vitest';
import { neutralScores } from '../src/data/axes';
import {
  clickAndClash, cleanName, codeFromLink, compareHash, compatibility, inviteHash,
  parseInviteRoute, parseResultsRoute, sharedGames, verdict,
} from '../src/compare';
import type { Match, PlayerProfile } from '../src/scoring';
import { encodeScores } from '../src/share';
import type { AxisScores, Game } from '../src/types';

const p = (o: Partial<AxisScores>, unanswered: PlayerProfile['unanswered'] = []): PlayerProfile =>
  ({ scores: { ...neutralScores(), ...o }, unanswered });

describe('compare links', () => {
  const a = encodeScores(neutralScores());
  const b = encodeScores({ ...neutralScores(), mood: 90 });

  it('round-trips an invite with a name, including spaces and accents', () => {
    const hash = inviteHash(b, 'Zoë  the Great');
    expect(hash.startsWith(`#/vs/${b}/`)).toBe(true);
    expect(parseInviteRoute(hash.slice(5))).toEqual({ code: b, name: 'Zoë the Great' });
  });

  it('leaves the name out when blank', () => {
    expect(inviteHash(b, '   ')).toBe(`#/vs/${b}`);
    expect(parseInviteRoute(b)).toEqual({ code: b, name: '' });
  });

  it('parses comparison and plain results routes', () => {
    const hash = compareHash(a, b, 'Sam');
    expect(parseResultsRoute(hash.slice(4))).toEqual({ code: a, vs: { code: b, name: 'Sam' } });
    expect(parseResultsRoute(a)).toEqual({ code: a });
    expect(parseResultsRoute(`${a}-zzzzzz`)).toEqual({ code: `${a}-zzzzzz` });
  });

  it('survives a broken name in the link', () => {
    expect(parseResultsRoute(`${a}/vs/${b}/%E0%A4%A`)).toEqual({ code: a, vs: { code: b, name: '' } });
  });

  it('cleans names: no control characters, max 20 characters', () => {
    expect(cleanName('a\u0000b\nc')).toBe('a b c');
    expect(cleanName('x'.repeat(40))).toHaveLength(20);
    expect(cleanName(undefined)).toBe('');
  });

  it('pulls a results code out of a pasted link', () => {
    expect(codeFromLink(`https://junktr0n.github.io/questline/#/r/${a}`)).toBe(a);
    expect(codeFromLink(`  ${a}-zz0a32 `)).toBe(`${a}-zz0a32`);
    expect(codeFromLink('https://example.com/')).toBeNull();
  });
});

describe('co-op compatibility', () => {
  it('is 100% for the same player and low for opposites', () => {
    const cozy = p({ challenge: 10, mood: 10, social: 20, freedom: 90 });
    const tryhard = p({ challenge: 90, mood: 90, social: 80, freedom: 10 });
    expect(compatibility(cozy, cozy)).toBe(100);
    expect(compatibility(cozy, tryhard)).toBeLessThan(50);
    expect(compatibility(cozy, p({ challenge: 20, mood: 15, social: 30, freedom: 80 }))).toBeGreaterThan(80);
  });

  it('only counts axes both players answered', () => {
    const a = p({ mood: 0 }, ['mood']);
    const b = p({ mood: 100 });
    expect(compatibility(a, b)).toBe(100);
  });

  it('has a verdict for every score', () => {
    for (const n of [0, 30, 45, 60, 80, 95, 100]) expect(verdict(n).title).toBeTruthy();
  });

  it('finds shared leans and the biggest clashes', () => {
    const a = p({ narrative: 85, social: 20, challenge: 10 });
    const b = p({ narrative: 80, social: 30, challenge: 95 });
    const { click, clash } = clickAndClash(a, b);
    expect(click.map((r) => r.id)).toEqual(['narrative', 'social']);
    expect(clash.map((r) => r.id)).toEqual(['challenge']);
  });
});

describe('games you would both enjoy', () => {
  const game = (id: number, series: string | null = null) => ({ id, name: `G${id}`, series } as Game);
  const m = (pairs: [Game, number][]): Match[] => pairs.map(([g, match]) => ({ game: g, match }));
  const [g1, g2, g3, g4] = [game(1), game(2, 'Pokémon'), game(3, 'Pokémon'), game(4)];

  it('ranks by the weaker of the two matches and keeps one game per series', () => {
    const mine = m([[g1, 95], [g2, 85], [g3, 84], [g4, 80]]);
    const theirs = m([[g4, 90], [g2, 88], [g3, 86], [g1, 40]]);
    expect(sharedGames(mine, theirs).map((s) => s.game.id)).toEqual([g2.id, g4.id, g1.id]);
  });
});
