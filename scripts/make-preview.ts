/**
 * Draws public/preview.png, the picture that shows up when someone shares a Questline link
 * on Discord, Reddit, X, iMessage and the like (the og:image in index.html).
 *
 * It uses the same island drawing as the logo in the page header, so the two always match.
 * Run it again after changing the logo or the wording below:
 *
 *   npm install --no-save @napi-rs/canvas
 *   npx tsx scripts/make-preview.ts <folder with the Exo 2 and Nunito .ttf files>
 *
 * The canvas library is left out of package.json on purpose, so the site's build and tests
 * don't have to download it. The fonts come from Google Fonts (both are free to use).
 */
import { writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas, GlobalFonts, type SKRSContext2D } from '@napi-rs/canvas';
import { drawMapLogo } from '../src/mapLogo';

const W = 1200;
const H = 630;

const fontDir = process.argv[2];
if (!fontDir) throw new Error('Pass the folder that holds the Exo 2 and Nunito .ttf files.');
for (const file of readdirSync(fontDir).filter((f) => f.endsWith('.ttf'))) {
  GlobalFonts.registerFromPath(join(fontDir, file));
}

const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');

// Background: the site's dark theme, which reads well in both light and dark chat apps.
const sky = ctx.createLinearGradient(0, 0, 0, H);
sky.addColorStop(0, '#030b1f');
sky.addColorStop(1, '#0b3a7a');
ctx.fillStyle = sky;
ctx.fillRect(0, 0, W, H);
const glow = ctx.createRadialGradient(W * 0.72, H * 0.42, 20, W * 0.72, H * 0.42, 420);
glow.addColorStop(0, 'rgba(70, 150, 255, 0.38)');
glow.addColorStop(1, 'rgba(70, 150, 255, 0)');
ctx.fillStyle = glow;
ctx.fillRect(0, 0, W, H);

// A few stars, placed the same way every run.
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
for (let i = 0; i < 90; i++) {
  const x = rand() * W, y = rand() * H * 0.8, r = 0.6 + rand() * 1.4;
  ctx.fillStyle = `rgba(255, 255, 255, ${0.15 + rand() * 0.45})`;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// The island, drawn on its own canvas because drawMapLogo clears what it draws on.
const LOGO = 470;
const logo = createCanvas(LOGO, LOGO);
drawMapLogo(logo.getContext('2d') as unknown as CanvasRenderingContext2D, LOGO, LOGO, 0.55);
ctx.save();
ctx.shadowColor = 'rgba(63, 184, 255, 0.45)';
ctx.shadowBlur = 40;
ctx.drawImage(logo, W - LOGO - 25, (H - LOGO) / 2 + 10);
ctx.restore();

// Wordmark in the header's chrome lettering.
const title = (c: SKRSContext2D, x: number, y: number) => {
  c.font = 'italic 800 118px "Exo 2"';
  const chrome = c.createLinearGradient(0, y - 100, 0, y + 10);
  chrome.addColorStop(0, '#ffffff');
  chrome.addColorStop(0.46, '#dff2ff');
  chrome.addColorStop(0.54, '#86cbff');
  chrome.addColorStop(1, '#e8f6ff');
  c.save();
  c.shadowColor = 'rgba(63, 184, 255, 0.6)';
  c.shadowBlur = 24;
  c.fillStyle = chrome;
  c.fillText('Questline', x, y);
  c.restore();
};
const LEFT = 80;
title(ctx, LEFT, 250);

ctx.fillStyle = '#eef6ff';
ctx.font = '800 44px "Exo 2"';
ctx.fillText('What kind of player are you?', LEFT, 340);

ctx.fillStyle = '#b9dcff';
ctx.font = '700 30px Nunito';
ctx.fillText('A quick quiz that matches you to games', LEFT, 400);
ctx.fillText('from a library of 5,000.', LEFT, 442);

// A pill like the site's buttons.
const pill = { x: LEFT, y: 490, w: 330, h: 62 };
const pg = ctx.createLinearGradient(0, pill.y, 0, pill.y + pill.h);
pg.addColorStop(0, '#3fb8ff');
pg.addColorStop(1, '#1688df');
ctx.fillStyle = pg;
ctx.beginPath();
ctx.roundRect(pill.x, pill.y, pill.w, pill.h, pill.h / 2);
ctx.fill();
ctx.fillStyle = '#ffffff';
ctx.font = '800 28px "Exo 2"';
ctx.textAlign = 'center';
ctx.fillText('Free · No sign-up', pill.x + pill.w / 2, pill.y + 41);

writeFileSync(new URL('../public/preview.png', import.meta.url), canvas.toBuffer('image/png'));
console.log('Wrote public/preview.png');
