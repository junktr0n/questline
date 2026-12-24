/**
 * Simple visitor stats with GoatCounter (https://www.goatcounter.com): page views, where visitors
 * came from, and a few events (quiz started, quiz finished, link shared). It sets no cookies and
 * keeps no personal data, so the site needs no cookie banner.
 *
 * Off until GOATCOUNTER_CODE is filled in: with an empty code nothing loads and nothing is sent.
 * To turn it on, make a free GoatCounter site and put its code here (the "questline" in
 * questline.goatcounter.com).
 *
 * To see which posts bring people in, add ?ref=<where> to links you post, for example
 * https://junktr0n.github.io/questline/?ref=reddit
 */
export const GOATCOUNTER_CODE = '';

interface GoatCounter {
  no_onload?: boolean;
  count?: (vars: { path: string; title?: string; event?: boolean; referrer?: string }) => void;
  get_query?: (name: string) => string | undefined;
}

declare global {
  interface Window { goatcounter?: GoatCounter }
}

/**
 * The page a hash route counts as. Results codes, friends' names and search words stay out,
 * so every results page counts as /results and every invite as /invite.
 */
export function statsPath(hash: string): string {
  const path = (hash || '#/').split('?')[0].replace(/^#/, '') || '/';
  if (path.startsWith('/r/')) return path.includes('/vs/') ? '/results/compare' : '/results';
  if (path.startsWith('/vs/')) return '/invite';
  return path;
}

/** "?ref=reddit" or "?utm_source=reddit" on the address, else the page that linked here. */
export function referrerOf(search: string, documentReferrer: string): string {
  const q = new URLSearchParams(search);
  return q.get('ref') || q.get('utm_source') || documentReferrer;
}

let queued: Parameters<NonNullable<GoatCounter['count']>>[0][] = [];

function send(vars: Parameters<NonNullable<GoatCounter['count']>>[0]) {
  if (!GOATCOUNTER_CODE) return;
  const gc = window.goatcounter;
  if (gc?.count) gc.count(vars);
  else queued.push(vars); // the script is still loading
}

export function countPage() {
  send({ path: statsPath(location.hash), title: 'Questline' });
}

/** Counts one event, such as "quiz-start-short". */
export function countEvent(name: string) {
  send({ path: name, title: name, event: true });
}

/** Loads GoatCounter once and counts this page and every page after it. */
export function startStats() {
  if (!GOATCOUNTER_CODE) return;
  window.goatcounter = { no_onload: true };
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://gc.zgo.at/count.js';
  script.dataset.goatcounter = `https://${GOATCOUNTER_CODE}.goatcounter.com/count`;
  script.addEventListener('load', () => {
    const waiting = queued;
    queued = [];
    waiting.forEach(send);
  });
  document.head.append(script);
  // The first view carries where the visitor came from.
  send({ path: statsPath(location.hash), title: 'Questline', referrer: referrerOf(location.search, document.referrer) });
  window.addEventListener('hashchange', countPage);
}
