import { onFamily, PLATFORM_FAMILIES } from './library';
import type { Match } from './scoring';

/** The filters above the top 20 on the results page. They only change that list, never the result itself. */
export interface TopFilter {
  /** Platform family id from PLATFORM_FAMILIES, or '' for all platforms. */
  platform: string;
  onePerSeries: boolean;
}

export const TOP_COUNT = 20;
export const NO_FILTER: TopFilter = { platform: '', onePerSeries: false };

const platformName = (id: string) => PLATFORM_FAMILIES.find((f) => f.id === id)?.name ?? '';

/**
 * The best matches that pass the filters. `ranking` is every game, best first, so the list fills
 * back up from further down when games are filtered out.
 */
export function topGames(ranking: Match[], filter: TopFilter, count = TOP_COUNT): Match[] {
  const list: Match[] = [];
  const seen = new Set<string>();
  for (const m of ranking) {
    if (list.length === count) break;
    if (!onFamily(m.game, filter.platform)) continue;
    const { series } = m.game;
    if (filter.onePerSeries && series) {
      if (seen.has(series)) continue;
      seen.add(series);
    }
    list.push(m);
  }
  return list;
}

/** One line under the filters that says what the list holds, or '' without filters. */
export function topNote(filter: TopFilter, shown: number): string {
  if (!shown || (!filter.platform && !filter.onePerSeries)) return '';
  const where = filter.platform ? ` on ${platformName(filter.platform)}` : '';
  const series = filter.onePerSeries ? ', one per series' : '';
  return `Your best ${shown}${where}${series}.`;
}

/** Shown in place of the list when nothing passes the filters. */
export function emptyTopNote(filter: TopFilter): string {
  const name = platformName(filter.platform);
  return name
    ? `None of the games we matched you against are on ${name}. Pick another platform to see your list again.`
    : 'No games to show.';
}
