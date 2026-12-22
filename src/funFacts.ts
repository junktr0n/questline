import PLATFORM_TABLE from './data/platforms.json';
import type { Match } from './scoring';
import type { Game, PlatformInfo } from './types';

const PLATFORMS = PLATFORM_TABLE as unknown as Record<string, PlatformInfo>;
const PC_IDS = new Set([6 /* Windows */, 14 /* Mac */, 3 /* Linux */, 13 /* DOS */]);
/** PC VR runtimes: a game also listed on these is still a PC game. */
const PC_VR_IDS = new Set([161 /* Windows Mixed Reality */, 162 /* Oculus VR */, 163 /* SteamVR */, 385 /* Oculus Rift */]);
const PC_TYPES = new Set([4 /* operating system */, 6 /* computer */]);

export interface FunFact {
  id: 'platform' | 'console' | 'generation' | 'input' | 'era' | 'gem';
  label: string;
  value: string;
  detail: string;
}

/** Optional answers from the long quiz, 0-100 toward the right pole (input: 100 = mouse & keyboard, era: 100 = modern). */
export interface FactTraits { input?: number; era?: number }

const info = (id: number): PlatformInfo | undefined => PLATFORMS[id];
const isConsole = (id: number) => {
  const p = info(id);
  return !!p && p.generation !== null && !PC_TYPES.has(p.type ?? -1) && !PC_IDS.has(id);
};
const platformName = (id: number) => (PC_IDS.has(id) ? 'PC' : info(id)?.name ?? 'Unknown');
const pcOnly = (ids: number[]) => ids.some((id) => PC_IDS.has(id)) && ids.every((id) => PC_IDS.has(id) || PC_VR_IDS.has(id));

/** The platforms a game launched on, without later ports and re-releases (older data: every platform). */
export const launchPlatforms = (game: Game): number[] => (game.launch?.length ? game.launch : game.platforms ?? []);

/**
 * Where a game is "from": PC when it launched PC-only or is still PC-only, else the non-PC platforms it
 * launched on (a multiplatform launch on PC and consoles counts for the consoles).
 */
export function homePlatforms(game: Game): string[] {
  const launch = launchPlatforms(game);
  if (pcOnly(launch) || pcOnly(game.platforms ?? [])) return ['PC'];
  return [...new Set(launch.filter((id) => !PC_IDS.has(id) && !PC_VR_IDS.has(id)).map(platformName))];
}

export function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${s}`;
}

function countBy<K>(items: Iterable<K>): [K, number][] {
  const m = new Map<K, number>();
  for (const k of items) m.set(k, (m.get(k) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

/** Genres that usually play best with a mouse (+) or a controller (-). */
const INPUT_GENRES: Record<string, number> = {
  'Real-time strategy': 2.5, 'Turn-based strategy': 2, '4X & grand strategy': 2.5, 'Turn-based tactics': 1.5, 'Tower defense': 1, 'MOBA': 2.5,
  'Point-and-click': 1.5, 'Classic PC RPG': 1.5, 'City builder & tycoon': 1.5, 'Sandbox & building': 0.5, 'Vehicle & job sim': 0.5,
  'First-person shooter': 1, 'Tactical shooter': 1.5, 'Hero & arena shooter': 1, 'Immersive sim': 1,
  'Fighting': -1.5, '2D platformer': -1, '3D platformer': -1, 'Metroidvania': -1, 'Run and gun': -1, 'Kart racing': -1, 'Arcade racing': -1,
  'Sport': -1, 'Extreme sports': -1, 'Hack and slash': -1, "Beat 'em up": -1, 'Soulslike': -1, 'Party': -0.5, 'Arcade': -0.5,
};

/** -3 (controller) .. +3 (mouse & keyboard) for one game, from where it is available and its genres. */
export function inputLean(game: Game): number {
  const ids = game.platforms ?? [];
  if (ids.length === 0) return 0;
  const onPc = ids.some((id) => PC_IDS.has(id));
  const onConsole = ids.some(isConsole);
  let lean = !onPc ? -2 : !onConsole ? 2 : 0;
  for (const g of game.genres) lean += INPUT_GENRES[g] ?? 0;
  return Math.max(-3, Math.min(3, lean));
}

/** Facts about the player's top matches. Each fact is left out when the data can't support it. */
export function funFacts(matches: Match[], traits: FactTraits = {}, topN = 50): FunFact[] {
  const top = matches.slice(0, topN);
  const n = top.length;
  if (n === 0) return [];
  const facts: FunFact[] = [];
  const withPlatforms = top.filter((m) => (m.game.platforms ?? []).length > 0);

  // Platform: where most of the top matches come from (PC only for PC exclusives, see homePlatforms).
  const platformCounts = countBy(withPlatforms.flatMap((m) => homePlatforms(m.game)));
  if (platformCounts[0]) {
    const [name, count] = platformCounts[0];
    const detail = name === 'PC'
      ? `${count} of your top ${n} matches launched only on PC or are still PC-only.`
      : `${count} of your top ${n} matches launched on it.`;
    facts.push({ id: 'platform', label: 'Your games come from', value: name, detail });
  }

  // Best console, for players whose top platform is PC (otherwise it would repeat). Counts where the games can be played today.
  const consoleCounts = countBy(withPlatforms.flatMap((m) => (m.game.platforms ?? []).filter(isConsole).map(platformName)));
  if (consoleCounts[0] && consoleCounts[0][0] !== platformCounts[0]?.[0]) {
    const [name, count] = consoleCounts[0];
    facts.push({ id: 'console', label: 'Best console for you', value: name, detail: `${count} of your top ${n} are on it, the most of any console.` });
  }

  // Console generation: the one most of the top matches launched in. Later ports and remasters on newer consoles don't count.
  const launchConsoles = (m: Match) => launchPlatforms(m.game).filter(isConsole);
  const genCounts = countBy(withPlatforms.flatMap((m) => [...new Set(launchConsoles(m).map((id) => info(id)!.generation!))]));
  if (genCounts[0]) {
    const [gen, count] = genCounts[0];
    const examples = countBy(withPlatforms.flatMap((m) => launchConsoles(m).filter((id) => info(id)!.generation === gen).map(platformName))).map(([name]) => name).slice(0, 3);
    facts.push({ id: 'generation', label: 'Your console generation', value: `${ordinal(gen)} gen`, detail: `${count} of your top ${n} launched on its consoles${examples.length ? `, like ${examples.join(', ')}` : ''}.` });
  }

  // Input: from the long quiz answer when there is one, else inferred from the matches.
  if (traits.input !== undefined) {
    const kb = Math.round(traits.input);
    const value = kb > 55 ? 'Mouse & keyboard' : kb < 45 ? 'Controller' : 'Either works';
    facts.push({ id: 'input', label: 'You play with', value, detail: `From your answers: ${kb >= 50 ? `${kb}% mouse & keyboard` : `${100 - kb}% controller`}.` });
  } else if (withPlatforms.length >= 10) {
    const avg = withPlatforms.reduce((s, m) => s + inputLean(m.game), 0) / withPlatforms.length;
    const kb = Math.round(50 + (avg / 3) * 50);
    const value = kb > 55 ? 'Mouse & keyboard' : kb < 45 ? 'Controller' : 'Either works';
    const detail = value === 'Either works'
      ? 'Your matches split evenly between mouse-friendly and controller-friendly games.'
      : `Based on your matches: ${kb >= 50 ? `${kb}% lean mouse & keyboard` : `${100 - kb}% lean controller`}, judged by platform and genre.`;
    facts.push({ id: 'input', label: 'You probably play with', value, detail });
  }

  // Era: the decade most of the top matches came out in.
  const years = top.map((m) => m.game.year).filter((y): y is number => y !== null).sort((a, b) => a - b);
  if (years.length >= 5) {
    const [decade, count] = countBy(years.map((y) => Math.floor(y / 10) * 10))[0];
    const median = years[Math.floor(years.length / 2)];
    const said = traits.era !== undefined ? ` You said you lean ${traits.era >= 50 ? 'modern' : 'retro'}.` : '';
    facts.push({ id: 'era', label: 'Your golden era', value: `The ${decade}s`, detail: `${count} of your top ${n} came out then. Typical release year: ${median}.${said}` });
  }

  // Hidden gem: the least-known game in the top 20.
  const gem = top.slice(0, 20).reduce<Match | null>((best, m) => (!best || m.game.ratingCount < best.game.ratingCount ? m : best), null);
  if (gem) {
    facts.push({ id: 'gem', label: 'Your hidden gem', value: gem.game.name, detail: `A ${Math.round(gem.match)}% match that only ${gem.game.ratingCount.toLocaleString('en-US')} people have rated on IGDB.` });
  }
  return facts;
}
