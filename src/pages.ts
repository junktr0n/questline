import { familyOf, GENRE_FAMILIES, genreOptions } from './data/genres';
import { AXES } from './data/axes';
import { ARCHETYPES, rankArchetypes, type Archetype } from './data/archetypes';
import { POLE_ICONS, ALL_ROUNDER_ICON, titleIcon } from './data/titleIcons';
import { ALL_ROUNDER, POLE_PHRASES, TITLE_WORDS } from './data/titles';
import { compassPoint, findLandmarks, isCentrist, quadrantOf, QUADRANTS, type CompassPoint, type QuadrantId } from './compass';
import { favorites, matchGames, resultTitle, titleParts, type Match, type PlayerProfile } from './scoring';
import { lastResult } from './lastResult';
import {
  browse, decades, EMPTY_QUERY, genreFit, genreSlug, genreStats, libraryAverage, parseQuery, PLATFORM_FAMILIES,
  queryString, similarGames, SORTS, type BrowseQuery, type GenreStats,
} from './library';
import { tipAttrs } from './compassTips';
import { AXIS_HUE, archHue, archIcon, archMarker, axisRow, cmpPos, esc, gameLinkChip, IMG, LINK_ICONS } from './ui';
import platformsJson from './data/platforms.json';
import type { AxisId, AxisScores, Game, PlatformInfo } from './types';

/*
 * The insight pages behind the top navigation tabs:
 *   #/types            gamer types: compass, quadrants, archetypes, how titles are built
 *   #/genres           genre insights, and the player's genre fit when they have a saved result
 *   #/genres/<slug>    one genre
 *   #/games?…          searchable, filterable browser of the whole library
 *   #/game/<slug>      one game: art, 12-axis profile, compass spot, similar games, buy or wiki link
 */

export interface PageContext {
  app: HTMLElement;
  loadGames: () => Promise<Game[]>;
  setTitle: (text: string) => void;
  /** True while the page that started an async load is still the one on screen. */
  stillOn: (hash: string) => boolean;
}

const PLATFORMS = platformsJson as unknown as Record<string, PlatformInfo>;
const QUAD_IDS: QuadrantId[] = ['storybook', 'gauntlet', 'homestead', 'battleground'];
const fmt = (n: number) => n.toLocaleString('en-US');
const bigArt = (g: Game) => (g.art ? `${IMG}/t_screenshot_big/${g.art}.jpg` : null);
const findByName = (games: Game[], name: string) => {
  let best: Game | undefined;
  for (const g of games) if (g.name === name && (!best || g.ratingCount > best.ratingCount)) best = g;
  return best;
};

/** Cached per games array: every game's match % for the saved result, and the ranked list. */
let matchCache: { games: Game[]; code: string; matches: Match[]; byId: Map<number, number> } | null = null;
export function myMatches(games: Game[]): { matches: Match[]; byId: Map<number, number> } | null {
  const last = lastResult();
  if (!last) return null;
  if (!matchCache || matchCache.games !== games || matchCache.code !== last.code) {
    const matches = matchGames(last.profile, games);
    matchCache = { games, code: last.code, matches, byId: new Map(matches.map((m) => [m.game.id, m.match])) };
  }
  return matchCache;
}

// ---------- Shared bits ----------

function pageHead(eyebrow: string, title: string, lead: string): string {
  return `
      <header class="page-head">
        <p class="eyebrow"><span class="led" aria-hidden="true"></span>${esc(eyebrow)}</p>
        <h1>${title}</h1>
        <p class="lead">${esc(lead)}</p>
      </header>`;
}

/** Shown in place of personal insights before the visitor has a saved result. */
function quizPrompt(text: string): string {
  return `
      <aside class="you-card prompt">
        <div class="you-text">
          <span class="pill">Make it personal</span>
          <p>${esc(text)}</p>
        </div>
        <div class="you-actions">
          <a class="btn primary" href="#/quiz">Take the quick quiz</a>
          <a class="btn" href="#/quiz/long">Full quiz</a>
        </div>
      </aside>`;
}

/** A cover tile linking to the game's page. */
function gameTile(g: Game, badge?: string): string {
  return `
        <li class="gtile">
          <a href="#/game/${esc(g.slug)}" title="${esc(g.name)}">
            ${g.cover ? `<img src="${esc(g.cover)}" alt="" loading="lazy" width="264" height="352">` : '<span class="cover-missing" aria-hidden="true"></span>'}
            ${badge ? `<span class="gtile-badge">${esc(badge)}</span>` : ''}
            <span class="gtile-name">${esc(g.name)}</span>
            <span class="gtile-meta">${esc([g.year, g.genres[0]].filter(Boolean).join(' · '))}</span>
          </a>
        </li>`;
}

function quadrants(mine?: QuadrantId): string {
  return QUAD_IDS.map((id) => `
        <div class="cmp-q cmp-${id}${id === mine ? ' mine' : ''}"><span class="cmp-q-name">${esc(QUADRANTS[id].name)}</span></div>`).join('');
}

function compassPlane(label: string, inner: string, mine?: QuadrantId): string {
  return `
          <figure class="cmp">
            <div class="cmp-plane" role="group" aria-label="${esc(label)}">
              ${quadrants(mine)}
              <span class="cmp-axis cmp-top">Authored</span>
              <span class="cmp-axis cmp-bottom">Sandbox</span>
              <span class="cmp-axis cmp-left">Chill</span>
              <span class="cmp-axis cmp-right">Hardcore</span>
              ${inner}
            </div>
          </figure>`;
}

const youDot = (p: CompassPoint) => `<div class="cmp-you" style="${cmpPos(p)}"><span class="cmp-you-orb"></span><span class="cmp-you-label">You</span></div>`;

function titleChips(scores: AxisScores): string {
  const parts = titleParts(scores);
  const words = parts
    ? [parts.adjective, parts.noun].map((w) => ({ word: w.word, icon: POLE_ICONS[w.axis][w.pole], hue: AXIS_HUE[w.axis] }))
    : [{ word: 'All-Rounder', icon: ALL_ROUNDER_ICON, hue: 200 }];
  return `<ul class="title-emblems">${words.map((w) => `<li class="emblem" style="--h:${w.hue}"><span class="emblem-orb">${titleIcon(w.icon)}</span>${esc(w.word)}</li>`).join('')}</ul>`;
}

/** Top leans of an axis profile as short pills, e.g. "Punishing 98%". */
function leanPills(scores: AxisScores, n = 3): string {
  return AXES.map((a) => ({ a, lean: Math.abs(scores[a.id] - 50) }))
    .sort((x, y) => y.lean - x.lean)
    .slice(0, n)
    .map(({ a }) => {
      const v = scores[a.id];
      return `<span class="lean" style="--h:${AXIS_HUE[a.id]}">${esc(v >= 50 ? a.right : a.left)} <b>${Math.round(Math.max(v, 100 - v))}%</b></span>`;
    }).join('');
}

function loadingBlock(text: string): string {
  return `<p class="page-loading">${esc(text)}</p>`;
}

function failBlock(): string {
  return '<p class="page-loading">Could not load the game library. Check your connection and reload.</p>';
}

// ---------- Gamer types ----------

export function renderTypes(ctx: PageContext) {
  const { app } = ctx;
  ctx.setTitle('Gamer types');
  const last = lastResult();
  const you = last && compassPoint(last.profile.scores, last.profile.unanswered);
  const ranked = last ? rankArchetypes(last.profile.scores, last.profile.unanswered) : null;
  const closest = ranked?.[0].archetype;
  const matchOf = new Map(ranked?.map((r) => [r.archetype.id, r.match]) ?? []);
  const archetypes = ranked ? ranked.map((r) => r.archetype) : ARCHETYPES;
  const yourParts = last ? titleParts(last.profile.scores) : null;
  const isMine = (axis: AxisId, pole: number) =>
    !!yourParts && [yourParts.adjective, yourParts.noun].some((w) => w.axis === axis && w.pole === pole);

  const youCard = last && you && closest
    ? `
      <aside class="you-card">
        <div class="you-text">
          <span class="pill">Your last result</span>
          <h2>${esc(resultTitle(last.profile.scores))}</h2>
          ${titleChips(last.profile.scores)}
          <p>Closest archetype: <b>${esc(closest.name)}</b> (${Math.round(ranked![0].match)}%). Compass quadrant: <b>${isCentrist(you) ? `Centrist, leaning ${esc(quadrantOf(you).name)}` : esc(quadrantOf(you).name)}</b>.</p>
        </div>
        <div class="you-actions"><a class="btn primary" href="#/r/${esc(last.code)}">See my results</a></div>
      </aside>`
    : quizPrompt('Take the quiz and this page marks your spot on the compass, your closest archetypes and the two words of your title.');

  const titleCount = AXES.length * 2 * (AXES.length - 1) * 2;
  app.innerHTML = `
    <main class="page types">
      ${pageHead('Gamer types', 'What kind of <span class="chrome">player are you?</span>', 'Every Questline result places you on a gaming compass, next to a cast of gamer archetypes, and gives you a two-word player title. Here is how all of it works.')}
      ${youCard}

      <section aria-labelledby="t-compass">
        <h2 id="t-compass">The gaming compass</h2>
        <p class="section-lead">Like a political compass, but for play. Left to right is how much friction you want. Top to bottom is who runs the show: the designer or you.</p>
        <div class="cmp-wrap">
          ${compassPlane(you ? `Gaming compass with the 12 gamer archetypes and you in the ${quadrantOf(you).name} quadrant` : 'Gaming compass with the 12 gamer archetypes', `
              <ul class="cmp-archs">${ARCHETYPES.map((a) => archMarker(a, a.id === closest?.id)).join('')}</ul>
              ${you ? youDot(you) : ''}`, you ? quadrantOf(you).id : undefined)}
          <article class="side-card">
            <div class="side-body">
              <span class="pill">Two lines, 12 axes</span>
              <h3>How your spot is worked out</h3>
              <dl class="cmp-stats">
                <div><dt>Chill ↔ Hardcore</dt><dd>Friction</dd><span>Challenge and Mood count fully, Rivalry counts half.</span></div>
                <div><dt>Sandbox ↔ Authored</dt><dd>Control</dd><span>Story pulls you up. Freedom, Replay and Modding pull you down.</span></div>
              </dl>
              <p>Every game in the library has a spot too, worked out the same way from its own 12-axis profile.</p>
              <p class="fine cmp-hint">Hover or tap an archetype on the map to see why it sits there.</p>
              <ul class="quad-share" id="quad-share">${QUAD_IDS.map((id) => `<li class="cmp-${id}"><span>${esc(QUADRANTS[id].name)}</span><span class="qs-bar"><i style="width:0%"></i></span><b>…</b></li>`).join('')}</ul>
              <p class="fine">Share of the 5,000 games in each quadrant.</p>
            </div>
          </article>
        </div>
      </section>

      <section aria-labelledby="t-quads">
        <h2 id="t-quads">The four quadrants</h2>
        <p class="section-lead">Each corner is a different answer to "what do you want from a game?"</p>
        <ul class="quad-grid">
          ${QUAD_IDS.map((id) => `
          <li class="quad-card cmp-${id}${you && quadrantOf(you).id === id ? ' mine' : ''}">
            <div class="quad-top"><h3>${esc(QUADRANTS[id].name)}</h3><span class="pill sub">${esc(QUADRANTS[id].tag)}</span>${you && quadrantOf(you).id === id ? '<span class="pill solid">You</span>' : ''}</div>
            <p>${esc(QUADRANTS[id].blurb)}</p>
            <h4>Most-rated games here</h4>
            <ul class="mini-covers" data-quad="${id}"><li class="cover-slot"></li><li class="cover-slot"></li><li class="cover-slot"></li><li class="cover-slot"></li></ul>
          </li>`).join('')}
        </ul>
      </section>

      <section aria-labelledby="t-archs">
        <h2 id="t-archs">The ${ARCHETYPES.length} gamer archetypes</h2>
        <p class="section-lead">Made-up player types that sit around the compass. Your results show the one you are closest to${last ? ', and here they are sorted by how close you are' : ''}.</p>
        <ul class="arch-grid">
          ${archetypes.map((a) => archTile(a, matchOf.get(a.id), a.id === closest?.id)).join('')}
        </ul>
      </section>

      <section aria-labelledby="t-titles">
        <h2 id="t-titles">Player titles</h2>
        <p class="section-lead">Your title takes an adjective from the axis you lean on hardest and a noun from your second-strongest one. That makes ${fmt(titleCount)} possible titles, plus ${esc(ALL_ROUNDER)} for players who sit near the middle of everything.${yourParts ? ' Your two words are highlighted.' : ''}</p>
        <ul class="pole-grid">
          ${AXES.map((a) => `
          <li class="pole-row" style="--h:${AXIS_HUE[a.id]}">
            <span class="pole-axis">${esc(a.name)}</span>
            ${[0, 1].map((pole) => {
              const w = TITLE_WORDS[a.id][pole];
              const phrase = POLE_PHRASES[a.id][pole];
              return `
            <div class="pole${isMine(a.id, pole) ? ' mine' : ''}">
              <span class="emblem-orb">${titleIcon(POLE_ICONS[a.id][pole])}</span>
              <div><strong>${esc(w.adjective)} · ${esc(w.noun)}</strong><span>${esc(pole ? a.right : a.left)}: ${esc(phrase)}</span></div>
            </div>`;
            }).join('')}
          </li>`).join('')}
        </ul>
      </section>
      <footer class="credits">Game data and images from <a href="https://www.igdb.com/" target="_blank" rel="noopener">IGDB</a>.</footer>
    </main>`;

  const hash = location.hash;
  ctx.loadGames().then((games) => {
    if (!ctx.stillOn(hash)) return;
    const byQuad = new Map<QuadrantId, Game[]>(QUAD_IDS.map((id) => [id, []]));
    for (const g of games) byQuad.get(quadrantOf(compassPoint(g.axes)).id)!.push(g);
    app.querySelectorAll<HTMLLIElement>('#quad-share li').forEach((li, i) => {
      const pct = (byQuad.get(QUAD_IDS[i])!.length / games.length) * 100;
      li.querySelector('i')!.style.width = `${pct.toFixed(1)}%`;
      li.querySelector('b')!.textContent = `${Math.round(pct)}%`;
    });
    app.querySelectorAll<HTMLUListElement>('.mini-covers[data-quad]').forEach((ul) => {
      const list = byQuad.get(ul.dataset.quad as QuadrantId)!.filter((g) => g.cover).sort((a, b) => b.ratingCount - a.ratingCount).slice(0, 4);
      ul.innerHTML = list.map((g) => miniCover(g)).join('');
    });
    app.querySelectorAll<HTMLUListElement>('.mini-covers[data-arch]').forEach((ul) => {
      const a = ARCHETYPES.find((x) => x.id === ul.dataset.arch)!;
      ul.innerHTML = a.games.map((name) => { const g = findByName(games, name); return g ? miniCover(g) : ''; }).join('');
    });
  }, () => { /* covers just stay as placeholders */ });
}

function miniCover(g: Game): string {
  return `<li><a href="#/game/${esc(g.slug)}" title="${esc(g.name)}">${g.cover ? `<img src="${esc(g.cover)}" alt="${esc(g.name)}" loading="lazy" width="90" height="120">` : `<span class="cover-missing">${esc(g.name)}</span>`}</a></li>`;
}

function archTile(a: Archetype, match: number | undefined, closest: boolean): string {
  const q = quadrantOf(compassPoint(a.scores));
  const centre = isCentrist(compassPoint(a.scores));
  return `
          <li class="arch-tile${closest ? ' mine' : ''}" style="--h:${archHue(a)}">
            <div class="arch-head">
              <span class="arch-orb">${archIcon(a)}</span>
              <div class="arch-title">
                <span class="pill">${centre ? 'Centrist' : esc(q.name)}</span>
                <h3>${esc(a.name)}</h3>
              </div>
              ${match !== undefined ? `<span class="arch-pct">${Math.round(match)}%<small>${closest ? 'closest' : 'match'}</small></span>` : ''}
            </div>
            <p class="arch-blurb">${esc(a.blurb)}</p>
            <div class="leans">${leanPills(a.scores)}</div>
            <ul class="mini-covers" data-arch="${esc(a.id)}">${a.games.map((n) => `<li><span class="cover-missing">${esc(n)}</span></li>`).join('')}</ul>
          </li>`;
}

// ---------- Genres ----------

let statsCache: { games: Game[]; stats: GenreStats[] } | null = null;
function stats(games: Game[]): GenreStats[] {
  if (!statsCache || statsCache.games !== games) statsCache = { games, stats: genreStats(games) };
  return statsCache.stats;
}

const signatureText = (s: GenreStats, n = 2) => s.signature.slice(0, n).map(({ axis, gap }) => {
  const a = AXES.find((x) => x.id === axis)!;
  return `<span class="lean" style="--h:${AXIS_HUE[axis]}">${esc(gap >= 0 ? a.right : a.left)}</span>`;
}).join('');

/** Picks a different lead game for each genre tile, so one huge game doesn't show up on half of them. */
function leadArt(all: GenreStats[]): Map<string, string | null> {
  const used = new Set<number>();
  const out = new Map<string, string | null>();
  for (const s of [...all].sort((a, b) => a.count - b.count)) {
    const lead = s.games.find((g) => g.art && !used.has(g.id)) ?? s.games.find((g) => g.art);
    if (lead) used.add(lead.id);
    out.set(s.name, lead ? bigArt(lead) : null);
  }
  return out;
}

function genreTile(s: GenreStats, art: string | null, fit?: number): string {
  return `
          <li class="genre-tile">
            <a href="#/genres/${esc(s.slug)}">
              <span class="genre-art">${art ? `<img src="${esc(art)}" alt="" loading="lazy" width="889" height="500">` : ''}</span>
              <span class="genre-body">
                <strong>${esc(s.name)}</strong>
                <span class="genre-meta">${fmt(s.count)} games · ${(s.share * 100).toFixed(s.share < 0.01 ? 1 : 0)}%${fit !== undefined ? ` · <b>${Math.round(fit)}% fit</b>` : ''}</span>
                <span class="leans">${signatureText(s)}</span>
              </span>
            </a>
          </li>`;
}

export function renderGenres(ctx: PageContext) {
  const { app } = ctx;
  ctx.setTitle('Genres');
  app.innerHTML = `
    <main class="page genres">
      ${pageHead('Genres', 'Genres by <span class="chrome">the numbers.</span>', 'What 5,000 games say about each genre: how they play, where they sit on the compass, and which ones fit you best.')}
      <div id="genres-body">${loadingBlock('Sorting 5,000 games into genres…')}</div>
    </main>`;
  const hash = location.hash;
  ctx.loadGames().then((games) => {
    if (!ctx.stillOn(hash)) return;
    const all = stats(games);
    const mine = myMatches(games);
    const last = lastResult();
    const fits = mine ? genreFit(mine.matches) : null;
    const fitOf = new Map(fits?.map((f) => [f.genre, f.fit]) ?? []);
    const fav = mine ? favorites(mine.matches) : null;
    const favStats = fav?.genre ? all.find((s) => s.name === fav.genre) : undefined;
    const groups = fits
      ? [{ title: '', list: [...all].sort((a, b) => (fitOf.get(b.name) ?? 0) - (fitOf.get(a.name) ?? 0)) }]
      : GENRE_FAMILIES.map((f) => ({ title: f.name, list: all.filter((s) => f.genres.includes(s.name)) }));

    const yours = fits && last
      ? `
      <section class="your-genres" aria-labelledby="g-yours">
        <h2 id="g-yours">Your genres</h2>
        <p class="section-lead">From your last result, <b>${esc(resultTitle(last.profile.scores))}</b>. Fit is how well the 10 best games of each genre match you.</p>
        <div class="yg-grid">
          ${favStats ? favoriteGenreCard(favStats, fav!.genreGames) : ''}
          <article class="side-card">
            <div class="side-body">
              <span class="pill">Genre fit</span>
              <ol class="fit-list">
                ${fits.slice(0, 6).map((f, i) => fitRow(f, i + 1, fits)).join('')}
              </ol>
              <span class="pill sub">Least your thing</span>
              <ol class="fit-list">
                ${fits.slice(-3).map((f, i) => fitRow(f, fits.length - 2 + i, fits)).join('')}
              </ol>
              <p class="fine">Bars run from your lowest fit to your highest.</p>
            </div>
          </article>
        </div>
      </section>`
      : quizPrompt('Take the quiz to see your favorite genre and how well every genre fits you.');

    const arts = leadArt(all);
    // Genre averages crowd the middle, so the map zooms in until the farthest genre sits near the edge.
    const points = all.map((s) => compassPoint(s.axes));
    // Per side, scale so the 80th-percentile genre lands at 30; the few outliers get pinned near the edge.
    const reach = (vals: number[]) => { const v = vals.map(Math.abs).sort((a, b) => a - b); return Math.max(1, v[Math.floor(v.length * 0.8)]); };
    const zx = Math.max(1, Math.min(5, 30 / reach(points.map((p) => p.x))));
    const zy = Math.max(1, Math.min(5, 30 / reach(points.map((p) => p.y))));
    const zoom = Math.min(zx, zy);
    const zoomed = (p: CompassPoint) => ({ x: p.x * zx, y: p.y * zy });
    const placed = points.map(zoomed);
    const sides = placeLabels(placed, all.map((s) => s.name));
    const dots = all.map((s, i) => {
      const p = placed[i];
      const size = 7 + Math.sqrt(s.share) * 26;
      return `<li class="cmp-ref genre-dot lbl-${sides[i]}" style="${cmpPos(p)};--s:${size.toFixed(1)}px;--h:${familyOf(s.name)?.hue ?? 210}" title="${esc(s.name)}"><span class="cmp-dot"></span>${sides[i] === 'none' ? '' : `<span class="cmp-label">${esc(s.name)}</span>`}</li>`;
    }).join('');

    app.querySelector('#genres-body')!.innerHTML = `
      ${yours}
      <section aria-labelledby="g-map">
        <h2 id="g-map">The genre map</h2>
        <p class="section-lead">Each dot is the average of every game in a genre, placed on the gaming compass. Bigger dots are bigger genres, and colors are families (shooters are red, RPGs purple). Names that don't fit show when you hover a dot. Every genre holds all kinds of games, so their averages huddle near the middle: this map is zoomed in about ${Math.round(zoom)}× or more to pull them apart, so read it as which way each genre leans, not how far.</p>
        <div class="cmp-wrap">
          ${compassPlane('Gaming compass with the average spot of each genre', `<ul class="cmp-dots" aria-hidden="true">${dots}</ul>`)}
          <article class="side-card">
            <div class="side-body">
              <span class="pill">Library facts</span>
              <ul class="facts-list">${libraryFacts(games, all).map((f) => `<li>${f}</li>`).join('')}</ul>
            </div>
          </article>
        </div>
      </section>
      <section aria-labelledby="g-all">
        <h2 id="g-all">All ${all.length} genres</h2>
        <p class="section-lead">${fits ? 'Sorted by how well they fit you.' : 'Grouped by family, biggest first.'} The tags under each one are where it differs most from the library average. A game can be in more than one genre.</p>
        ${groups.map(({ title, list }) => `${title ? `<h3 class="genre-family">${esc(title)}</h3>` : ''}
        <ul class="genre-grid">${list.map((s) => genreTile(s, arts.get(s.name) ?? null, fitOf.get(s.name))).join('')}</ul>`).join('')}
      </section>
      <footer class="credits">Game data and images from <a href="https://www.igdb.com/" target="_blank" rel="noopener">IGDB</a>.</footer>`;
  }, () => { if (ctx.stillOn(hash)) app.querySelector('#genres-body')!.innerHTML = failBlock(); });
}

/** Bar width for a genre fit, stretched between the player's worst and best genre so small gaps show. */
const fitWidth = (fit: number, fits: { fit: number }[]) => {
  const hi = fits[0].fit;
  const lo = fits[fits.length - 1].fit;
  return hi === lo ? 100 : 12 + (88 * (fit - lo)) / (hi - lo);
};

const fitRow = (f: { genre: string; slug: string; fit: number }, rank: number, fits: { fit: number }[]) => `
                <li><a href="#/genres/${esc(f.slug)}"><span class="fit-rank">${rank}</span><span class="fit-name">${esc(f.genre)}</span><span class="fit-bar"><i style="width:${fitWidth(f.fit, fits).toFixed(1)}%"></i></span><b>${Math.round(f.fit)}%</b></a></li>`;

/** How much of a label may cover its neighbors (square plane units) before it is left out. */
const MAX_LABEL_COST = 4;

type LabelSide = 'right' | 'left' | 'up' | 'down' | 'none';

/**
 * Greedy label placement on the compass (plane units, 0-100 each way): biggest genres first, each label
 * takes the side (right, left, above, below) that overlaps the fewest labels and dots placed so far, or
 * is left out ('none') when it would cover something on every side.
 */
export function placeLabels(points: CompassPoint[], labels: string[]): LabelSide[] {
  const pos = points.map((p) => ({ x: Math.min(96, Math.max(4, 50 + p.x)), y: Math.min(96, Math.max(4, 50 - p.y)) }));
  type Box = { l: number; r: number; t: number; b: number };
  const boxes: Box[] = pos.map((p) => ({ l: p.x - 1.5, r: p.x + 1.5, t: p.y - 1.5, b: p.y + 1.5 }));
  const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
  const out: LabelSide[] = [];
  labels.forEach((label, i) => {
    const w = label.length * 1.7 + 1;
    const h = 3.6;
    const { x, y } = pos[i];
    const options: [LabelSide, Box][] = [
      ['right', { l: x + 2, r: x + 2 + w, t: y - h / 2, b: y + h / 2 }],
      ['left', { l: x - 2 - w, r: x - 2, t: y - h / 2, b: y + h / 2 }],
      ['up', { l: x - w / 2, r: x + w / 2, t: y - 2 - h, b: y - 2 }],
      ['down', { l: x - w / 2, r: x + w / 2, t: y + 2, b: y + 2 + h }],
    ];
    let best: [LabelSide, Box] = options[0];
    let bestCost = Infinity;
    for (const [side, box] of options) {
      const outside = Math.max(0, 2 - box.l) + Math.max(0, box.r - 98) + Math.max(0, 2 - box.t) + Math.max(0, box.b - 98);
      const cost = boxes.reduce((sum, b, j) => sum + (j === i ? 0 : overlap(box, b)), 0) + outside * 20 + (side === 'right' ? 0 : 0.5);
      if (cost < bestCost) { bestCost = cost; best = [side, box]; }
    }
    const fits = bestCost < MAX_LABEL_COST;
    out.push(fits ? best[0] : 'none');
    if (fits) boxes.push(best[1]);
  });
  return out;
}

function favoriteGenreCard(s: GenreStats, games: Match[]): string {
  const best = games[0]?.game;
  const art = best && bigArt(best);
  return `
          <article class="side-card series-card">
            ${art ? `<div class="series-art"><img src="${esc(art)}" alt="Scene from ${esc(best!.name)}" width="889" height="500"></div>` : ''}
            <div class="side-body">
              <div class="pills"><span class="pill">Favorite genre</span><span class="pill solid">${games.length} of your top 50</span></div>
              <h3>${esc(s.name)}</h3>
              <p>${esc(s.name)} shows up in your top matches far more than its usual share of the library (${(s.share * 100).toFixed(0)}%).${best ? ` Your best match in it is ${esc(best.name)}.` : ''}</p>
              <a class="btn" href="#/genres/${esc(s.slug)}">Explore ${esc(s.name)}</a>
            </div>
          </article>`;
}

function libraryFacts(games: Game[], all: GenreStats[]): string[] {
  const avg = libraryAverage(games);
  const extreme = (axis: AxisId, dir: 1 | -1) => [...all].sort((a, b) => dir * (b.axes[axis] - a.axes[axis]))[0];
  const hardest = extreme('challenge', 1);
  const coziest = extreme('mood', -1);
  const story = extreme('narrative', 1);
  const social = extreme('social', 1);
  const years = games.map((g) => g.year).filter((y): y is number => !!y);
  const decadeCounts = new Map<number, number>();
  for (const y of years) decadeCounts.set(Math.floor(y / 10) * 10, (decadeCounts.get(Math.floor(y / 10) * 10) ?? 0) + 1);
  const [peak, peakN] = [...decadeCounts].sort((a, b) => b[1] - a[1])[0];
  const link = (s: GenreStats) => `<a href="#/genres/${esc(s.slug)}">${esc(s.name)}</a>`;
  const multi = games.filter((g) => g.genres.length > 1).length;
  return [
    `Hardest genre on average: ${link(hardest)} (${Math.round(hardest.axes.challenge)}% Punishing vs ${Math.round(avg.challenge)}% overall).`,
    `Coziest: ${link(coziest)}. Most story-driven: ${link(story)}. Most social: ${link(social)}.`,
    `The ${peak}s are the busiest decade, with ${fmt(peakN)} games. The oldest goes back to ${Math.min(...years)}.`,
    `${Math.round((multi / games.length) * 100)}% of games are listed under more than one genre.`,
  ];
}

export function renderGenre(ctx: PageContext, slug: string) {
  const { app } = ctx;
  app.innerHTML = `<main class="page genre">${loadingBlock('Loading genre…')}</main>`;
  const hash = location.hash;
  ctx.loadGames().then((games) => {
    if (!ctx.stillOn(hash)) return;
    const s = stats(games).find((x) => x.slug === slug);
    if (!s) { location.hash = '#/genres'; return; }
    ctx.setTitle(s.name);
    const avg = libraryAverage(games);
    const mine = myMatches(games);
    const fit = mine ? genreFit(mine.matches).find((f) => f.genre === s.name) : undefined;
    const lead = s.games.find((g) => g.art) ?? s.games[0];
    const art = lead && bigArt(lead);
    const p = compassPoint(s.axes);
    const profile: PlayerProfile = { scores: s.axes, unanswered: [] };
    const standouts = s.signature.slice(0, 3).map(({ axis, gap }) => {
      const a = AXES.find((x) => x.id === axis)!;
      const word = gap >= 0 ? a.right : a.left;
      const size = Math.abs(gap) >= 12 ? 'Much more' : Math.abs(gap) >= 6 ? 'More' : 'A little more';
      return `<li style="--h:${AXIS_HUE[axis]}"><b>${size} ${esc(word)}</b> than the average game (${Math.round(gap >= 0 ? s.axes[axis] : 100 - s.axes[axis])}% vs ${Math.round(gap >= 0 ? avg[axis] : 100 - avg[axis])}%).</li>`;
    }).join('');
    app.querySelector('main')!.innerHTML = `
      <a class="back-link" href="#/genres">‹ All genres</a>
      <header class="detail-hero">
        ${art ? `<img class="detail-art" src="${esc(art)}" alt="" width="889" height="500">` : ''}
        <div class="detail-hero-body">
          <span class="pill">Genre</span>
          <h1>${esc(s.name)}</h1>
          <div class="pills">
            <span class="pill sub">${fmt(s.count)} games</span>
            <span class="pill sub">${(s.share * 100).toFixed(1)}% of the library</span>
            ${s.peakDecade ? `<span class="pill sub">Busiest decade: ${s.peakDecade}s</span>` : ''}
            <span class="pill sub">${esc(quadrantOf(p).name)} quadrant</span>
            ${fit ? `<span class="pill solid">${Math.round(fit.fit)}% fit for you</span>` : ''}
          </div>
        </div>
      </header>
      <div class="detail-grid">
        <section class="detail-main" aria-labelledby="gd-profile">
          <h2 id="gd-profile">How ${esc(s.name)} games play</h2>
          <p class="section-lead">The average of all ${fmt(s.count)} games on each of the 12 axes.</p>
          <ul class="axes grid one">${AXES.map((a) => axisRow(a.id, profile)).join('')}</ul>
        </section>
        <aside class="detail-side">
          <article class="side-card">
            <div class="side-body">
              <span class="pill">What stands out</span>
              <ul class="standouts">${standouts}</ul>
            </div>
          </article>
          ${s.series.length ? `
          <article class="side-card">
            <div class="side-body">
              <span class="pill">Biggest series</span>
              <ul class="chip-list">${s.series.map((x) => `<li><a class="chip" href="#/games${queryString({ ...EMPTY_QUERY, genre: s.name, series: x.name })}">${esc(x.name)} <b>${x.count}</b></a></li>`).join('')}</ul>
            </div>
          </article>` : ''}
          ${fit ? `
          <article class="side-card">
            <div class="side-body">
              <span class="pill">Your best ${esc(s.name)} matches</span>
              <ol class="mini-list">${fit.best.slice(0, 5).map((m) => `<li><a href="#/game/${esc(m.game.slug)}">${esc(m.game.name)}</a><b>${Math.round(m.match)}%</b></li>`).join('')}</ol>
            </div>
          </article>` : ''}
        </aside>
      </div>
      <section aria-labelledby="gd-games">
        <div class="section-row">
          <h2 id="gd-games">Most-rated ${esc(s.name)} games</h2>
          <a class="btn" href="#/games${queryString({ ...EMPTY_QUERY, genre: s.name })}">Browse all ${fmt(s.count)}</a>
        </div>
        <ul class="gtiles">${s.games.slice(0, 12).map((g) => gameTile(g, mine ? `${Math.round(mine.byId.get(g.id) ?? 0)}%` : undefined)).join('')}</ul>
      </section>
      <footer class="credits">Game data and images from <a href="https://www.igdb.com/" target="_blank" rel="noopener">IGDB</a>.</footer>`;
  }, () => { if (ctx.stillOn(hash)) app.querySelector('main')!.innerHTML = failBlock(); });
}

// ---------- Game browser ----------

const PAGE_SIZE = 48;
/** The last game-browser hash, so a game page's back link returns to the same filters. */
let previousBrowse: string | null = null;

export function renderBrowse(ctx: PageContext, search: string) {
  const { app } = ctx;
  ctx.setTitle('All games');
  const query: BrowseQuery = parseQuery(search);
  const hasResult = !!lastResult();
  if (query.sort === 'match' && !hasResult) query.sort = 'popular';
  app.innerHTML = `
    <main class="page browse">
      ${pageHead('Game library', 'Every game in <span class="chrome">Questline.</span>', 'Search and filter the 5,000 PC and console games the quiz matches you against. Open any game to see its 12-axis profile and where it sits on the compass.')}
      <form class="toolbar" id="browse-form" role="search">
        <label class="search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>
          <span class="sr-only">Search games</span>
          <input type="search" name="q" placeholder="Search by name, series or genre" autocomplete="off" value="${esc(query.q)}">
        </label>
        <div class="filters">
          <label><span>Genre</span><select name="genre"><option value="">All genres</option></select></label>
          <label><span>Platform</span><select name="platform"><option value="">All platforms</option>${PLATFORM_FAMILIES.map((f) => `<option value="${f.id}"${f.id === query.platform ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}</select></label>
          <label><span>Decade</span><select name="decade"><option value="">Any year</option></select></label>
          <label><span>Sort</span><select name="sort">${SORTS.filter((s) => s.id !== 'match' || hasResult).map((s) => `<option value="${s.id}"${s.id === query.sort ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
        </div>
        <div class="toolbar-foot">
          <p class="count" id="browse-count" aria-live="polite">Loading the library…</p>
          <div class="active-chips" id="active-chips"></div>
        </div>
      </form>
      <ul class="gtiles" id="browse-grid" aria-busy="true">${'<li class="gtile"><span class="cover-slot"></span></li>'.repeat(12)}</ul>
      <div class="more-row"><button class="btn" id="browse-more" hidden>Show more</button></div>
      ${hasResult ? '' : '<p class="fine center">Take the quiz to see your match % on every game and sort by best match.</p>'}
      <footer class="credits">Game data and images from <a href="https://www.igdb.com/" target="_blank" rel="noopener">IGDB</a>.</footer>
    </main>`;

  const form = app.querySelector<HTMLFormElement>('#browse-form')!;
  const grid = app.querySelector<HTMLUListElement>('#browse-grid')!;
  const more = app.querySelector<HTMLButtonElement>('#browse-more')!;
  const count = app.querySelector<HTMLElement>('#browse-count')!;
  const chips = app.querySelector<HTMLElement>('#active-chips')!;
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement;
  form.addEventListener('submit', (e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); });
  previousBrowse = location.hash;

  ctx.loadGames().then((games) => {
    if (!grid.isConnected) return;
    const all = stats(games);
    field('genre').insertAdjacentHTML('beforeend', genreOptions(new Set(all.map((s) => s.name)), query.genre));
    field('decade').insertAdjacentHTML('beforeend', decades(games).reverse()
      .map((d) => `<option value="${d}"${String(d) === query.decade ? ' selected' : ''}>${d}s</option>`).join(''));
    const mine = myMatches(games);
    const matchOf = mine ? (g: Game) => mine.byId.get(g.id) ?? 0 : undefined;

    let list: Game[] = [];
    let shown = 0;
    const showMore = () => {
      const next = list.slice(shown, shown + PAGE_SIZE);
      grid.insertAdjacentHTML('beforeend', next.map((g) => gameTile(g, matchOf ? `${Math.round(matchOf(g))}%` : undefined)).join(''));
      shown += next.length;
      more.hidden = shown >= list.length;
      more.textContent = `Show more (${fmt(list.length - shown)} left)`;
    };
    const update = (pushHash: boolean) => {
      list = browse(games, query, matchOf);
      shown = 0;
      grid.innerHTML = '';
      grid.removeAttribute('aria-busy');
      count.textContent = list.length === games.length
        ? `All ${fmt(list.length)} games`
        : list.length ? `${fmt(list.length)} of ${fmt(games.length)} games` : 'No games match. Try a shorter search or fewer filters.';
      const active: string[] = [];
      if (query.series) active.push(`<button type="button" class="chip" data-clear="series">Series: ${esc(query.series)} <span aria-hidden="true">×</span></button>`);
      if (query.q || query.genre || query.platform || query.decade || query.series) active.push('<button type="button" class="chip ghost" data-clear="all">Clear all</button>');
      chips.innerHTML = active.join('');
      showMore();
      if (pushHash) {
        previousBrowse = `#/games${queryString(query)}`;
        history.replaceState(null, '', previousBrowse);
      }
    };
    update(false);

    let timer = 0;
    field('q').addEventListener('input', () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => { query.q = field('q').value; update(true); }, 140);
    });
    for (const name of ['genre', 'platform', 'decade', 'sort'] as const) {
      field(name).addEventListener('change', () => {
        (query as unknown as Record<string, string>)[name] = field(name).value;
        update(true);
      });
    }
    chips.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-clear]');
      if (!btn) return;
      if (btn.dataset.clear === 'series') query.series = '';
      else {
        Object.assign(query, { ...EMPTY_QUERY, sort: query.sort });
        for (const name of ['q', 'genre', 'platform', 'decade'] as const) field(name).value = '';
      }
      update(true);
    });
    more.addEventListener('click', showMore);
    // Load the next page on its own when the visitor scrolls near the bottom.
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        if (!more.isConnected) { io.disconnect(); return; }
        if (entries.some((e) => e.isIntersecting) && !more.hidden) showMore();
      }, { rootMargin: '600px 0px' });
      io.observe(more);
    }
  }, () => { if (grid.isConnected) { grid.innerHTML = ''; count.innerHTML = failBlock(); } });
}

// ---------- One game ----------

export function renderGame(ctx: PageContext, slug: string) {
  const { app } = ctx;
  app.innerHTML = `<main class="page game-page">${loadingBlock('Loading game…')}</main>`;
  const hash = location.hash;
  ctx.loadGames().then((games) => {
    if (!ctx.stillOn(hash)) return;
    const g = games.find((x) => x.slug === slug);
    if (!g) {
      app.querySelector('main')!.innerHTML = `<a class="back-link" href="#/games">‹ All games</a><p class="page-loading">We couldn't find that game in the library.</p>`;
      return;
    }
    ctx.setTitle(g.name);
    const last = lastResult();
    const mine = myMatches(games);
    const match = mine?.byId.get(g.id);
    const rank = mine ? mine.matches.findIndex((m) => m.game.id === g.id) + 1 : 0;
    const p = compassPoint(g.axes);
    const q = quadrantOf(p);
    const you = last && compassPoint(last.profile.scores, last.profile.unanswered);
    const arch = rankArchetypes(g.axes)[0];
    const art = bigArt(g);
    const profile: PlayerProfile = { scores: g.axes, unanswered: [] };
    const lowData = AXES.filter((a) => g.confidence[a.id] < 0.5);
    const rows = AXES.map((a) => {
      const row = axisRow(a.id, profile);
      return g.confidence[a.id] < 0.5 ? row.replace('class="axis ', 'class="axis low ') : row;
    }).join('');
    const launch = new Set(g.launch ?? []);
    const plat = (id: number) => PLATFORMS[String(id)]?.name ?? null;
    const launchNames = [...launch].map(plat).filter(Boolean) as string[];
    const laterNames = (g.platforms ?? []).filter((id) => !launch.has(id)).map(plat).filter(Boolean) as string[];
    const similar = similarGames(g, games, 12);
    const series = g.series ? games.filter((x) => x.series === g.series && x.id !== g.id).sort((a, b) => (a.year ?? 0) - (b.year ?? 0)) : [];
    const badge = (x: Game) => (mine ? `${Math.round(mine.byId.get(x.id) ?? 0)}%` : undefined);

    app.querySelector('main')!.innerHTML = `
      <a class="back-link" href="#/games" id="back-link">‹ All games</a>
      <header class="detail-hero game-hero">
        ${art ? `<img class="detail-art" src="${esc(art)}" alt="" width="889" height="500">` : ''}
        <div class="detail-hero-body">
          ${g.cover ? `<img class="hero-cover" src="${esc(g.cover)}" alt="${esc(g.name)} cover" width="264" height="352">` : ''}
          <div class="hero-text">
            <h1>${esc(g.name)}</h1>
            <div class="pills">
              ${g.year ? `<a class="pill sub" href="#/games${queryString({ ...EMPTY_QUERY, decade: String(Math.floor(g.year / 10) * 10) })}">${g.year}</a>` : ''}
              ${g.genres.map((x) => `<a class="pill" href="#/genres/${esc(genreSlug(x))}">${esc(x)}</a>`).join('')}
              ${g.series ? `<a class="pill sub" href="#/games${queryString({ ...EMPTY_QUERY, series: g.series })}">Series: ${esc(g.series)}</a>` : ''}
            </div>
            <div class="hero-links">
              ${gameLinkChip(g)}
              <a class="game-link info" href="#/galaxy?game=${encodeURIComponent(g.slug)}"><svg viewBox="0 0 24 24" aria-hidden="true">${LINK_ICONS.star}</svg>See it in the galaxy</a>
            </div>
          </div>
          ${match !== undefined ? `
          <div class="ring" style="--p:${Math.round(match)}" aria-label="${Math.round(match)}% match for you">
            <strong>${Math.round(match)}%</strong><span>match for you</span>
          </div>` : ''}
        </div>
      </header>
      <div class="detail-grid">
        <section class="detail-main" aria-labelledby="gm-profile">
          <h2 id="gm-profile">Its player profile</h2>
          <p class="section-lead">If ${esc(g.name)} took the quiz, it would be <b>${esc(resultTitle(g.axes))}</b>.</p>
          ${titleChips(g.axes)}
          <ul class="axes grid one">${rows}</ul>
          ${lowData.length ? `<p class="fine">Faded bars (${lowData.map((a) => esc(a.name)).join(', ')}) have little tag data behind them, so treat them as a best guess.</p>` : ''}
        </section>
        <aside class="detail-side">
          ${match !== undefined && last ? `
          <article class="side-card">
            <div class="side-body">
              <span class="pill">You and this game</span>
              <p>It is your <b>#${fmt(rank)}</b> match out of ${fmt(games.length)}, at ${Math.round(match)}%. <a href="#/r/${esc(last.code)}">See your top 20</a>.</p>
            </div>
          </article>` : quizPrompt('Take the quiz to see how well this game matches you.')}
          <article class="side-card">
            <div class="side-body">
              <div class="pills"><span class="pill">On the compass</span><span class="pill sub">${esc(q.name)}</span></div>
              ${compassPlane(`${g.name} sits in the ${q.name} quadrant`, `
                <ul class="cmp-dots"><li class="cmp-match" style="${cmpPos(p)}"${tipAttrs(g.name, g.axes, 'This game')}><span class="cmp-dot">●</span></li></ul>
                ${you ? youDot(you) : ''}`, q.id)}
              <p>${esc(q.blurb.replace(/^You (like|want)/, 'For players who $1'))}</p>
              <p>Closest gamer archetype: <a href="#/types"><b>${esc(arch.archetype.name)}</b></a>.</p>
            </div>
          </article>
          ${launchNames.length || laterNames.length ? `
          <article class="side-card">
            <div class="side-body">
              <span class="pill">Platforms</span>
              ${launchNames.length ? `<p><b>Launched on</b> ${esc(launchNames.join(', '))}</p>` : ''}
              ${laterNames.length ? `<p><b>${launchNames.length ? 'Later on' : 'On'}</b> ${esc(laterNames.join(', '))}</p>` : ''}
            </div>
          </article>` : ''}
        </aside>
      </div>
      <section aria-labelledby="gm-similar">
        <h2 id="gm-similar">Games like ${esc(g.name)}</h2>
        <p class="section-lead">The closest 12-axis profiles in the library, from other series.</p>
        <ul class="gtiles">${similar.map(({ game: x }) => gameTile(x, badge(x))).join('')}</ul>
      </section>
      ${series.length ? `
      <section aria-labelledby="gm-series">
        <div class="section-row">
          <h2 id="gm-series">More ${esc(g.series!)}</h2>
          ${series.length > 12 ? `<a class="btn" href="#/games${queryString({ ...EMPTY_QUERY, series: g.series! })}">All ${series.length + 1}</a>` : ''}
        </div>
        <ul class="gtiles">${series.slice(0, 12).map((x) => gameTile(x, badge(x))).join('')}</ul>
      </section>` : ''}
      <footer class="credits">Game data and images from <a href="https://www.igdb.com/" target="_blank" rel="noopener">IGDB</a>.</footer>`;
    // Back goes to the exact search the visitor came from, when there is one.
    const back = app.querySelector<HTMLAnchorElement>('#back-link')!;
    if (previousBrowse) back.href = previousBrowse;
  }, () => { if (ctx.stillOn(hash)) app.querySelector('main')!.innerHTML = failBlock(); });
}
