/**
 * The live compass: a small gaming compass in the corner of the quiz whose dot drifts with every
 * answer, leaving a faint trail of where you have been. Same math as the results compass.
 */
import { compassPoint, isCentrist, quadrantOf, type CompassPoint } from './compass';
import { scoreAnswers, type Answers } from './scoring';
import type { AxisId, Question } from './types';

/** Plane coordinates 0..100 (y down), kept off the very edge like the results compass. */
export function planeXY(p: CompassPoint): [number, number] {
  const c = (v: number) => Math.min(96, Math.max(4, v));
  return [c(50 + p.x), c(50 - p.y)];
}

/** Answer weight an axis needs before it counts at full strength on the live dot. */
export const FULL_EVIDENCE = 2;

/**
 * Where the live dot sits for a set of answers. Unlike the results compass, each axis is pulled
 * toward neutral until it has enough answers behind it, and unanswered axes count as neutral, so one
 * strong answer nudges the dot instead of flinging it to the edge. `progress` (0..1, how far into the
 * quiz) blends it into the exact results-page point, so the last question lands where results will.
 */
export function livePoint(questions: Question[], answers: Answers, progress = 0): CompassPoint {
  const profile = scoreAnswers(questions, answers);
  const exact = compassPoint(profile.scores, profile.unanswered);
  const scores = { ...profile.scores };
  const evidence: Partial<Record<AxisId, number>> = {};
  for (const q of questions) {
    const a = answers[q.id];
    if (a === null || a === undefined) continue;
    for (const e of q.effects) evidence[e.axis] = (evidence[e.axis] ?? 0) + e.weight;
  }
  for (const axis of Object.keys(scores) as AxisId[]) {
    scores[axis] = 50 + (scores[axis] - 50) * Math.min(1, (evidence[axis] ?? 0) / FULL_EVIDENCE);
  }
  const soft = compassPoint(scores);
  const t = Math.min(1, Math.max(0, progress));
  return { x: soft.x + (exact.x - soft.x) * t, y: soft.y + (exact.y - soft.y) * t };
}

/**
 * The path the player has taken: the middle before any answer, then one point after each of the
 * first `count` questions in quiz order. Answers to later questions (kept after going Back) are ignored.
 */
export function compassPath(questions: Question[], order: Question[], answers: Answers, count: number): CompassPoint[] {
  const path: CompassPoint[] = [{ x: 0, y: 0 }];
  const sofar: Answers = {};
  for (let i = 0; i < Math.min(count, order.length); i++) {
    const id = order[i].id;
    if (id in answers) sofar[id] = answers[id];
    path.push(livePoint(questions, sofar, (i + 1) / order.length));
  }
  return path;
}

/** Caption under the mini compass, e.g. "Drifting to Storybook". */
export function liveCaption(path: CompassPoint[]): string {
  if (path.length < 2) return 'Answer to start drifting';
  const p = path[path.length - 1];
  if (isCentrist(p)) return 'Holding the middle';
  return `Drifting to ${quadrantOf(p).name}`;
}

const QUADS = ['storybook', 'gauntlet', 'homestead', 'battleground'] as const;

export function liveCompass(key: string): string {
  return `
    <figure class="cmp-live" data-key="${key}" title="Your gaming compass so far. Left: Chill, right: Hardcore. Top: Authored, bottom: Sandbox.">
      <div class="cmp-live-plane" aria-hidden="true">
        ${QUADS.map((id) => `<div class="cmp-q cmp-${id}"></div>`).join('')}
        <svg class="cmp-live-trail" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="50,50"/></svg>
        <span class="cmp-live-dot" style="left:50%;top:50%"></span>
      </div>
      <figcaption class="cmp-live-cap" aria-live="polite"></figcaption>
    </figure>`;
}

interface Glide { el: HTMLElement; from: [number, number]; at: [number, number]; to: [number, number]; start: number; frame: number }
const glides = new WeakMap<HTMLElement, Glide>();
const DURATION = 650;

/** easeOutBack: a gentle overshoot so each answer reads as a nudge. */
export function easeOutBack(t: number): number {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
}

/**
 * Keeps the previous compass element across questions (like the quest map), then glides its dot to
 * the newest point. The trail's last vertex rides along with the dot.
 */
export function updateLiveCompass(root: ParentNode, previous: Element | null, key: string, path: CompassPoint[]) {
  let el = root.querySelector<HTMLElement>('.cmp-live');
  if (!el) return;
  if (previous instanceof HTMLElement && previous !== el && previous.dataset.key === key) {
    el.replaceWith(previous);
    el = previous;
  }
  const dot = el.querySelector<HTMLElement>('.cmp-live-dot')!;
  const line = el.querySelector<SVGPolylineElement>('polyline')!;
  const cap = el.querySelector<HTMLElement>('.cmp-live-cap')!;
  const pts = path.map(planeXY);
  const target = pts[pts.length - 1];
  const head = pts.slice(0, -1).map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  const now = latest(el, dot);
  const mine = path.length > 1 ? quadrantOf(path[path.length - 1]).id : '';
  el.querySelectorAll('.cmp-q').forEach((q) => q.classList.toggle('mine', !!mine && q.classList.contains(`cmp-${mine}`)));
  el.classList.toggle('started', path.length > 1);
  cap.textContent = liveCaption(path);

  const draw = ([x, y]: [number, number]) => {
    dot.style.left = `${x}%`;
    dot.style.top = `${y}%`;
    line.setAttribute('points', `${head} ${x.toFixed(1)},${y.toFixed(1)}`.trim());
  };

  const old = glides.get(el);
  if (old?.frame) cancelAnimationFrame(old.frame);
  const moved = Math.hypot(now[0] - target[0], now[1] - target[1]) > 0.05;
  if (!moved || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    draw(target);
    glides.delete(el);
    return;
  }
  dot.classList.remove('nudge');
  void dot.offsetWidth; // restart the pulse
  dot.classList.add('nudge');
  const g: Glide = { el, from: now, at: now, to: target, start: performance.now(), frame: 0 };
  glides.set(el, g);
  const step = (t: number) => {
    const k = easeOutBack(Math.min(1, (t - g.start) / DURATION));
    g.at = [g.from[0] + (g.to[0] - g.from[0]) * k, g.from[1] + (g.to[1] - g.from[1]) * k];
    draw(g.at);
    g.frame = k === 1 || t - g.start >= DURATION ? 0 : requestAnimationFrame(step);
  };
  g.frame = requestAnimationFrame(step);
}

/** Where the dot is right now, mid-glide or at rest. */
function latest(el: HTMLElement, dot: HTMLElement): [number, number] {
  const g = glides.get(el);
  if (g) return g.at;
  return [parseFloat(dot.style.left) || 50, parseFloat(dot.style.top) || 50];
}
