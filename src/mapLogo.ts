/**
 * The site logo: a small block of game world, seen from above and slowly turning.
 * Snowy peaks, woods, beaches and a sea, with a gold quest trail that climbs
 * from the shore to a glowing marker on the summit.
 *
 * It is a height map drawn with plain 2D canvas (no 3D library): cells are
 * painted back to front, which is always correct for terrain seen from above.
 */

type RGB = readonly [number, number, number];

/** Cells along each side of the block. */
export const GRID = 14;
const PITCH = 0.62;
const BASE = -0.34;
const TURN_SECONDS = 24;
const START_ANGLE = 0.55;

const bump = (x: number, z: number, cx: number, cz: number, r: number, h: number) =>
  h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));

/** Ground height at a point of the block (x and z run from -1 to 1). Below 0 is sea floor. */
export function groundHeight(x: number, z: number): number {
  return -0.2
    + bump(x, z, -0.22, -0.2, 0.34, 0.95) // the summit
    + bump(x, z, -0.72, -0.62, 0.3, 0.5) // its smaller neighbour
    + bump(x, z, 0.1, 0.1, 0.72, 0.36) // the island itself
    + bump(x, z, -0.7, -0.4, 0.6, 0.18)
    + bump(x, z, 0.78, -0.72, 0.3, 0.42) // far islet
    + 0.025 * Math.sin(x * 9 + 1) * Math.cos(z * 8);
}

/** The trail from the shore to the summit. */
export const TRAIL: readonly (readonly [number, number])[] = [
  [0.5, 0.46], [0.34, 0.5], [0.18, 0.42], [0.2, 0.24], [0.32, 0.08], [0.24, -0.08], [0.06, -0.06], [-0.08, 0.04], [-0.2, -0.04], [-0.22, -0.2],
];
export const SUMMIT = TRAIL[TRAIL.length - 1];

const TREES: readonly (readonly [number, number])[] = [
  [0.44, 0.26], [0.56, 0.12], [0.46, -0.1], [0.02, 0.62], [-0.14, 0.5], [0.04, 0.44], [-0.3, 0.42], [-0.46, 0.2], [0.76, -0.68],
];

const SEA: RGB = [38, 146, 236];
const SHALLOWS: RGB = [104, 214, 244];
const SAND: RGB = [250, 224, 150];
const GRASS: RGB = [104, 204, 92];
const WOODS: RGB = [44, 150, 84];
const ROCK: RGB = [138, 128, 158];
const SNOW: RGB = [255, 255, 255];
const EARTH: RGB = [134, 88, 66];

function groundColor(h: number): RGB {
  if (h < -0.08) return SEA;
  if (h < 0) return SHALLOWS;
  if (h < 0.055) return SAND;
  if (h < 0.2) return GRASS;
  if (h < 0.36) return WOODS;
  if (h < 0.6) return ROCK;
  return SNOW;
}

const shade = (c: RGB, k: number) =>
  `rgb(${c.map((v) => Math.round(Math.min(255, v * k))).join(' ')})`;

export interface Projected { x: number; y: number; depth: number }

/** Turn the block by `angle` and look down at it. Depth grows towards the viewer. */
export function project(x: number, y: number, z: number, angle: number): Projected {
  const c = Math.cos(angle), s = Math.sin(angle);
  const depth = x * s + z * c;
  return { x: x * c - z * s, y: depth * Math.sin(PITCH) - y * Math.cos(PITCH), depth };
}

const at = (i: number) => (i / GRID) * 2 - 1;
const surface = (x: number, z: number) => Math.max(0, groundHeight(x, z));

export function drawMapLogo(ctx: CanvasRenderingContext2D, width: number, height: number, angle: number) {
  const scale = width / 2 / 1.46;
  const ox = width / 2;
  const oy = height * 0.6;
  const px = (x: number, y: number, z: number) => {
    const p = project(x, y, z, angle);
    return { x: ox + p.x * scale, y: oy + p.y * scale, depth: p.depth };
  };
  const poly = (points: { x: number; y: number }[], fill: string) => {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    // A hairline in the same color hides the seams between neighbours.
    ctx.strokeStyle = fill;
    ctx.lineWidth = scale * 0.02;
    ctx.stroke();
  };

  ctx.clearRect(0, 0, width, height);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Everything that stands on the surface, painted back to front.
  const items: { depth: number; draw: () => void }[] = [];
  const cos = Math.cos(angle), sin = Math.sin(angle);

  const triangle = (pts: [number, number][]) => {
    const v = pts.map(([x, z]) => [x, surface(x, z), z]);
    const mid = pts.reduce((sum, [x, z]) => sum + groundHeight(x, z), 0) / 3;
    const [a, b, c] = v;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (n[1] < 0) n = n.map((k) => -k);
    const len = Math.hypot(n[0], n[1], n[2]);
    // The light stays at the viewer's upper left while the block turns under it.
    const nx = (n[0] * cos - n[2] * sin) / len;
    const nz = (n[0] * sin + n[2] * cos) / len;
    const light = 0.5 + 0.62 * Math.max(0, -0.6 * nx + 0.76 * (n[1] / len) + 0.24 * nz);
    return { mid, light, points: v.map(([x, y, z]) => px(x, y, z)) };
  };

  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      const x0 = at(i), x1 = at(i + 1), z0 = at(j), z1 = at(j + 1);
      const tris = [triangle([[x0, z0], [x1, z0], [x1, z1]]), triangle([[x0, z0], [x1, z1], [x0, z1]])]
        .sort((a, b) => a.points.reduce((s, p) => s + p.depth, 0) - b.points.reduce((s, p) => s + p.depth, 0));
      items.push({
        depth: project((x0 + x1) / 2, 0, (z0 + z1) / 2, angle).depth,
        draw: () => tris.forEach((t) => poly(t.points, shade(groundColor(t.mid), t.light))),
      });
    }
  }

  for (const [x, z] of TREES) {
    const y = surface(x, z);
    const foot = px(x, y, z), top = px(x, y + 0.22, z);
    const r = 0.075 * scale;
    items.push({
      depth: foot.depth + 1 / GRID,
      draw: () => {
        poly([{ x: foot.x - r, y: foot.y }, top, { x: foot.x, y: foot.y + r * 0.4 }], '#2f9a57');
        poly([{ x: foot.x + r, y: foot.y }, top, { x: foot.x, y: foot.y + r * 0.4 }], '#14653f');
      },
    });
  }

  for (let i = 1; i < TRAIL.length; i++) {
    const [ax, az] = TRAIL[i - 1], [bx, bz] = TRAIL[i];
    for (const t of [0.25, 0.75]) {
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const p = px(x, surface(x, z) + 0.02, z);
      items.push({
        depth: p.depth + 1 / GRID,
        draw: () => {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 0.042 * scale, 0, Math.PI * 2);
          ctx.fillStyle = '#ffb21a';
          ctx.fill();
        },
      });
    }
  }

  items.sort((a, b) => a.depth - b.depth).forEach((item) => item.draw());

  // The two cut sides that face the viewer: water over earth.
  const sides = [
    { n: [1, 0], edge: (t: number) => [1, t] },
    { n: [-1, 0], edge: (t: number) => [-1, t] },
    { n: [0, 1], edge: (t: number) => [t, 1] },
    { n: [0, -1], edge: (t: number) => [t, -1] },
  ];
  for (const { n, edge } of sides) {
    if (n[0] * sin + n[1] * cos <= 0) continue;
    const light = 0.78 - 0.26 * (n[0] * cos - n[1] * sin);
    const strip = (top: (x: number, z: number) => number, bottom: (x: number, z: number) => number, color: RGB) => {
      const upper = [], lower = [];
      for (let i = 0; i <= GRID; i++) {
        const [x, z] = edge(at(i));
        upper.push(px(x, top(x, z), z));
        lower.unshift(px(x, bottom(x, z), z));
      }
      poly([...upper, ...lower], shade(color, light));
    };
    strip(surface, () => BASE, EARTH);
    strip(surface, (x, z) => Math.min(surface(x, z), Math.max(BASE + 0.12, groundHeight(x, z))), SEA);
  }

  // The goal: a glowing marker above the summit.
  const [sx, sz] = SUMMIT;
  const foot = px(sx, surface(sx, sz), sz);
  const r = 0.17 * scale;
  const head = { x: foot.x, y: foot.y - r * 2.1 };
  const glow = ctx.createRadialGradient(head.x, head.y, r * 0.4, head.x, head.y, r * 2.4);
  glow.addColorStop(0, 'rgb(255 170 40 / 0.6)');
  glow.addColorStop(1, 'rgb(255 170 40 / 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(head.x - r * 2.4, head.y - r * 2.4, r * 4.8, r * 4.8);
  ctx.beginPath();
  ctx.moveTo(foot.x, foot.y);
  ctx.lineTo(head.x - r * 0.88, head.y + r * 0.48);
  ctx.arc(head.x, head.y, r, Math.PI * 0.84, Math.PI * 0.16);
  ctx.closePath();
  ctx.fillStyle = '#ff7a1a';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(head.x, head.y, r * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
}

/** Draw the logo into its canvas and keep it turning while it can be seen. */
export function mountMapLogo(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const link = canvas.closest('a') ?? canvas;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let angle = START_ANGLE;
  let speed = 1;
  let hurry = false;
  let visible = true;
  let last = 0;
  let frame = 0;

  const draw = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    const dpr = Math.max(2, window.devicePixelRatio || 1);
    const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawMapLogo(ctx, w, h, angle);
  };
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    // About 30 frames a second is plenty for a slow turn.
    if (now - last < 30) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    speed += ((hurry ? 5 : 1) - speed) * Math.min(1, dt * 5);
    angle = (angle + (dt * speed * Math.PI * 2) / TURN_SECONDS) % (Math.PI * 2);
    draw();
  };
  const update = () => {
    cancelAnimationFrame(frame);
    if (visible && !still.matches) frame = requestAnimationFrame(tick);
    else draw();
  };

  link.addEventListener('pointerenter', () => { hurry = true; });
  link.addEventListener('pointerleave', () => { hurry = false; });
  still.addEventListener('change', update);
  window.addEventListener('resize', draw);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(canvas);
  draw();
}
