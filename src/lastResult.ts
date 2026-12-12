import { decodeScores } from './share';
import type { PlayerProfile } from './scoring';

/**
 * The player's own most recent result, kept in localStorage so the insight pages
 * (gamer types, genres, game browser) can show "you" next to the data.
 * Only a finished quiz saves it; opening someone else's shared link never does.
 */
export const LAST_KEY = 'questline.last';

export function saveLastResult(code: string): void {
  try { localStorage.setItem(LAST_KEY, code); } catch { /* storage unavailable */ }
}

export function lastResult(): { code: string; profile: PlayerProfile } | null {
  let code: string | null = null;
  try { code = localStorage.getItem(LAST_KEY); } catch { return null; }
  if (!code) return null;
  const decoded = decodeScores(code);
  return decoded ? { code, profile: decoded as PlayerProfile } : null;
}
