import './galaxy.css';
import {
  GALAXY_GENRES, MY_MATCHES, NO_FILTER, clampCamera, flight, frame, groundPoint, isFiltering, lit, mainGenre,
  pan, playerSpot, project, seriesTrail, unpack, viewProjection, zoomAt, type Camera, type GalaxyData, type GalaxyFilter, type Vec3,
} from './galaxyMath';
import { decades, matchesQuery, normalize, similarGames } from './library';
import { myMatches, type PageContext } from './pages';
import { esc, gameLinkChip, IMG } from './ui';
import type { Game } from './types';

/*
 * The game galaxy (#/galaxy): every game is a star, placed by scripts/build-galaxy.ts so that games
 * that play alike sit together. Stars are drawn with WebGL; covers, labels, trails and panels are
 * ordinary HTML and SVG on top, moved to match each frame.
 * Deep links: #/galaxy?game=<slug> and #/galaxy?series=<name>.
 */

const VERTEX = `
attribute vec3 pos; attribute vec3 color; attribute float size; attribute float glow;
uniform mat4 view; uniform float scale; uniform float cap;
varying vec3 vColor; varying float vGlow;
void main() {
  vColor = color; vGlow = glow;
  gl_Position = view * vec4(pos, 1.0);
  gl_PointSize = min(cap, size * scale * (0.55 + 0.45 * glow) / max(gl_Position.w, 0.1));
}`;
// kind 0: a star with a bright core. kind 1: the soft haze around it.
const FRAGMENT = `
precision mediump float;
varying vec3 vColor; varying float vGlow;
uniform float kind; uniform float dark;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float a = kind > 0.5 ? pow(1.0 - d, 2.0) * 0.028 : mix(1.0 - smoothstep(0.55, 1.0, d), pow(1.0 - d, 1.4), dark);
  a *= mix(kind > 0.5 ? 0.0 : 0.1, 1.0, vGlow);
  vec3 c = mix(vColor, vec3(1.0), kind > 0.5 ? 0.0 : smoothstep(0.4, 0.0, d) * mix(0.35, 0.65, dark));
  gl_FragColor = vec4(c * a, a);
}`;

function hsl(h: number, s: number, l: number): Vec3 {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}

interface Painter { paint: (view: Float32Array, glow: Float32Array | null, dpr: number, h: number) => void }

/** Sets up the WebGL side; null when the browser has no WebGL. */
function createPainter(canvas: HTMLCanvasElement, positions: Vec3[], hues: number[], sizes: Float32Array, isDark: () => boolean): Painter | null {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const buffer = (name: string, width: number, data: Float32Array, usage: number) => {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, width, gl.FLOAT, false, 0, 0);
    return buf;
  };
  buffer('pos', 3, new Float32Array(positions.flat()), gl.STATIC_DRAW);
  buffer('size', 1, sizes, gl.STATIC_DRAW);
  const colors = (dark: boolean) => new Float32Array(hues.flatMap((h) => hsl(h, 0.85, dark ? 0.62 : 0.42)));
  let colorsDark = isDark();
  const colorBuffer = buffer('color', 3, colors(colorsDark), gl.STATIC_DRAW);
  const glowBuffer = buffer('glow', 1, new Float32Array(positions.length).fill(1), gl.DYNAMIC_DRAW);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const [uView, uScale, uCap, uKind, uDark] = ['view', 'scale', 'cap', 'kind', 'dark'].map(uniform);
  gl.enable(gl.BLEND);
  return {
    paint(view, glow, dpr, h) {
      const dark = isDark();
      if (dark !== colorsDark) {
        colorsDark = dark;
        gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, colors(dark), gl.STATIC_DRAW);
      }
      if (glow) {
        gl.bindBuffer(gl.ARRAY_BUFFER, glowBuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, glow);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendFunc(gl.ONE, dark ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
      gl.uniformMatrix4fv(uView, false, view);
      gl.uniform1f(uDark, dark ? 1 : 0);
      const scale = dpr * (h / 900) * 22;
      const draw = (kind: number, size: number, cap: number) => {
        gl.uniform1f(uKind, kind);
        gl.uniform1f(uScale, scale * size);
        gl.uniform1f(uCap, cap * dpr);
        gl.drawArrays(gl.POINTS, 0, positions.length);
      };
      if (dark) draw(1, 8, 110);
      draw(0, dark ? 0.95 : 0.7, 46);
    },
  };
}

const OVERVIEW: Camera = { target: [0, 0, 0.4], yaw: -0.3, pitch: 0.62, dist: 24 };
const FLY_MS = 1100;

const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = () => window.innerWidth <= 700;

let dataPromise: Promise<GalaxyData> | null = null;
function loadGalaxy(): Promise<GalaxyData> {
  dataPromise ??= fetch(`${import.meta.env.BASE_URL}galaxy.json`).then((r) => {
    if (!r.ok) throw new Error(`galaxy.json ${r.status}`);
    return r.json() as Promise<GalaxyData>;
  });
  dataPromise.catch(() => { dataPromise = null; });
  return dataPromise;
}

export function renderGalaxy(ctx: PageContext, search: string) {
  const { app } = ctx;
  ctx.setTitle('Game galaxy');
  app.innerHTML = `
    <main class="galaxy">
      <div class="gx-stage" tabindex="0" role="group" aria-label="Star map of the game library. Use the search box to fly to a game. Arrow keys move, plus and minus zoom.">
        <canvas aria-hidden="true"></canvas>
        <svg class="gx-lines" aria-hidden="true"></svg>
        <div class="gx-covers" aria-hidden="true"></div>
        <div class="gx-labels"></div>
        <div class="gx-ring" hidden></div>
        <div class="gx-tip" hidden></div>
      </div>
      <section class="gx-panel gx-find" aria-label="Find and filter">
        <div class="gx-head">
          <h1>Game <span class="chrome">galaxy</span></h1>
          <p>Every star is a game. The closer two stars are, the more alike they play.</p>
        </div>
        <div class="gx-search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>
          <input id="gx-q" type="search" placeholder="Fly to a game or series" autocomplete="off" role="combobox" aria-label="Fly to a game or series" aria-expanded="false" aria-controls="gx-options" aria-autocomplete="list">
          <button type="button" class="gx-more" aria-expanded="false" aria-controls="gx-filters">Filters</button>
        </div>
        <ul id="gx-options" role="listbox" aria-label="Suggestions" hidden></ul>
        <div class="gx-filters" id="gx-filters">
          <div class="gx-chips"></div>
          <div class="gx-selects">
            <label><span class="sr-only">Genre</span><select name="genre"><option value="">All genres</option></select></label>
            <label><span class="sr-only">Decade</span><select name="decade"><option value="">Any year</option></select></label>
          </div>
        </div>
        <p class="gx-count" aria-live="polite">Loading the stars…</p>
      </section>
      <section class="gx-panel gx-game" aria-live="polite" aria-label="Selected game" hidden></section>
      <div class="gx-zoom" role="group" aria-label="Map controls">
        <button type="button" data-zoom="in" aria-label="Zoom in">+</button>
        <button type="button" data-zoom="out" aria-label="Zoom out">−</button>
        <button type="button" data-zoom="all" aria-label="Show the whole galaxy"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>
      </div>
      <p class="gx-hint">Drag to turn · right-drag to move · scroll to zoom · click a star</p>
    </main>`;
  const root = app.querySelector<HTMLElement>('.galaxy')!;
  Promise.all([ctx.loadGames(), loadGalaxy()]).then(
    ([games, data]) => { if (root.isConnected) mount(root, games, data, search); },
    () => { if (root.isConnected) fail(root, 'The galaxy could not be loaded. Check your connection and reload.'); },
  );
}

function fail(root: HTMLElement, text: string) {
  root.classList.add('failed');
  root.querySelector('.gx-count')!.innerHTML = `${esc(text)} <a href="#/games">Browse the game list instead</a>.`;
}

function mount(root: HTMLElement, library: Game[], data: GalaxyData, search: string) {
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  // A game added since the last build-galaxy run has no star yet; leave it out rather than fail.
  const games = library.filter((g) => data.stars[g.id]);
  const positions = games.map((g) => unpack(data.stars[g.id]));
  const indexOf = new Map(games.map((g, i) => [g.id, i]));
  const genres = games.map(mainGenre);
  const byRating = games.map((_, i) => i).sort((a, b) => games[b].ratingCount - games[a].ratingCount);

  const stage = $<HTMLElement>('.gx-stage');
  const canvas = $<HTMLCanvasElement>('canvas');
  const lines = $<SVGSVGElement>('.gx-lines');
  const coverLayer = $<HTMLElement>('.gx-covers');
  const labelLayer = $<HTMLElement>('.gx-labels');
  const ring = $<HTMLElement>('.gx-ring');
  const tip = $<HTMLElement>('.gx-tip');
  const findPanel = $<HTMLElement>('.gx-find');
  const gamePanel = $<HTMLElement>('.gx-game');
  const count = $<HTMLElement>('.gx-count');
  const input = $<HTMLInputElement>('#gx-q');
  const options = $<HTMLUListElement>('#gx-options');

  const isDark = () => document.documentElement.dataset.theme === 'dark';
  const sizes = new Float32Array(games.map((g) => 5 + Math.log(Math.max(g.ratingCount, 20) / 20) * 3.1));
  const makePainter = () => createPainter(canvas, positions, genres.map((g) => g.hue), sizes, isDark);
  let painter = makePainter();
  if (!painter) { fail(root, 'Your browser can’t draw the galaxy because WebGL is turned off.'); return; }

  // ---------- The player ----------

  const mine = myMatches(library);
  const topStars = (mine?.matches ?? []).slice(0, 10).map((m) => indexOf.get(m.game.id)).filter((i): i is number => i !== undefined);
  const you = playerSpot(topStars.map((i) => positions[i]));

  // ---------- State ----------

  let camera: Camera = OVERVIEW;
  let shift: [number, number] = [0, 0];
  let shiftGoal: [number, number] = [0, 0];
  let trip: { from: Camera; to: Camera; start: number } | null = null;
  let filter: GalaxyFilter = { ...NO_FILTER };
  let on = lit(games, filter, null);
  let selected = -1;
  let trail: number[] = [];
  const glow = new Float32Array(games.length).fill(1);
  let glowMoving = false;
  let W = 1;
  let H = 1;
  let dpr = 1;
  const sx = new Float32Array(games.length);
  const sy = new Float32Array(games.length);
  const sd = new Float32Array(games.length); // depth; 0 when behind the camera
  let blocked: DOMRect[] = [];

  // ---------- Overlay elements ----------

  interface Label { el: HTMLElement; pos: Vec3; w: number }
  const labelCounts = new Map<string, number>();
  for (const g of genres) labelCounts.set(g.name, (labelCounts.get(g.name) ?? 0) + 1);
  const labels: Label[] = GALAXY_GENRES
    .filter((g) => data.labels[g.name] && (labelCounts.get(g.name) ?? 0) >= 40)
    .sort((a, b) => labelCounts.get(b.name)! - labelCounts.get(a.name)!)
    .map((g) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'gx-label';
      el.dataset.genre = g.name;
      el.style.setProperty('--h', String(g.hue));
      el.textContent = g.short;
      el.setAttribute('aria-label', `Light up ${g.short} games`);
      labelLayer.append(el);
      return { el, pos: unpack(data.labels[g.name]), w: g.short.length * 11 + 16 };
    });
  let youTag: HTMLElement | null = null;
  if (you) {
    youTag = document.createElement('span');
    youTag.className = 'gx-you';
    youTag.textContent = 'You';
    labelLayer.append(youTag);
  }

  const covers = new Map<number, { el: HTMLImageElement; w: number }>();
  const coverWidth = (i: number) => Math.min(small() ? 58 : 84, Math.max(small() ? 24 : 28, (i === selected ? 520 : 400) / sd[i]));

  /** Chooses which covers to show: the selected game and its trail, then the player's matches, then the best known. */
  function chooseCovers() {
    const boxes: [number, number, number, number][] = [];
    const clear = (x: number, y: number, w: number, h: number) => {
      if (x < w / 2 || y < h / 2 || x > W - w / 2 || y > H - h / 2) return false;
      if (blocked.some((r) => x + w / 2 > r.left && x - w / 2 < r.right && y + h / 2 > r.top && y - h / 2 < r.bottom)) return false;
      return boxes.every((b) => Math.abs(b[0] - x) >= (b[2] + w) / 2 || Math.abs(b[1] - y) >= (b[3] + h) / 2);
    };
    const m = matrix();
    if (you && youTag) {
      const p = project(m, you, W, H);
      if (p) boxes.push([p.x, p.y, 74, 36]);
    }
    for (const l of labels) {
      const p = project(m, l.pos, W, H);
      const ok = !!p && camera.dist > 6 && !filter.series && clear(p.x, p.y, l.w, 26);
      l.el.classList.toggle('off', !ok);
      l.el.tabIndex = ok ? 0 : -1;
      if (ok) boxes.push([p!.x, p!.y, l.w, 26]);
    }
    const max = Math.min(46, Math.round((W * H) / (small() ? 17000 : 26000)));
    const next = new Set<number>();
    const consider = (i: number, must = false) => {
      if (next.has(i) || (!must && next.size >= max) || !sd[i] || !games[i].cover || (!must && !on[i])) return;
      const w = coverWidth(i);
      if (!clear(sx[i], sy[i], w + 6, w * 1.34 + 6)) return;
      boxes.push([sx[i], sy[i], w + 6, w * 1.34 + 6]);
      next.add(i);
    };
    if (selected >= 0) consider(selected, true);
    trail.forEach((i) => consider(i));
    topStars.forEach((i) => consider(i));
    for (const i of covers.keys()) consider(i); // keep what is already up, so covers don't flicker
    for (const i of byRating) { if (next.size >= max) break; consider(i); }
    for (const [i, c] of covers) if (!next.has(i)) {
      covers.delete(i);
      c.el.classList.remove('in');
      setTimeout(() => c.el.remove(), 260);
    }
    for (const i of next) if (!covers.has(i)) {
      const el = new Image();
      el.alt = '';
      el.draggable = false;
      el.onload = () => el.classList.add('in');
      el.onerror = () => el.remove();
      el.src = games[i].cover!.replace('/t_cover_big/', '/t_cover_small_2x/');
      coverLayer.append(el);
      covers.set(i, { el, w: 0 });
    }
    for (const [i, c] of covers) c.el.classList.toggle('mine', topStars.includes(i));
  }

  // ---------- Drawing ----------

  const matrix = () => viewProjection(camera, W / H, shift);
  const path = (points: Vec3[], m: Float32Array, cls: string) => {
    let d = '';
    for (let i = 1; i < points.length; i++) {
      const a = project(m, points[i - 1], W, H);
      const b = project(m, points[i], W, H);
      if (a && b) d += `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
    }
    return d ? `<path class="${cls}" d="${d}"/>` : '';
  };

  function draw() {
    const m = matrix();
    for (let i = 0; i < positions.length; i++) {
      const p = positions[i];
      const depth = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
      if (depth <= 0.1) { sd[i] = 0; continue; }
      sd[i] = depth;
      sx[i] = (((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / depth + 1) / 2) * W;
      sy[i] = ((1 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / depth) / 2) * H;
    }
    painter!.paint(m, glow, dpr, H);
    const place = (el: HTMLElement, p: { x: number; y: number } | null) => {
      el.style.visibility = p ? 'visible' : 'hidden';
      if (p) el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%)`;
    };
    for (const l of labels) place(l.el, project(m, l.pos, W, H));
    if (youTag && you) place(youTag, project(m, you, W, H));
    for (const [i, c] of covers) {
      c.w = coverWidth(i);
      c.el.style.width = `${c.w.toFixed(1)}px`;
      c.el.style.zIndex = String(Math.round(1000 - sd[i] * 10));
      place(c.el, sd[i] ? { x: sx[i], y: sy[i] } : null);
    }
    ring.hidden = selected < 0 || !sd[selected];
    if (!ring.hidden) {
      const w = covers.has(selected) ? coverWidth(selected) + 8 : 26;
      ring.style.width = `${w}px`;
      ring.style.height = `${covers.has(selected) ? w * 1.34 - 2 : w}px`;
      ring.classList.toggle('round', !covers.has(selected));
      place(ring, { x: sx[selected], y: sy[selected] });
    }
    lines.innerHTML = (you ? topStars.slice(0, 5).map((i) => path([you, positions[i]], m, 'to-you')).join('') : '')
      + (trail.length > 1 ? path(trail.map((i) => positions[i]), m, 'trail') : '');
  }

  // ---------- The loop: runs only while something moves ----------

  let frameId = 0;
  let last = 0;
  let coversAt = 0;
  let dirty = true;
  let slowFrames = 0;
  let maxDpr = 2;
  let drifting = false;
  let driftEnds = 0;
  let alive = true;
  const wake = () => { dirty = true; if (!frameId && alive) { last = 0; frameId = requestAnimationFrame(tick); } };

  function tick(now: number) {
    frameId = 0;
    if (!root.isConnected) { dispose(); return; }
    const dt = last ? Math.min(50, now - last) : 16;
    // On slow graphics, trade sharpness for smooth movement.
    if (last && dpr > 1) {
      slowFrames = now - last > 45 ? slowFrames + 1 : 0;
      if (slowFrames > 8) { maxDpr = 1; resize(); }
    }
    last = now;
    let moving = false;
    if (trip) {
      const t = Math.min(1, (now - trip.start) / FLY_MS);
      camera = flight(trip.from, trip.to, Math.max(0, t));
      if (t >= 1) trip = null;
      moving = true;
    } else if (drifting) {
      camera = { ...camera, yaw: camera.yaw + dt * 0.000035 };
      if (now > driftEnds) drifting = false; // don't keep the GPU busy on a page nobody is touching
      moving = true;
    }
    const ease = 1 - Math.exp(-dt / 140);
    for (const k of [0, 1] as const) {
      const gap = shiftGoal[k] - shift[k];
      if (Math.abs(gap) > 0.0005) { shift = k ? [shift[0], shift[1] + gap * ease] : [shift[0] + gap * ease, shift[1]]; moving = true; }
    }
    if (glowMoving) {
      glowMoving = false;
      for (let i = 0; i < glow.length; i++) {
        const goal = on[i] ? 1 : 0;
        const gap = goal - glow[i];
        if (Math.abs(gap) > 0.01) { glow[i] += gap * ease; glowMoving = true; } else glow[i] = goal;
      }
      moving = true;
    }
    if (dirty || moving) {
      draw();
      if (now - coversAt > 160 || !moving) {
        coversAt = now;
        chooseCovers();
        draw();
      }
    }
    dirty = false;
    if (moving && !document.hidden) frameId = requestAnimationFrame(tick);
  }

  function flyTo(to: Camera, from = camera) {
    drifting = false;
    camera = from;
    if (prefersStill()) camera = clampCamera(to);
    else trip = { from, to: clampCamera(to), start: performance.now() };
    wake();
  }
  /** Any hands-on camera change stops flights and the idle drift. */
  function steer(next: Camera) {
    trip = null;
    drifting = false;
    camera = clampCamera(next);
    wake();
  }

  // ---------- Choosing a game or series ----------

  const setUrl = (part: string) => history.replaceState(null, '', `#/galaxy${part}`);

  function updateShift() {
    // Keep the flown-to star in the open part of the screen: above the sheet on phones, left of the card on desktop.
    const open = !gamePanel.hidden;
    const top = findPanel.getBoundingClientRect().bottom;
    if (small()) {
      const bottom = open ? gamePanel.getBoundingClientRect().top : H;
      shiftGoal = [0, 0.5 - (Math.min(top, H * 0.4) + bottom) / 2 / H];
    } else shiftGoal = open ? [-0.06, 0] : [0, 0];
    if (prefersStill()) shift = shiftGoal;
  }
  function measure() {
    updateShift();
    const bar = document.querySelector('.topbar')!.getBoundingClientRect();
    blocked = [new DOMRect(0, 0, W, bar.bottom), ...[findPanel, gamePanel, $<HTMLElement>('.gx-zoom')].filter((el) => !el.hidden).map((el) => el.getBoundingClientRect())];
    wake();
  }

  function select(i: number, fly = true) {
    selected = i;
    const g = games[i];
    const series = g.series ? seriesTrail(games, g.series) : [];
    trail = filter.series && filter.series !== g.series ? [] : series.length > 1 ? series.map((s) => indexOf.get(s.id)!) : [];
    if (filter.series && filter.series !== g.series) { filter.series = ''; applyFilter(); }
    const match = mine?.byId.get(g.id);
    const near = similarGames(g, games, 4).map((s) => indexOf.get(s.game.id)!);
    gamePanel.innerHTML = `
      <button type="button" class="gx-close" aria-label="Close">×</button>
      ${g.art ? `<img class="gx-art" src="${IMG}/t_screenshot_big/${esc(g.art)}.jpg" alt="" width="889" height="500">` : ''}
      <div class="gx-body">
        <p class="gx-meta">${esc([match === undefined ? '' : `${Math.round(match)}% match`, g.year, genres[i].short].filter(Boolean).join(' · '))}</p>
        <h2>${esc(g.name)}</h2>
        <div class="gx-near"><span>Plays most like</span>${near.map((n) => `<button type="button" class="chip" data-star="${n}">${esc(games[n].name)}</button>`).join('')}</div>
        <div class="gx-acts">
          <a class="btn primary" href="#/game/${esc(g.slug)}">Game page</a>
          ${series.length > 1 ? `<button type="button" class="btn" data-series="${esc(g.series!)}">${esc(g.series!)} trail</button>` : ''}
          ${gameLinkChip(g)}
        </div>
      </div>`;
    gamePanel.hidden = false;
    setUrl(`?game=${encodeURIComponent(g.slug)}`);
    measure();
    if (fly) flyTo({ ...camera, target: positions[i], dist: Math.min(camera.dist, 5.5), pitch: Math.min(camera.pitch, 0.7) });
  }

  function deselect() {
    if (gamePanel.contains(document.activeElement)) stage.focus({ preventScroll: true });
    selected = -1;
    if (!filter.series) trail = [];
    gamePanel.hidden = true;
    setUrl(filter.series ? `?series=${encodeURIComponent(filter.series)}` : '');
    measure();
  }

  function showSeries(series: string) {
    const list = seriesTrail(games, series).map((g) => indexOf.get(g.id)!);
    if (!list.length) return;
    filter = { ...NO_FILTER, series };
    if (selected >= 0 && games[selected].series !== series) selected = -1;
    if (small() || selected < 0) { selected = -1; gamePanel.hidden = true; }
    trail = list;
    applyFilter();
    setUrl(`?series=${encodeURIComponent(series)}`);
    measure();
    flyTo(frame(list.map((i) => positions[i]), camera, W / H));
  }

  // ---------- Filters ----------

  const chips = $<HTMLElement>('.gx-chips');
  const select2 = (name: string) => $<HTMLSelectElement>(`select[name=${name}]`);
  select2('genre').insertAdjacentHTML('beforeend', [...new Set(games.flatMap((g) => g.genres))].sort((a, b) => a.localeCompare(b)).map((g) => `<option>${esc(g)}</option>`).join(''));
  select2('decade').insertAdjacentHTML('beforeend', decades(games).reverse().map((d) => `<option value="${d}">${d}s</option>`).join(''));

  function applyFilter() {
    on = lit(games, filter, mine?.matches ?? null);
    glowMoving = true;
    const n = on.filter(Boolean).length;
    count.textContent = isFiltering(filter)
      ? `${n.toLocaleString('en-US')} ${n === 1 ? 'star' : 'stars'} lit${filter.series ? ` · ${filter.series} trail` : ''}`
      : `${games.length.toLocaleString('en-US')} stars`;
    chips.innerHTML = `
      ${mine
        ? `<button type="button" class="chip" data-chip="mine" aria-pressed="${filter.mine}">My top ${MY_MATCHES}</button>`
        : '<a class="chip" href="#/quiz">Take the quiz to find your spot</a>'}
      <button type="button" class="chip" data-chip="rare" aria-pressed="${filter.rare}">Lesser known</button>
      ${isFiltering(filter) ? '<button type="button" class="chip ghost" data-chip="clear">Clear</button>' : ''}`;
    select2('genre').value = filter.genre;
    select2('decade').value = filter.decade;
    wake();
  }
  function changeFilter(change: Partial<GalaxyFilter>) {
    if (filter.series) { filter.series = ''; if (selected < 0) { trail = []; setUrl(''); } }
    filter = { ...filter, ...change };
    applyFilter();
  }
  findPanel.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest<HTMLElement>('[data-chip]');
    if (btn) {
      const kind = btn.dataset.chip!;
      if (kind === 'clear') changeFilter(NO_FILTER);
      else changeFilter(kind === 'mine' ? { mine: !filter.mine } : { rare: !filter.rare });
      if (!btn.isConnected) (chips.querySelector<HTMLElement>(`[data-chip=${kind}]`) ?? chips.querySelector<HTMLElement>('.chip'))?.focus();
      measure();
      return;
    }
    const more = (e.target as Element).closest('.gx-more');
    if (more) {
      more.setAttribute('aria-expanded', String(findPanel.classList.toggle('open')));
      measure();
    }
  });
  for (const name of ['genre', 'decade'] as const) select2(name).addEventListener('change', () => changeFilter({ [name]: select2(name).value }));
  labelLayer.addEventListener('click', (e) => {
    // Mouse and touch taps are handled with the stars; this is for the keyboard.
    const label = (e.target as Element).closest<HTMLElement>('.gx-label');
    if (label && e.detail === 0) changeFilter({ genre: filter.genre === label.dataset.genre ? '' : label.dataset.genre! });
  });

  // ---------- Search ----------

  type Hit = { series: string; n: number } | { star: number };
  const seriesSizes = new Map<string, number>();
  for (const g of games) if (g.series) seriesSizes.set(g.series, (seriesSizes.get(g.series) ?? 0) + 1);
  let hits: Hit[] = [];
  let active = -1;

  function suggest() {
    const q = normalize(input.value);
    hits = [];
    if (q) {
      const series = [...seriesSizes].filter(([name, n]) => n > 1 && ` ${normalize(name)}`.includes(` ${q}`))
        .sort((a, b) => Number(normalize(b[0]) === q) - Number(normalize(a[0]) === q) || b[1] - a[1]).slice(0, 2);
      const rank = (i: number) => { const n = normalize(games[i].name); return n === q ? 0 : n.startsWith(q) ? 1 : 2; };
      const stars = byRating.filter((i) => matchesQuery(games[i], q)).sort((a, b) => rank(a) - rank(b)).slice(0, 6);
      const trails = series.map(([name, n]) => ({ series: name, n }));
      const found = stars.map((star) => ({ star }));
      // An exact title wins over a series of the same name, so typing "Hades" and Enter flies to Hades.
      hits = stars.length && rank(stars[0]) === 0 ? [found[0], ...trails, ...found.slice(1)] : [...trails, ...found];
    }
    active = hits.length ? 0 : -1;
    showHits(!!q);
  }
  function showHits(open: boolean) {
    options.hidden = !open;
    input.setAttribute('aria-expanded', String(open));
    options.innerHTML = hits.map((h, i) => `<li role="option" id="gx-o${i}" data-hit="${i}" aria-selected="${i === active}">${'series' in h
      ? `<b>${esc(h.series)}</b><span>Series · ${h.n} games</span>`
      : `<b>${esc(games[h.star].name)}</b><span>${games[h.star].year ?? ''}</span>`}</li>`).join('') || '<li class="none">No star by that name.</li>';
    if (active >= 0 && open) input.setAttribute('aria-activedescendant', `gx-o${active}`);
    else input.removeAttribute('aria-activedescendant');
  }
  function choose(i: number) {
    const hit = hits[i];
    if (!hit) return;
    input.value = '';
    hits = [];
    showHits(false);
    input.blur();
    stage.classList.add('quiet'); // arrow keys now steer, but a focus frame here would only distract
    stage.focus({ preventScroll: true });
    if ('series' in hit) showSeries(hit.series);
    else select(hit.star);
  }
  input.addEventListener('input', suggest);
  input.addEventListener('focus', () => { if (input.value) suggest(); });
  input.addEventListener('blur', () => showHits(false));
  input.addEventListener('keydown', (e) => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && hits.length) {
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
      showHits(true);
    } else if (e.key === 'Enter') { e.preventDefault(); choose(active); }
    else if (e.key === 'Escape') { e.stopPropagation(); showHits(false); }
  });
  options.addEventListener('pointerdown', (e) => e.preventDefault()); // keep focus in the input until the click lands
  options.addEventListener('click', (e) => {
    const li = (e.target as Element).closest<HTMLElement>('[data-hit]');
    if (li) choose(Number(li.dataset.hit));
  });

  // ---------- Pointer, wheel and keyboard ----------

  /** The star or cover under a point, or -1. Faded stars can't be picked. */
  function pick(x: number, y: number, reach: number): number {
    let best = -1;
    let bestDepth = Infinity;
    for (const [i, c] of covers) {
      if (sd[i] && sd[i] < bestDepth && Math.abs(sx[i] - x) <= c.w / 2 && Math.abs(sy[i] - y) <= c.w * 0.67) { best = i; bestDepth = sd[i]; }
    }
    if (best >= 0) return best;
    let bestD = reach;
    for (let i = 0; i < games.length; i++) {
      if (!sd[i] || !on[i]) continue;
      const d = Math.hypot(sx[i] - x, sy[i] - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  const pointers = new Map<number, { x: number; y: number }>();
  let travelled = 0;
  let pressed: Element | null = null;
  const spread = () => { const [a, b] = [...pointers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };

  stage.addEventListener('pointerdown', (e) => {
    if (!pointers.size) { travelled = 0; pressed = e.target as Element; }
    else travelled = Infinity; // a pinch never counts as a tap
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    stage.setPointerCapture(e.pointerId);
    tip.hidden = true;
    if (document.activeElement !== stage) stage.focus({ preventScroll: true });
  });
  stage.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) {
      if (e.pointerType === 'mouse') hover(e.clientX, e.clientY);
      return;
    }
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (pointers.size === 1) {
      travelled += Math.hypot(dx, dy);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (travelled < 6) return;
      if (e.buttons & 2 || e.shiftKey) steer(pan(camera, dx, dy, H));
      else steer({ ...camera, yaw: camera.yaw - dx * 0.005, pitch: camera.pitch + dy * 0.004 });
    } else if (pointers.size === 2) {
      const before = spread();
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const after = spread();
      const moved = pan(camera, after.x - before.x, after.y - before.y, H);
      steer(zoomAt(moved, before.d / Math.max(1, after.d), groundPoint(moved, after.x, after.y, W, H, shift)));
    }
  });
  const release = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId) || e.type === 'pointercancel') return;
    if (pointers.size || travelled >= 6 || e.button !== 0) return;
    const label = pressed?.closest<HTMLElement>('.gx-label');
    if (label) { changeFilter({ genre: filter.genre === label.dataset.genre ? '' : label.dataset.genre! }); return; }
    const i = pick(e.clientX, e.clientY, e.pointerType === 'mouse' ? 14 : 26);
    if (i >= 0) select(i);
    else if (selected >= 0) deselect();
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('pointerleave', () => { tip.hidden = true; });
  stage.addEventListener('blur', () => stage.classList.remove('quiet'));
  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    const step = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY;
    const factor = Math.exp(Math.max(-120, Math.min(120, step)) * (e.ctrlKey ? 0.008 : 0.0016));
    steer(zoomAt(camera, factor, groundPoint(camera, e.clientX, e.clientY, W, H, shift)));
  }, { passive: false });

  function hover(x: number, y: number) {
    const i = trip ? -1 : pick(x, y, 12);
    tip.hidden = i < 0;
    stage.classList.toggle('over', i >= 0);
    if (i < 0) return;
    const g = games[i];
    const match = mine?.byId.get(g.id);
    tip.innerHTML = `<b>${esc(g.name)}</b><span>${esc([g.year, genres[i].short, match === undefined ? '' : `${Math.round(match)}% match`].filter(Boolean).join(' · '))}</span>`;
    const flip = x > W - 260;
    tip.style.transform = `translate(${x + (flip ? -14 : 14)}px,${Math.min(H - 64, y + 14)}px)${flip ? ' translateX(-100%)' : ''}`;
  }

  root.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && selected >= 0) { deselect(); return; }
    if (e.target !== stage) return;
    const moves: Record<string, () => Camera> = {
      ArrowLeft: () => pan(camera, 60, 0, H),
      ArrowRight: () => pan(camera, -60, 0, H),
      ArrowUp: () => pan(camera, 0, 60, H),
      ArrowDown: () => pan(camera, 0, -60, H),
      '+': () => zoomAt(camera, 0.8, null),
      '=': () => zoomAt(camera, 0.8, null),
      '-': () => zoomAt(camera, 1.25, null),
    };
    if (moves[e.key]) { e.preventDefault(); steer(moves[e.key]()); }
  });

  gamePanel.addEventListener('click', (e) => {
    const el = (e.target as Element).closest<HTMLElement>('button');
    if (!el) return;
    if (el.classList.contains('gx-close')) deselect();
    else if (el.dataset.star) {
      select(Number(el.dataset.star));
      gamePanel.querySelector<HTMLElement>('.gx-close')!.focus({ preventScroll: true });
    } else if (el.dataset.series) showSeries(el.dataset.series);
  });

  /** Far enough back to see everything; narrow screens need more distance. */
  const overview = (): Camera => ({ ...OVERVIEW, dist: OVERVIEW.dist * Math.min(1.75, Math.max(1, 1.25 / (W / H))) });
  const home = (): Camera => (you ? { ...overview(), target: [you[0] * 0.55, 0, you[2] * 0.55], dist: overview().dist * 0.72 } : overview());
  $('.gx-zoom').addEventListener('click', (e) => {
    const kind = (e.target as Element).closest<HTMLElement>('[data-zoom]')?.dataset.zoom;
    if (kind === 'all') flyTo(overview());
    else if (kind) flyTo({ ...camera, dist: camera.dist * (kind === 'in' ? 0.6 : 1.6) });
  });

  // ---------- Size, theme and leaving ----------

  function resize() {
    W = stage.clientWidth || 1;
    H = stage.clientHeight || 1;
    dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    lines.setAttribute('viewBox', `0 0 ${W} ${H}`);
    root.style.setProperty('--gx-top', `${Math.round(document.querySelector('.topbar')!.getBoundingClientRect().bottom)}px`);
    measure();
  }
  const sizeWatch = new ResizeObserver(resize);
  sizeWatch.observe(stage);
  sizeWatch.observe(gamePanel);
  const themeWatch = new MutationObserver(wake);
  themeWatch.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  document.addEventListener('visibilitychange', wake);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); alive = false; });
  canvas.addEventListener('webglcontextrestored', () => { painter = makePainter(); alive = !!painter; wake(); });
  function dispose() {
    alive = false;
    cancelAnimationFrame(frameId);
    sizeWatch.disconnect();
    themeWatch.disconnect();
    document.removeEventListener('visibilitychange', wake);
    window.removeEventListener('hashchange', onLeave);
  }
  const onLeave = () => { if (!root.isConnected) dispose(); };
  window.addEventListener('hashchange', onLeave);

  // ---------- Opening shot ----------

  applyFilter();
  glowMoving = false;
  resize();
  shift = shiftGoal;
  const params = new URLSearchParams(search);
  const wanted = games.findIndex((g) => g.slug === params.get('game'));
  const far: Camera = { ...overview(), yaw: OVERVIEW.yaw - 0.7, dist: overview().dist * 1.5 };
  if (!prefersStill()) camera = far;
  if (wanted >= 0) select(wanted);
  else if (params.get('series') && seriesSizes.has(params.get('series')!)) showSeries(params.get('series')!);
  else {
    flyTo(home(), camera);
    drifting = !prefersStill();
    driftEnds = performance.now() + 25_000;
  }
}
