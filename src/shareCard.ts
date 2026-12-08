import type { CompassPoint, QuadrantId } from './compass';

/**
 * The shareable result card: a PNG drawn on a canvas, in the console-dashboard look,
 * with the player title, its emblems, the gaming compass and the top 3 games.
 * Everything is drawn in the browser; IGDB covers allow CORS, so the canvas stays exportable.
 */

export type CardFormat = 'wide' | 'square' | 'story';

export const CARD_FORMATS: Record<CardFormat, { w: number; h: number; label: string; hint: string }> = {
  wide: { w: 1200, h: 675, label: 'Wide', hint: 'X, Discord, Reddit' },
  square: { w: 1080, h: 1080, label: 'Square', hint: 'Instagram post' },
  story: { w: 1080, h: 1920, label: 'Story', hint: 'Instagram, TikTok stories' },
};

export interface CardEmblem { word: string; icon: string; hue: number }
export interface CardGame { name: string; cover: string | null; year: number | null; match: number; point: CompassPoint }

export interface CardArchetype { name: string; short: string; match: number; icon: string; hue: number; point: CompassPoint }

export interface CardData {
  title: string;
  emblems: CardEmblem[];
  quadrant: { id: QuadrantId; name: string; tag: string };
  centrist: boolean;
  /** "38% Hardcore" and "Balanced" style labels for the two compass sides. */
  xText: string;
  yText: string;
  you: CompassPoint;
  games: CardGame[];
  /** The closest gamer archetype, plotted on the compass and named under it. */
  archetype?: CardArchetype;
  /** Short site address printed at the bottom, without the protocol. */
  site: string;
}

/** Quadrant hues, the same as the results-page compass (--qh in style.css). */
export const QUAD_HUE: Record<QuadrantId, number> = { storybook: 0, gauntlet: 212, homestead: 125, battleground: 275 };

const DISPLAY = "'Exo 2', system-ui, sans-serif";
const BODY = "Nunito, system-ui, sans-serif";

// ---------- Pure helpers (tested) ----------

/** Cuts text to fit a width, ending it with an ellipsis. */
export function fitText(text: string, maxWidth: number, measure: (s: string) => number): string {
  if (measure(text) <= maxWidth) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (measure(`${text.slice(0, mid).trimEnd()}…`) <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return `${text.slice(0, lo).trimEnd()}…`;
}

/** Splits text into at most `maxLines` lines that fit a width; the last line is cut with an ellipsis. */
export function wrapText(text: string, maxWidth: number, maxLines: number, measure: (s: string) => number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : words[i];
    if (measure(next) <= maxWidth || !line) { line = next; continue; }
    lines.push(line);
    line = words[i];
    if (lines.length === maxLines - 1) { line = words.slice(i).join(' '); break; }
  }
  if (line) lines.push(line);
  return lines.map((l, i) => (i === lines.length - 1 ? fitText(l, maxWidth, measure) : l));
}

/** Picks the biggest font size (stepping down) at which the text fits in `maxLines` lines. */
export function fitFontSize(
  text: string, maxWidth: number, maxLines: number, sizes: number[], measureAt: (s: string, size: number) => number,
): { size: number; lines: string[] } {
  for (const size of sizes) {
    const m = (s: string) => measureAt(s, size);
    const lines = wrapText(text, maxWidth, maxLines, m);
    if (!lines.some((l) => l.endsWith('…'))) return { size, lines };
  }
  const size = sizes[sizes.length - 1];
  return { size, lines: wrapText(text, maxWidth, maxLines, (s) => measureAt(s, size)) };
}

/** Compass point (-50..50) to a position inside a square of `size`, kept off the very edge. */
export function compassXY(p: CompassPoint, size: number): { x: number; y: number } {
  const c = (v: number) => Math.min(96, Math.max(4, v)) / 100;
  return { x: c(50 + p.x) * size, y: c(50 - p.y) * size };
}

/** File name for the download, from the player title. */
export function cardFileName(title: string, format: CardFormat): string {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'result';
  return `questline-${slug}-${format}.png`;
}

// ---------- Drawing ----------

type Ctx = CanvasRenderingContext2D;

const loadImage = (src: string, cors = true) => new Promise<HTMLImageElement | null>((resolve) => {
  const img = new Image();
  if (cors) img.crossOrigin = 'anonymous';
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = src;
});

const iconSvg = (paths: string, color: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`)}`;

interface Assets { covers: (HTMLImageElement | null)[]; icons: (HTMLImageElement | null)[]; archIcon: HTMLImageElement | null }

/** Covers are cached by URL so switching formats does not refetch them. */
const coverCache = new Map<string, Promise<HTMLImageElement | null>>();

async function loadAssets(data: CardData): Promise<Assets> {
  const covers = Promise.all(data.games.map((g) => {
    if (!g.cover) return null;
    if (!coverCache.has(g.cover)) coverCache.set(g.cover, loadImage(g.cover));
    return coverCache.get(g.cover)!;
  }));
  const icons = Promise.all(data.emblems.map((e) => loadImage(iconSvg(e.icon, '#ffffff'), false)));
  const archIcon = data.archetype ? loadImage(iconSvg(data.archetype.icon, '#ffffff'), false) : Promise.resolve(null);
  return { covers: await covers, icons: await icons, archIcon: await archIcon };
}

async function loadFonts() {
  if (!document.fonts?.load) return;
  await Promise.all([
    document.fonts.load(`800 64px ${DISPLAY}`),
    document.fonts.load(`italic 800 64px ${DISPLAY}`),
    document.fonts.load(`700 24px ${DISPLAY}`),
    document.fonts.load(`700 24px ${BODY}`),
    document.fonts.load(`800 24px ${BODY}`),
  ]).catch(() => undefined);
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function background(ctx: Ctx, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#030b1f');
  g.addColorStop(1, '#0b3a7a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.05, 0, w * 0.5, h * 0.05, Math.max(w, h) * 0.6);
  glow.addColorStop(0, 'rgb(70 150 255 / 0.35)');
  glow.addColorStop(1, 'rgb(70 150 255 / 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  // Flowing light waves, like the dashboard backdrop.
  const waves = [
    { y: 0.72, amp: 0.05, freq: 1.3, phase: 0.4, alpha: 0.5, width: 2.5 },
    { y: 0.78, amp: 0.04, freq: 1.8, phase: 2.1, alpha: 0.35, width: 1.5 },
    { y: 0.84, amp: 0.035, freq: 1.1, phase: 4.0, alpha: 0.25, width: 1.5 },
  ];
  for (const wv of waves) {
    const path = (close: boolean) => {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const y = h * (wv.y + wv.amp * Math.sin((x / w) * Math.PI * 2 * wv.freq + wv.phase));
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      if (close) { ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); }
    };
    path(true);
    const fill = ctx.createLinearGradient(0, h * (wv.y - wv.amp), 0, h);
    fill.addColorStop(0, `rgb(63 184 255 / ${wv.alpha * 0.28})`);
    fill.addColorStop(1, 'rgb(63 184 255 / 0)');
    ctx.fillStyle = fill;
    ctx.fill();
    path(false);
    ctx.strokeStyle = `rgb(160 220 255 / ${wv.alpha})`;
    ctx.lineWidth = wv.width;
    ctx.shadowColor = 'rgb(63 184 255 / 0.8)';
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  // A few sparkles.
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgb(200 235 255 / ${0.15 + rnd() * 0.45})`;
    ctx.beginPath();
    ctx.arc(rnd() * w, rnd() * h * 0.8, 0.8 + rnd() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A frosted glass panel with a glossy top edge. */
function glass(ctx: Ctx, x: number, y: number, w: number, h: number, r = 26) {
  ctx.save();
  ctx.shadowColor = 'rgb(0 0 0 / 0.35)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = 'rgb(16 40 86 / 0.72)';
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  ctx.clip();
  const gloss = ctx.createLinearGradient(0, y, 0, y + Math.min(h, 160));
  gloss.addColorStop(0, 'rgb(255 255 255 / 0.12)');
  gloss.addColorStop(1, 'rgb(255 255 255 / 0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r);
  ctx.strokeStyle = 'rgb(120 190 255 / 0.32)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** The glowing blue orb with a plus, the site logo. */
function logoOrb(ctx: Ctx, cx: number, cy: number, r: number) {
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#bff1ff');
  g.addColorStop(0.45, '#2b9df4');
  g.addColorStop(1, '#0a3a8c');
  ctx.save();
  ctx.shadowColor = 'rgb(63 184 255 / 0.7)';
  ctx.shadowBlur = r;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = r * 0.22;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.4, cy); ctx.lineTo(cx + r * 0.4, cy);
  ctx.moveTo(cx, cy - r * 0.4); ctx.lineTo(cx, cy + r * 0.4);
  ctx.stroke();
}

function brand(ctx: Ctx, x: number, y: number, scale: number) {
  const r = 20 * scale;
  logoOrb(ctx, x + r, y + r, r);
  ctx.fillStyle = '#ffffff';
  ctx.font = `italic 800 ${30 * scale}px ${DISPLAY}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('QUESTLINE', x + r * 2 + 14 * scale, y + r + 1);
}

function pill(ctx: Ctx, text: string, x: number, y: number, size: number, color = 'rgb(63 184 255 / 0.22)', textColor = '#8dd6ff'): number {
  ctx.font = `800 ${size}px ${BODY}`;
  const label = text.toUpperCase();
  ctx.letterSpacing = `${size * 0.12}px`;
  const w = ctx.measureText(label).width + size * 1.6;
  const h = size * 2;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = 'rgb(141 214 255 / 0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = textColor;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + size * 0.8, y + h / 2 + 1);
  ctx.letterSpacing = '0px';
  return w;
}

/** The player title in chrome-gradient type. Returns the y below it. */
function titleBlock(ctx: Ctx, title: string, x: number, y: number, maxWidth: number, sizes: number[], maxLines: number, align: CanvasTextAlign = 'left'): number {
  const measureAt = (s: string, size: number) => { ctx.font = `800 ${size}px ${DISPLAY}`; return ctx.measureText(s).width; };
  const { size, lines } = fitFontSize(title, maxWidth, maxLines, sizes, measureAt);
  ctx.font = `800 ${size}px ${DISPLAY}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  const lh = size * 1.08;
  lines.forEach((line, i) => {
    const by = y + size * 0.92 + i * lh;
    const g = ctx.createLinearGradient(0, by - size * 0.85, 0, by + size * 0.1);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, '#d4ecff');
    g.addColorStop(1, '#7cc7ff');
    ctx.save();
    ctx.shadowColor = 'rgb(63 184 255 / 0.55)';
    ctx.shadowBlur = size * 0.35;
    ctx.fillStyle = g;
    ctx.fillText(line, x, by);
    ctx.restore();
  });
  return y + size * 0.92 + (lines.length - 1) * lh + size * 0.3;
}

/** Glossy emblem chips for the title words. Returns the total width. */
function emblems(ctx: Ctx, list: CardEmblem[], icons: (HTMLImageElement | null)[], x: number, y: number, size: number, align: 'left' | 'center' = 'left', areaWidth = 0): number {
  ctx.font = `800 ${size}px ${BODY}`;
  const h = size * 2.3;
  const gap = size * 0.6;
  const widths = list.map((e) => ctx.measureText(e.word).width + h + size * 1.1);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (list.length - 1);
  let cx = align === 'center' ? x + (areaWidth - total) / 2 : x;
  list.forEach((e, i) => {
    const w = widths[i];
    roundRect(ctx, cx, y, w, h, h / 2);
    ctx.fillStyle = `hsl(${e.hue} 70% 45% / 0.28)`;
    ctx.fill();
    ctx.strokeStyle = `hsl(${e.hue} 90% 70% / 0.55)`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const or = h / 2 - 4;
    iconOrb(ctx, cx + 4 + or, y + h / 2, or, e.hue, icons[i]);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${size}px ${BODY}`;
    ctx.fillText(e.word, cx + h + size * 0.2, y + h / 2 + 1);
    cx += w + gap;
  });
  return total;
}

/** The gaming compass: four tinted quadrants, axis names, your top 3 games and you. */
/** A glossy orb in an axis hue, with a white title icon inside. */
function iconOrb(ctx: Ctx, cx: number, cy: number, r: number, hue: number, icon: HTMLImageElement | null) {
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  g.addColorStop(0, `hsl(${hue} 95% 80%)`);
  g.addColorStop(0.5, `hsl(${hue} 75% 52%)`);
  g.addColorStop(1, `hsl(${hue} 80% 28%)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  if (icon) ctx.drawImage(icon, cx - r * 0.62, cy - r * 0.62, r * 1.24, r * 1.24);
}

function compass(ctx: Ctx, data: CardData, x: number, y: number, size: number, archIcon: HTMLImageElement | null = null) {
  const half = size / 2;
  const r = size * 0.04;
  ctx.save();
  roundRect(ctx, x, y, size, size, r);
  ctx.clip();
  const quads: [QuadrantId, number, number][] = [['storybook', 0, 0], ['gauntlet', 1, 0], ['homestead', 0, 1], ['battleground', 1, 1]];
  for (const [id, qx, qy] of quads) {
    const mine = id === data.quadrant.id;
    const hue = QUAD_HUE[id];
    ctx.fillStyle = `hsl(${hue} 70% ${mine ? 42 : 32}% / ${mine ? 0.55 : 0.32})`;
    ctx.fillRect(x + qx * half, y + qy * half, half, half);
    ctx.fillStyle = `hsl(${hue} 90% 85% / ${mine ? 0.95 : 0.55})`;
    // Small enough that the longest name (Battleground) clears the centered axis label.
    ctx.font = `800 ${size * 0.031}px ${DISPLAY}`;
    ctx.textBaseline = qy ? 'bottom' : 'top';
    ctx.textAlign = qx ? 'right' : 'left';
    ctx.letterSpacing = `${size * 0.002}px`;
    const pad = size * 0.03;
    ctx.fillText(QUADRANT_LABEL[id].toUpperCase(), x + (qx ? size - pad : pad), y + (qy ? size - pad : pad));
    ctx.letterSpacing = '0px';
  }
  // Grid.
  ctx.strokeStyle = 'rgb(255 255 255 / 0.07)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 10; i++) {
    if (i === 5) continue;
    const t = (size / 10) * i;
    ctx.beginPath(); ctx.moveTo(x + t, y); ctx.lineTo(x + t, y + size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y + t); ctx.lineTo(x + size, y + t); ctx.stroke();
  }
  ctx.strokeStyle = 'rgb(255 255 255 / 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + half, y); ctx.lineTo(x + half, y + size); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y + half); ctx.lineTo(x + size, y + half); ctx.stroke();
  ctx.restore();
  roundRect(ctx, x, y, size, size, r);
  ctx.strokeStyle = 'rgb(160 210 255 / 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Axis names, on the center lines.
  const axisFont = size * 0.03;
  const axisLabel = (text: string, ax: number, ay: number, rot = 0) => {
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(rot);
    ctx.font = `800 ${axisFont}px ${BODY}`;
    ctx.letterSpacing = `${axisFont * 0.1}px`;
    const label = text.toUpperCase();
    const w = ctx.measureText(label).width + axisFont;
    roundRect(ctx, -w / 2, -axisFont * 0.8, w, axisFont * 1.6, axisFont * 0.8);
    ctx.fillStyle = 'rgb(6 22 52 / 0.85)';
    ctx.fill();
    ctx.fillStyle = '#d8efff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 1);
    ctx.restore();
    ctx.letterSpacing = '0px';
  };
  const edge = axisFont * 1.3;
  axisLabel('Authored', x + half, y + edge);
  axisLabel('Sandbox', x + half, y + size - edge);
  axisLabel('Chill', x + edge, y + half, -Math.PI / 2);
  axisLabel('Hardcore', x + size - edge, y + half, Math.PI / 2);

  // Closest archetype, drawn under the game dots and you.
  if (data.archetype) {
    // Kept clear of the corner names and axis labels, which sit in the outer 10%.
    const raw = compassXY(data.archetype.point, size);
    const keep = (v: number) => Math.min(size * 0.86, Math.max(size * 0.14, v));
    const p = { x: keep(raw.x), y: keep(raw.y) };
    const ar = size * 0.034;
    ctx.save();
    ctx.shadowColor = `hsl(${data.archetype.hue} 90% 60% / 0.8)`;
    ctx.shadowBlur = ar * 0.8;
    iconOrb(ctx, x + p.x, y + p.y, ar, data.archetype.hue, archIcon);
    ctx.restore();
    ctx.strokeStyle = 'rgb(255 255 255 / 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + p.x, y + p.y, ar, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = `800 ${size * 0.03}px ${BODY}`;
    const label = data.archetype.short;
    const lw = ctx.measureText(label).width;
    const left = p.x > size * 0.62; // label on the side with room
    const lx = left ? x + p.x - ar - 6 - lw : x + p.x + ar + 6;
    ctx.fillStyle = 'rgb(6 22 52 / 0.75)';
    roundRect(ctx, lx - 6, y + p.y - size * 0.022, lw + 12, size * 0.044, size * 0.022);
    ctx.fill();
    ctx.fillStyle = `hsl(${data.archetype.hue} 90% 85%)`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lx, y + p.y + 1);
  }

  // Top 3 games, numbered.
  const dotR = size * 0.032;
  data.games.slice(0, 3).forEach((g, i) => {
    const p = compassXY(g.point, size);
    ctx.save();
    ctx.shadowColor = 'rgb(0 0 0 / 0.4)';
    ctx.shadowBlur = 6;
    const grad = ctx.createRadialGradient(x + p.x - dotR * 0.3, y + p.y - dotR * 0.4, 1, x + p.x, y + p.y, dotR);
    grad.addColorStop(0, '#fff6cf');
    grad.addColorStop(0.5, '#ffc53d');
    grad.addColorStop(1, '#b4700a');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x + p.x, y + p.y, dotR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#3b2400';
    ctx.font = `800 ${dotR * 1.15}px ${DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), x + p.x, y + p.y + 1);
  });

  // You.
  const you = compassXY(data.you, size);
  const yx = x + you.x;
  const yy = y + you.y;
  const orb = size * 0.045;
  const halo = ctx.createRadialGradient(yx, yy, 0, yx, yy, orb * 2.6);
  halo.addColorStop(0, 'rgb(255 255 255 / 0.55)');
  halo.addColorStop(1, 'rgb(255 255 255 / 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(yx, yy, orb * 2.6, 0, Math.PI * 2);
  ctx.fill();
  const og = ctx.createRadialGradient(yx - orb * 0.35, yy - orb * 0.4, orb * 0.1, yx, yy, orb);
  og.addColorStop(0, '#ffffff');
  og.addColorStop(0.45, '#ff5fa8');
  og.addColorStop(1, '#a3005a');
  ctx.save();
  ctx.shadowColor = 'rgb(255 95 168 / 0.9)';
  ctx.shadowBlur = orb;
  ctx.fillStyle = og;
  ctx.beginPath();
  ctx.arc(yx, yy, orb, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();
  // "YOU" tag, flipped to stay inside the plane.
  ctx.font = `800 ${size * 0.036}px ${DISPLAY}`;
  const tw = ctx.measureText('YOU').width + size * 0.03;
  const th = size * 0.055;
  const below = you.y < size * 0.18;
  const tx = Math.min(x + size - tw - 6, Math.max(x + 6, yx - tw / 2));
  const ty = below ? yy + orb + 8 : yy - orb - th - 8;
  roundRect(ctx, tx, ty, tw, th, th / 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.fillStyle = '#a3005a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('YOU', tx + tw / 2, ty + th / 2 + 1);
}

const QUADRANT_LABEL: Record<QuadrantId, string> = { storybook: 'Storybook', gauntlet: 'Gauntlet', homestead: 'Homestead', battleground: 'Battleground' };

/** One matched game: rank medal, cover, name, year and match %. */
function gameRow(ctx: Ctx, g: CardGame, cover: HTMLImageElement | null, rank: number, x: number, y: number, w: number, h: number) {
  glass(ctx, x, y, w, h, h * 0.18);
  const pad = h * 0.12;
  const ch = h - pad * 2;
  const cw = ch * 0.75;
  const cx = x + pad;
  const cy = y + pad;
  ctx.save();
  roundRect(ctx, cx, cy, cw, ch, 8);
  ctx.clip();
  if (cover) {
    // Covers are 3:4; crop to fill.
    const scale = Math.max(cw / cover.width, ch / cover.height);
    const dw = cover.width * scale;
    const dh = cover.height * scale;
    ctx.drawImage(cover, cx + (cw - dw) / 2, cy + (ch - dh) / 2, dw, dh);
  } else {
    const g2 = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
    g2.addColorStop(0, '#1c4b8f');
    g2.addColorStop(1, '#0a2552');
    ctx.fillStyle = g2;
    ctx.fillRect(cx, cy, cw, ch);
  }
  ctx.restore();
  // Rank medal over the cover's corner.
  const mr = h * 0.16;
  const mx = cx + mr * 0.55;
  const my = cy + mr * 0.55;
  const medal = [['#fff6cf', '#ffc53d', '#b4700a'], ['#ffffff', '#c9d6e6', '#6f8299'], ['#ffe2c7', '#e08a4a', '#7c3d12']][rank - 1] ?? ['#bff1ff', '#2b9df4', '#0a3a8c'];
  const mg = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.4, 1, mx, my, mr);
  mg.addColorStop(0, medal[0]);
  mg.addColorStop(0.5, medal[1]);
  mg.addColorStop(1, medal[2]);
  ctx.save();
  ctx.shadowColor = 'rgb(0 0 0 / 0.45)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = rank === 2 ? '#2a3442' : '#2b1600';
  ctx.font = `800 ${mr * 1.15}px ${DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(rank), mx, my + 1);

  // Match percent on the right.
  const pctSize = h * 0.3;
  ctx.font = `800 ${pctSize}px ${DISPLAY}`;
  const pct = `${Math.round(g.match)}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  const right = x + w - pad * 1.4;
  ctx.font = `800 ${pctSize * 0.55}px ${DISPLAY}`;
  const pw = ctx.measureText('%').width;
  ctx.fillStyle = '#8dd6ff';
  ctx.fillText('%', right, y + h * 0.5 + pctSize * 0.15);
  ctx.font = `800 ${pctSize}px ${DISPLAY}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(pct, right - pw - 2, y + h * 0.5 + pctSize * 0.15);
  const numW = ctx.measureText(pct).width + pw + 2;
  ctx.font = `700 ${pctSize * 0.38}px ${BODY}`;
  ctx.fillStyle = 'rgb(200 225 255 / 0.75)';
  ctx.textAlign = 'right';
  ctx.fillText('MATCH', right, y + h * 0.5 + pctSize * 0.15 + pctSize * 0.6);

  // Name and year.
  const tx = cx + cw + pad * 1.3;
  const maxW = right - numW - pad - tx;
  const nameSize = Math.max(h * 0.2, Math.min(h * 0.28, 18)); // readable in the short Wide rows too
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${nameSize}px ${BODY}`;
  const lines = wrapText(g.name, maxW, 2, (s) => ctx.measureText(s).width);
  const block = lines.length * nameSize * 1.15 + (g.year ? nameSize * 1.1 : 0);
  let ty = y + (h - block) / 2 + nameSize * 0.9;
  for (const line of lines) { ctx.fillText(line, tx, ty); ty += nameSize * 1.15; }
  if (g.year) {
    ctx.font = `700 ${nameSize * 0.78}px ${BODY}`;
    ctx.fillStyle = 'rgb(200 225 255 / 0.7)';
    ctx.fillText(String(g.year), tx, ty + nameSize * 0.05);
  }
}

function footer(ctx: Ctx, data: CardData, x: number, y: number, w: number, size: number, align: 'left' | 'center' | 'split' = 'split') {
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${size}px ${BODY}`;
  ctx.fillStyle = 'rgb(200 225 255 / 0.8)';
  const ask = 'What kind of player are you?';
  const site = data.site;
  if (align === 'center') {
    ctx.textAlign = 'center';
    ctx.fillText(ask, x + w / 2, y);
    ctx.font = `800 ${size * 1.05}px ${DISPLAY}`;
    ctx.fillStyle = '#8dd6ff';
    ctx.fillText(site, x + w / 2, y + size * 1.6);
    return;
  }
  ctx.textAlign = 'left';
  ctx.fillText(ask, x, y);
  ctx.font = `800 ${size * 1.05}px ${DISPLAY}`;
  ctx.fillStyle = '#8dd6ff';
  ctx.textAlign = 'right';
  ctx.fillText(site, x + w, y);
}

/** "Gauntlet · 38% Hardcore · 20% Authored" line under the title. */
const compassLine = (d: CardData) => `${d.centrist ? `Centrist, leaning ${d.quadrant.name}` : d.quadrant.name} · ${d.xText} · ${d.yText}`;

function quadrantLine(ctx: Ctx, d: CardData, x: number, y: number, size: number, maxW: number, align: CanvasTextAlign = 'left') {
  const hue = QUAD_HUE[d.quadrant.id];
  ctx.font = `800 ${size}px ${BODY}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const text = fitText(compassLine(d), maxW - size * 1.4, (s) => ctx.measureText(s).width);
  const tw = ctx.measureText(text).width;
  const startX = align === 'center' ? x - (tw + size * 1.2) / 2 : x;
  ctx.fillStyle = `hsl(${hue} 85% 62%)`;
  ctx.beginPath();
  ctx.arc(startX + size * 0.4, y, size * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e6f4ff';
  ctx.textAlign = 'left';
  ctx.fillText(text, startX + size * 1.2, y + 1);
}

/** "Closest archetype: The Lore Hunter · 84%" with the archetype's orb. */
function archetypeLine(ctx: Ctx, d: CardData, icon: HTMLImageElement | null, x: number, y: number, size: number, maxW: number, align: 'left' | 'center' = 'left') {
  const a = d.archetype;
  if (!a) return;
  const r = size * 0.75;
  const pre = 'Closest archetype: ';
  const pct = ` · ${Math.round(a.match)}%`;
  ctx.font = `700 ${size}px ${BODY}`;
  const preW = ctx.measureText(pre).width;
  ctx.font = `800 ${size}px ${BODY}`;
  const name = fitText(a.name, maxW - r * 2 - size * 0.5 - preW - ctx.measureText(pct).width, (s) => ctx.measureText(s).width);
  const nameW = ctx.measureText(name).width;
  const pctW = ctx.measureText(pct).width;
  const total = r * 2 + size * 0.5 + preW + nameW + pctW;
  let cx = align === 'center' ? x - total / 2 : x;
  iconOrb(ctx, cx + r, y, r, a.hue, icon);
  cx += r * 2 + size * 0.5;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${size}px ${BODY}`;
  ctx.fillStyle = 'rgb(200 225 255 / 0.8)';
  ctx.fillText(pre, cx, y + 1);
  cx += preW;
  ctx.font = `800 ${size}px ${BODY}`;
  ctx.fillStyle = `hsl(${a.hue} 90% 82%)`;
  ctx.fillText(name, cx, y + 1);
  cx += nameW;
  ctx.fillStyle = '#e6f4ff';
  ctx.fillText(pct, cx, y + 1);
}

function drawWide(ctx: Ctx, d: CardData, a: Assets) {
  const W = 1200;
  const H = 675;
  const M = 48;
  brand(ctx, M, 34, 1);
  const cmpSize = d.archetype ? 440 : 470;
  const cmpX = W - M - cmpSize;
  const cmpY = 104;
  glass(ctx, cmpX - 16, cmpY - 16, cmpSize + 32, cmpSize + 32, 30);
  compass(ctx, d, cmpX, cmpY, cmpSize, a.archIcon);
  archetypeLine(ctx, d, a.archIcon, cmpX + cmpSize / 2, cmpY + cmpSize + 46, 17, cmpSize + 32, 'center');
  const leftW = cmpX - 16 - M - 36;
  pill(ctx, 'Player type', M, 104, 15);
  const afterTitle = titleBlock(ctx, d.title, M, 148, leftW, [64, 58, 52, 46, 40], 2);
  emblems(ctx, d.emblems, a.icons, M, afterTitle + 4, 19);
  quadrantLine(ctx, d, M, afterTitle + 80, 19, leftW);
  const rowsTop = afterTitle + 108;
  const rowGap = 10;
  const rowH = Math.min(92, (H - 64 - rowsTop - rowGap * 2) / 3);
  d.games.slice(0, 3).forEach((g, i) => gameRow(ctx, g, a.covers[i], i + 1, M, rowsTop + i * (rowH + rowGap), leftW, rowH));
  footer(ctx, d, M, H - 34, W - M * 2, 19);
}

function drawSquare(ctx: Ctx, d: CardData, a: Assets) {
  const W = 1080;
  const H = 1080;
  const M = 60;
  brand(ctx, M, 50, 1.15);
  pill(ctx, 'Player type', M, 132, 17);
  const afterTitle = titleBlock(ctx, d.title, M, 178, W - M * 2, [84, 76, 68, 60, 52], 2);
  emblems(ctx, d.emblems, a.icons, M, afterTitle + 6, 22);
  quadrantLine(ctx, d, M, afterTitle + 92, 22, W - M * 2);
  archetypeLine(ctx, d, a.archIcon, M, afterTitle + 134, 22, W - M * 2);
  const top = afterTitle + (d.archetype ? 176 : 136);
  const bottom = H - 100;
  const cmpSize = Math.min(470, bottom - top - 32);
  glass(ctx, M, top, cmpSize + 32, cmpSize + 32, 30);
  compass(ctx, d, M + 16, top + 16, cmpSize, a.archIcon);
  const listX = M + cmpSize + 32 + 24;
  const listW = W - M - listX;
  const gap = 14;
  const rowH = Math.min(170, (cmpSize + 32 - gap * 2) / 3);
  const listTop = top + (cmpSize + 32 - (rowH * 3 + gap * 2)) / 2;
  d.games.slice(0, 3).forEach((g, i) => gameRow(ctx, g, a.covers[i], i + 1, listX, listTop + i * (rowH + gap), listW, rowH));
  footer(ctx, d, M, H - 56, W - M * 2, 24);
}

function drawStory(ctx: Ctx, d: CardData, a: Assets) {
  const W = 1080;
  const H = 1920;
  const M = 72;
  const scale = 1.3;
  // Centered brand.
  ctx.font = `italic 800 ${30 * scale}px ${DISPLAY}`;
  const bw = 40 * scale + 14 * scale + ctx.measureText('QUESTLINE').width;
  brand(ctx, (W - bw) / 2, 96, scale);
  ctx.font = `800 ${22}px ${BODY}`;
  ctx.letterSpacing = '2.6px';
  const pw = ctx.measureText('PLAYER TYPE').width + 22 * 1.6;
  ctx.letterSpacing = '0px';
  pill(ctx, 'Player type', (W - pw) / 2, 206, 22);
  const afterTitle = titleBlock(ctx, d.title, W / 2, 262, W - M * 2, [108, 98, 88, 78, 68], 2, 'center');
  emblems(ctx, d.emblems, a.icons, M, afterTitle + 6, 28, 'center', W - M * 2);
  quadrantLine(ctx, d, W / 2, afterTitle + 120, 28, W - M * 2, 'center');
  archetypeLine(ctx, d, a.archIcon, W / 2, afterTitle + 172, 28, W - M * 2, 'center');

  // Bottom up: footer, then the 3 games, then the compass fills what is left.
  const footerY = H - 120;
  const rowH = 124;
  const gap = 14;
  const rowsTop = footerY - 56 - (rowH * 3 + gap * 2);
  const headingY = rowsTop - 22;
  const cmpTop = afterTitle + (d.archetype ? 218 : 168);
  const frame = Math.min(W - M * 2, headingY - 64 - cmpTop);
  const cmpSize = frame - 40;
  glass(ctx, (W - frame) / 2, cmpTop, frame, frame, 36);
  compass(ctx, d, (W - cmpSize) / 2, cmpTop + 20, cmpSize, a.archIcon);
  ctx.font = `800 ${34}px ${DISPLAY}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('My top 3 games', M, headingY);
  d.games.slice(0, 3).forEach((g, i) => gameRow(ctx, g, a.covers[i], i + 1, M, rowsTop + i * (rowH + gap), W - M * 2, rowH));
  footer(ctx, d, 0, footerY, W, 30, 'center');
}

const DRAW: Record<CardFormat, (ctx: Ctx, d: CardData, a: Assets) => void> = { wide: drawWide, square: drawSquare, story: drawStory };

/** Draws the card for one format onto a new canvas. */
export async function renderCard(data: CardData, format: CardFormat): Promise<HTMLCanvasElement> {
  const [assets] = await Promise.all([loadAssets(data), loadFonts()]);
  const { w, h } = CARD_FORMATS[format];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  background(ctx, w, h);
  DRAW[format](ctx, data, assets);
  return canvas;
}

export const canvasBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the image'))), 'image/png'));
