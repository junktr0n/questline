import { describe, expect, it } from 'vitest';
import { LANDMARKS, nextLandmark } from '../src/questMap';

describe('quest map', () => {
  it('runs from the village at 0% to the castle at 100%', () => {
    expect(LANDMARKS[0].at).toBe(0);
    expect(LANDMARKS[LANDMARKS.length - 1].at).toBe(100);
    const ats = LANDMARKS.map((l) => l.at);
    expect([...ats].sort((a, b) => a - b)).toEqual(ats);
  });

  it('names the next landmark ahead of the hero', () => {
    expect(nextLandmark(0)?.name).toBe('Whispering Woods');
    expect(nextLandmark(34)?.name).toBe('Misty Peaks');
    expect(nextLandmark(99)?.name).toBe('Sky Castle');
    expect(nextLandmark(100)).toBeNull();
  });
});
