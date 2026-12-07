import { describe, expect, it } from 'vitest';
import { pickLink } from '../scripts/game-links';

const steam = { type: 13, url: 'https://store.steampowered.com/app/271590' };
const gog = { type: 17, url: 'https://www.gog.com/game/x' };
const wikipedia = { type: 3, url: 'https://en.wikipedia.org/wiki/Super_Mario_Bros.' };
const fanWiki = { type: 2, url: 'https://www.mariowiki.com/Super_Mario_Bros.' };

describe('game link picking', () => {
  it('prefers a PC store, Steam first', () => {
    expect(pickLink([wikipedia, gog, steam], [6], 'gta')).toEqual({ kind: 'store', site: 'steam', url: steam.url });
    expect(pickLink([wikipedia, gog], [6], 'x').site).toBe('gog');
  });

  it('uses a console store only when the game is on current hardware', () => {
    const eshop = { type: 24, url: 'https://www.nintendo.com/us/store/products/zelda-switch/' };
    expect(pickLink([eshop, wikipedia], [130], 'z')).toMatchObject({ kind: 'store', site: 'nintendo' });
    expect(pickLink([eshop, wikipedia], [4 /* N64 */], 'z')).toMatchObject({ kind: 'wiki', site: 'wikipedia' });
  });

  it('skips pages on shut-down console stores', () => {
    const old = { type: 24, url: 'https://www.nintendo.com/games/detail/super-mario-bros-3ds/' };
    expect(pickLink([old, fanWiki], [130, 37], 'smb')).toMatchObject({ kind: 'wiki', url: fanWiki.url });
  });

  it('prefers a fan wiki page, then Wikipedia, and labels Fandom', () => {
    expect(pickLink([wikipedia, fanWiki], [18], 'smb').url).toBe(fanWiki.url);
    expect(pickLink([{ type: 2, url: 'https://halo.wikia.com/wiki/Halo_2' }], [], 'h').site).toBe('fandom');
  });

  it('ignores wiki front pages and invisible characters', () => {
    const junk = { type: 2, url: 'https://www.halo.wikia.com/%E2%80%8E' };
    expect(pickLink([junk, wikipedia], [], 'halo-2').site).toBe('wikipedia');
  });

  it('falls back to the official site, then IGDB', () => {
    expect(pickLink([{ type: 1, url: 'http://example.com/game' }], [], 'g')).toEqual({ kind: 'info', site: 'official', url: 'https://example.com/game' });
    expect(pickLink(undefined, [], 'some-game')).toEqual({ kind: 'info', site: 'igdb', url: 'https://www.igdb.com/games/some-game' });
  });

  it('never adds query parameters', () => {
    expect(pickLink([steam], [], 'g').url).not.toContain('?');
  });
});

import { linkLabel, safeLinkUrl } from '../src/gameLink';

describe('game link labels', () => {
  it('names the store or wiki', () => {
    expect(linkLabel({ kind: 'store', site: 'steam', url: 'https://store.steampowered.com/app/1' })).toBe('Buy on Steam');
    expect(linkLabel({ kind: 'wiki', site: 'wikipedia', url: 'https://en.wikipedia.org/wiki/X' })).toBe('Read on Wikipedia');
  });

  it('refuses non-web URLs', () => {
    expect(safeLinkUrl({ kind: 'info', site: 'official', url: 'javascript:alert(1)' })).toBeNull();
    expect(safeLinkUrl(undefined)).toBeNull();
  });
});
