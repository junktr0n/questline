import type { GameLink, LinkSite } from './types';

const LABELS: Record<LinkSite, string> = {
  steam: 'Buy on Steam',
  gog: 'Buy on GOG',
  epic: 'Get on Epic',
  itch: 'Get on itch.io',
  nintendo: 'Nintendo eShop',
  playstation: 'PlayStation Store',
  xbox: 'Xbox Store',
  fandom: 'Read the wiki',
  wiki: 'Read the wiki',
  wikipedia: 'Read on Wikipedia',
  official: 'Official site',
  igdb: 'More on IGDB',
};

/** Button text for a game's link, e.g. "Buy on Steam" or "Read on Wikipedia". */
export function linkLabel(link: GameLink): string {
  return LABELS[link.site] ?? 'More info';
}

/** Only http(s) URLs are rendered, so a bad data row can never inject a javascript: link. */
export function safeLinkUrl(link: GameLink | undefined): string | null {
  if (!link) return null;
  try {
    const u = new URL(link.url);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
}
