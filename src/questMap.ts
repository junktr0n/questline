/**
 * The quest minimap shown during the quiz: a slim strip with the four regions as stops, and a glowing
 * orb that glides from the village to the castle as questions are answered. All art is original inline SVG.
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

/** Name of the next landmark ahead of the hero, or null once the castle is reached. */
export function nextLandmark(pct: number): Landmark | null {
  return LANDMARKS.find((l) => l.at > pct) ?? null;
}

/** The region the orb is in now: the last landmark at or behind it. */
export function currentLandmark(pct: number): Landmark {
  return [...LANDMARKS].reverse().find((l) => l.at <= pct) ?? LANDMARKS[0];
}

/** Two-line caption beside the strip: where you are, and what's next. */
export function minimapCaption(pct: number): [string, string] {
  const next = nextLandmark(pct);
  return [currentLandmark(pct).name, next ? `Next: ${next.name}` : 'Final question'];
}

/** Where the orb was last sent, per quiz, used when the map has to be drawn fresh. */
const lastPct = new Map<string, number>();

export function questMap(key: string, pct: number, label: string): string {
  const from = lastPct.get(key) ?? pct;
  const [here, next] = minimapCaption(pct);
  return `
    <div class="quest" data-key="${key}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}" aria-label="${label}">
      <div class="quest-route" aria-hidden="true">
        <div class="quest-line"><div class="quest-trail" style="transform:scaleX(${from / 100})"></div></div>
        ${LANDMARKS.map((l) => `<span class="quest-stop${l.at <= pct ? ' reached' : ''}" style="--at:${l.at}" title="${l.name}">${l.svg}</span>`).join('')}
        <div class="quest-track"><div class="quest-orb-pos" style="transform:translateX(${from}%)"><span class="quest-orb"></span></div></div>
      </div>
      <p class="quest-status"><b class="quest-here">${here}</b><span class="quest-next">${next}</span></p>
    </div>`;
}

/**
 * Keeps the same map element across questions, so the orb never gets redrawn mid-glide: the freshly
 * rendered map is swapped for the previous one, which takes over its labels and states. A stop that
 * has just been reached gets a short pop.
 */
export function keepQuestMap(root: ParentNode, previous: Element | null, key: string) {
  const fresh = root.querySelector('.quest');
  if (!fresh || !previous || previous.getAttribute('data-key') !== key || previous === fresh) return;
  for (const attr of ['aria-valuenow', 'aria-label']) previous.setAttribute(attr, fresh.getAttribute(attr) ?? '');
  const stops = fresh.querySelectorAll('.quest-stop');
  previous.querySelectorAll('.quest-stop').forEach((s, i) => {
    const reached = stops[i]?.classList.contains('reached') ?? false;
    if (reached && !s.classList.contains('reached')) {
      s.classList.add('pop');
      s.addEventListener('animationend', () => s.classList.remove('pop'), { once: true });
    }
    s.classList.toggle('reached', reached);
  });
  for (const sel of ['.quest-here', '.quest-next']) {
    const el = previous.querySelector(sel);
    if (el) el.textContent = fresh.querySelector(sel)?.textContent ?? '';
  }
  fresh.replaceWith(previous);
}

/**
 * The orb glides on a critically damped spring rather than a fixed-length tween: each new answer only
 * moves the target, and the orb keeps its current speed, so a quick run of answers flows as one glide.
 * Speeds are in percent of the route per second.
 */
const STIFFNESS = 55;
const DAMPING = 2 * Math.sqrt(STIFFNESS);
const MAX_SPEED = 55;

interface Glider { x: number; v: number; target: number; frame: number; last: number; pos: HTMLElement; trail: HTMLElement }
const gliders = new Map<string, Glider>();

/** One spring step; exported for tests. */
export function springStep(x: number, v: number, target: number, dt: number): [number, number] {
  let nv = v + (STIFFNESS * (target - x) - DAMPING * v) * dt;
  nv = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, nv));
  return [x + nv * dt, nv];
}

function place(g: Glider) {
  g.pos.style.transform = `translateX(${g.x}%)`;
  g.trail.style.transform = `scaleX(${Math.max(0, g.x) / 100})`;
}

function tick(key: string, now: number) {
  const g = gliders.get(key);
  if (!g) return;
  if (!g.pos.isConnected) { gliders.delete(key); return; }
  const dt = Math.max(0, Math.min(0.05, (now - g.last) / 1000)); // cap so a background tab doesn't leap
  g.last = now;
  [g.x, g.v] = springStep(g.x, g.v, g.target, dt);
  place(g);
  if (Math.abs(g.target - g.x) < 0.02 && Math.abs(g.v) < 0.2) {
    g.x = g.target; g.v = 0; place(g);
    g.frame = 0;
    return;
  }
  g.frame = requestAnimationFrame((t) => tick(key, t));
}

/** Sends the orb toward the new spot, picking up from wherever (and however fast) it is moving. */
export function glideOrb(root: ParentNode, key: string, pct: number) {
  const pos = root.querySelector<HTMLElement>('.quest-orb-pos');
  const trail = root.querySelector<HTMLElement>('.quest-trail');
  if (!pos || !trail) return;
  lastPct.set(key, pct);
  let g = gliders.get(key);
  if (!g || g.pos !== pos) {
    if (g?.frame) cancelAnimationFrame(g.frame);
    const start = parseFloat(/translateX\(([-\d.]+)%\)/.exec(pos.style.transform)?.[1] ?? String(pct));
    g = { x: start, v: 0, target: pct, frame: 0, last: 0, pos, trail };
    gliders.set(key, g);
  }
  g.target = pct;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    g.x = pct; g.v = 0; place(g);
    return;
  }
  if (Math.abs(g.target - g.x) < 0.05 && !g.frame) return;
  if (!g.frame) {
    g.last = performance.now();
    g.frame = requestAnimationFrame((t) => tick(key, t));
  }
}
