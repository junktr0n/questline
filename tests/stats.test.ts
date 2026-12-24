import { describe, expect, it } from 'vitest';
import { GOATCOUNTER_CODE, referrerOf, statsPath } from '../src/stats';

describe('visitor stats', () => {
  it('counts pages by route, without results codes, names or search words', () => {
    expect(statsPath('')).toBe('/');
    expect(statsPath('#/')).toBe('/');
    expect(statsPath('#/quiz/long')).toBe('/quiz/long');
    expect(statsPath('#/r/0a1b2c3d4e5f6g7h8i9j0k1l')).toBe('/results');
    expect(statsPath('#/r/0a1b2c3d4e5f6g7h8i9j0k1l/vs/1a1b2c3d4e5f6g7h8i9j0k1l/Sam')).toBe('/results/compare');
    expect(statsPath('#/vs/0a1b2c3d4e5f6g7h8i9j0k1l/Sam')).toBe('/invite');
    expect(statsPath('#/games?q=zelda')).toBe('/games');
    expect(statsPath('#/genres/soulslike')).toBe('/genres/soulslike');
  });

  it('takes the source from ?ref= or ?utm_source= before the linking page', () => {
    expect(referrerOf('?ref=reddit', 'https://www.google.com/')).toBe('reddit');
    expect(referrerOf('?utm_source=tiktok', '')).toBe('tiktok');
    expect(referrerOf('', 'https://discord.com/')).toBe('https://discord.com/');
  });

  it('is a plain site code when turned on', () => {
    expect(GOATCOUNTER_CODE).toMatch(/^([a-z0-9-]+)?$/);
  });
});
