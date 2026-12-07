import type { GameLink, LinkSite } from '../src/types';

/** One IGDB `websites` row. `type` is an IGDB website type id. */
export interface IgdbWebsite { url: string; type: number; trusted?: boolean }

/** IGDB website type ids we care about. */
const T = { official: 1, wiki: 2, wikipedia: 3, steam: 13, itch: 15, epic: 16, gog: 17, xbox: 22, playstation: 23, nintendo: 24 } as const;

/** PC storefronts, best first. These sell old games too, so a listing means you can still buy it. */
const PC_STORES: [number, LinkSite][] = [[T.steam, 'steam'], [T.gog, 'gog'], [T.epic, 'epic'], [T.itch, 'itch']];

/** Console stores, each only when the game is on that maker's current hardware (IGDB platform ids). */
const CONSOLE_STORES: [number, LinkSite, number[]][] = [
  [T.nintendo, 'nintendo', [130 /* Switch */, 508 /* Switch 2 */]],
  [T.playstation, 'playstation', [48 /* PS4 */, 167 /* PS5 */]],
  [T.xbox, 'xbox', [49 /* Xbox One */, 169 /* Xbox Series X|S */]],
];

/** Store pages for shut-down shops (3DS / Wii U eShop, PS3 / Vita store, Xbox 360 marketplace). */
const DEAD_STORE = /3ds|wii-?u|ps3|psvita|ps-vita|xbox-?360|marketplace\.xbox/i;

const INVISIBLE = /[\u200b-\u200f\u2060\ufeff]/g;

function cleanUrl(raw: string): string | null {
  try {
    const u = new URL(raw.replace(INVISIBLE, '').trim());
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    u.protocol = 'https:';
    // Some IGDB entries carry an encoded zero-width mark in the path (e.g. /%E2%80%8E).
    u.pathname = u.pathname.replace(/%E2%80%8[B-F]|%E2%81%A0|%EF%BB%BF/gi, '');
    return u.toString();
  } catch {
    return null;
  }
}

/** A wiki URL that points at a page, not just a wiki's front page. */
function isWikiPage(url: string): boolean {
  const path = new URL(url).pathname.replace(/\/+$/, '');
  return path.length > 1 && !/^\/(wiki)?\/?(main_page)?$/i.test(path);
}

/**
 * Picks the one link that makes most sense for a game:
 *  1. a store where it is still sold (Steam, GOG, Epic, itch.io, or a current console store);
 *  2. otherwise a wiki page to read about it (a fan wiki page, else Wikipedia);
 *  3. otherwise the official site, else its IGDB page.
 * No affiliate or tracking parameters are ever added.
 */
export function pickLink(websites: IgdbWebsite[] | undefined, platforms: number[] | undefined, slug: string): GameLink {
  const sites = (websites ?? [])
    .map((w) => ({ ...w, url: cleanUrl(w.url) }))
    .filter((w): w is IgdbWebsite => w.url !== null);
  const first = (type: number, ok: (url: string) => boolean = () => true) => sites.find((w) => w.type === type && ok(w.url))?.url;
  const plats = new Set(platforms ?? []);

  for (const [type, site] of PC_STORES) {
    const url = first(type);
    if (url) return { kind: 'store', site, url };
  }
  for (const [type, site, current] of CONSOLE_STORES) {
    if (!current.some((p) => plats.has(p))) continue;
    const url = first(type, (u) => !DEAD_STORE.test(u));
    if (url) return { kind: 'store', site, url };
  }
  const fanWiki = first(T.wiki, isWikiPage);
  if (fanWiki) return { kind: 'wiki', site: /(fandom|wikia)\.com$/i.test(new URL(fanWiki).hostname) ? 'fandom' : 'wiki', url: fanWiki };
  const wikipedia = first(T.wikipedia, isWikiPage);
  if (wikipedia) return { kind: 'wiki', site: 'wikipedia', url: wikipedia };
  const official = first(T.official);
  if (official) return { kind: 'info', site: 'official', url: official };
  return { kind: 'info', site: 'igdb', url: `https://www.igdb.com/games/${encodeURIComponent(slug)}` };
}
