/**
 * Things a visitor is in the middle of (quiz answers, a friend's invite), kept in localStorage
 * so they survive closing the tab or the browser. Each entry carries the time it was saved and
 * is forgotten after MAX_AGE_DAYS, so a quiz left half done months ago doesn't come back.
 *
 * The site used to keep these in sessionStorage, which a closed tab wipes. An entry still found
 * there is moved over the first time it's read.
 */

export const MAX_AGE_DAYS = 30;
const MAX_AGE_MS = MAX_AGE_DAYS * 24 * 60 * 60 * 1000;

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

interface Stored<T> { savedAt: number; value: T }

/** The browser's stores, or null where they're blocked (private modes, strict privacy settings). */
function browserStore(name: 'localStorage' | 'sessionStorage'): Store | null {
  try { return (globalThis as unknown as Record<string, Store | undefined>)[name] ?? null; } catch { return null; }
}

export interface ProgressStores { local: Store | null; session: Store | null; now: () => number }

const defaults = (): ProgressStores => ({ local: browserStore('localStorage'), session: browserStore('sessionStorage'), now: Date.now });

export function saveProgress<T>(key: string, value: T, stores: ProgressStores = defaults()): void {
  const entry: Stored<T> = { savedAt: stores.now(), value };
  try { stores.local?.setItem(key, JSON.stringify(entry)); } catch { /* storage full or blocked */ }
}

export function loadProgress<T>(key: string, stores: ProgressStores = defaults()): T | null {
  try {
    const raw = stores.local?.getItem(key);
    if (raw) {
      const entry = JSON.parse(raw) as Partial<Stored<T>>;
      if (typeof entry.savedAt === 'number' && 'value' in entry && stores.now() - entry.savedAt < MAX_AGE_MS) return entry.value as T;
      stores.local?.removeItem(key); // too old, or not in our format
      return null;
    }
  } catch { /* unreadable: fall through to the old place */ }
  // Older visits kept progress in sessionStorage, without a date.
  try {
    const old = stores.session?.getItem(key);
    if (!old) return null;
    const value = JSON.parse(old) as T;
    stores.session?.removeItem(key);
    saveProgress(key, value, stores);
    return value;
  } catch { return null; }
}

export function clearProgress(key: string, stores: ProgressStores = defaults()): void {
  try { stores.local?.removeItem(key); } catch { /* blocked */ }
  try { stores.session?.removeItem(key); } catch { /* blocked */ }
}
