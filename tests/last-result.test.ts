import { afterEach, describe, expect, it, vi } from 'vitest';
import { LAST_KEY } from '../src/lastResult';
import { lastResultLink } from '../src/lastResultLink';
import { encodeScores } from '../src/share';
import { resultTitle } from '../src/scoring';
import { neutralScores } from '../src/data/axes';

const withSaved = (value: string | null) =>
  vi.stubGlobal('localStorage', { getItem: (k: string) => (k === LAST_KEY ? value : null) });
afterEach(() => vi.unstubAllGlobals());

describe('last result link on the home page', () => {
  it('shows the saved title and links to that result', () => {
    const scores = { ...neutralScores(), narrative: 0, challenge: 100 };
    const code = encodeScores(scores, []);
    withSaved(code);
    const html = lastResultLink();
    expect(html).toContain(`href="#/r/${code}"`);
    expect(html).toContain(resultTitle(scores));
  });

  it('shows nothing to a first-time visitor', () => {
    withSaved(null);
    expect(lastResultLink()).toBe('');
  });

  it('shows nothing when the saved value is damaged', () => {
    withSaved('not a result');
    expect(lastResultLink()).toBe('');
  });

  it('shows nothing when storage is blocked', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); } });
    expect(lastResultLink()).toBe('');
  });
});
