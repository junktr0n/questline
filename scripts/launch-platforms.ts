/**
 * Works out which platforms a game launched on, from its IGDB release dates, so later ports,
 * re-releases and next-gen upgrades don't count as where the game "came out".
 */

export interface IgdbReleaseDate {
  platform?: number;
  /** Unix seconds. */
  date?: number;
  /** 0 = exact day ... 7 = TBD (see IGDB date_format). */
  date_format?: number;
  status?: { name?: string } | number;
}

/** Releases within this many days of launch still count as launch platforms (staggered regions, short delays). */
export const LAUNCH_WINDOW_DAYS = 90;
const DAY = 86400;
const TBD_FORMAT = 7;

const statusName = (s: IgdbReleaseDate['status']) => (typeof s === 'object' && s ? s.name ?? '' : '');

/**
 * Platforms the game was out on by launch day plus the window. Launch is IGDB's first_release_date
 * (its first full release; early access before it counts too), else the earliest dated release.
 * Returns null when there are no usable dates, so callers can fall back to every platform.
 */
export function launchPlatforms(releases: IgdbReleaseDate[] | undefined, firstRelease: number | undefined, keep: (platform: number) => boolean = () => true): number[] | null {
  const dated = (releases ?? []).filter((r) => r.platform !== undefined && r.date !== undefined && r.date_format !== TBD_FORMAT && statusName(r.status) !== 'Cancelled' && keep(r.platform));
  if (dated.length === 0) return null;
  const anchor = firstRelease ?? Math.min(...dated.map((r) => r.date!));
  const cutoff = anchor + LAUNCH_WINDOW_DAYS * DAY;
  const ids = [...new Set(dated.filter((r) => r.date! <= cutoff).map((r) => r.platform!))];
  return ids.length ? ids : null;
}
