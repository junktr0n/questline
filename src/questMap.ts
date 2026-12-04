/**
 * The quest map shown during the quiz: a little hero walks a level from the village to the castle
 * as questions are answered. All art is original inline SVG.
 */

export interface Landmark { at: number; name: string; svg: string }

/** Landmarks along the road, by percent of the quiz completed. */
export const LANDMARKS: Landmark[] = [
  {
    at: 0,
    name: 'Home Village',
    svg: `<svg viewBox="0 0 48 40" aria-hidden="true">
      <path d="M6 22L18 11l12 11" fill="#d9534f"/><rect x="9" y="21" width="18" height="15" fill="#f3dcae"/>
      <rect x="15" y="27" width="6" height="9" fill="#8a5a2b"/><path d="M27 26l8-7 8 7" fill="#e0794c"/>
      <rect x="29" y="25" width="12" height="11" fill="#f6e7c4"/><rect x="33" y="28" width="4" height="4" fill="#7cc6ff"/>
    </svg>`,
  },
  {
    at: 34,
    name: 'Whispering Woods',
    svg: `<svg viewBox="0 0 48 40" aria-hidden="true">
      <rect x="12" y="28" width="3" height="8" fill="#7a4a22"/><path d="M13.5 6L4 30h19z" fill="#2f9e44"/>
      <rect x="31" y="26" width="3" height="10" fill="#7a4a22"/><path d="M32.5 2L22 28h21z" fill="#37b24d"/>
      <path d="M32.5 2L27 15h11z" fill="#69db7c"/><path d="M13.5 6L9 18h9z" fill="#51cf66"/>
    </svg>`,
  },
  {
    at: 67,
    name: 'Misty Peaks',
    svg: `<svg viewBox="0 0 48 40" aria-hidden="true">
      <path d="M2 36L18 8l16 28z" fill="#7b8fb2"/><path d="M18 8l-5.5 9.5 3.5-1 2 2 2-2 3.5 1z" fill="#fff"/>
      <path d="M20 36L33 14l13 22z" fill="#5c7099"/><path d="M33 14l-4.5 7.8 2.8-.8 1.7 1.6 1.7-1.6 2.8.8z" fill="#fff"/>
    </svg>`,
  },
  {
    at: 100,
    name: 'Sky Castle',
    svg: `<svg viewBox="0 0 48 40" aria-hidden="true">
      <rect x="8" y="16" width="32" height="20" fill="#b9c4d6"/><rect x="5" y="10" width="10" height="26" fill="#cfd8e6"/>
      <rect x="33" y="10" width="10" height="26" fill="#cfd8e6"/><path d="M5 10h2V7h2v3h2V7h2v3h2M33 10h2V7h2v3h2V7h2v3h2" stroke="#cfd8e6" stroke-width="2" fill="none"/>
      <path d="M20 36v-8a4 4 0 0 1 8 0v8z" fill="#6b4a2a"/><rect x="23.2" y="2" width="1.6" height="14" fill="#555"/>
      <path d="M24.8 2.5l9 3-9 3z" fill="#ffd43b"/>
    </svg>`,
  },
];

/** The hero: a round little adventurer with a cape and a sword. */
export const HERO_SVG = `<svg viewBox="0 0 32 40" aria-hidden="true">
  <path d="M10 18c-4 6-5 12-3 17l9-3z" fill="#e03131"/>
  <ellipse cx="16" cy="38" rx="8" ry="1.6" fill="rgb(0 0 0 / .25)"/>
  <rect x="11" y="31" width="4" height="6" rx="2" fill="#3b2a1a"/><rect x="17" y="31" width="4" height="6" rx="2" fill="#3b2a1a"/>
  <rect x="9.5" y="17" width="13" height="16" rx="6" fill="#1c7ed6"/>
  <rect x="9.5" y="25" width="13" height="2.5" fill="#f2c94c"/>
  <circle cx="16" cy="11" r="7.5" fill="#ffd8b0"/>
  <path d="M8.3 10.5C8.5 5.5 12 3 16 3s7.5 2.5 7.7 7.5c-2-2-4.6-3-7.7-3s-5.7 1-7.7 3z" fill="#8a4b20"/>
  <circle cx="13.3" cy="12" r="1.2" fill="#222"/><circle cx="18.7" cy="12" r="1.2" fill="#222"/>
  <path d="M14 15c1.2.9 2.8.9 4 0" stroke="#a0522d" stroke-width="1.1" fill="none" stroke-linecap="round"/>
  <rect x="25" y="9" width="2" height="15" rx="1" fill="#dfe7ef" transform="rotate(18 26 24)"/>
  <rect x="22" y="22" width="7" height="2" rx="1" fill="#b08d57" transform="rotate(18 26 24)"/>
  <circle cx="23" cy="25" r="2.2" fill="#ffd8b0"/>
</svg>`;

/** Name of the next landmark ahead of the hero, or null once the castle is reached. */
export function nextLandmark(pct: number): Landmark | null {
  return LANDMARKS.find((l) => l.at > pct) ?? null;
}

/** Remembers where the hero stood last time, per quiz, so the next render can walk from there. */
const lastPct = new Map<string, number>();

export function questMap(key: string, pct: number, label: string): string {
  const from = lastPct.get(key) ?? pct;
  const next = nextLandmark(pct);
  const status = next ? `Next stop: ${next.name}` : `Arriving at ${LANDMARKS[LANDMARKS.length - 1].name}`;
  return `
    <div class="quest" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}" aria-label="${label}">
      <div class="quest-scene" aria-hidden="true">
        <div class="quest-hills"></div>
        ${LANDMARKS.map((l) => `<span class="landmark${l.at <= pct ? ' reached' : ''}" style="--at:${l.at}">${l.svg}</span>`).join('')}
        <div class="quest-road"><div class="quest-trail" data-pct="${pct}" style="width:${from}%"></div></div>
        <span class="quest-hero" data-pct="${pct}" style="--at:${from}">${HERO_SVG}</span>
      </div>
      <p class="quest-status">${status}</p>
    </div>`;
}

/** After the map is in the page, walk the hero from its last spot to the new one. */
export function walkHero(root: ParentNode, key: string, pct: number) {
  const hero = root.querySelector<HTMLElement>('.quest-hero');
  const trail = root.querySelector<HTMLElement>('.quest-trail');
  const from = lastPct.get(key);
  lastPct.set(key, pct);
  if (!hero || !trail || from === undefined || from === pct) return;
  hero.classList.add('walking');
  if (pct < from) hero.classList.add('back');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    hero.style.setProperty('--at', String(pct));
    trail.style.width = `${pct}%`;
  }));
  hero.addEventListener('transitionend', () => hero.classList.remove('walking', 'back'), { once: true });
}
