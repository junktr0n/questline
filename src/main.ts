import './style.css';
import { AXES } from './data/axes';
import { LONG_QUIZ, SHORT_QUIZ } from './data/questions';
import { FALLBACK_SHOWCASE, SHOWCASE_COUNT, pickShowcase, type ShowcaseGame } from './data/showcase';
import { ALL_ROUNDER, showcaseTitles, type ShowcaseTitle } from './data/titles';
import { favorites, matchGames, resultDescription, resultTitle, scoreAnswers, strongestAxes, titleParts, type Answers, type Match, type PlayerProfile } from './scoring';
import { axisIcon } from './data/axisIcons';
import { ALL_ROUNDER_ICON, POLE_ICONS, titleIcon } from './data/titleIcons';
import { funFacts, type FactTraits, type FunFact } from './funFacts';
import { decodeScores, encodeScores } from './share';
import { clearProgress, loadProgress, saveProgress } from './progress';
import { countEvent, startStats } from './stats';
import { interleave } from './quizOrder';
import { glideOrb, keepQuestMap, questMap } from './questMap';
import { compassPath, liveCompass, updateLiveCompass } from './liveCompass';
import { TRAIT_IDS } from './data/traits';
import { compassPoint, findLandmarks, isCentrist, quadrantOf, sideLabel, QUADRANTS, type CompassPoint } from './compass';
import { openCardDialog } from './cardDialog';
import { mountExampleCards } from './exampleCards';
import { mountMapLogo } from './mapLogo';
import type { CardData } from './shareCard';
import { clickAndClash, codeFromLink, compareHash, compatibility, inviteHash, parseInviteRoute, parseResultsRoute, peekPendingInvite, savePendingInvite, sharedGames, takePendingInvite, verdict, NAME_MAX, type AxisCompare } from './compare';
import { ARCHETYPES, rankArchetypes } from './data/archetypes';
import type { AnswerValue, AxisId, Game } from './types';
import { lastResult, saveLastResult } from './lastResult';
import { lastResultLink } from './lastResultLink';
import { PLATFORM_FAMILIES } from './library';
import { emptyTopNote, NO_FILTER, topGames, topNote, type TopFilter } from './topGames';
import { installCompassTips, tipAttrs } from './compassTips';
import { renderBrowse, renderGame, renderGenre, renderGenres, renderTypes, type PageContext } from './pages';
import { islandSection, mountIslandStage } from './islandStage';
import { AXIS_HUE, archHue, archIcon, archMarker, artUrl, axisRow, cmpPos, esc, gameLinkChip, pctText } from './ui';

const app = document.querySelector<HTMLDivElement>('#app')!;
mountMapLogo(document.querySelector<HTMLCanvasElement>('#map-logo')!);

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

type Mode = 'short' | 'long';

interface QuizDef {
  questions: typeof SHORT_QUIZ;
  order: typeof SHORT_QUIZ;
  storageKey: string;
  route: string;
  minutes: number;
}

const QUIZZES: Record<Mode, QuizDef> = {
  short: { questions: SHORT_QUIZ, order: interleave(SHORT_QUIZ), storageKey: 'questline.short.v1', route: '#/quiz', minutes: 5 },
  long: { questions: LONG_QUIZ, order: interleave(LONG_QUIZ), storageKey: 'questline.long.v1', route: '#/quiz/long', minutes: 15 },
};

interface QuizState { index: number; answers: Answers }

// Kept in localStorage (src/progress.ts), so closing the tab mid-quiz doesn't lose the answers.
function loadState(mode: Mode): QuizState {
  const saved = loadProgress<QuizState>(QUIZZES[mode].storageKey);
  if (saved && Number.isInteger(saved.index) && saved.index >= 0 && saved.answers && typeof saved.answers === 'object') return saved;
  return { index: 0, answers: {} };
}
function saveState(mode: Mode, state: QuizState) {
  saveProgress(QUIZZES[mode].storageKey, state);
}
function clearState(mode: Mode) {
  clearProgress(QUIZZES[mode].storageKey);
}
const isResuming = (mode: Mode) => {
  const { index } = loadState(mode);
  return index > 0 && index < QUIZZES[mode].order.length;
};

const CHOICES: { value: AnswerValue; label: string; key: string }[] = [
  { value: 2, label: 'Strongly agree', key: '1' },
  { value: 1, label: 'Agree', key: '2' },
  { value: 0, label: 'Neutral', key: '3' },
  { value: -1, label: 'Disagree', key: '4' },
  { value: -2, label: 'Strongly disagree', key: '5' },
];

// ---------- Helpers ----------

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

function titleChip(t: ShowcaseTitle): string {
  const icon = t.pole === undefined ? ALL_ROUNDER_ICON : POLE_ICONS[t.axis][t.pole];
  return `<li class="tchip" style="--h:${AXIS_HUE[t.axis]}"><span class="tchip-orb">${titleIcon(icon)}</span><span class="tchip-title">${esc(t.title)}</span><span class="tchip-blurb">${esc(t.blurb)}</span></li>`;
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
  const shortN = QUIZZES.short.order.length;
  const longN = QUIZZES.long.order.length;
  const titles = showcaseTitles();
  const rowA = titles.filter((_, i) => i % 2 === 0);
  const rowB = [{ title: ALL_ROUNDER, blurb: 'A bit of everything', axis: 'replay' as AxisId }, ...titles.filter((_, i) => i % 2 === 1)];
  const modeCard = (mode: Mode, name: string, blurb: string) => {
    const quiz = QUIZZES[mode];
    const resuming = isResuming(mode);
    return `
      <article class="mode-card${mode === 'long' ? ' long' : ''}">
        <div class="mode-screen" aria-hidden="true">
          <span class="mode-num">${quiz.order.length}</span>
          <span class="mode-unit">statements</span>
        </div>
        <div class="mode-head">
          <h3>${name}</h3>
          <span class="mode-meta">${resuming ? `Saved at question ${loadState(mode).index + 1} of ${quiz.order.length}` : `${quiz.order.length} statements · ~${quiz.minutes} min`}</span>
        </div>
        <p>${blurb}</p>
        <div class="mode-actions">
          <button class="btn ${mode === 'short' ? 'primary' : ''}" data-start="${mode}">${resuming ? 'Continue' : 'Start'}</button>
          ${resuming ? `<button class="btn ghost" data-restart="${mode}">Start over</button>` : ''}
        </div>
      </article>`;
  };
  const modeCards = `
    <div class="modes">
      ${modeCard('short', 'Quick quiz', 'The essentials. Enough for your title, your 12 axes and your top games.')}
      ${modeCard('long', 'Full quiz', 'Sharper matches, plus fun facts like controller vs mouse and keyboard, retro vs modern, and handheld vs big screen.')}
    </div>`;

  app.innerHTML = `
    <main class="home">
      <section class="hero wrap">
        <p class="eyebrow"><span class="led" aria-hidden="true"></span>Player profile quiz</p>
        <h1>Find your <span class="chrome">kind of game.</span></h1>
        <p class="lead">Answer quick statements about how you like to play. Get a player title, your favorite genre and series, and the games from a library of 5,000 that fit you best.</p>
        ${lastResultLink()}
        ${modeCards}
        <ul class="stats">
          <li><strong>${shortN} or ${longN}</strong> statements</li>
          <li><strong>12</strong> axes</li>
          <li><strong>5,000</strong> games</li>
          <li><strong>5 to 15</strong> minutes</li>
        </ul>
      </section>

      <section class="examples wrap" aria-labelledby="examples-heading">
        <div class="ex-intro">
          <h2 id="examples-heading">See what you'll get</h2>
          <p class="section-lead">Every result comes with a card to share: your title, your most compatible game, all 12 axes, your closest archetypes and your spot on the gaming compass.</p>
          <p class="ex-caption" aria-live="polite"></p>
          <div class="ex-controls">
            <button class="key ex-arrow" data-ex="prev" aria-label="Previous example">‹</button>
            <div class="ex-dots"></div>
            <button class="key ex-arrow" data-ex="next" aria-label="Next example">›</button>
          </div>
          <button class="btn primary" data-start="short">Get my card</button>
        </div>
        <div class="ex-carousel" role="region" aria-roledescription="carousel" aria-label="Example result cards">
          <div class="ex-viewport"><ul class="ex-track"></ul></div>
        </div>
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
        <header class="section-head">
          <p class="kicker">How it works</p>
          <h2 id="steps-heading">Three steps. About five minutes.</h2>
          <p class="section-lead">No account, no email. Just how you like to play.</p>
        </header>
        <ol class="step-list">
          <li>
            <div class="step-top"><span class="step-num orb o-green">1</span><span class="step-meta">${shortN} or ${longN} statements</span></div>
            <h3>Answer</h3>
            <p>Agree or disagree with short statements about story, challenge, pace and mood. Not sure? Skip it.</p>
          </li>
          <li>
            <div class="step-top"><span class="step-num orb o-blue">2</span><span class="step-meta">12 axes</span></div>
            <h3>Get your profile</h3>
            <p>See where you land from solo to social and cozy to brutal. Your two strongest leans become your title.</p>
          </li>
          <li>
            <div class="step-top"><span class="step-num orb o-amber">3</span><span class="step-meta">Top 20 of 5,000</span></div>
            <h3>Get your games</h3>
            <p>We score 5,000 games against your profile and rank the best fits, with your favorite genre and series.</p>
          </li>
        </ol>
      </section>

      <section class="library wrap" aria-labelledby="library-heading">
        <h2 id="library-heading">From cozy farms to brutal bosses</h2>
        <p class="section-lead">Your matches come from 5,000 well-known PC and console games, old and new.</p>
        <ul class="covers" id="showcase" aria-busy="true">
          ${'<li><span class="cover-slot"></span></li>'.repeat(SHOWCASE_COUNT)}
        </ul>
      </section>

      <section class="cta wrap" aria-labelledby="cta-heading">
        <div class="cta-card">
          <div class="cta-copy">
            <p class="kicker">Free · No sign-up</p>
            <h2 id="cta-heading">Find the games made for how you play.</h2>
            <p>Start with the quick quiz for your title and top matches. Want sharper results? Go for the full ${longN}.</p>
            <div class="actions">
              <button class="btn primary big" data-start="short">${isResuming('short') ? 'Continue quick quiz' : 'Start the quick quiz'}</button>
              <button class="btn big" data-start="long">${isResuming('long') ? 'Continue full quiz' : `Full quiz · ${longN}`}</button>
            </div>
          </div>
          <ul class="cta-perks">
            <li><span class="orb o-green" aria-hidden="true">✓</span><span><b>Your player title</b>Built from your two strongest leans</span></li>
            <li><span class="orb o-blue" aria-hidden="true">✓</span><span><b>A 12-axis profile</b>Plus your spot on the gaming compass</span></li>
            <li><span class="orb o-amber" aria-hidden="true">✓</span><span><b>Your top 20 games</b>With a link to buy or read up on each</span></li>
            <li><span class="orb o-pink" aria-hidden="true">✓</span><span><b>A card to share</b>Then challenge a friend to compare</span></li>
          </ul>
        </div>
      </section>

      <footer class="credits wrap">Game data from <a href="https://www.igdb.com/" target="_blank" rel="noopener">IGDB</a>.</footer>
    </main>`;
  app.querySelectorAll<HTMLElement>('[data-start]').forEach((b) =>
    b.addEventListener('click', () => {
      const m = b.dataset.start as Mode;
      if (!isResuming(m)) countEvent(`quiz-start-${m}`);
      go(QUIZZES[m].route);
    }));
  app.querySelectorAll<HTMLElement>('[data-restart]').forEach((b) =>
    b.addEventListener('click', () => { const m = b.dataset.restart as Mode; clearState(m); countEvent(`quiz-start-${m}`); go(QUIZZES[m].route); }));
  fillShowcase(app.querySelector<HTMLUListElement>('#showcase')!);
  fillExamples(app.querySelector<HTMLElement>('.examples')!);
}

/** Draws the three example result cards once the library is loaded; hides the section if it can't load. */
function fillExamples(section: HTMLElement) {
  loadGames().then(
    (games) => { if (section.isConnected) mountExampleCards(section, games, cardData); },
    () => { section.hidden = true; },
  );
}

/** Fills the home page covers with a fresh random pick from the full library on every visit. */
function fillShowcase(list: HTMLUListElement) {
  const show = (games: ShowcaseGame[]) => {
    if (!list.isConnected) return; // user already left the home page
    list.innerHTML = games.map((g) => `<li><img src="${esc(g.cover)}" alt="${esc(g.name)}" title="${esc(g.name)}" loading="lazy" width="264" height="352"></li>`).join('');
    list.removeAttribute('aria-busy');
  };
  loadGames().then((games) => show(pickShowcase(games)), () => show(FALLBACK_SHOWCASE));
}

function renderQuiz(mode: Mode) {
  loadGames().catch(() => {}); // warm the cache
  const ORDER = QUIZZES[mode].order;
  const state = loadState(mode);
  if (state.index >= ORDER.length) state.index = ORDER.length - 1;
  const q = ORDER[state.index];
  const current = state.answers[q.id];
  // Orb position: the village on question 1, the castle on the last question.
  const mapPct = Math.round((state.index / Math.max(1, ORDER.length - 1)) * 100);
  setTitle(`Question ${state.index + 1}`);

  const previousMap = app.querySelector('.quest');
  const previousCompass = app.querySelector('.cmp-live');
  app.innerHTML = `
    <main class="quiz">
      <div class="quiz-panel">
      ${questMap(mode, mapPct, `${state.index} of ${ORDER.length} answered`)}
      <div class="quiz-head">
        <div class="quiz-head-text">
          <p class="counter">${mode === 'long' ? 'Full quiz · ' : ''}Question ${state.index + 1} of ${ORDER.length}${vsNote()}</p>
          <h1 class="statement">${esc(q.text)}</h1>
        </div>
        ${liveCompass(mode)}
      </div>
      <div class="choices">
        ${CHOICES.map((c) => `
          <button class="choice ${current === c.value ? 'selected' : ''}" data-value="${c.value}">
            <span class="key k${c.key}">${c.key}</span><span class="choice-label">${esc(c.label)}</span>
          </button>`).join('')}
        <button class="choice skip ${current === null ? 'selected' : ''}" data-value="skip"><span class="key k6">6</span><span class="choice-label">Not sure</span></button>
      </div>
      <div class="quiz-nav">
        <button class="btn ghost" data-act="back" ${state.index === 0 ? 'disabled' : ''}>Back</button>
        <button class="btn ghost" data-act="home">Exit</button>
      </div>
      </div>
      <p class="key-hint">Tip: press 1 to 6 on your keyboard to answer.</p>
    </main>`;

  keepQuestMap(app, previousMap, mode);
  glideOrb(app, mode, mapPct);
  updateLiveCompass(app, previousCompass, mode, compassPath(QUIZZES[mode].questions, ORDER, state.answers, state.index));

  const answer = (value: AnswerValue) => {
    state.answers[q.id] = value;
    state.index += 1;
    saveState(mode, state);
    if (state.index >= ORDER.length) finishQuiz(mode, state.answers);
    else renderQuiz(mode);
  };

  app.querySelectorAll<HTMLButtonElement>('.choice').forEach((btn) =>
    btn.addEventListener('click', () => {
      const v = btn.dataset.value!;
      answer(v === 'skip' ? null : (Number(v) as AnswerValue));
    }),
  );
  app.querySelector('[data-act=back]')!.addEventListener('click', () => {
    state.index = Math.max(0, state.index - 1);
    saveState(mode, state);
    renderQuiz(mode);
  });
  app.querySelector('[data-act=home]')!.addEventListener('click', () => go('#/'));

  setKeys((e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const idx = Number(e.key) - 1;
    if (idx >= 0 && idx < CHOICES.length) answer(CHOICES[idx].value);
    else if (e.key === '6') answer(null);
    else if (e.key === 'Backspace' && state.index > 0) {
      state.index -= 1;
      saveState(mode, state);
      renderQuiz(mode);
    }
  });
  app.querySelector<HTMLElement>('.statement')?.focus();
}

function finishQuiz(mode: Mode, answers: Answers) {
  const profile = scoreAnswers(QUIZZES[mode].questions, answers);
  clearState(mode);
  countEvent(`quiz-finish-${mode}`);
  // The long quiz always carries the trait part, even if every trait was skipped, so its links are recognizable.
  const traits = mode === 'long' ? { ...profile.traits } : undefined;
  const raw = encodeScores(profile.scores, profile.unanswered, traits);
  const code = mode === 'long' && !raw.includes('-') ? `${raw}-${'zz'.repeat(TRAIT_IDS.length)}` : raw;
  saveLastResult(code);
  // Taken from a friend's invite: land on the comparison instead of plain results.
  const invite = takePendingInvite();
  go(invite && invite.code !== code ? compareHash(code, invite.code, invite.name) : `#/r/${code}`);
}

/** " · vs Sam" on the quiz counter while a friend's invite is waiting. */
function vsNote(): string {
  const invite = peekPendingInvite();
  return invite ? ` · <span class="vs-note">vs ${esc(invite.name || 'your friend')}</span>` : '';
}

function seriesCard(series: string, games: Match[]): string {
  const best = games.find((m) => m.game.art || m.game.cover) ?? games[0];
  const img = artUrl(best.game);
  const names = games.slice(0, 3).map((m) => m.game.name);
  const more = games.length > 3 ? ` and ${games.length - 3} more` : '';
  return `
    <article class="side-card series-card">
      ${img ? `<div class="series-art"><img src="${esc(img)}" alt="Scene from ${esc(best.game.name)}" width="889" height="500"></div>` : ''}
      <div class="side-body">
        <div class="pills"><span class="pill">Favorite series</span><span class="pill solid">${pctText(best.match)} match</span></div>
        <h3>${esc(series)}</h3>
        <span class="pill sub">Best fit: ${esc(best.game.name)}${best.game.year ? ` · ${best.game.year}` : ''}</span>
        <p>${games.length} of your top 50 matches come from this series: ${esc(names.join(', '))}${more}.</p>
      </div>
    </article>`;
}

function genreCard(genre: string, games: Match[]): string {
  const best = games[0];
  return `
    <article class="side-card genre-card">
      <div class="side-row">
        ${best?.game.cover ? `<img class="side-cover" src="${esc(best.game.cover)}" alt="${esc(best.game.name)} cover" width="264" height="352">` : ''}
        <div class="side-body">
          <div class="pills"><span class="pill">Favorite genre</span><span class="pill solid">${games.length} of top 50</span></div>
          <h3>${esc(genre)}</h3>
          ${best ? `<span class="pill sub">Top pick: ${esc(best.game.name)}</span>
          <p>Your strongest match in this genre is ${esc(best.game.name)} at ${pctText(best.match)}.</p>` : ''}
        </div>
      </div>
    </article>`;
}

const FACT_ICONS: Record<FunFact['id'], string> = {
  platform: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  console: '<path d="M7 8h10a4 4 0 0 1 4 4v1.5a3.5 3.5 0 0 1-6.2 2.2L14 15h-4l-.8.7A3.5 3.5 0 0 1 3 13.5V12a4 4 0 0 1 4-4z"/><path d="M7.5 11v3M6 12.5h3"/><circle cx="16" cy="11.5" r=".6"/><circle cx="17.5" cy="13.2" r=".6"/>',
  generation: '<path d="M12 3l9 4.5-9 4.5-9-4.5z"/><path d="M3 12l9 4.5 9-4.5"/><path d="M3 16.5L12 21l9-4.5"/>',
  input: '<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 3v6"/>',
  era: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  gem: '<path d="M6 4h12l3 5-9 11L3 9z"/><path d="M3 9h18M9.5 4L12 20M14.5 4L12 20"/>',
};

function factTile(f: FunFact): string {
  return `
    <li class="fact">
      <svg class="fact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${FACT_ICONS[f.id]}</svg>
      <span class="fact-label">${esc(f.label)}</span>
      <span class="fact-value">${esc(f.value)}</span>
      <span class="fact-detail">${esc(f.detail)}</span>
    </li>`;
}

/** The words of the player title with their icons and hues (one word for the All-Rounder). */
function titleWords(profile: PlayerProfile) {
  const parts = titleParts(profile.scores);
  return parts
    ? [parts.adjective, parts.noun].map((w) => ({ word: w.word, icon: POLE_ICONS[w.axis][w.pole], hue: AXIS_HUE[w.axis] }))
    : [{ word: 'All-Rounder', icon: ALL_ROUNDER_ICON, hue: 200 }];
}

/** Icon badges for the two words of the player title (or one for the All-Rounder). */
function titleEmblems(profile: PlayerProfile): string {
  const words = titleWords(profile);
  return `<ul class="title-emblems">${words.map((w) => `
    <li class="emblem" style="--h:${w.hue}"><span class="emblem-orb">${titleIcon(w.icon)}</span>${esc(w.word)}</li>`).join('')}
  </ul>`;
}

/** The political-compass-style map: four quadrants, landmark games, your top matches and you. */
function compassSection(profile: PlayerProfile, friend?: Friend): string {
  const you = compassPoint(profile.scores, profile.unanswered);
  const them = friend && compassPoint(friend.profile.scores, friend.profile.unanswered);
  const themLabel = friend?.name || 'Friend';
  const q = quadrantOf(you);
  const centrist = isCentrist(you);
  const xText = sideLabel(you.x, 'Chill', 'Hardcore');
  const yText = sideLabel(you.y, 'Sandbox', 'Authored');
  const ranked = rankArchetypes(profile.scores, profile.unanswered);
  const closest = ranked[0];
  const quads = (['storybook', 'gauntlet', 'homestead', 'battleground'] as const).map((id) => `
        <div class="cmp-q cmp-${id}${id === q.id ? ' mine' : ''}"><span class="cmp-q-name">${esc(QUADRANTS[id].name)}</span></div>`).join('');
  return `
      <section id="compass-section">
        <h2>Your gaming compass</h2>
        <p class="section-lead">Like a political compass, but for play. Left to right is how much friction you want. Top to bottom is who runs the show: the designer or you.</p>
        <div class="cmp-wrap">
          <figure class="cmp">
            <div class="cmp-plane hide-refs" role="group" aria-label="${esc(`Gaming compass: you are ${xText} and ${yText}, in the ${q.name} quadrant${them ? `. ${themLabel} is in the ${quadrantOf(them).name} quadrant` : ''}`)}">
              ${quads}
              <span class="cmp-axis cmp-top">Authored</span>
              <span class="cmp-axis cmp-bottom">Sandbox</span>
              <span class="cmp-axis cmp-left">Chill</span>
              <span class="cmp-axis cmp-right">Hardcore</span>
              <ul class="cmp-archs">${ARCHETYPES.map((a) => archMarker(a, a.id === closest.archetype.id)).join('')}</ul>
              <ul class="cmp-dots" id="cmp-dots"></ul>
              ${them ? friendOnCompass(you, them, themLabel) : ''}
              <div class="cmp-you" style="${cmpPos(you)}"><span class="cmp-you-orb"></span><span class="cmp-you-label">You</span></div>
            </div>
          </figure>
          <article class="side-card cmp-card">
            <div class="side-body">
              <div class="pills"><span class="pill">Your quadrant</span><span class="pill sub">${esc(q.tag)}</span></div>
              <h3>${centrist ? `Centrist <small>leaning ${esc(q.name)}</small>` : esc(q.name)}</h3>
              <p>${centrist ? `You sit near the middle of the map and can enjoy a bit of everything, with a slight lean toward the ${esc(q.name)} corner.` : esc(q.blurb)}</p>
              <dl class="cmp-stats">
                <div><dt>Chill / Hardcore</dt><dd>${esc(xText)}</dd><span>Challenge, Mood and Rivalry</span></div>
                <div><dt>Authored / Sandbox</dt><dd>${esc(yText)}</dd><span>Story, Freedom, Replay and Modding</span></div>
              </dl>
              <p class="cmp-near" id="cmp-near"></p>
              <ul class="cmp-legend">
                <li><span class="cmp-key you"></span>You</li>
                ${them ? `<li><span class="cmp-key friend"></span>${esc(themLabel)}</li>` : ''}
                <li><span class="cmp-key match"></span>Your top 3 games</li>
                <li><button class="cmp-toggle" type="button" data-layer="archs" aria-pressed="true"><span class="cmp-key arch"></span>Gamer archetypes</button></li>
                <li><button class="cmp-toggle" type="button" data-layer="refs" aria-pressed="false"><span class="cmp-key ref"></span>Well-known games</button></li>
              </ul>
              <p class="fine cmp-hint">Hover or tap any marker to see why it sits there.</p>
            </div>
          </article>
          ${archetypeCard(ranked)}
        </div>
      </section>`;
}

/** The friend's dot, plus a dashed line from you to them. Positions match cmpPos. */
function friendOnCompass(you: CompassPoint, them: CompassPoint, label: string): string {
  const c = (v: number) => Math.min(96, Math.max(4, v));
  return `
              <svg class="cmp-link" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <line x1="${c(50 + you.x).toFixed(1)}" y1="${c(50 - you.y).toFixed(1)}" x2="${c(50 + them.x).toFixed(1)}" y2="${c(50 - them.y).toFixed(1)}"/>
              </svg>
              <div class="cmp-friend" style="${cmpPos(them)}"><span class="cmp-friend-orb"></span><span class="cmp-friend-label">${esc(label)}</span></div>`;
}

/** The player's closest gamer archetype, with the next two runners-up. */
function archetypeCard(ranked: ReturnType<typeof rankArchetypes>): string {
  const [{ archetype: a, match }, ...rest] = ranked;
  const others = rest.slice(0, 2).map((r) => `${esc(r.archetype.name)} <b>${Math.round(r.match)}%</b>`).join(' · ');
  return `
          <article class="side-card arch-card" style="--h:${archHue(a)}">
            <div class="side-body">
              <div class="arch-main">
                <div class="arch-head">
                  <span class="arch-orb">${archIcon(a)}</span>
                  <div class="arch-title">
                    <span class="pill">Closest gamer archetype</span>
                    <h3>${esc(a.name)}</h3>
                  </div>
                  <span class="arch-pct">${Math.round(match)}%<small>match</small></span>
                </div>
                <p class="arch-blurb">${esc(a.blurb)}</p>
                <p class="arch-more">Also close: ${others}</p>
              </div>
              <div class="arch-favs">
                <h4>Their go-to games</h4>
                <ul class="arch-games" id="arch-games">${a.games.map((n) => `<li><span class="arch-game-name">${esc(n)}</span></li>`).join('')}</ul>
              </div>
            </div>
          </article>`;
}

/** Switches the compass between gamer archetypes and well-known games (one at a time, so labels don't collide). */
function wireCompassToggles() {
  const plane = app.querySelector('.cmp-plane');
  const btns = Array.from(app.querySelectorAll<HTMLButtonElement>('.cmp-toggle'));
  for (const btn of btns) btn.addEventListener('click', () => {
    for (const b of btns) {
      const on = b === btn;
      b.setAttribute('aria-pressed', String(on));
      plane?.classList.toggle(`hide-${b.dataset.layer}`, !on);
    }
  });
}

/** Swaps the closest archetype's game names for cover thumbnails once the game list has loaded. */
function fillArchetypeGames(profile: PlayerProfile, games: Game[]) {
  const list = app.querySelector('#arch-games');
  if (!list) return;
  const a = rankArchetypes(profile.scores, profile.unanswered)[0].archetype;
  list.innerHTML = a.games.map((name) => {
    let best: Game | undefined;
    for (const g of games) if (g.name === name && (!best || g.ratingCount > best.ratingCount)) best = g;
    const cover = best?.cover
      ? `<img src="${esc(best.cover)}" alt="" loading="lazy" width="60" height="80">`
      : '<span class="cover-missing" aria-hidden="true"></span>';
    return `<li>${cover}<span class="arch-game-name">${esc(name)}</span></li>`;
  }).join('');
}

/** Adds landmark games and the player's top 3 matches to the compass once the game list has loaded. */
function fillCompass(profile: PlayerProfile, games: Game[], matches: Match[]) {
  const dots = app.querySelector('#cmp-dots');
  if (!dots) return;
  const top = matches.slice(0, 3);
  const topIds = new Set(top.map((m) => m.game.id));
  const refs = findLandmarks(games).filter((l) => !topIds.has(l.game.id));
  dots.innerHTML = [
    ...refs.map((l) => `<li class="cmp-ref${l.flip ? ' flip' : ''}" style="${cmpPos(l.point)}"${tipAttrs(l.game.name, l.game.axes, 'Well-known game')}><span class="cmp-dot"></span><span class="cmp-label">${esc(l.label)}</span></li>`),
    ...top.map((m, i) => `<li class="cmp-match" style="${cmpPos(compassPoint(m.game.axes))}"${tipAttrs(m.game.name, m.game.axes, `Your #${i + 1} match`)}><span class="cmp-dot">${i + 1}</span></li>`),
  ].join('');
  const you = compassPoint(profile.scores, profile.unanswered);
  const nearest = refs
    .map((l) => ({ l, d: Math.hypot(l.point.x - you.x, l.point.y - you.y) }))
    .sort((a, b) => a.d - b.d)[0];
  const near = app.querySelector('#cmp-near');
  if (near && nearest) near.textContent = `Your nearest landmark game is ${nearest.l.game.name}. Numbered dots are your top 3 matches.`;
}

// ---------- Compare with a friend ----------

interface Friend { code: string; name: string; profile: PlayerProfile }

const NAME_KEY = 'questline.name';
const savedName = () => { try { return localStorage.getItem(NAME_KEY) ?? ''; } catch { return ''; } };
const rememberName = (name: string) => { try { if (name) localStorage.setItem(NAME_KEY, name); } catch { /* ignore */ } };
const absolute = (hash: string) => `${location.origin}${location.pathname}${hash}`;

/** A small form: optional name field and a button that shares or copies a link built from that name. */
function nameForm(id: string, button: string, hint: string, hidden = false): string {
  return `
    <form class="vs-form" id="${id}"${hidden ? ' hidden' : ''}>
      <label class="vs-field"><span>Your name <small>(optional)</small></span>
        <input name="name" type="text" maxlength="${NAME_MAX}" autocomplete="nickname" placeholder="So they know it's you" value="${esc(savedName())}">
      </label>
      <button class="btn primary" type="submit">${esc(button)}</button>
      <p class="vs-hint">${esc(hint)}</p>
      <p class="share-status" aria-live="polite"></p>
    </form>`;
}

function wireNameForm(form: HTMLFormElement | null, link: (name: string) => string, text: (name: string) => string) {
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = (form.elements.namedItem('name') as HTMLInputElement).value.trim();
    rememberName(name);
    void shareLink(absolute(link(name)), text(name), form.querySelector<HTMLElement>('.share-status')!);
  });
}

/** One axis with two markers: you and your friend. */
function vsAxisRow(r: AxisCompare, friendName: string): string {
  const axis = AXES.find((a) => a.id === r.id)!;
  return `
        <li class="vs-axis" style="--h:${AXIS_HUE[r.id]}">
          <span class="axis-name">${axisIcon(r.id)}${esc(axis.name)}</span>
          <div class="vs-track" role="img" aria-label="${esc(`${axis.name}: you ${Math.round(r.mine)}% ${axis.right}, ${friendName} ${Math.round(r.theirs)}% ${axis.right}`)}">
            <span class="vs-mark you" style="left:${r.mine.toFixed(1)}%"></span>
            <span class="vs-mark friend" style="left:${r.theirs.toFixed(1)}%"></span>
          </div>
          <div class="vs-poles"><span>${esc(axis.left)}</span><span>${esc(axis.right)}</span></div>
        </li>`;
}

/** The co-op check at the top of a comparison: compatibility, both titles, where you click and clash. */
function compareSection(profile: PlayerProfile, friend: Friend): string {
  const name = friend.name || 'your friend';
  const Name = friend.name || 'Your friend';
  const pct = compatibility(profile, friend.profile);
  const v = verdict(pct);
  const { click, clash } = clickAndClash(profile, friend.profile);
  const you = compassPoint(profile.scores, profile.unanswered);
  const them = compassPoint(friend.profile.scores, friend.profile.unanswered);
  const player = (cls: string, tag: string, p: PlayerProfile, q: string) => `
        <div class="vs-player ${cls}">
          <span class="vs-tag">${esc(tag)}</span>
          <strong>${esc(resultTitle(p.scores))}</strong>
          <span class="vs-quad">${esc(q)} quadrant</span>
        </div>`;
  const list = (rows: AxisCompare[], empty: string) =>
    rows.length ? `<ul class="vs-axes">${rows.map((r) => vsAxisRow(r, Name)).join('')}</ul>` : `<p class="vs-empty">${esc(empty)}</p>`;
  return `
      <section class="vs" id="vs-section" aria-labelledby="vs-heading">
        <article class="vs-card">
          <header class="vs-head">
            <div class="vs-meter" style="--p:${pct}" role="img" aria-label="${pct}% co-op compatibility">
              <strong>${pct}%</strong><span>co-op</span>
            </div>
            <div class="vs-head-text">
              <span class="pill">Co-op compatibility</span>
              <h2 id="vs-heading">You + ${esc(Name)}: ${esc(v.title)}</h2>
              <p>${esc(v.line)}</p>
            </div>
          </header>
          <div class="vs-players">
            ${player('you', 'You', profile, quadrantOf(you).name)}
            <span class="vs-plus" aria-hidden="true">+</span>
            ${player('friend', Name, friend.profile, quadrantOf(them).name)}
          </div>
          <div class="vs-split">
            <div><h3>Where you click</h3>${list(click, "You don't share a strong lean on any one axis.")}</div>
            <div><h3>Where you clash</h3>${list(clash, 'No big disagreements. Nice.')}</div>
          </div>
          <h3>Games you'd both enjoy</h3>
          <ol class="vs-games" id="vs-games"><li class="loading">Finding common ground…</li></ol>
          <div class="vs-foot">
            <p>Send this back so ${esc(name)} can see it too, from their side.</p>
            ${nameForm('vs-send', `Send it to ${Name}`, `The link shows ${name} their results next to yours.`)}
          </div>
        </article>
      </section>`;
}

function fillSharedGames(profile: PlayerProfile, friend: Friend, games: Game[], mine: Match[]) {
  const list = app.querySelector('#vs-games');
  if (!list) return;
  const picks = sharedGames(mine, matchGames(friend.profile, games));
  const Name = friend.name || 'Friend';
  list.innerHTML = picks.map(({ game, mine: a, theirs: b }) => `
        <li class="vs-game">
          ${game.cover ? `<img src="${esc(game.cover)}" alt="" loading="lazy" width="90" height="120">` : '<div class="cover-missing" aria-hidden="true"></div>'}
          <span class="game-name">${esc(game.name)}</span>
          <span class="vs-both"><span class="you">You ${Math.round(a)}%</span><span class="friend">${esc(Name)} ${Math.round(b)}%</span></span>
          ${gameLinkChip(game)}
        </li>`).join('');
}

/** Landing page of an invite link: who is asking, then take the quiz or paste an earlier result. */
function renderInvite(rest: string) {
  setKeys(null);
  const { code, name } = parseInviteRoute(rest);
  const decoded = decodeScores(code);
  if (!decoded) { go('#/'); return; }
  const Name = name || 'A friend';
  const title = resultTitle(decoded.scores);
  setTitle(`Compare with ${name || 'a friend'}`);
  app.innerHTML = `
    <main class="invite">
      <article class="vs-card invite-card">
        <p class="eyebrow"><span class="led" aria-hidden="true"></span>Co-op check</p>
        <h1>${esc(Name)} wants to compare play styles</h1>
        <p class="lead">${esc(Name)} is <strong>${esc(title)}</strong>. Take the quiz to see both of you on one gaming compass, your co-op compatibility, and the games you'd both enjoy.</p>
        <div class="actions">
          <button class="btn primary big" data-start="short">Quick quiz · ~5 min</button>
          <button class="btn big" data-start="long">Full quiz · ~15 min</button>
        </div>
        <form class="vs-paste" id="vs-paste">
          <label for="vs-paste-input">Already took the quiz? Paste your results link.</label>
          <div class="vs-paste-row">
            <input id="vs-paste-input" name="link" type="text" inputmode="url" placeholder="https://…#/r/…" autocomplete="off">
            <button class="btn" type="submit">Compare</button>
          </div>
          <p class="share-status" aria-live="polite"></p>
        </form>
        <p class="vs-peek"><a href="#/r/${esc(code)}">Just show me ${esc(name ? `${name}'s` : 'their')} results</a></p>
      </article>
    </main>`;
  app.querySelectorAll<HTMLElement>('[data-start]').forEach((b) => b.addEventListener('click', () => {
    savePendingInvite(code, name);
    if (!isResuming(b.dataset.start as Mode)) countEvent(`quiz-start-${b.dataset.start}-invite`);
    go(QUIZZES[b.dataset.start as Mode].route);
  }));
  const paste = app.querySelector<HTMLFormElement>('#vs-paste')!;
  paste.addEventListener('submit', (e) => {
    e.preventDefault();
    const mine = codeFromLink((paste.elements.namedItem('link') as HTMLInputElement).value);
    if (!mine || !decodeScores(mine)) {
      paste.querySelector<HTMLElement>('.share-status')!.textContent = "That doesn't look like a Questline results link.";
      return;
    }
    go(compareHash(mine, code, name));
  });
}

/** One row of the top 20. */
function topGameRow({ game, match }: Match, i: number): string {
  return `
  <li class="game">
    <span class="rank${i < 3 ? ` medal m${i + 1}` : ''}">${i + 1}</span>
    ${game.cover
      ? `<img src="${esc(game.cover)}" alt="" loading="lazy" width="90" height="120">`
      : '<div class="cover-missing" aria-hidden="true"></div>'}
    <div class="game-info">
      <a class="game-name" href="#/game/${esc(game.slug)}">${esc(game.name)}</a>
      <span class="game-meta">${[game.year, game.genres.slice(0, 2).join(', ')].filter(Boolean).map((x) => esc(String(x))).join(' · ')}</span>
      ${gameLinkChip(game)}
    </div>
    <span class="match">${Math.round(match)}<small>%</small></span>
  </li>`;
}

/** The top 20 filters, kept while the page is open so a visit to a game page doesn't reset them. */
let topFilter: TopFilter = { ...NO_FILTER };

/** Fills the top 20 and refills it from the full ranking whenever a filter changes. */
function wireTopFilters(matches: Match[]) {
  const form = app.querySelector<HTMLFormElement>('#top-filters')!;
  const platform = form.querySelector('select')!;
  const series = form.querySelector('button')!;
  const show = () => {
    platform.value = topFilter.platform;
    series.setAttribute('aria-pressed', String(topFilter.onePerSeries));
    const list = topGames(matches, topFilter);
    app.querySelector('#top-note')!.textContent = list.length ? topNote(topFilter, list.length) : emptyTopNote(topFilter);
    app.querySelector('#games')!.innerHTML = list.map(topGameRow).join('');
  };
  form.addEventListener('submit', (e) => e.preventDefault());
  platform.addEventListener('change', () => { topFilter = { ...topFilter, platform: platform.value }; show(); });
  series.addEventListener('click', () => { topFilter = { ...topFilter, onePerSeries: !topFilter.onePerSeries }; show(); });
  platform.disabled = false;
  series.disabled = false;
  show();
}

async function renderResults(rest: string) {
  setKeys(null);
  const hashAtStart = location.hash;
  const { code, vs } = parseResultsRoute(rest);
  const decoded = decodeScores(code);
  if (!decoded) { go('#/'); return; }
  const profile = decoded as PlayerProfile;
  const theirs = vs && decodeScores(vs.code);
  const friend: Friend | undefined = theirs ? { code: vs.code, name: vs.name, profile: theirs as PlayerProfile } : undefined;
  const title = resultTitle(profile.scores);
  setTitle(title);
  const ranked = strongestAxes(profile);
  const lead = ranked[0];
  const leadAxis = lead ? AXES.find((a) => a.id === lead)! : null;
  const leadScore = lead ? profile.scores[lead] : 50;
  const leadPct = Math.round(Math.max(leadScore, 100 - leadScore));
  const leadPole = leadAxis ? (leadScore >= 50 ? leadAxis.right : leadAxis.left) : 'Balanced';

  app.innerHTML = `
    <main class="results">
      ${friend ? compareSection(profile, friend) : ''}
      <p class="eyebrow"><span class="led" aria-hidden="true"></span>Your result</p>
      ${islandSection()}
      <div class="result-grid">
        <article class="result-card">
          <header class="result-head">
            <div>
              <span class="pill">Player type</span>
              <h1>${esc(title)}</h1>
              ${titleEmblems(profile)}
            </div>
            <div class="ring" style="--p:${leadPct}" aria-label="${leadPct}% ${esc(leadPole)}">
              <strong>${leadPct}%</strong><span>${esc(leadPole)}</span>
            </div>
          </header>
          <div class="result-body">
            <p class="result-desc">${esc(resultDescription(profile.scores))}</p>
            <h2 class="mini">Your defining traits</h2>
            <ul class="axes compact">${ranked.slice(0, 3).map((id) => axisRow(id, profile)).join('')}</ul>
            <div class="actions">
              <button class="btn primary" data-act="share">Share my results</button>
              <button class="btn" data-act="card" disabled title="Loading your games…">Get result card</button>
              <button class="btn" data-act="compare" aria-expanded="false" aria-controls="vs-invite">Compare with a friend</button>
              <button class="btn" data-act="retake">Retake quiz</button>
            </div>
            <p class="share-status" aria-live="polite"></p>
            ${nameForm('vs-invite', 'Send challenge link', 'Your friend takes the quiz, then you both see your dots on one compass, a co-op compatibility score and games you would both enjoy.', true)}
          </div>
        </article>
        <div class="side" id="favorites">
          <article class="side-card loading">Finding your favorite series…</article>
          <article class="side-card loading">Finding your favorite genre…</article>
        </div>
      </div>
      <section id="facts-section">
        <h2>Fun facts</h2>
        <p class="section-lead">What your top 50 matches say about how you play.</p>
        <ul class="facts" id="facts"><li class="fact loading">Digging through your matches…</li></ul>
      </section>
      ${compassSection(profile, friend)}
      <section>
        <h2>All 12 axes</h2>
        <p class="section-lead">Where you land on every dimension of play, from 0 to 100% toward each side.</p>
        <ul class="axes grid">${AXES.map((a) => axisRow(a.id, profile)).join('')}</ul>
      </section>
      <section>
        <div class="section-row">
          <h2>Your top 20 games</h2>
          ${lastResult()?.code === code ? '<a class="btn" href="#/galaxy">See them in the galaxy</a>' : ''}
        </div>
        <form class="top-filters" id="top-filters">
          <label class="top-platform"><span>Platform</span><select name="platform" disabled><option value="">All platforms</option>${PLATFORM_FAMILIES.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}</select></label>
          <button class="top-toggle" type="button" name="series" aria-pressed="false" disabled>One game per series</button>
          <p class="top-note" id="top-note" aria-live="polite"></p>
        </form>
        <ol class="games" id="games"><li class="loading">Matching you against 5,000 games…</li></ol>
      </section>
      <section class="how">
        <h2>How your result works</h2>
        <ol class="how-list">
          <li><span class="how-num">01</span><h3>Your answers</h3><p>Each statement nudges you toward one side of one or more axes. Skipped statements don't count.</p></li>
          <li><span class="how-num">02</span><h3>12 axes</h3><p>Your two strongest leans name your player type. The rest shape which games fit you.</p></li>
          <li><span class="how-num">03</span><h3>5,000 games</h3><p>Every game has its own 12-axis profile. We rank them by how close they sit to yours, then find the series that shows up most, and the genre that shows up far more than its usual share.</p></li>
        </ol>
      </section>
      <footer class="credits">Game data and images from <a href="https://www.igdb.com/" target="_blank" rel="noopener">IGDB</a>.</footer>
    </main>`;

  mountIslandStage(app.querySelector<HTMLElement>('#island')!, profile);
  app.querySelector('[data-act=retake]')!.addEventListener('click', () => {
    const mode: Mode = profile.traits ? 'long' : 'short'; // long-quiz links carry a trait part
    clearState(mode);
    go(QUIZZES[mode].route);
  });
  app.querySelector('[data-act=share]')!.addEventListener('click', () =>
    shareLink(absolute(`#/r/${code}`), `I'm ${title} on Questline. What kind of player are you?`, app.querySelector<HTMLElement>('.result-body > .share-status')!));
  const invite = app.querySelector<HTMLFormElement>('#vs-invite')!;
  const compareBtn = app.querySelector<HTMLButtonElement>('[data-act=compare]')!;
  compareBtn.addEventListener('click', () => {
    invite.hidden = !invite.hidden;
    compareBtn.setAttribute('aria-expanded', String(!invite.hidden));
    if (!invite.hidden) invite.querySelector('input')?.focus();
  });
  wireNameForm(invite, (name) => inviteHash(code, name), (name) => `${name || 'I'} got ${title} on Questline. Take the quiz and see how well we'd play together.`);
  if (friend) {
    wireNameForm(app.querySelector<HTMLFormElement>('#vs-send'), (name) => compareHash(friend.code, code, name),
      (name) => `${name ? `${name} took` : 'I took'} the Questline quiz too. Here's how our play styles compare.`);
  }
  wireCompassToggles();

  try {
    const games = await loadGames();
    if (location.hash !== hashAtStart) return; // navigated away
    const matches = matchGames(profile, games);
    const fav = favorites(matches);
    app.querySelector('#favorites')!.innerHTML = [
      fav.series
        ? seriesCard(fav.series, fav.seriesGames)
        : '<article class="side-card"><div class="side-body"><div class="pills"><span class="pill">Favorite series</span></div><h3>No single series stands out</h3><p>Your top matches are spread across many different series.</p></div></article>',
      fav.genre
        ? genreCard(fav.genre, fav.genreGames)
        : '<article class="side-card"><div class="side-body"><div class="pills"><span class="pill">Favorite genre</span></div><h3>A bit of everything</h3></div></article>',
    ].join('');
    fillCompass(profile, games, matches);
    if (friend) fillSharedGames(profile, friend, games, matches);
    fillArchetypeGames(profile, games);
    enableCardButton(title, profile, matches);
    const facts = funFacts(matches, (profile as PlayerProfile & { traits?: FactTraits }).traits ?? {});
    if (facts.length) app.querySelector('#facts')!.innerHTML = facts.map(factTile).join('');
    else app.querySelector('#facts-section')!.remove();
    wireTopFilters(matches);
  } catch {
    app.querySelector('#games')!.innerHTML = '<li class="loading">Could not load the game list. Check your connection and reload.</li>';
    app.querySelector('#top-filters')?.remove();
    app.querySelector('#favorites')!.innerHTML = '';
    app.querySelector('#facts-section')?.remove();
    app.querySelector('#vs-games')?.remove();
  }
}

/** Everything the shareable image needs, from the results page. */
function cardData(title: string, profile: PlayerProfile, matches: Match[]): CardData {
  const you = compassPoint(profile.scores, profile.unanswered);
  const q = quadrantOf(you);
  const archetypes = rankArchetypes(profile.scores, profile.unanswered).slice(0, 3).map(({ archetype: a, match }) =>
    ({ name: a.name, short: a.short, match, icon: POLE_ICONS[a.icon.axis][a.icon.pole], hue: archHue(a), point: compassPoint(a.scores) }));
  return {
    title,
    emblems: titleWords(profile),
    quadrant: { id: q.id, name: q.name, tag: q.tag },
    centrist: isCentrist(you),
    xText: sideLabel(you.x, 'Chill', 'Hardcore'),
    yText: sideLabel(you.y, 'Sandbox', 'Authored'),
    you,
    games: matches.slice(0, 4).map(({ game, match }) => ({ name: game.name, cover: game.cover, year: game.year ?? null, match, point: compassPoint(game.axes), genre: game.genres[0] ?? null })),
    archetype: archetypes[0],
    archetypes,
    axes: AXES.map((ax) => {
      const v = profile.scores[ax.id];
      const pole = v >= 50 ? 1 : 0;
      return { label: pole ? ax.right : ax.left, pct: Math.max(v, 100 - v), icon: POLE_ICONS[ax.id][pole], hue: AXIS_HUE[ax.id] };
    }),
    site: `${location.host}${location.pathname}`.replace(/\/(index\.html)?$/, ''),
    url: `${location.origin}${location.pathname}`,
  };
}

function enableCardButton(title: string, profile: PlayerProfile, matches: Match[]) {
  const btn = app.querySelector<HTMLButtonElement>('[data-act=card]');
  if (!btn) return;
  btn.disabled = false;
  btn.removeAttribute('title');
  btn.addEventListener('click', () => countEvent('share-card'));
  btn.addEventListener('click', () => openCardDialog(cardData(title, profile, matches), `I'm ${title} on Questline. What kind of player are you?`, location.href));
}

async function shareLink(url: string, text: string, status: HTMLElement) {
  status.textContent = '';
  countEvent('share-link');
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

// ---------- System clock in the top bar ----------

function tickClock() {
  const now = new Date();
  const d = document.getElementById('sys-date');
  const t = document.getElementById('sys-time');
  if (d) d.textContent = now.toLocaleDateString(undefined, { day: 'numeric', month: 'numeric' });
  if (t) t.textContent = now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}
tickClock();
setInterval(tickClock, 15_000);

// ---------- Light / dark switch ----------

const THEME_KEY = 'questline.theme';
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
const themeButton = document.getElementById('theme-toggle');

function applyTheme(theme: 'light' | 'dark') {
  document.documentElement.dataset.theme = theme;
  themeButton?.setAttribute('aria-pressed', String(theme === 'dark'));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#071a3d' : '#eaf3fb');
}
applyTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

themeButton?.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  try { localStorage.setItem(THEME_KEY, next); } catch { /* storage unavailable */ }
});

// Follow the device setting until the visitor picks a theme themselves.
darkQuery.addEventListener('change', (e) => {
  let saved: string | null = null;
  try { saved = localStorage.getItem(THEME_KEY); } catch { /* storage unavailable */ }
  if (!saved) applyTheme(e.matches ? 'dark' : 'light');
});

// ---------- Router ----------

const pageCtx: PageContext = {
  app,
  loadGames,
  setTitle,
  stillOn: (hash) => location.hash === hash,
};

/** The galaxy is its own download, so its code and star positions only load when someone opens it. */
function renderGalaxyPage(search: string) {
  const hash = location.hash;
  app.innerHTML = '<main class="page"><p class="page-loading">Loading the galaxy…</p></main>';
  import('./galaxy').then(
    (m) => { if (pageCtx.stillOn(hash)) m.renderGalaxy(pageCtx, search); },
    () => { if (pageCtx.stillOn(hash)) app.innerHTML = '<main class="page"><p class="page-loading">The galaxy could not be loaded. Check your connection and reload.</p></main>'; },
  );
}

/** Which top tab a hash belongs to (the quiz and results count as home). */
function tabOf(hash: string): string {
  if (hash.startsWith('#/types')) return 'types';
  if (hash.startsWith('#/genres')) return 'genres';
  if (hash.startsWith('#/galaxy')) return 'galaxy';
  if (hash.startsWith('#/games') || hash.startsWith('#/game/')) return 'games';
  return 'home';
}

function render() {
  const hash = location.hash || '#/';
  window.scrollTo(0, 0);
  setKeys(null);
  document.body.dataset.page = hash.startsWith('#/quiz') ? 'quiz' : hash.startsWith('#/r/') ? 'results' : hash.startsWith('#/vs/') ? 'invite' : tabOf(hash);
  document.querySelectorAll<HTMLAnchorElement>('.tabs a').forEach((a) => {
    if (a.dataset.tab === tabOf(hash)) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  const [path, search = ''] = hash.split('?');
  if (hash === '#/quiz') renderQuiz('short');
  else if (hash === '#/quiz/long') renderQuiz('long');
  else if (hash.startsWith('#/r/')) void renderResults(hash.slice(4));
  else if (hash.startsWith('#/vs/')) renderInvite(hash.slice(5));
  else if (path === '#/types') renderTypes(pageCtx);
  else if (path === '#/genres') renderGenres(pageCtx);
  else if (path.startsWith('#/genres/')) renderGenre(pageCtx, decodeURIComponent(path.slice(9)));
  else if (path === '#/games') renderBrowse(pageCtx, search);
  else if (path === '#/galaxy') renderGalaxyPage(search);
  else if (path.startsWith('#/game/')) renderGame(pageCtx, decodeURIComponent(path.slice(7)));
  else renderHome();
}
installCompassTips();
window.addEventListener('hashchange', render);
render();
startStats();
