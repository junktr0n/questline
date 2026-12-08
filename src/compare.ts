import { AXES } from './data/axes';
import type { Match, PlayerProfile } from './scoring';
import type { AxisId, Game } from './types';

/**
 * Compare with a friend. The site has no server, so everything rides in the link:
 *   #/vs/<their code>[/<their name>]                 invite: take the quiz to compare with them
 *   #/r/<your code>/vs/<their code>[/<their name>]   your results, with them on the same compass
 * Codes are the normal results codes from share.ts. The viewer is always the first code,
 * so "send it back" just swaps the two codes and carries the sender's own name.
 */

export const NAME_MAX = 20;

/** A short display name, safe to put in a link: no control characters, single spaces, at most 20 characters. */
export function cleanName(raw: string | null | undefined): string {
  return Array.from((raw ?? '').replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim())
    .slice(0, NAME_MAX).join('').trim();
}

function decodePart(s: string | undefined): string {
  if (!s) return '';
  try { return cleanName(decodeURIComponent(s)); } catch { return ''; }
}

const namePart = (name: string) => (cleanName(name) ? `/${encodeURIComponent(cleanName(name))}` : '');

/** The hash of an invite link for a results code. */
export const inviteHash = (code: string, name = '') => `#/vs/${code}${namePart(name)}`;

/** The hash of a results page that compares `mine` with `theirs`. */
export const compareHash = (mine: string, theirs: string, theirName = '') => `#/r/${mine}/vs/${theirs}${namePart(theirName)}`;

/** Splits what follows `#/r/` into your code and, when present, the friend's code and name. */
export function parseResultsRoute(rest: string): { code: string; vs?: { code: string; name: string } } {
  const [code, tag, other, name] = rest.split('/');
  if (tag !== 'vs' || !other) return { code: rest.includes('/') ? code : rest };
  return { code, vs: { code: other, name: decodePart(name) } };
}

/** Reads what follows `#/vs/`. */
export function parseInviteRoute(rest: string): { code: string; name: string } {
  const [code, name] = rest.split('/');
  return { code, name: decodePart(name) };
}

/** Pulls a results code out of a pasted Questline results link, or a bare code. */
export function codeFromLink(text: string): string | null {
  const t = text.trim();
  const m = t.match(/#\/r\/([0-9a-z-]+)/i) ?? t.match(/^([0-9a-z]{24}(?:-[0-9a-z]+)?)$/i);
  return m ? m[1].toLowerCase() : null;
}

// ---------- Compatibility ----------

/** Getting along on who you play with, and how, matters a little more for co-op. */
const COMPAT_WEIGHT: Partial<Record<AxisId, number>> = { social: 1.5, rivalry: 1.25, pace: 1.25 };
/** Each point of root-mean-square gap costs this many percent. A gap of 25 points is 60%. */
const COMPAT_SLOPE = 1.6;

const bothAnswered = (a: PlayerProfile, b: PlayerProfile) =>
  AXES.filter((x) => !a.unanswered.includes(x.id) && !b.unanswered.includes(x.id));

/** Co-op compatibility, 0-100: how close two players sit across the 12 axes (weighted root-mean-square gap). */
export function compatibility(a: PlayerProfile, b: PlayerProfile): number {
  let sum = 0;
  let den = 0;
  for (const { id } of bothAnswered(a, b)) {
    const w = COMPAT_WEIGHT[id] ?? 1;
    sum += w * (a.scores[id] - b.scores[id]) ** 2;
    den += w;
  }
  if (!den) return 50;
  const rms = Math.sqrt(sum / den);
  return Math.round(Math.min(100, Math.max(0, 100 - COMPAT_SLOPE * rms)));
}

export interface Verdict { title: string; line: string }

export function verdict(pct: number): Verdict {
  if (pct >= 88) return { title: 'Perfect co-op', line: 'You two want almost the same things from a game. Grab a second controller.' };
  if (pct >= 74) return { title: 'Great party', line: 'You agree on most of what matters, so picking a game together should be easy.' };
  if (pct >= 58) return { title: 'Good with compromise', line: 'Plenty in common, with a few sticking points. Take turns picking.' };
  if (pct >= 42) return { title: 'Friendly rivals', line: 'You play quite differently. The games below are your best common ground.' };
  return { title: 'Opposite ends of the map', line: 'You barely overlap, which makes the games you both like all the more special.' };
}

export interface AxisCompare { id: AxisId; mine: number; theirs: number; gap: number }

/**
 * Where you click: axes you both lean the same way on, strongest shared lean first.
 * Where you clash: the biggest gaps, at least 20 points apart.
 */
export function clickAndClash(a: PlayerProfile, b: PlayerProfile, n = 2): { click: AxisCompare[]; clash: AxisCompare[] } {
  const rows = bothAnswered(a, b).map(({ id }) => ({ id, mine: a.scores[id], theirs: b.scores[id], gap: Math.abs(a.scores[id] - b.scores[id]) }));
  const shared = (r: AxisCompare) => Math.sign(r.mine - 50) === Math.sign(r.theirs - 50) ? Math.min(Math.abs(r.mine - 50), Math.abs(r.theirs - 50)) : 0;
  const click = rows.filter((r) => shared(r) >= 8).sort((x, y) => shared(y) - shared(x) || x.gap - y.gap).slice(0, n);
  const clash = rows.filter((r) => r.gap >= 20).sort((x, y) => y.gap - x.gap).slice(0, n);
  return { click, clash };
}

export interface SharedPick { game: Game; mine: number; theirs: number; score: number }

/**
 * Games you would both enjoy: ranked by the lower of the two match scores, so a game only
 * ranks high when it suits both players, with the average as a tie-breaker. One game per series.
 */
export function sharedGames(mine: Match[], theirs: Match[], n = 6): SharedPick[] {
  const other = new Map(theirs.map((m) => [m.game.id, m.match]));
  const seen = new Set<string>();
  return mine
    .map((m) => {
      const t = other.get(m.game.id) ?? 0;
      return { game: m.game, mine: m.match, theirs: t, score: Math.min(m.match, t) + 0.1 * (m.match + t) / 2 };
    })
    .sort((x, y) => y.score - x.score)
    .filter((pick) => {
      // One game per series, so the list isn't three Pokémon versions.
      if (!pick.game.series) return true;
      if (seen.has(pick.game.series)) return false;
      seen.add(pick.game.series);
      return true;
    })
    .slice(0, n);
}

// ---------- Pending invite (kept while the friend takes the quiz) ----------

const PENDING_KEY = 'questline.vs';

export function savePendingInvite(code: string, name: string) {
  try { sessionStorage.setItem(PENDING_KEY, JSON.stringify({ code, name: cleanName(name) })); } catch { /* storage unavailable */ }
}

export function takePendingInvite(): { code: string; name: string } | null {
  const v = peekPendingInvite();
  try { sessionStorage.removeItem(PENDING_KEY); } catch { /* storage unavailable */ }
  return v;
}

export function peekPendingInvite(): { code: string; name: string } | null {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    const v = raw ? (JSON.parse(raw) as { code?: unknown; name?: unknown }) : null;
    return v && typeof v.code === 'string' ? { code: v.code, name: cleanName(String(v.name ?? '')) } : null;
  } catch { return null; }
}
