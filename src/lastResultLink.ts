import { AXIS_HUE, esc } from './ui';
import { ALL_ROUNDER_ICON, POLE_ICONS, titleIcon } from './data/titleIcons';
import { lastResult } from './lastResult';
import { resultTitle, titleParts } from './scoring';

/** The way back to your own result on the home page, or '' when this browser has none saved. */
export function lastResultLink(): string {
  const last = lastResult();
  if (!last) return '';
  const { scores } = last.profile;
  const parts = titleParts(scores);
  const icons = parts
    ? [parts.adjective, parts.noun].map((w) => ({ icon: POLE_ICONS[w.axis][w.pole], hue: AXIS_HUE[w.axis] }))
    : [{ icon: ALL_ROUNDER_ICON, hue: 200 }];
  return `
        <a class="last-result" href="#/r/${esc(last.code)}">
          <span class="last-orbs" aria-hidden="true">${icons.map((i) => `<span class="emblem-orb" style="--h:${i.hue}">${titleIcon(i.icon)}</span>`).join('')}</span>
          <span class="last-text"><small>Your last result</small><strong>${esc(resultTitle(scores))}</strong></span>
          <span class="last-go">See my results</span>
        </a>`;
}
