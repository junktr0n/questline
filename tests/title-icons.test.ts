import { describe, expect, it } from 'vitest';
import { AXES } from '../src/data/axes';
import { ALL_ROUNDER_ICON, POLE_ICONS } from '../src/data/titleIcons';
import { resultTitle, titleParts } from '../src/scoring';
import type { AxisId } from '../src/types';

const neutral = () => Object.fromEntries(AXES.map((a) => [a.id, 50])) as Record<AxisId, number>;

describe('title icons', () => {
  it('has a distinct icon for every title word', () => {
    const icons = AXES.flatMap((a) => POLE_ICONS[a.id]);
    expect(icons).toHaveLength(24);
    expect(new Set([...icons, ALL_ROUNDER_ICON]).size).toBe(25);
    for (const icon of icons) expect(icon).toMatch(/^<(path|circle|rect)/);
  });

  it('titleParts names the poles behind each word of the title', () => {
    const s = { ...neutral(), mood: 10, freedom: 80 };
    const parts = titleParts(s)!;
    expect(parts.adjective).toEqual({ word: 'Cozy', axis: 'mood', pole: 0 });
    expect(parts.noun).toEqual({ word: 'Explorer', axis: 'freedom', pole: 1 });
    expect(resultTitle(s)).toBe('The Cozy Explorer');
  });

  it('returns null for the All-Rounder', () => {
    expect(titleParts({ ...neutral(), pace: 55 })).toBeNull();
  });
});
