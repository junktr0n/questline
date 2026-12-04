import { describe, expect, it } from 'vitest';
import { artCandidates, pickArt } from '../scripts/fetch-igdb';

describe('series art picking', () => {
  it('skips transparent logos and tall posters in favor of wide artwork', () => {
    const g = {
      artworks: [
        { image_id: 'logo', width: 1920, height: 1080, alpha_channel: true },
        { image_id: 'poster', width: 1000, height: 1500, alpha_channel: false },
        { image_id: 'scene', width: 1920, height: 1080, alpha_channel: false },
      ],
      screenshots: [{ image_id: 'shot' }],
    };
    expect(pickArt(g)).toBe('scene');
    expect(artCandidates(g)).toEqual(['scene', 'shot', 'logo', 'poster']);
  });

  it('falls back to a screenshot when no artwork fits a banner', () => {
    expect(pickArt({ artworks: [{ image_id: 'logo', width: 800, height: 800, alpha_channel: true }], screenshots: [{ image_id: 'shot' }] })).toBe('shot');
  });

  it('uses any artwork when there are no screenshots', () => {
    expect(pickArt({ artworks: [{ image_id: 'poster', width: 600, height: 900 }] })).toBe('poster');
    expect(pickArt({})).toBeNull();
  });
});
