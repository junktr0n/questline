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

/** IGDB's genres without the ones a game mainly isn't: the first step before narrowGenres. */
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

/** What the narrow genres are worked out from: a game's cleaned IGDB genres and its other tags. */
export interface TaggedForGenre {
  slug: string;
  /** Output of cleanGenres. */
  genres: string[];
  themes: string[];
  modes: string[];
  perspectives: string[];
  keywords: string[];
}

/** Hand-checked narrow genres by IGDB slug, sharpest first. They replace whatever the rules below come up with. */
export const NARROW_GENRES = JSON.parse(readFileSync(new URL('./narrow-genres.json', import.meta.url), 'utf8')) as Record<string, string[]>;

/** A game is listed under at most this many genres. */
const MAX_GENRES = 3;

/**
 * Turns IGDB's 23 wide genres into the narrower ones in src/data/genres.ts (Shooter -> First-person shooter,
 * Run and gun, ...). Sharpest genre first. Indie is left out: it says who made a game, not how it plays.
 */
export function narrowGenres(game: TaggedForGenre, checked: Record<string, string[]> = NARROW_GENRES): string[] {
  return checked[game.slug] ?? guessNarrow(game).slice(0, MAX_GENRES);
}

function guessNarrow({ genres, themes, modes, perspectives, keywords }: TaggedForGenre): string[] {
  const has = (g: string) => genres.includes(g);
  const theme = (t: string) => themes.includes(t);
  const words = keywords.map((k) => k.toLowerCase());
  const word = (re: RegExp) => words.some((k) => re.test(k));
  const first = perspectives.includes('First person');
  const third = perspectives.includes('Third person');
  const side = perspectives.includes('Side view');
  const above = perspectives.includes('Bird view / Isometric');
  const openWorld = theme('Open world') && theme('Action') && third && has('Adventure');
  const out = new Set<string>();

  // Genres that are narrow already.
  for (const g of ['MOBA', 'Fighting', 'Sport', 'Music', 'Pinball', 'Point-and-click']) if (has(g)) out.add(g);
  if (has('Quiz/Trivia')) out.add('Quiz & trivia');
  if (has('Visual Novel')) out.add('Visual novel');
  if (has('Card & Board Game')) out.add('Card & board game');
  if (has('Racing')) out.add(word(/go-kart|kart racing/) ? 'Kart racing' : has('Simulator') ? 'Sim racing' : 'Arcade racing');

  // Styles that cut across IGDB's genres.
  if (word(/^(souls-?like|soulslike)$/)) out.add('Soulslike');
  if (word(/^(metroidvania)$/)) out.add('Metroidvania');
  if (word(/^battle royale$/) || modes.includes('Battle Royale')) out.add('Battle royale & extraction');
  if (word(/^tower defense$/)) out.add('Tower defense');
  // A horror theme alone isn't enough: zombie shooters and spooky detective stories mainly play as something else.
  const scary = theme('Horror') && !['Point-and-click', 'Visual novel'].some((g) => out.has(g))
    && (word(/^(survival|psychological) horror$/) || (has('Adventure') && !['Platform', 'Role-playing (RPG)', "Hack and slash/Beat 'em up", 'Arcade'].some(has)));
  if (scary) out.add(modes.length && !modes.includes('Single player') ? 'Multiplayer horror' : has('Shooter') || word(/^survival horror$/) ? 'Survival horror' : 'Psychological horror');
  if (word(/^open world survival craft$/) || (theme('Survival') && word(/^crafting$/) && (theme('Sandbox') || theme('Open world')))) out.add('Survival & crafting');

  if (has('Role-playing (RPG)')) {
    if (modes.includes('Massively Multiplayer Online (MMO)')) out.add('MMORPG');
    else if (word(/^(monster capturing|creature compendium)$/)) out.add('Monster-catching RPG');
    else if (has('Tactical') || has('Turn-based strategy (TBS)')) out.add('Tactical RPG');
    else if (word(/^(crpg|based on - tabletop rpg)$/)) out.add('Classic PC RPG');
    else if (word(/turn-based|jrpg/) && !has("Hack and slash/Beat 'em up") && !has('Shooter')) out.add('Turn-based RPG');
    else if (!out.has('Soulslike')) out.add(theme('Open world') && !side ? 'Open-world RPG' : theme('Action') || first || has('Shooter') ? 'Action RPG' : 'Turn-based RPG');
  }
  if (word(/^rogue-?li(ke|te)$/)) out.add('Roguelike');

  if (has('Shooter')) {
    if (has('Tactical') && (first || third)) out.add('Tactical shooter');
    else if (openWorld && !first) out.add('Open-world action');
    else if (has('Platform') && !first) out.add('Run and gun');
    else if (word(/^(shoot 'em up|bullet hell|vertical scrolling)$/) || (side && !first && !third)) out.add("Shoot 'em up");
    else if (first) out.add('First-person shooter');
    else if (above && !third) out.add('Top-down shooter');
    else out.add('Third-person shooter');
  }
  if (has('Platform') && !out.has('Metroidvania') && !out.has('Run and gun')) {
    if (has('Puzzle') || word(/^puzzle platformer$/)) out.add('Puzzle platformer');
    else out.add(side || !third ? '2D platformer' : '3D platformer');
  }
  if (has("Hack and slash/Beat 'em up")) out.add(side || has('Arcade') || word(/^brawler$/) ? "Beat 'em up" : 'Hack and slash');

  if (has('Real Time Strategy (RTS)')) out.add('Real-time strategy');
  if (theme('4X (explore, expand, exploit, and exterminate)')) out.add('4X & grand strategy');
  else if (has('Turn-based strategy (TBS)') && !out.has('Tactical RPG')) out.add(has('Tactical') ? 'Turn-based tactics' : 'Turn-based strategy');
  if ((has('Simulator') || has('Strategy')) && (theme('Business') || word(/^(city builder|tycoon|management)$/))) out.add('City builder & tycoon');
  else if (has('Simulator') && !has('Racing')) {
    if (word(/^(farming|life simulation)$/)) out.add('Life & farming sim');
    else if (theme('Sandbox') && !out.has('Survival & crafting')) out.add('Sandbox & building');
    else if (word(/flight simulator|space simulation/) && theme('Warfare')) out.add('Flight & space combat');
    else if (!out.size || word(/flight simulator|vehicle simulation/)) out.add('Vehicle & job sim');
  }
  if (has('Puzzle') && !scary && !['Puzzle platformer', 'Point-and-click'].some((g) => out.has(g))) out.add('Puzzle');
  if (theme('Party') || word(/^minigame collection$/)) out.add('Party');
  if (has('Strategy') && !out.size) out.add('Turn-based strategy');

  // Adventure and Arcade only count when nothing above says more.
  if (openWorld && !has('Role-playing (RPG)')) out.add('Open-world action');
  if (theme('Stealth') && word(/^stealth kill$/) && !has('Shooter')) out.add('Stealth');
  if (has('Adventure') && !out.size) out.add(theme('Action') ? 'Action-adventure' : 'Interactive story');
  if (has('Adventure') && has('Puzzle') && theme('Action') && third) out.add('Action-adventure');
  if (!out.size) out.add('Arcade');
  return [...out];
}
