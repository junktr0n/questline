import { compassReasons, reasonText } from './compass';
import type { AxisId, AxisScores } from './types';

/**
 * "Why is it here?" tooltips for markers on the gaming compass (archetypes, landmark games,
 * matches). A marker carries its text in data attributes; one shared tooltip shows on mouse
 * hover, keyboard focus, or a tap, and is placed with position: fixed so the plane's rounded
 * clipping never cuts it off.
 */

const escAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Attributes that make a compass marker explain its spot. `kind` is a small caption such as "Gamer archetype". */
export function tipAttrs(name: string, scores: AxisScores, kind: string, unanswered: AxisId[] = []): string {
  const r = compassReasons(scores, unanswered);
  const x = reasonText(r.x);
  const y = reasonText(r.y);
  return ` tabindex="0" role="button" data-tip-name="${escAttr(name)}" data-tip-kind="${escAttr(kind)}" data-tip-x="${escAttr(x)}" data-tip-y="${escAttr(y)}"`
    + ` aria-label="${escAttr(`${name}. ${x}. ${y}.`)}"`;
}

let tip: HTMLDivElement | null = null;
let current: HTMLElement | null = null;
let pinned = false;

function el(): HTMLDivElement {
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'cmp-tip';
    tip.setAttribute('role', 'tooltip');
    tip.hidden = true;
    document.body.append(tip);
  }
  return tip;
}

function line(text: string): HTMLElement {
  const li = document.createElement('li');
  const i = text.indexOf(':');
  const b = document.createElement('b');
  b.textContent = i < 0 ? text : text.slice(0, i);
  li.append(b);
  if (i >= 0) li.append(text.slice(i));
  return li;
}

function show(marker: HTMLElement, pin: boolean) {
  const t = el();
  current = marker;
  pinned = pin;
  const d = marker.dataset;
  t.replaceChildren();
  const head = document.createElement('div');
  head.className = 'cmp-tip-head';
  const name = document.createElement('strong');
  name.textContent = d.tipName ?? '';
  const kind = document.createElement('span');
  kind.textContent = d.tipKind ?? '';
  head.append(name, kind);
  const ul = document.createElement('ul');
  ul.append(line(d.tipX ?? ''), line(d.tipY ?? ''));
  t.append(head, ul);
  t.style.setProperty('--h', getComputedStyle(marker).getPropertyValue('--h') || '205');
  t.hidden = false;

  const m = marker.getBoundingClientRect();
  // Center on the marker's dot, not its label.
  const dot = marker.firstElementChild?.getBoundingClientRect() ?? m;
  const cx = dot.left + dot.width / 2;
  const w = t.offsetWidth;
  const h = t.offsetHeight;
  const pad = 8;
  const left = Math.min(window.innerWidth - w - pad, Math.max(pad, cx - w / 2));
  const above = dot.top - h - 10;
  const below = dot.bottom + 10;
  const top = above >= pad && (dot.top > window.innerHeight / 2 || below + h > window.innerHeight - pad) ? above : below;
  t.style.left = `${Math.round(left)}px`;
  t.style.top = `${Math.round(top)}px`;
  t.style.setProperty('--arrow', `${Math.round(cx - left)}px`);
  t.classList.toggle('below', top === below);
  for (const a of Array.from(document.querySelectorAll('.cmp-plane .tip-on'))) a.classList.remove('tip-on');
  marker.classList.add('tip-on');
  marker.setAttribute('aria-describedby', 'cmp-tip');
  t.id = 'cmp-tip';
}

function hide() {
  if (tip) tip.hidden = true;
  current?.classList.remove('tip-on');
  current?.removeAttribute('aria-describedby');
  current = null;
  pinned = false;
}

const markerOf = (target: EventTarget | null) =>
  target instanceof Element ? target.closest<HTMLElement>('.cmp-plane [data-tip-name]') : null;

/** Wires the tooltips once for the whole app; works for markers rendered later too. */
export function installCompassTips() {
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const m = markerOf(e.target);
    if (m && m !== current) show(m, false);
  });
  document.addEventListener('pointerout', (e) => {
    if (e.pointerType !== 'mouse' || pinned) return;
    const m = markerOf(e.target);
    if (m && m === current && !m.contains(e.relatedTarget as Node | null)) hide();
  });
  document.addEventListener('click', (e) => {
    const m = markerOf(e.target);
    // A mouse already shows the tip on hover, so a click there changes nothing.
    if (m && (e as PointerEvent).pointerType === 'mouse') return;
    if (m) {
      if (m === current && pinned) hide();
      else show(m, true);
    } else if (current) hide();
  });
  document.addEventListener('focusin', (e) => {
    const m = markerOf(e.target);
    if (m && m !== current) show(m, false);
  });
  document.addEventListener('focusout', (e) => {
    if (!pinned && markerOf(e.target) === current) hide();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && current) hide();
    const m = markerOf(e.target);
    if (m && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); show(m, true); }
  });
  window.addEventListener('scroll', () => current && hide(), { passive: true });
  window.addEventListener('resize', () => current && hide());
  window.addEventListener('hashchange', hide);
}
