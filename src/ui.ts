import { AXES } from './data/axes';
import { axisIcon } from './data/axisIcons';
import { POLE_ICONS, titleIcon } from './data/titleIcons';
import type { Archetype } from './data/archetypes';
import { compassPoint, type CompassPoint } from './compass';
import { tipAttrs } from './compassTips';
import { leanStrength, type PlayerProfile } from './scoring';
import { linkLabel, safeLinkUrl } from './gameLink';
import type { AxisId, Game } from './types';

/* Small HTML helpers shared by the results page and the insight pages. */

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Hue per axis, used to color the title chips. */
export const AXIS_HUE: Record<AxisId, number> = {
  social: 200, rivalry: 0, narrative: 280, freedom: 150, challenge: 20, art: 320,
  commitment: 45, pace: 185, replay: 255, modding: 95, setting: 230, mood: 340,
};

export const IMG = 'https://images.igdb.com/igdb/image/upload';
export const artUrl = (g: Game) => (g.art ? `${IMG}/t_screenshot_big/${g.art}.jpg` : g.cover);
export const pctText = (n: number) => `${Math.round(n)}%`;

/** One axis in the 12axes style: icon, name, strength pill, and a bar that grows from the middle toward the winning pole. */
export function axisRow(id: AxisId, profile: PlayerProfile): string {
  const axis = AXES.find((a) => a.id === id)!;
  const score = profile.scores[id];
  const unanswered = profile.unanswered.includes(id);
  const right = Math.round(score);
  const left = 100 - right;
  const winner = right > 50 ? 'right' : left > 50 ? 'left' : 'none';
  const strength = leanStrength(score);
  const pill = unanswered
    ? 'Not answered'
    : strength === 'Balanced' ? 'Balanced' : `${strength} · ${winner === 'right' ? axis.right : axis.left}`;
  return `
    <li class="axis ${unanswered ? 'unanswered' : ''}" style="--h:${AXIS_HUE[id]}">
      <div class="axis-head">
        <span class="axis-name">${axisIcon(id)}${esc(axis.name)}</span>
        <span class="pill">${esc(pill)}</span>
      </div>
      <div class="axis-row">
        <span class="axis-pole ${winner === 'left' ? 'win' : ''}">${esc(axis.left)} ${unanswered ? '' : left + '%'}</span>
        <div class="axis-bar" role="img" aria-label="${esc(`${axis.left} ${left}%, ${axis.right} ${right}%`)}">
          <div class="axis-fill" style="left:${Math.min(score, 50)}%;width:${Math.abs(score - 50)}%"></div>
        </div>
        <span class="axis-pole right ${winner === 'right' ? 'win' : ''}">${unanswered ? '' : right + '% '}${esc(axis.right)}</span>
      </div>
    </li>`;
}

/** Percent position of a compass point inside the plane (kept off the very edge). */
export const cmpPos = (p: CompassPoint) => {
  const c = (v: number) => Math.min(96, Math.max(4, v));
  return `left:${c(50 + p.x).toFixed(1)}%;top:${c(50 - p.y).toFixed(1)}%`;
};

export const archHue = (a: Archetype) => AXIS_HUE[a.icon.axis];
export const archIcon = (a: Archetype, className?: string) => titleIcon(POLE_ICONS[a.icon.axis][a.icon.pole], className);

/** One gamer archetype on the compass; the player's closest one is highlighted. */
export function archMarker(a: Archetype, near: boolean): string {
  return `<li class="cmp-arch${near ? ' near' : ''}${a.flip ? ' flip' : ''}" style="${cmpPos(compassPoint(a.scores))};--h:${archHue(a)}"${tipAttrs(a.name, a.scores, near ? 'Your closest archetype' : 'Gamer archetype')}>`
    + `<span class="cmp-arch-orb">${archIcon(a, 'cmp-arch-icon')}</span><span class="cmp-label">${esc(a.short)}</span></li>`;
}

export const LINK_ICONS = {
  store: '<path d="M3 4h2l2.2 10.2a1 1 0 0 0 1 .8h8.6a1 1 0 0 0 1-.8L19.5 8H6.2"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
  wiki: '<path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z"/><path d="M12 6v13.5"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.1"/>',
  star: '<path d="M12 3.5l2.2 6.3 6.3 2.2-6.3 2.2L12 20.5l-2.2-6.3L3.5 12l6.3-2.2z"/>',
};

/** A small chip on a matched game: where to buy it, or a wiki to read about it. Opens in a new tab. */
export function gameLinkChip(game: Game): string {
  const url = safeLinkUrl(game.link);
  if (!game.link || !url) return '';
  const label = linkLabel(game.link);
  return `<a class="game-link ${game.link.kind}" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(`${label}: ${game.name} (opens in a new tab)`)}">
            <svg viewBox="0 0 24 24" aria-hidden="true">${LINK_ICONS[game.link.kind]}</svg>${esc(label)}<span class="ext" aria-hidden="true">↗</span>
          </a>`;
}
