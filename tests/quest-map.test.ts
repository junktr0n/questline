import { describe, expect, it } from 'vitest';
import { LANDMARKS, currentLandmark, minimapCaption, nextLandmark } from '../src/questMap';

describe('quest minimap', () => {
  it('runs from the village at 0% to the castle at 100%', () => {
    expect(LANDMARKS[0].at).toBe(0);
    expect(LANDMARKS[LANDMARKS.length - 1].at).toBe(100);
    const ats = LANDMARKS.map((l) => l.at);
    expect([...ats].sort((a, b) => a - b)).toEqual(ats);
  });

  it('names the next landmark ahead of the orb', () => {
    expect(nextLandmark(0)?.name).toBe('Whispering Woods');
    expect(nextLandmark(34)?.name).toBe('Misty Peaks');
    expect(nextLandmark(99)?.name).toBe('Sky Castle');
    expect(nextLandmark(100)).toBeNull();
  });

  it('names the region the orb is in', () => {
    expect(currentLandmark(0).name).toBe('Home Village');
    expect(currentLandmark(33).name).toBe('Home Village');
    expect(currentLandmark(34).name).toBe('Whispering Woods');
    expect(currentLandmark(100).name).toBe('Sky Castle');
  });

  it('captions the strip with where you are and what is next', () => {
    expect(minimapCaption(38)).toEqual(['Whispering Woods', 'Next: Misty Peaks']);
    expect(minimapCaption(100)).toEqual(['Sky Castle', 'Final question']);
  });
});
