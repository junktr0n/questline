import { axisIcon } from './data/axisIcons';
import { planIsland } from './island';
import type { IslandView } from './islandScene';
import type { PlayerProfile } from './scoring';
import { countEvent } from './stats';
import { AXIS_HUE, esc } from './ui';
import './island.css';

/* The island at the top of the results page: the picture, its pin and the list of what shaped it. */

/** The page part. Call mountIslandStage once it is on the page. */
export function islandSection(): string {
  return `
      <section class="isl" id="island" aria-label="Your island">
        <div class="isl-stage loading">
          <canvas class="isl-canvas" tabindex="0" role="img" aria-label="A 3D island shaped by the 12 axis scores. Use the left and right arrow keys to turn it."></canvas>
          <p class="isl-wait" aria-hidden="true">Raising your island…</p>
          <p class="isl-pin" aria-live="polite" hidden></p>
          <button class="btn isl-back" type="button" hidden>Whole island</button>
          <p class="isl-hint">Drag to turn. Tap a landmark.</p>
        </div>
        <div class="isl-legend">
          <div class="isl-row">
            <h2>What shaped your island</h2>
            <button class="btn isl-more" type="button" aria-expanded="false" aria-controls="isl-traits">Show all 12</button>
          </div>
          <ul class="isl-traits" id="isl-traits"></ul>
        </div>
      </section>`;
}

export function mountIslandStage(section: HTMLElement, profile: PlayerProfile) {
  const plan = planIsland(profile);
  const stage = section.querySelector<HTMLElement>('.isl-stage')!;
  const canvas = section.querySelector<HTMLCanvasElement>('.isl-canvas')!;
  const pin = section.querySelector<HTMLElement>('.isl-pin')!;
  const hint = section.querySelector<HTMLElement>('.isl-hint')!;
  const more = section.querySelector<HTMLButtonElement>('.isl-more')!;
  const back = section.querySelector<HTMLButtonElement>('.isl-back')!;
  const list = section.querySelector<HTMLElement>('.isl-traits')!;
  // The strongest leans first: they shaped the island most.
  const order = plan.traits.map((t, i) => ({ t, i })).sort((a, b) => b.t.strength - a.t.strength);
  list.innerHTML = order.map(({ t, i }) => {
    const body = `<span class="isl-icon">${axisIcon(t.axis)}</span><span><b>${esc(t.pole ?? t.axis[0].toUpperCase() + t.axis.slice(1))}</b> ${esc(t.text)}</span>`;
    return `<li class="${t.pole ? '' : 'none'}" style="--h:${AXIS_HUE[t.axis]}">${t.spot
      ? `<button type="button" data-trait="${i}" aria-pressed="false">${body}</button>`
      : `<div>${body}</div>`}</li>`;
  }).join('');

  more.addEventListener('click', () => {
    const all = list.classList.toggle('all');
    more.setAttribute('aria-expanded', String(all));
    more.textContent = all ? 'Show fewer' : 'Show all 12';
  });

  let view: IslandView | null = null;
  const show = (index: number | null) => {
    if (!view) return;
    const trait = index === null ? null : plan.traits[index];
    view.focus(trait?.spot ?? null);
    pin.innerHTML = trait ? `<b>${esc(trait.pole ?? '')}</b> ${esc(trait.text)}` : '';
    pin.hidden = back.hidden = !trait;
    hint.hidden = !!trait;
    list.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(trait !== null && b.dataset.trait === String(index))));
  };
  list.addEventListener('click', (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>('button[data-trait]');
    if (!button) return;
    const again = button.getAttribute('aria-pressed') === 'true';
    show(again ? null : Number(button.dataset.trait));
    // On a phone the list is below the picture.
    if (!again && stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
  back.addEventListener('click', () => { show(null); canvas.focus({ preventScroll: true }); });

  /** Without WebGL, or when the download fails, the results page goes on without the island. */
  const giveUp = () => section.remove();

  import('./islandScene').then(({ mountIsland }) => {
    if (!canvas.isConnected) return;
    let picked = false;
    view = mountIsland(canvas, plan, {
      still: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      onPick: (index) => {
        if (index !== null && !picked) { picked = true; countEvent('island-explore'); }
        show(index);
      },
    });
    stage.classList.remove('loading');
  }).catch(giveUp);
}
