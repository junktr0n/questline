import './style.css';
import { AXES } from './data/axes';
import { SHORT_QUIZ } from './data/questions';
import { SHOWCASE_GAMES } from './data/showcase';
import { ALL_ROUNDER, showcaseTitles, type ShowcaseTitle } from './data/titles';
import { favorites, matchGames, resultDescription, resultTitle, scoreAnswers, type Answers, type PlayerProfile } from './scoring';
import { decodeScores, encodeScores } from './share';
import { interleave } from './quizOrder';
import type { AnswerValue, AxisId, Game } from './types';

const app = document.querySelector<HTMLDivElement>('#app')!;

// ---------- Game data (loaded in the background while the quiz is taken) ----------

let gamesPromise: Promise<Game[]> | null = null;
function loadGames(): Promise<Game[]> {
  gamesPromise ??= fetch(`${import.meta.env.BASE_URL}games.json`).then((r) => {
    if (!r.ok) throw new Error(`games.json ${r.status}`);
    return r.json() as Promise<Game[]>;
  });
  gamesPromise.catch(() => { gamesPromise = null; });
  return gamesPromise;
}

// ---------- Quiz state ----------

const ORDER = interleave(SHORT_QUIZ);
const STORAGE_KEY = 'questline.short.v1';

interface QuizState { index: number; answers: Answers }

function loadState(): QuizState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as QuizState;
  } catch { /* storage unavailable */ }
  return { index: 0, answers: {} };
}
function saveState(state: QuizState) {
  try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* ignore */ }
}
function clearState() {
  try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
}

const CHOICES: { value: AnswerValue; label: string; key: string }[] = [
  { value: 2, label: 'Strongly agree', key: '1' },
  { value: 1, label: 'Agree', key: '2' },
  { value: 0, label: 'Neutral', key: '3' },
  { value: -1, label: 'Disagree', key: '4' },
  { value: -2, label: 'Strongly disagree', key: '5' },
];

// ---------- Helpers ----------

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function go(hash: string) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

let keyHandler: ((e: KeyboardEvent) => void) | null = null;
function setKeys(handler: ((e: KeyboardEvent) => void) | null) {
  if (keyHandler) window.removeEventListener('keydown', keyHandler);
  keyHandler = handler;
  if (handler) window.addEventListener('keydown', handler);
}

function setTitle(text: string) {
  document.title = text ? `${text} · Questline` : 'Questline: find your kind of game';
}

// ---------- Views ----------

/** Hue per axis, used to color the title chips. */
const AXIS_HUE: Record<AxisId, number> = {
  social: 200, rivalry: 0, narrative: 280, freedom: 150, challenge: 20, art: 320,
  commitment: 45, pace: 185, replay: 255, modding: 95, setting: 230, mood: 340,
};

function titleChip(t: ShowcaseTitle): string {
  return `<li class="tchip" style="--h:${AXIS_HUE[t.axis]}"><span class="tchip-title">${esc(t.title)}</span><span class="tchip-blurb">${esc(t.blurb)}</span></li>`;
}

/** One row of the banner; the list is doubled so the loop is seamless, and the copy is hidden from screen readers. */
function marqueeRow(titles: ShowcaseTitle[], reverse: boolean): string {
  const chips = titles.map(titleChip).join('');
  return `
    <div class="marquee-row${reverse ? ' reverse' : ''}">
      <ul class="marquee-track">${chips}</ul>
      <ul class="marquee-track" aria-hidden="true">${chips}</ul>
    </div>`;
}

function renderHome() {
  setTitle('');
  setKeys(null);
  const state = loadState();
  const resuming = state.index > 0 && state.index < ORDER.length;
  const titles = showcaseTitles();
  const rowA = titles.filter((_, i) => i % 2 === 0);
  const rowB = [{ title: ALL_ROUNDER, blurb: 'A bit of everything', axis: 'replay' as AxisId }, ...titles.filter((_, i) => i % 2 === 1)];
  const startLabel = resuming ? 'Continue quiz' : 'Take the quiz';

  app.innerHTML = `
    <main class="home">
      <section class="hero wrap">
        <p class="eyebrow">Questline</p>
        <h1>Find your kind of game.</h1>
        <p class="lead">Answer ${ORDER.length} quick statements about how you like to play. Get a player title, your favorite genre and series, and the games from a library of 5,000 that fit you best.</p>
        <div class="actions">
          <button class="btn primary big" data-act="start">${startLabel}</button>
          ${resuming ? '<button class="btn big" data-act="restart">Start over</button>' : ''}
        </div>
        <ul class="stats">
          <li><strong>${ORDER.length}</strong> statements</li>
          <li><strong>12</strong> axes</li>
          <li><strong>5,000</strong> games</li>
          <li><strong>~5</strong> minutes</li>
        </ul>
      </section>

      <section class="titles" aria-labelledby="titles-heading">
        <h2 id="titles-heading" class="wrap">Which one are you?</h2>
        <p class="section-lead wrap">Everyone leaves with a player title, built from the two things they care about most.</p>
        <div class="marquee">
          ${marqueeRow(rowA, false)}
          ${marqueeRow(rowB, true)}
        </div>
      </section>

      <section class="steps wrap" aria-labelledby="steps-heading">
        <h2 id="steps-heading">How it works</h2>
        <ol class="step-list">
          <li><span class="step-num">1</span><h3>Answer honestly</h3><p>Agree or disagree with ${ORDER.length} statements about story, challenge, pace, mood and more. Skip any you're unsure about.</p></li>
          <li><span class="step-num">2</span><h3>See your profile</h3><p>Find out where you land on 12 axes of play style, plus your title, favorite genre and favorite series.</p></li>
          <li><span class="step-num">3</span><h3>Get your games</h3><p>We rank 5,000 games against your profile and show your top 20 matches. Share the link with friends.</p></li>
        </ol>
      </section>

      <section class="library wrap" aria-labelledby="library-heading">
        <h2 id="library-heading">From cozy farms to brutal bosses</h2>
        <p class="section-lead">Your matches come from 5,000 well-known PC and console games, old and new.</p>
        <ul class="covers">
          ${SHOWCASE_GAMES.map((g) => `<li><img src="${esc(g.cover)}" alt="${esc(g.name)}" title="${esc(g.name)}" loading="lazy" width="264" height="352"></li>`).join('')}
        </ul>
      </section>

      <section class="cta wrap">
        <div class="cta-card">
          <h2>Ready to find your title?</h2>
          <p>About 5 minutes. No sign-up.</p>
          <button class="btn primary big" data-act="start">${startLabel}</button>
        </div>
      </section>

      <footer class="credits wrap">Game data from <a href="https://www.igdb.com/" target="_blank" rel="noopener">IGDB</a>.</footer>
    </main>`;
  app.querySelectorAll('[data-act=start]').forEach((b) => b.addEventListener('click', () => go('#/quiz')));
  app.querySelector('[data-act=restart]')?.addEventListener('click', () => { clearState(); go('#/quiz'); });
}

function renderQuiz() {
  loadGames().catch(() => {}); // warm the cache
  const state = loadState();
  if (state.index >= ORDER.length) state.index = ORDER.length - 1;
  const q = ORDER[state.index];
  const current = state.answers[q.id];
  const pct = Math.round((state.index / ORDER.length) * 100);
  setTitle(`Question ${state.index + 1}`);

  app.innerHTML = `
    <main class="quiz">
      <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${ORDER.length}" aria-valuenow="${state.index}">
        <div class="progress-fill" style="width:${pct}%"></div>
      </div>
      <p class="counter">Question ${state.index + 1} of ${ORDER.length}</p>
      <h1 class="statement">${esc(q.text)}</h1>
      <div class="choices">
        ${CHOICES.map((c) => `
          <button class="choice ${current === c.value ? 'selected' : ''}" data-value="${c.value}">
            <span class="key">${c.key}</span>${esc(c.label)}
          </button>`).join('')}
        <button class="choice skip ${current === null ? 'selected' : ''}" data-value="skip"><span class="key">6</span>Not sure</button>
      </div>
      <div class="quiz-nav">
        <button class="btn ghost" data-act="back" ${state.index === 0 ? 'disabled' : ''}>Back</button>
        <button class="btn ghost" data-act="home">Exit</button>
      </div>
    </main>`;

  const answer = (value: AnswerValue) => {
    state.answers[q.id] = value;
    state.index += 1;
    saveState(state);
    if (state.index >= ORDER.length) finishQuiz(state.answers);
    else renderQuiz();
  };

  app.querySelectorAll<HTMLButtonElement>('.choice').forEach((btn) =>
    btn.addEventListener('click', () => {
      const v = btn.dataset.value!;
      answer(v === 'skip' ? null : (Number(v) as AnswerValue));
    }),
  );
  app.querySelector('[data-act=back]')!.addEventListener('click', () => {
    state.index = Math.max(0, state.index - 1);
    saveState(state);
    renderQuiz();
  });
  app.querySelector('[data-act=home]')!.addEventListener('click', () => go('#/'));

  setKeys((e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const idx = Number(e.key) - 1;
    if (idx >= 0 && idx < CHOICES.length) answer(CHOICES[idx].value);
    else if (e.key === '6') answer(null);
    else if (e.key === 'Backspace' && state.index > 0) {
      state.index -= 1;
      saveState(state);
      renderQuiz();
    }
  });
  app.querySelector<HTMLElement>('.statement')?.focus();
}

function finishQuiz(answers: Answers) {
  const profile = scoreAnswers(SHORT_QUIZ, answers);
  clearState();
  go(`#/r/${encodeScores(profile.scores, profile.unanswered)}`);
}

function axisRow(id: AxisId, profile: PlayerProfile): string {
  const axis = AXES.find((a) => a.id === id)!;
  const score = profile.scores[id];
  const unanswered = profile.unanswered.includes(id);
  const rightLean = score >= 50;
  const pct = Math.round(rightLean ? score : 100 - score);
  const label = unanswered ? 'Not answered' : `${rightLean ? axis.right : axis.left} ${pct}%`;
  return `
    <li class="axis ${unanswered ? 'unanswered' : ''}">
      <div class="axis-head"><span class="axis-name">${esc(axis.name)}</span><span class="axis-value">${esc(label)}</span></div>
      <div class="axis-bar" aria-hidden="true">
        <div class="axis-fill" style="left:${Math.min(score, 50)}%;width:${Math.abs(score - 50)}%"></div>
        <div class="axis-mid"></div>
        <div class="axis-dot" style="left:${score}%"></div>
      </div>
      <div class="axis-poles"><span>${esc(axis.left)}</span><span>${esc(axis.right)}</span></div>
    </li>`;
}

async function renderResults(code: string) {
  setKeys(null);
  const decoded = decodeScores(code);
  if (!decoded) { go('#/'); return; }
  const profile = decoded as PlayerProfile;
  const title = resultTitle(profile.scores);
  setTitle(title);

  app.innerHTML = `
    <main class="results">
      <header class="result-hero">
        <p class="eyebrow">Your player type</p>
        <h1>${esc(title)}</h1>
        <p class="lead">${esc(resultDescription(profile.scores))}</p>
        <div class="favorites" id="favorites"><div class="fav loading">Finding your genre and series…</div></div>
        <div class="actions">
          <button class="btn primary" data-act="share">Share my results</button>
          <button class="btn" data-act="retake">Retake quiz</button>
        </div>
        <p class="share-status" aria-live="polite"></p>
      </header>
      <section>
        <h2>Your 12 axes</h2>
        <ul class="axes">${AXES.map((a) => axisRow(a.id, profile)).join('')}</ul>
      </section>
      <section>
        <h2>Your top 20 games</h2>
        <ol class="games" id="games"><li class="loading">Matching you against 5,000 games…</li></ol>
      </section>
      <footer class="credits">Game data from <a href="https://www.igdb.com/" target="_blank" rel="noopener">IGDB</a>.</footer>
    </main>`;

  app.querySelector('[data-act=retake]')!.addEventListener('click', () => { clearState(); go('#/quiz'); });
  app.querySelector('[data-act=share]')!.addEventListener('click', () => share(title));

  try {
    const games = await loadGames();
    if (location.hash !== `#/r/${code}`) return; // navigated away
    const matches = matchGames(profile, games);
    const fav = favorites(matches);
    app.querySelector('#favorites')!.innerHTML = `
      <div class="fav"><span class="fav-label">Favorite genre</span><span class="fav-value">${esc(fav.genre ?? 'A bit of everything')}</span></div>
      <div class="fav"><span class="fav-label">Favorite series</span><span class="fav-value">${esc(fav.series ?? 'No single series stands out')}</span></div>`;
    app.querySelector('#games')!.innerHTML = matches.slice(0, 20).map(({ game, match }, i) => `
      <li class="game">
        <span class="rank">${i + 1}</span>
        ${game.cover
          ? `<img src="${esc(game.cover)}" alt="" loading="lazy" width="90" height="120">`
          : '<div class="cover-missing" aria-hidden="true"></div>'}
        <div class="game-info">
          <span class="game-name">${esc(game.name)}</span>
          <span class="game-meta">${[game.year, game.genres.slice(0, 2).join(', ')].filter(Boolean).map((x) => esc(String(x))).join(' · ')}</span>
        </div>
        <span class="match">${Math.round(match)}%</span>
      </li>`).join('');
  } catch {
    app.querySelector('#games')!.innerHTML = '<li class="loading">Could not load the game list. Check your connection and reload.</li>';
    app.querySelector('#favorites')!.innerHTML = '';
  }
}

async function share(title: string) {
  const url = location.href;
  const status = app.querySelector<HTMLElement>('.share-status')!;
  const text = `I'm ${title} on Questline. What kind of player are you?`;
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Questline', text, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    status.textContent = 'Link copied.';
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') return;
    status.textContent = `Copy this link: ${url}`;
  }
}

// ---------- Router ----------

function render() {
  const hash = location.hash || '#/';
  window.scrollTo(0, 0);
  if (hash === '#/quiz') renderQuiz();
  else if (hash.startsWith('#/r/')) void renderResults(hash.slice(4));
  else renderHome();
}

window.addEventListener('hashchange', render);
render();
