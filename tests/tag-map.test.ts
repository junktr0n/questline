import { describe, expect, it } from 'vitest';
import { scoreTags } from '../scripts/tag-map';
import { toGame } from '../scripts/fetch-igdb';

describe('scoreTags', () => {
  it('averages tag values and tracks confidence', () => {
    const { axes, confidence } = scoreTags(['Horror', 'Psychological horror', 'Unknown tag']);
    expect(axes.mood).toBe(95);
    expect(confidence.mood).toBe(1);
    expect(axes.art).toBe(50);
    expect(confidence.art).toBe(0);
  });
  it('is case-insensitive', () => {
    expect(scoreTags(['PIXEL ART']).axes.art).toBe(95);
  });
  it('treats multiplayer as a side mode when a game also has single player', () => {
    const mixed = scoreTags(['Single player', 'Multiplayer', 'Co-operative']);
    expect(mixed.axes.social).toBe(40);
    expect(mixed.confidence.rivalry).toBe(0);
    expect(scoreTags(['Multiplayer', 'Co-operative']).axes.social).toBeGreaterThan(70);
  });
});

describe('toGame', () => {
  it('drops mobile-only games', () => {
    expect(toGame({ id: 1, name: 'Phone Game', slug: 'phone', platforms: [34, 39] })).toBeNull();
  });
  it('keeps games that are also on PC or console', () => {
    const g = toGame({ id: 2, name: 'Port', slug: 'port', platforms: [39, 6], franchises: [{ name: 'Series' }] });
    expect(g?.series).toBe('Series');
  });
});
