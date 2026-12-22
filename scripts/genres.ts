import { readFileSync } from 'node:fs';

/**
 * IGDB genres are crowd-sourced and list anything a game contains, so Everspace came tagged Fighting and
 * Mass Effect 3 Strategy. Here a genre means what the game mainly is: broad rules handle whole groups of
 * games, and scripts/genre-fixes.json (by IGDB slug) holds the hand-checked corrections.
 */
export interface GenreFix { remove?: string[]; add?: string[] }

export const GENRE_FIXES = JSON.parse(readFileSync(new URL('./genre-fixes.json', import.meta.url), 'utf8')) as Record<string, GenreFix>;

const RTS = 'Real Time Strategy (RTS)';
const TBS = 'Turn-based strategy (TBS)';

/** Genres that say it all: a fighting or racing game isn't also an adventure because it has a story mode. */
const NOT_ADVENTURE = ['Fighting', 'Racing', 'Sport', 'MOBA', 'Card & Board Game', 'Quiz/Trivia', 'Pinball', RTS];

/** The genres a game is listed under. Running it again on its own output changes nothing. */
export function cleanGenres(slug: string, raw: string[], fixes: Record<string, GenreFix> = GENRE_FIXES): string[] {
  const fix = fixes[slug] ?? {};
  const out = new Set(raw.filter((g) => !fix.remove?.includes(g)));
  const has = (g: string) => out.has(g);
  if (has('Racing')) out.delete('Sport');
  else if (has('Sport')) out.delete('Simulator'); // FIFA is a sports game, not a simulator like Flight Simulator
  if (!has('Role-playing (RPG)') && NOT_ADVENTURE.some(has)) out.delete('Adventure');
  if (has(RTS) || has(TBS)) out.add('Strategy');
  for (const g of fix.add ?? []) out.add(g); // last, so a hand-checked genre beats the rules
  return out.size ? [...out] : raw;
}

/** Genres whose axis values are so extreme (Fighting: 85% competitive) that a wrong one skews the whole profile. */
const DISTORTING = ['Fighting', 'Racing', 'Sport', 'MOBA', 'Quiz/Trivia', 'Music', 'Card & Board Game'];

/**
 * Genre tags used for the axis scores: IGDB's own, minus hand-removed ones that would skew the profile, plus
 * hand-added ones. Other removed genres stay, because a puzzle or RPG side to a game does shape how it plays
 * even when the game isn't listed there.
 */
export function scoringGenres(slug: string, raw: string[], fixes: Record<string, GenreFix> = GENRE_FIXES): string[] {
  const fix = fixes[slug] ?? {};
  const kept = raw.filter((g) => !(DISTORTING.includes(g) && fix.remove?.includes(g)));
  return [...new Set([...kept, ...(fix.add ?? [])])];
}
