import { SHORT_QUIZ } from './data/questions';
import { EXAMPLE_PLAYERS, type ExamplePlayer } from './data/exampleResults';
import { matchGames, resultTitle, scoreAnswers, type Answers, type Match, type PlayerProfile } from './scoring';
import { renderCard, type CardData } from './shareCard';
import type { AnswerValue, AxisId, Game } from './types';

/**
 * The home page "Example results" carousel: three made-up players' result cards,
 * drawn as the tall (Story) card by the same renderer as the real "Get result card" button.
 * Cycles on its own every few seconds, pauses on hover, focus or reduced motion.
 */

const ROTATE_MS = 6000;

/**
 * Answers the quick quiz as a player with these leans would. A fractional lean is spread over
 * the axis's statements (1.5 answers 1, 2, 1, 2...), so the axes don't all land on round numbers.
 */
export function exampleAnswers(p: ExamplePlayer): Answers {
  const answers: Answers = {};
  const carry: Partial<Record<AxisId, number>> = {};
  for (const q of SHORT_QUIZ) {
    const main = q.effects[0];
    if (!main) continue;
    const want = (p.lean[main.axis] ?? 0) + (carry[main.axis] ?? 0);
    const value = Math.max(-2, Math.min(2, Math.round(want)));
    carry[main.axis] = want - value;
    answers[q.id] = (value * main.direction || 0) as AnswerValue;
  }
  return answers;
}

export function exampleResult(p: ExamplePlayer, games: Game[]): { title: string; profile: PlayerProfile; matches: Match[] } {
  const profile = scoreAnswers(SHORT_QUIZ, exampleAnswers(p));
  return { title: resultTitle(profile.scores), profile, matches: matchGames(profile, games) };
}

type BuildCard = (title: string, profile: PlayerProfile, matches: Match[]) => CardData;

export function mountExampleCards(root: HTMLElement, games: Game[], buildCard: BuildCard) {
  const track = root.querySelector<HTMLElement>('.ex-track')!;
  const dots = root.querySelector<HTMLElement>('.ex-dots')!;
  const caption = root.querySelector<HTMLElement>('.ex-caption')!;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const results = EXAMPLE_PLAYERS.map((p) => ({ player: p, ...exampleResult(p, games) }));
  const n = results.length;
  let index = 0;
  let timer = 0;
  let paused = false;

  track.innerHTML = results.map(({ title }, i) => `
    <li class="ex-slide" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${n}" ${i ? 'aria-hidden="true"' : ''}>
      <div class="ex-frame"><p class="ex-wait">Drawing ${title.replace(/[&<>"']/g, '')}…</p></div>
    </li>`).join('');
  dots.innerHTML = results.map((_, i) => `<button class="ex-dot" aria-label="Show example ${i + 1}" data-i="${i}"></button>`).join('');
  const slides = Array.from(track.querySelectorAll<HTMLElement>('.ex-slide'));
  const dotEls = Array.from(dots.querySelectorAll<HTMLButtonElement>('.ex-dot'));

  const draw = () => Promise.all(results.map(async ({ title, profile, matches }, i) => {
    const data = buildCard(title, profile, matches);
    try {
      const canvas = await renderCard(data, 'story');
      if (!root.isConnected) return;
      const img = new Image();
      img.src = canvas.toDataURL('image/png');
      img.width = canvas.width;
      img.height = canvas.height;
      img.alt = `Example result card: ${title}. Top games: ${data.games.slice(0, 3).map((g) => g.name).join(', ')}.`;
      slides[i].querySelector('.ex-frame')!.replaceChildren(img);
    } catch { /* leave the placeholder */ }
  }));

  const show = (i: number) => {
    index = (i + n) % n;
    track.style.transform = `translateX(${-100 * index}%)`;
    slides.forEach((s, k) => s.setAttribute('aria-hidden', String(k !== index)));
    dotEls.forEach((d, k) => d.setAttribute('aria-current', String(k === index)));
    const r = results[index];
    caption.innerHTML = `<strong>${r.player.label}</strong> gets <em>${r.title}</em>`;
  };
  const schedule = () => {
    clearTimeout(timer);
    if (paused || reduce.matches || !root.isConnected) return;
    timer = window.setTimeout(() => { if (root.isConnected) { show(index + 1); schedule(); } }, ROTATE_MS);
  };
  const go = (i: number) => { show(i); schedule(); };

  root.querySelector('[data-ex=prev]')!.addEventListener('click', () => go(index - 1));
  root.querySelector('[data-ex=next]')!.addEventListener('click', () => go(index + 1));
  dotEls.forEach((d) => d.addEventListener('click', () => go(Number(d.dataset.i))));
  const pause = (v: boolean) => { paused = v; schedule(); };
  root.addEventListener('pointerenter', () => pause(true));
  root.addEventListener('pointerleave', () => pause(root.contains(document.activeElement)));
  root.addEventListener('focusin', () => pause(true));
  root.addEventListener('focusout', (e) => { if (!root.contains(e.relatedTarget as Node)) pause(false); });

  // Swipe on touch screens.
  let startX: number | null = null;
  track.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') startX = e.clientX; });
  track.addEventListener('pointerup', (e) => {
    if (startX === null) return;
    const dx = e.clientX - startX;
    startX = null;
    if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
  });

  show(0);
  schedule();
  draw();
}
