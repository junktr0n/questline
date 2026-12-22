import { readFileSync, writeFileSync } from 'node:fs';
import umapJs from 'umap-js';
import { AXIS_IDS } from '../src/data/axes';
import { GENRE_FAMILIES, GENRES, inGenre } from '../src/data/genres';
import { mainFamily, type GalaxyData, type Vec3 } from '../src/galaxyMath';
import type { Game } from '../src/types';

/**
 * Gives every game a fixed star position in the galaxy: public/galaxy.json.
 * Games with similar 12-axis profiles and genres land close together (UMAP, 2D), and Mood lifts
 * intense games above the plane and drops cozy ones below it.
 * Run `npm run build-galaxy` after anything that changes the games or their scores.
 */
const { UMAP } = umapJs as unknown as typeof import('umap-js');
const url = (name: string) => new URL(`../public/${name}`, import.meta.url);
const games = JSON.parse(readFileSync(url('games.json'), 'utf8')) as Game[];

// Fixed seed, so the same data always gives the same sky.
let seed = 7;
const random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

const FAMILY_PULL = 0.5;
const GENRE_PULL = 0.25; // on top of the family, so narrow genres clump inside it
const RADIUS = 11;

const flat = new UMAP({ nComponents: 2, nNeighbors: 15, minDist: 0.15, nEpochs: 300, random }).fit(games.map((g) => [
  ...AXIS_IDS.map((id) => g.axes[id] / 50),
  ...GENRE_FAMILIES.map(({ name }) => (inGenre(g, name) ? FAMILY_PULL : 0)),
  ...GENRES.map((name) => (g.genres.includes(name) ? GENRE_PULL : 0)),
]));

const median = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
const mid = [0, 1].map((k) => median(flat.map((p) => p[k])));
const radii = flat.map((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1])).sort((a, b) => a - b);
const scale = RADIUS / radii[Math.floor(radii.length * 0.98)];

const stars: Record<string, Vec3> = {};
games.forEach((g, i) => {
  const x = (flat[i][0] - mid[0]) * scale;
  const z = (flat[i][1] - mid[1]) * scale;
  const y = (g.axes.mood - 50) / 45 + (random() - 0.5) * 0.6;
  stars[g.id] = [x, y, z].map((v) => Math.round(v * 100)) as Vec3;
});

// Family names sit where most of that family's stars crowd together.
const labels: Record<string, Vec3> = {};
for (const { name } of GENRE_FAMILIES) {
  const own = games.filter((g) => mainFamily(g).name === name).map((g) => stars[g.id]);
  let most = -1;
  for (const p of own) {
    const near = own.filter((q) => Math.hypot(p[0] - q[0], p[2] - q[2]) < 120).length;
    if (near > most) { most = near; labels[name] = p; }
  }
}

const out: GalaxyData = { stars, labels };
writeFileSync(url('galaxy.json'), JSON.stringify(out));
console.log(`Placed ${games.length} stars and ${Object.keys(labels).length} genre labels.`);
