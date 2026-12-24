import { describe, expect, it } from 'vitest';
import { MAX_AGE_DAYS, clearProgress, loadProgress, saveProgress, type ProgressStores } from '../src/progress';

const DAY = 24 * 60 * 60 * 1000;

function memory() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

function stores(start = 1_000_000) {
  const clock = { t: start };
  const s: ProgressStores & { local: ReturnType<typeof memory>; session: ReturnType<typeof memory> } = {
    local: memory(),
    session: memory(),
    now: () => clock.t,
  };
  return { s, clock };
}

describe('saved progress', () => {
  it('keeps answers across a closed tab (localStorage, not sessionStorage)', () => {
    const { s } = stores();
    saveProgress('quiz', { index: 7, answers: { 3: 2 } }, s);
    expect(s.session.data.size).toBe(0);
    expect(loadProgress('quiz', s)).toEqual({ index: 7, answers: { 3: 2 } });
  });

  it(`forgets progress older than ${MAX_AGE_DAYS} days`, () => {
    const { s, clock } = stores();
    saveProgress('quiz', { index: 7 }, s);
    clock.t += (MAX_AGE_DAYS - 1) * DAY;
    expect(loadProgress('quiz', s)).toEqual({ index: 7 });
    clock.t += 2 * DAY;
    expect(loadProgress('quiz', s)).toBeNull();
    expect(s.local.data.has('quiz')).toBe(false);
  });

  it('moves progress saved by the old version from sessionStorage', () => {
    const { s } = stores();
    s.session.setItem('quiz', JSON.stringify({ index: 4, answers: {} }));
    expect(loadProgress('quiz', s)).toEqual({ index: 4, answers: {} });
    expect(s.session.data.has('quiz')).toBe(false);
    expect(JSON.parse(s.local.getItem('quiz')!).value).toEqual({ index: 4, answers: {} });
  });

  it('ignores entries that are not in its format', () => {
    const { s } = stores();
    s.local.setItem('quiz', '{"index":3}');
    expect(loadProgress('quiz', s)).toBeNull();
    s.local.setItem('quiz', 'not json');
    expect(loadProgress('quiz', s)).toBeNull();
  });

  it('clears both places', () => {
    const { s } = stores();
    saveProgress('quiz', 1, s);
    s.session.setItem('quiz', '1');
    clearProgress('quiz', s);
    expect(loadProgress('quiz', s)).toBeNull();
  });

  it('copes with storage being blocked', () => {
    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };
    const s: ProgressStores = { local: blocked, session: blocked, now: () => 0 };
    expect(() => saveProgress('quiz', 1, s)).not.toThrow();
    expect(loadProgress('quiz', s)).toBeNull();
    expect(() => clearProgress('quiz', s)).not.toThrow();
    expect(loadProgress('quiz', { local: null, session: null, now: () => 0 })).toBeNull();
  });
});
