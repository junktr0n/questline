import type { Game } from '../types';

/**
 * The genres games are sorted into, grouped in families. IGDB's own genres are far too wide (Adventure held
 * half the library), so scripts/genres.ts turns them into these. The axis values each genre feeds into a
 * game's score are in scripts/genre-axes.ts.
 */
export interface GenreFamily {
  name: string;
  /** Label in the galaxy. */
  short: string;
  /** Star color in the galaxy. */
  hue: number;
  genres: string[];
}

export const GENRE_FAMILIES: GenreFamily[] = [
  { name: 'Shooters', short: 'Shooters', hue: 8, genres: ['First-person shooter', 'Third-person shooter', 'Tactical shooter', 'Hero & arena shooter', 'Co-op shooter', 'Looter shooter', 'Battle royale & extraction', 'Top-down shooter', "Shoot 'em up", 'Run and gun', 'Rail & light-gun shooter'] },
  { name: 'Action', short: 'Action', hue: 330, genres: ['Open-world action', 'Cinematic adventure', 'Action-adventure', 'Stealth', 'Immersive sim', 'Hack and slash', "Beat 'em up"] },
  { name: 'Story & horror', short: 'Story & horror', hue: 235, genres: ['Interactive story', 'Point-and-click', 'Visual novel', 'Survival horror', 'Psychological horror', 'Multiplayer horror'] },
  { name: 'RPGs', short: 'RPGs', hue: 275, genres: ['Action RPG', 'Open-world RPG', 'Turn-based RPG', 'Classic PC RPG', 'Tactical RPG', 'Loot RPG', 'Monster-catching RPG', 'MMORPG', 'Soulslike', 'Roguelike'] },
  { name: 'Platformers', short: 'Platformers', hue: 95, genres: ['2D platformer', '3D platformer', 'Puzzle platformer', 'Metroidvania'] },
  { name: 'Strategy', short: 'Strategy', hue: 215, genres: ['Real-time strategy', 'Turn-based strategy', '4X & grand strategy', 'Turn-based tactics', 'Tower defense', 'MOBA', 'Card & board game'] },
  { name: 'Simulation', short: 'Simulation', hue: 145, genres: ['City builder & tycoon', 'Life & farming sim', 'Vehicle & job sim', 'Sandbox & building', 'Survival & crafting', 'Flight & space combat'] },
  { name: 'Puzzle games', short: 'Puzzle', hue: 185, genres: ['Puzzle'] },
  { name: 'Racing', short: 'Racing', hue: 28, genres: ['Arcade racing', 'Sim racing', 'Kart racing', 'Vehicle combat'] },
  { name: 'Sports', short: 'Sports', hue: 50, genres: ['Sport', 'Extreme sports'] },
  { name: 'Fighting games', short: 'Fighting', hue: 0, genres: ['Fighting'] },
  { name: 'Party & arcade', short: 'Party & arcade', hue: 310, genres: ['Party', 'Arcade', 'Quiz & trivia', 'Pinball'] },
  { name: 'Music & rhythm', short: 'Music', hue: 295, genres: ['Music'] },
];

export const GENRES: string[] = GENRE_FAMILIES.flatMap((f) => f.genres);

const FAMILY_OF = new Map(GENRE_FAMILIES.flatMap((f) => f.genres.map((g) => [g, f] as const)));

export const familyOf = (genre: string): GenreFamily | undefined => FAMILY_OF.get(genre);

/** Whether a game is listed under a genre, or under any genre of a family. */
export const inGenre = (game: Pick<Game, 'genres'>, name: string): boolean =>
  game.genres.some((g) => g === name || familyOf(g)?.name === name);

/** <option>s for a genre filter, grouped by family. Only genres in `available` are offered. */
export function genreOptions(available: Set<string>, selected = ''): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const option = (value: string, label: string) => `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`;
  return GENRE_FAMILIES.map((f) => {
    const own = f.genres.filter((g) => available.has(g));
    if (own.length === 0) return '';
    const whole = own.length > 1 ? option(f.name, `All ${f.name.toLowerCase().replace('rpgs', 'RPGs')}`) : '';
    return `<optgroup label="${esc(f.name)}">${whole}${own.map((g) => option(g, g)).join('')}</optgroup>`;
  }).join('');
}
