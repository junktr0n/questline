import {
  BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DirectionalLight,
  Float32BufferAttribute, Fog, Group, HemisphereLight, IcosahedronGeometry, Matrix4, Mesh, MeshDepthMaterial, MeshStandardMaterial,
  OctahedronGeometry, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PointLight, Quaternion, RGBADepthPacking, Scene, ShaderMaterial,
  SphereGeometry, TorusGeometry, TubeGeometry, Vector3, WebGLRenderer, ACESFilmicToneMapping, Euler,
  type Material,
} from 'three';
import { distanceToPath, heightAt, random, shoreRadius, slopeAt, villageSize, TRACK_AT, TRACK_HALF, type IslandPlan, type Site, type Spot } from './island';

/*
 * Draws the island planned by src/island.ts. This file pulls in three.js, so it is its own
 * download and only the results page asks for it.
 *
 * Everything that stands still is merged into one mesh (see Batch), which keeps phones fast.
 * Each prop remembers its foot and a delay, and the vertex shader pops it up during the reveal.
 */

const RISE_SECONDS = 2.4;
const POP_START = 1.5;
/** When the last prop has popped up. */
const REVEAL_SECONDS = 4.2;

type Paint = string | Color;
type Vec = [number, number, number];

interface Look { rot?: Vec; scale?: number | Vec; glow?: number }

/** Collects small shapes and merges them into one mesh with per-corner colors. */
class Batch {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private glow: number[] = [];
  private foot: number[] = [];
  private delay: number[] = [];
  private frame = new Matrix4();
  private pivot: Vec = [0, 0, 0];
  private wait = 0;

  /** Start a new prop: later shapes are placed relative to this spot and pop up together. */
  at(x: number, y: number, z: number, turn = 0, size = 1, wait = 0): this {
    this.frame.compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(0, turn, 0)), new Vector3(size, size, size));
    this.pivot = [x, y, z];
    this.wait = wait;
    return this;
  }

  add(shape: BufferGeometry, paint: Paint, x: number, y: number, z: number, { rot = [0, 0, 0], scale = 1, glow = 0 }: Look = {}): this {
    const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
    const m = new Matrix4()
      .compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(...rot)), new Vector3(s[0], s[1], s[2]))
      .premultiply(this.frame);
    const g = shape.index ? shape.toNonIndexed() : shape.clone();
    g.applyMatrix4(m);
    const p = g.attributes.position, n = g.attributes.normal;
    const c = new Color(paint);
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(c.r, c.g, c.b);
      this.glow.push(glow);
      this.foot.push(...this.pivot);
      this.delay.push(this.wait);
    }
    g.dispose();
    return this;
  }

  mesh(material: Material, depth?: Material): Mesh {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.col, 3));
    g.setAttribute('aGlow', new Float32BufferAttribute(this.glow, 1));
    g.setAttribute('aFoot', new Float32BufferAttribute(this.foot, 3));
    g.setAttribute('aDelay', new Float32BufferAttribute(this.delay, 1));
    const mesh = new Mesh(g, material);
    if (depth) {
      mesh.customDepthMaterial = depth;
      mesh.castShadow = true;
    }
    mesh.receiveShadow = true;
    // Props grow in the shader, so their real size is not known here.
    mesh.frustumCulled = false;
    return mesh;
  }
}

/** Blend three colors: cozy, in between, intense. */
function mood3(cozy: string, middle: string, intense: string, t: number): Color {
  return t < 0.5 ? new Color(cozy).lerp(new Color(middle), t * 2) : new Color(middle).lerp(new Color(intense), t * 2 - 1);
}
const mix = (a: Paint, b: Paint, t: number) => new Color(a).lerp(new Color(b), t);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const ease = (t: number) => 1 - (1 - clamp(t, 0, 1)) ** 3;

const SKY_VERTEX = 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const SKY_FRAGMENT = `
uniform vec3 top; uniform vec3 middle; uniform vec3 low; varying vec3 vDir;
void main() {
  float h = normalize(vDir).y;
  vec3 c = h > 0.0 ? mix(middle, top, smoothstep(0.0, 0.42, h)) : middle;
  c = mix(low, c, smoothstep(-0.02, 0.13, h));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

export interface IslandView {
  /** Turn and zoom to a spot, or back to the whole island. */
  focus: (spot: Spot | null) => void;
  dispose: () => void;
}

export interface IslandOptions {
  /** No movement by itself: the island is simply there. */
  still: boolean;
  /** Someone tapped or clicked the picture, at this trait's spot or at nothing. */
  onPick: (index: number | null) => void;
}

/** Throws when the browser has no WebGL. */
export function mountIsland(canvas: HTMLCanvasElement, plan: IslandPlan, options: IslandOptions): IslandView {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new Scene();
  const { mood, art } = plan;
  const rnd = random(plan.seed ^ 0x51ab);
  const time = { value: 0 }; // for waves
  const reveal = { value: options.still ? 99 : 0 };

  /** Stylized players get punchy candy colors, realistic ones natural, muted colors. */
  const tint = (c: Paint) => {
    const out = new Color(c);
    const hsl = { h: 0, s: 0, l: 0 };
    out.getHSL(hsl);
    return out.setHSL(hsl.h, clamp(hsl.s * (0.7 + art * 0.52), 0, 1), clamp(hsl.l * (0.93 + art * 0.1), 0, 1));
  };

  // ---------- Sky and light ----------

  const horizon = tint(mood3('#c4ecff', '#ffdcae', '#8a4058', mood));
  const sky = new Mesh(new SphereGeometry(150, 24, 16), new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    vertexShader: SKY_VERTEX,
    fragmentShader: SKY_FRAGMENT,
    uniforms: {
      top: { value: tint(mood3('#2f9ce8', '#5a86cf', '#1a1238', mood)) },
      middle: { value: tint(mood3('#8fd6fb', '#f6c9a4', '#5a2a5c', mood)) },
      low: { value: horizon },
    },
  }));
  scene.add(sky);
  scene.fog = new Fog(horizon, 40, 95);
  scene.add(new HemisphereLight(mood3('#e2f4ff', '#ffe6cf', '#9488dc', mood), mood3('#8fa060', '#9a7a58', '#5a3448', mood), 1.55 + mood * 0.55));
  const sun = new DirectionalLight(mood3('#fff2d2', '#ffd09a', '#ffa878', mood), 2.9 + mood * 0.7);
  sun.position.set(-13, 17, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  // ---------- Materials ----------

  const popUp = (shader: { vertexShader: string; uniforms: Record<string, unknown> }) => {
    shader.uniforms.uReveal = reveal;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aFoot; attribute float aDelay; uniform float uReveal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float pop = clamp((uReveal - aDelay) / 0.6, 0.0, 1.0);
        float back = pop - 1.0;
        transformed = aFoot + (transformed - aFoot) * (1.0 + 2.7 * back * back * back + 1.7 * back * back);`);
  };
  const props = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });
  props.onBeforeCompile = (shader) => {
    popUp(shader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow;')
      .replace('#include <begin_vertex>', 'vGlow = aGlow;\n#include <begin_vertex>');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vGlow;');
  };
  const propsDepth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  propsDepth.onBeforeCompile = popUp;

  /** Rises from the sea during the reveal. */
  const island = new Group();
  scene.add(island);

  // ---------- Land ----------

  const ground = (x: number, z: number) => heightAt(plan, x, z);
  const half = plan.radius * 1.14 + (plan.islets.length ? 4.4 : 1);
  const cells = Math.round(half * 11);
  {
    const plane = new PlaneGeometry(half * 2, half * 2, cells, cells);
    plane.rotateX(-Math.PI / 2);
    const p = plane.attributes.position as BufferAttribute;
    const step = (half * 2) / cells;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + (rnd() - 0.5) * step * 0.55, z = p.getZ(i) + (rnd() - 0.5) * step * 0.55;
      p.setXYZ(i, x, ground(x, z), z);
    }
    const g = plane.toNonIndexed();
    g.computeVertexNormals();
    const q = g.attributes.position, n = g.attributes.normal;
    const grassA = tint(mood3('#74c94a', '#93b04a', '#6d7a4e', mood)), grassB = tint(mood3('#a4de60', '#c3bd5a', '#948654', mood));
    const rock = tint(mood3('#a89f95', '#a58a78', '#5a4658', mood)), sand = tint(mood3('#f6e2a6', '#f0cb92', '#b07f62', mood));
    const snow = tint(mood3('#ffffff', '#fff0e2', '#8c7488', mood)), scorched = new Color('#3b2a34');
    const col: number[] = [];
    const keep: number[] = [];
    for (let i = 0; i < q.count; i += 3) {
      const y = (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3;
      if (y < -1.3) continue; // sea floor nobody sees
      const x = (q.getX(i) + q.getX(i + 1) + q.getX(i + 2)) / 3, z = (q.getZ(i) + q.getZ(i + 1) + q.getZ(i + 2)) / 3;
      const steep = n.getY(i);
      const fromPeak = Math.hypot(x - plan.peak.x, z - plan.peak.z);
      let c = y < 0.13 ? sand : steep < 0.68 || (y > 3.1 && plan.peak.height > 2.5) ? rock : mix(grassA, grassB, rnd());
      if (plan.volcano && c === rock) c = mix(scorched, rock, clamp(fromPeak / 2.6, 0, 1));
      else if (y > 3.7 && steep > 0.5) c = snow;
      const light = (rnd() - 0.5) * 0.035;
      const shade = c.clone().offsetHSL(0, 0, light);
      for (let k = 0; k < 3; k++) {
        keep.push(q.getX(i + k), q.getY(i + k), q.getZ(i + k));
        col.push(shade.r, shade.g, shade.b);
      }
    }
    const land = new BufferGeometry();
    land.setAttribute('position', new Float32BufferAttribute(keep, 3));
    land.setAttribute('color', new Float32BufferAttribute(col, 3));
    land.computeVertexNormals();
    const mesh = new Mesh(land, new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }));
    mesh.castShadow = mesh.receiveShadow = true;
    island.add(mesh);
  }

  // ---------- Sea ----------
  {
    const n = 120, reach = 110;
    const g = new PlaneGeometry(2, 2, n, n);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as BufferAttribute;
    const deep = tint(mood3('#2b9fd6', '#3b86b0', '#3a2f66', mood)), shallow = tint(mood3('#8fe9e4', '#a5dcc8', '#8a5a86', mood));
    const col: number[] = [];
    // Small cells near the island, wide ones towards the horizon.
    const spread = (v: number) => Math.sign(v) * (Math.abs(v) * 15 + Math.abs(v) ** 5 * (reach - 15));
    for (let i = 0; i < p.count; i++) {
      const jitter = 0.6 / n;
      const x = spread(p.getX(i) + (rnd() - 0.5) * jitter), z = spread(p.getZ(i) + (rnd() - 0.5) * jitter);
      p.setXYZ(i, x, 0, z);
      const depth = Math.hypot(x, z) < half * 1.3 ? ground(x, z) : -1.5;
      const c = mix(deep, shallow, clamp(1 + (depth - 0.02) / 0.85, 0, 1) ** 1.6);
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    const m = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.55, metalness: 0, transparent: true, opacity: 0.92 });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = time;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          transformed.y += 0.045 * sin(position.x * 1.7 + uTime * 0.9) + 0.045 * sin(position.z * 2.1 - uTime * 0.7 + position.x * 0.8);`);
    };
    const sea = new Mesh(g, m);
    sea.receiveShadow = true;
    scene.add(sea);
  }

  // ---------- Building blocks ----------

  const box = new BoxGeometry(1, 1, 1);
  const tube = new CylinderGeometry(1, 1, 1, 10);
  const taper = new CylinderGeometry(0.72, 1, 1, 8);
  const cone = new ConeGeometry(1, 1, 8);
  const roof = new ConeGeometry(1, 1, 4);
  const ball = new IcosahedronGeometry(1, 1);
  const stone = new IcosahedronGeometry(1, 0);
  const gem = new OctahedronGeometry(1);
  const ring = new TorusGeometry(1, 0.13, 6, 28);
  const still = new Batch();
  const ticks: ((t: number) => void)[] = [];
  /** Keep trees and stones off these spots. */
  const taken: [number, number, number][] = plan.sites.map((s) => [s.x, s.z, s.r]);
  const dusk = clamp((mood - 0.35) / 0.4, 0, 1);
  const windowGlow = 0.35 + dusk * 1.9;

  // The camera's side of the island: facing the mountain, with everything else in front of it.
  const front = Math.atan2(-plan.peak.x, -plan.peak.z);

  /** The direction a spot is best seen from: from the coast, unless a hill or a landmark is in the way. */
  const bestTurn = (s: Spot): number => {
    const onPeak = Math.hypot(s.x - plan.peak.x, s.z - plan.peak.z) < 1;
    const out = onPeak ? front : Math.atan2(s.x, s.z);
    let best = out, bestCost = Infinity;
    for (let i = 0; i < 24; i++) {
      const off = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.13;
      const ux = Math.sin(out + off), uz = Math.cos(out + off);
      let cost = Math.abs(off) * 1.1;
      for (let d = s.r + 0.4; d < 7; d += 0.4) cost += Math.max(0, ground(s.x + ux * d, s.z + uz * d) - s.y - s.tall * 0.3 - d * 0.4);
      for (const o of plan.sites) {
        const dx = o.x - s.x, dz = o.z - s.z, along = dx * ux + dz * uz;
        if (along < 0.5) continue;
        const aside = Math.abs(dx * uz - dz * ux);
        const blocks = o.y + o.tall - s.y - along * 0.42;
        if (blocks > 0.2) cost += blocks * Math.max(0, o.r + s.r * 0.7 - aside);
      }
      if (cost < bestCost) { bestCost = cost; best = out + off; }
    }
    return best;
  };
  const views = new Map(plan.traits.flatMap((t) => (t.spot ? [[t.spot, bestTurn(t.spot)] as const] : [])));

  /** Props appear from the middle of the island outwards. */
  const wait = (x: number, z: number) => POP_START + (Math.hypot(x, z) / (plan.radius * 1.5)) * 1.5 + rnd() * 0.3;
  const put = (x: number, z: number, turn = 0, size = 1, y = ground(x, z)) => still.at(x, y, z, turn, size, wait(x, z));
  /** A moving part with its own origin. */
  const moving = (x: number, y: number, z: number, turn: number, size: number, build: (b: Batch) => void): Group => {
    const b = new Batch().at(0, 0, 0, 0, 1, wait(x, z) + 0.25);
    build(b);
    const g = new Group();
    g.position.set(x, y, z);
    g.rotation.y = turn;
    g.scale.setScalar(size);
    g.add(b.mesh(props));
    island.add(g);
    return g;
  };
  /** A point beside a site, in the site's own directions (z points at the coast). */
  const beside = (s: Site, dx: number, dz: number): [number, number] => {
    const a = Math.atan2(s.x, s.z);
    return [s.x + dx * Math.cos(a) + dz * Math.sin(a), s.z - dx * Math.sin(a) + dz * Math.cos(a)];
  };

  const ROOFS = ['#e0573a', '#ec9a35', '#4b8bd4', '#c24a7c', '#3fa58a'];
  const house = (x: number, z: number, turn: number, size: number, color: string, y?: number) => {
    put(x, z, turn, size, y)
      .add(box, tint('#f8ecd6'), 0, 0.26, 0, { scale: [0.74, 0.62, 0.6] })
      .add(roof, tint(color), 0, 0.8, 0, { rot: [0, Math.PI / 4, 0], scale: [0.66, 0.5, 0.6] })
      .add(box, tint('#7b5136'), -0.16, 0.18, 0.3, { scale: [0.16, 0.34, 0.03] })
      .add(box, '#ffd36a', 0.16, 0.32, 0.3, { scale: [0.17, 0.17, 0.03], glow: windowGlow })
      .add(box, tint('#a07a68'), 0.2, 0.95, -0.12, { scale: [0.1, 0.34, 0.1] });
  };
  const fire = (x: number, y: number, z: number, size: number) => {
    const g = moving(x, y, z, 0, size, (b) => b
      .add(cone, '#ff6a1c', 0, 0.3, 0, { scale: [0.2, 0.62, 0.2], glow: 1.6 })
      .add(cone, '#ffc53a', 0, 0.22, 0.02, { scale: [0.13, 0.42, 0.13], glow: 2.2 }));
    ticks.push((t) => { g.scale.set(size, size * (1 + 0.16 * Math.sin(t * 9) + 0.1 * Math.sin(t * 14.3)), size); g.rotation.y = t * 1.4; });
  };
  const banner = (b: Batch, x: number, y: number, z: number, h: number, color: Paint) => b
    .add(tube, '#6e5a4a', x, y + h / 2, z, { scale: [0.03, h, 0.03] })
    .add(box, color, x + 0.17, y + h - 0.15, z, { scale: [0.32, 0.24, 0.03] });
  const pine = (x: number, z: number, size: number, color: Paint) => put(x, z, rnd() * 6, size)
    .add(tube, tint('#6e4a30'), 0, 0.12, 0, { scale: [0.05, 0.34, 0.05] })
    .add(cone, color, 0, 0.48, 0, { scale: [0.29, 0.56, 0.29] })
    .add(cone, color, 0, 0.8, 0, { scale: [0.21, 0.5, 0.21] });

  // ---------- Landmarks ----------

  const build: Record<Site['kind'], (s: Site, turn: number) => void> = {
    village(s) {
      const n = villageSize(s.strength);
      put(s.x, s.z).add(tube, tint('#d8c3a0'), 0, 0.02, 0, { scale: [0.36, 0.06, 0.36] })
        .add(tube, tint('#a9a2a0'), 0, 0.14, 0, { scale: [0.17, 0.26, 0.17] })
        .add(tube, tint('#3f9fd8'), 0, 0.25, 0, { scale: [0.13, 0.06, 0.13] })
        .add(cone, tint('#c24a3c'), 0, 0.62, 0, { scale: [0.26, 0.2, 0.26] })
        .add(tube, '#6e4a30', -0.13, 0.4, 0, { scale: [0.02, 0.4, 0.02] }).add(tube, '#6e4a30', 0.13, 0.4, 0, { scale: [0.02, 0.4, 0.02] });
      // Two rings of houses, all facing the well.
      const inner = Math.min(n, n <= 6 ? n : 5);
      for (let i = 0; i < n; i++) {
        const out = i >= inner;
        const a = out ? ((i - inner) / (n - inner)) * Math.PI * 2 + 0.5 : (i / inner) * Math.PI * 2;
        const d = s.r * (out ? 1.0 : 0.56);
        house(s.x + Math.sin(a) * d, s.z + Math.cos(a) * d, a + Math.PI, 0.6 + rnd() * 0.1, ROOFS[i % ROOFS.length], s.y);
      }
    },
    cabin(s, turn) {
      put(s.x, s.z, turn, 1.05)
        .add(box, tint('#9a6a44'), 0, 0.26, 0, { scale: [0.86, 0.6, 0.64] })
        .add(roof, tint('#4d6b4a'), 0, 0.82, 0, { rot: [0, Math.PI / 4, 0], scale: [0.76, 0.56, 0.66] })
        .add(box, '#5f4029', -0.18, 0.2, 0.32, { scale: [0.18, 0.4, 0.03] })
        .add(box, '#ffd36a', 0.2, 0.32, 0.32, { scale: [0.2, 0.2, 0.03], glow: windowGlow + 0.4 })
        .add(box, tint('#a59a94'), 0.26, 0.95, -0.12, { scale: [0.13, 0.46, 0.13] });
      const [fx, fz] = beside(s, -0.55, 0.42);
      put(fx, fz).add(stone, tint('#8d8580'), 0, 0.02, 0, { scale: [0.17, 0.07, 0.17] });
      fire(fx, s.y, fz, 0.5);
      // Smoke from the chimney.
      const [sx, sz] = beside(s, 0.27, -0.13);
      for (let i = 0; i < 3; i++) {
        const puff = moving(sx, s.y + 1.3, sz, 0, 0.1, (b) => b.add(ball, '#f4f1ee', 0, 0, 0));
        ticks.push((t) => { const k = (t * 0.25 + i / 3) % 1; puff.position.set(sx + k * 0.35, s.y + 1.2 + k * 1.1, sz); puff.scale.setScalar(0.15 * Math.sin(k * Math.PI) + 0.001); });
      }
    },
    arena(s, turn) {
      const b = put(s.x, s.z, turn, s.r);
      b.add(tube, tint('#e4c992'), 0, 0.03, 0, { scale: [0.62, 0.06, 0.62] });
      const n = 22;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        if (Math.abs(Math.sin(a / 2)) < 0.13) continue; // the gate
        const paint = tint(i % 2 ? '#ded5c8' : '#c9bfb4');
        b.add(box, paint, Math.sin(a) * 0.7, 0.11, Math.cos(a) * 0.7, { rot: [0, a, 0], scale: [0.21, 0.24, 0.14] });
        b.add(box, paint, Math.sin(a) * 0.85, 0.24, Math.cos(a) * 0.85, { rot: [0, a, 0], scale: [0.26, 0.5, 0.14] });
        if (i % 2) b.add(box, paint, Math.sin(a) * 0.9, 0.55, Math.cos(a) * 0.9, { rot: [0, a, 0], scale: [0.13, 0.16, 0.1] });
      }
      for (const [i, a] of [0.75, 2.2, 4.08, 5.5].entries()) banner(b, Math.sin(a) * 0.88, 0.45, Math.cos(a) * 0.88, 0.75, i < 2 ? '#2f7de0' : '#e0403a');
      // The two rivals circle each other.
      const fighters = moving(s.x, s.y + 0.05 * s.r, s.z, turn, s.r, (m) => {
        for (const [x, c] of [[-0.2, '#2f7de0'], [0.2, '#e0403a']] as const) {
          m.add(taper, c, x, 0.13, 0, { scale: [0.075, 0.2, 0.075] }).add(ball, '#ffd9b5', x, 0.28, 0, { scale: 0.062 });
        }
      });
      ticks.push((t) => { fighters.rotation.y = turn + t * 0.9; fighters.position.y = s.y + s.r * (0.05 + 0.05 * Math.abs(Math.sin(t * 4))); });
    },
    bonfire(s, turn) {
      const b = put(s.x, s.z, turn);
      b.add(tube, tint('#d8c3a0'), 0, 0.01, 0, { scale: [0.7, 0.05, 0.7] });
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        b.add(stone, tint('#8d8580'), Math.sin(a) * 0.23, 0.06, Math.cos(a) * 0.23, { scale: 0.075 });
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        b.add(tube, tint('#8a5a36'), Math.sin(a) * 0.55, 0.08, Math.cos(a) * 0.55, { rot: [0, a, Math.PI / 2], scale: [0.065, 0.36, 0.065] });
        if (i % 3 === 2) continue;
        b.add(taper, tint(ROOFS[i % 5]), Math.sin(a) * 0.55, 0.23, Math.cos(a) * 0.55, { scale: [0.07, 0.2, 0.07] })
          .add(ball, '#ffd9b5', Math.sin(a) * 0.55, 0.37, Math.cos(a) * 0.55, { scale: 0.065 });
      }
      fire(s.x, s.y, s.z, 0.95);
    },
    temple(s, turn) {
      const marble = tint('#efe6d6'), old = tint('#d8cbb6');
      const b = put(s.x, s.z, turn, 0.85 + s.strength * 0.25);
      b.add(box, old, 0, 0.06, 0, { scale: [1.5, 0.12, 1.7] }).add(box, marble, 0, 0.17, 0, { scale: [1.3, 0.12, 1.5] });
      for (const x of [-0.5, 0.5]) for (let i = 0; i < 4; i++) {
        const broken = x > 0 && i === 3;
        const h = broken ? 0.42 : 0.9;
        b.add(tube, marble, x, 0.23 + h / 2, 0.6 - i * 0.4, { scale: [0.085, h, 0.085] });
        if (!broken) b.add(box, old, x, 1.15, 0.6 - i * 0.4, { scale: [0.24, 0.08, 0.24] });
      }
      b.add(box, marble, 0, 1.26, 0.15, { scale: [1.3, 0.14, 1.1] })
        .add(new CylinderGeometry(0.01, 0.75, 0.34, 4), old, 0, 1.49, 0.15, { rot: [0, Math.PI / 4, 0], scale: [1.18, 1, 1] })
        .add(box, tint('#8a5a36'), 0, 0.36, -0.1, { scale: [0.3, 0.26, 0.24] });
      // The story itself: a floating open book.
      const size = 0.85 + s.strength * 0.25;
      const book = moving(s.x, s.y, s.z, turn, size, (m) => {
        for (const side of [-1, 1]) {
          m.add(box, '#fff6d8', side * 0.125, 0, 0, { rot: [0.5, 0, side * 0.24], scale: [0.25, 0.035, 0.34], glow: 0.7 })
            .add(box, '#b0402f', side * 0.13, -0.03, 0, { rot: [0.5, 0, side * 0.24], scale: [0.28, 0.02, 0.38] });
        }
      });
      const [bx, bz] = beside(s, 0, -0.1 * size);
      ticks.push((t) => { book.position.set(bx, s.y + size * (0.72 + 0.04 * Math.sin(t * 1.6)), bz); });
    },
    platforms(s, turn) {
      const b = put(s.x, s.z, turn, 0.85 + s.strength * 0.25);
      const steps: Vec[] = [[-0.65, 0.35, 0.5], [-0.05, 0.75, 0.62], [0.55, 1.2, 0.3], [0.35, 1.7, -0.35], [-0.35, 2.1, -0.4]];
      const paints = ['#e0573a', '#ec9a35', '#5bb84a', '#4b8bd4', '#a45fd0'];
      steps.forEach(([x, y, z], i) => b.add(box, tint(paints[i]), x, y, z, { scale: [0.46, 0.13, 0.46] })
        .add(box, tint('#fff4e0'), x, y - 0.1, z, { scale: [0.38, 0.09, 0.38] })
        .add(tube, tint('#c9bfb4'), x, (y - 0.14) / 2, z, { scale: [0.035, y - 0.14, 0.035] }));
      const size = 0.85 + s.strength * 0.25;
      steps.forEach(([x, y, z], i) => {
        const [cx, cz] = beside(s, x * size, z * size);
        const coin = moving(cx, s.y + (y + 0.32) * size, cz, 0, size, (m) => m.add(tube, '#ffc928', 0, 0, 0, { rot: [Math.PI / 2, 0, 0], scale: [0.13, 0.04, 0.13], glow: 0.5 }));
        ticks.push((t) => { coin.rotation.y = t * 2.4 + i; });
      });
    },
    castle(s, turn) {
      const walls = tint(mix('#cfcad8', '#6b5f80', dusk)), dark = tint(mix('#b5afc2', '#574c6c', dusk)), tops = tint(mix('#5a6fd0', '#a02c5c', dusk));
      const b = put(s.x, s.z, turn, 0.72 + s.strength * 0.3);
      b.add(box, walls, 0, 0.42, 0, { scale: [1.7, 0.86, 1.4] }).add(box, dark, 0, 0.98, -0.1, { scale: [1.0, 0.6, 0.86] })
        .add(box, '#5f4029', 0, 0.28, 0.71, { scale: [0.36, 0.56, 0.05] });
      for (let i = -3; i <= 3; i++) b.add(box, walls, i * 0.24, 0.92, 0.66, { scale: [0.12, 0.14, 0.1] });
      for (const [x, z, h] of [[-0.85, 0.7, 1.55], [0.85, 0.7, 1.55], [-0.85, -0.7, 2], [0.85, -0.7, 2.2], [0, -0.15, 3]]) {
        b.add(tube, walls, x, h / 2, z, { scale: [0.27, h, 0.27] })
          .add(tube, dark, x, h, z, { scale: [0.33, 0.14, 0.33] })
          .add(cone, tops, x, h + 0.44, z, { scale: [0.38, 0.82, 0.38] })
          .add(box, '#ffc95a', x, h * 0.74, z + 0.26, { scale: [0.1, 0.22, 0.05], glow: windowGlow + 0.5 });
      }
    },
    lighthouse(s, turn) {
      const b = put(s.x, s.z, turn, 0.85 + s.strength * 0.3);
      b.add(tube, tint('#a9a2a0'), 0, 0.08, 0, { scale: [0.52, 0.2, 0.52] });
      for (let i = 0; i < 4; i++) {
        const lo = 0.34 - i * 0.035, hi = lo - 0.035;
        b.add(new CylinderGeometry(hi, lo, 0.45, 12), tint(i % 2 ? '#d9483b' : '#fdf6ea'), 0, 0.4 + i * 0.45, 0);
      }
      b.add(tube, '#4a4a55', 0, 2.02, 0, { scale: [0.3, 0.06, 0.3] })
        .add(tube, '#ffe9a0', 0, 2.18, 0, { scale: [0.15, 0.28, 0.15], glow: 1.4 })
        .add(cone, tint('#d9483b'), 0, 2.45, 0, { scale: [0.27, 0.28, 0.27] });
      const size = 0.85 + s.strength * 0.3;
      const beam = moving(s.x, s.y + 2.18 * size, s.z, 0, size, (m) => {
        for (const side of [-1, 1]) m.add(new CylinderGeometry(0.34, 0.05, 2.6, 10, 1, true), '#fff2b8', side * 1.4, 0, 0, { rot: [0, 0, -side * Math.PI / 2], glow: 0.9 });
      });
      const light = props.clone();
      light.onBeforeCompile = props.onBeforeCompile;
      Object.assign(light, { transparent: true, opacity: 0.1 + dusk * 0.12, depthWrite: false, side: 2 });
      (beam.children[0] as Mesh).material = light;
      beam.children[0].receiveShadow = false;
      ticks.push((t) => { beam.rotation.y = t * 0.5; });
    },
    greattree(s) {
      const size = 0.8 + s.strength * 0.45;
      const b = put(s.x, s.z, rnd() * 6, size);
      const bark = tint(mix('#7a5334', '#4b3640', dusk));
      const leaf = mix(tint('#3f9c45'), tint('#8a4a6a'), dusk * 0.7);
      b.add(new CylinderGeometry(0.2, 0.4, 1.5, 7), bark, 0, 0.7, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        b.add(cone, bark, Math.sin(a) * 0.4, 0.08, Math.cos(a) * 0.4, { rot: [Math.cos(a) * 1.25, 0, -Math.sin(a) * 1.25], scale: [0.12, 0.75, 0.12] });
        b.add(ball, leaf.clone().offsetHSL(0, 0, (rnd() - 0.5) * 0.09), Math.sin(a) * 0.68, 1.65 + (i % 2) * 0.25, Math.cos(a) * 0.68, { scale: [0.62, 0.5, 0.62] });
      }
      b.add(ball, leaf.clone().offsetHSL(0, 0, 0.05), 0, 2.3, 0, { scale: [0.8, 0.6, 0.8] })
        .add(box, '#5f4029', 0, 0.3, 0.36, { rot: [-0.13, 0, 0], scale: [0.18, 0.36, 0.05] })
        .add(box, '#ffd36a', 0.02, 0.86, 0.3, { rot: [-0.13, 0, 0], scale: [0.13, 0.13, 0.05], glow: windowGlow });
    },
    jetty(s, turn) {
      const b = put(s.x, s.z, turn, 1, 0.2);
      const wood = tint('#a87a4e');
      for (let i = 0; i < 9; i++) b.add(box, tint(i % 2 ? '#b98a5c' : '#a87a4e'), 0, 0.02, 0.1 + i * 0.22, { scale: [0.46, 0.05, 0.19] });
      for (const z of [0.55, 1.2, 1.85]) for (const x of [-0.24, 0.24]) b.add(tube, wood, x, -0.18, z, { scale: [0.045, 0.75, 0.045] });
      for (const [i, side] of ([-1, 1] as const).entries()) {
        const [x, z] = beside(s, side * 0.62, 1.35 + i * 0.35);
        const boat = moving(x, 0, z, turn, 0.8, (m) => {
          m.add(box, tint(i ? '#2f7de0' : '#e0573a'), 0, 0.08, -0.1, { scale: [0.36, 0.2, 0.66] })
            .add(roof, tint(i ? '#2f7de0' : '#e0573a'), 0, 0.08, 0.42, { rot: [Math.PI / 2, Math.PI / 4, 0], scale: [0.25, 0.4, 0.25] })
            .add(box, tint('#a87a4e'), 0, 0.19, -0.1, { scale: [0.26, 0.02, 0.54] })
            .add(tube, '#6e4a30', 0, 0.65, 0.05, { scale: [0.025, 0.95, 0.025] })
            .add(new ConeGeometry(0.34, 0.8, 3), '#fffaf0', 0, 0.72, -0.16, { rot: [0, 0, 0], scale: [0.14, 1, 1] });
        });
        ticks.push((t) => { boat.position.y = 0.03 + 0.035 * Math.sin(t * 1.3 + i * 2); boat.rotation.z = 0.05 * Math.sin(t * 1.1 + i); });
      }
    },
    chess(s, turn) {
      const b = put(s.x, s.z, turn, 0.95);
      const cell = 0.25;
      b.add(box, tint('#7b5136'), 0, 0.03, 0, { scale: [cell * 6 + 0.16, 0.1, cell * 6 + 0.16] });
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
        b.add(box, (i + j) % 2 ? '#f6ecd8' : '#4c4358', (i - 2.5) * cell, 0.09, (j - 2.5) * cell, { scale: [cell, 0.04, cell] });
      }
      const piece = (m: Batch, i: number, j: number, c: string, tall: number) => {
        const x = (i - 2.5) * cell, z = (j - 2.5) * cell;
        m.add(tube, c, x, 0.14, z, { scale: [0.095, 0.06, 0.095] }).add(taper, c, x, 0.14 + tall / 2, z, { scale: [0.075, tall, 0.075] });
        if (tall > 0.4) m.add(gem, c, x, 0.2 + tall, z, { scale: 0.09 });
        else m.add(ball, c, x, 0.17 + tall, z, { scale: 0.075 });
      };
      for (const [i, j, h] of [[0, 5, 0.42], [2, 4, 0.22], [3, 5, 0.6], [5, 5, 0.42], [4, 3, 0.22]]) piece(b, i, j, '#fffaf0', h);
      for (const [i, j, h] of [[0, 0, 0.42], [2, 0, 0.6], [1, 1, 0.22], [5, 0, 0.42], [3, 2, 0.22]]) piece(b, i, j, '#2e2740', h);
      // One pawn thinks, then moves.
      const pawn = moving(s.x, s.y, s.z, turn, 0.95, (m) => piece(m, 5, 4, '#fffaf0', 0.22));
      ticks.push((t) => {
        const k = t % 9;
        const go = k < 4 ? 0 : k < 5 ? ease(k - 4) : k < 8 ? 1 : 1 - ease(k - 8);
        const [x, z] = beside(s, 0, -go * cell * 0.95);
        pawn.position.set(x, s.y + Math.sin(go * Math.PI) * 0.2, z);
      });
    },
    portal(s, turn) {
      const size = 0.75 + s.strength * 0.3;
      const c = mix('#38c6ff', '#b45cff', clamp(mood * 1.2, 0, 1));
      const b = put(s.x, s.z, turn, size);
      b.add(tube, tint('#a9a2b0'), 0, 0.05, 0, { scale: [0.8, 0.12, 0.62] });
      for (let i = 0; i < 13; i++) {
        const a = -0.55 + (i / 12) * (Math.PI + 1.1);
        b.add(box, tint(i % 2 ? '#8d8698' : '#a49cb0'), Math.cos(a) * 0.72, 0.88 + Math.sin(a) * 0.72, 0, { rot: [0, 0, a], scale: [0.22, 0.24, 0.24] });
      }
      const swirl = moving(s.x, s.y + 0.88 * size, s.z, turn, size, (m) => {
        m.add(tube, c, 0, 0, 0, { rot: [Math.PI / 2, 0, 0], scale: [0.62, 0.03, 0.62], glow: 0.7 });
        for (let arm = 0; arm < 3; arm++) for (let i = 1; i < 9; i++) {
          const a = (arm / 3) * Math.PI * 2 + i * 0.32, d = i * 0.066;
          m.add(ball, '#ffffff', Math.cos(a) * d, Math.sin(a) * d, 0, { scale: [0.055, 0.055, 0.035], glow: 0.9 });
        }
      });
      ticks.push((t) => { swirl.rotation.z = -t * 1.3; });
    },
    windmill(s, turn) {
      const size = 0.95 + s.strength * 0.2;
      put(s.x, s.z, turn, size)
        .add(new CylinderGeometry(0.26, 0.44, 1.7, 8), tint('#fff4e0'), 0, 0.82, 0)
        .add(cone, tint('#cf553f'), 0, 1.9, 0, { scale: [0.4, 0.5, 0.4] })
        .add(box, '#7b5136', 0, 0.24, 0.4, { rot: [-0.1, 0, 0], scale: [0.22, 0.46, 0.05] })
        .add(tube, '#7b5136', 0, 1.5, 0.36, { rot: [Math.PI / 2, 0, 0], scale: [0.06, 0.3, 0.06] });
      const [x, z] = beside(s, 0, 0.5 * size);
      const blades = moving(x, s.y + 1.5 * size, z, turn, size, (m) => {
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          m.add(box, tint('#fffaf2'), Math.cos(a) * 0.62 - Math.sin(a) * 0.07, Math.sin(a) * 0.62 + Math.cos(a) * 0.07, 0, { rot: [0, 0, a], scale: [0.95, 0.24, 0.03] })
            .add(box, '#7b5136', Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.02, { rot: [0, 0, a], scale: [1.1, 0.04, 0.04] });
        }
      });
      const speed = 0.7 + rnd() * 0.4;
      ticks.push((t) => { blades.rotation.z = -t * speed + s.x; });
    },
    meadow(s) {
      const petals = ['#ff7eb0', '#ffd23f', '#ffffff', '#b28cff', '#ff8f5a'];
      for (let i = 0; i < 70; i++) {
        const a = rnd() * 6.28, d = Math.sqrt(rnd()) * s.r;
        put(s.x + Math.cos(a) * d, s.z + Math.sin(a) * d, 0, 0.8 + rnd() * 0.6)
          .add(tube, tint('#4d9a45'), 0, 0.07, 0, { scale: [0.014, 0.16, 0.014] })
          .add(stone, tint(petals[i % 5]), 0, 0.17, 0, { scale: [0.062, 0.045, 0.062], glow: 0.12 });
      }
      for (let i = 0; i < 3; i++) {
        const fly = moving(s.x, s.y, s.z, 0, 1, (m) => m.add(box, petals[i], 0.05, 0, 0, { rot: [0, 0, 0.5], scale: [0.1, 0.01, 0.09], glow: 0.3 }).add(box, petals[i], -0.05, 0, 0, { rot: [0, 0, -0.5], scale: [0.1, 0.01, 0.09], glow: 0.3 }));
        ticks.push((t) => { const k = t * 0.5 + i * 2.1; fly.position.set(s.x + Math.sin(k) * 0.7, s.y + 0.5 + 0.15 * Math.sin(k * 5), s.z + Math.sin(k * 1.7) * 0.6); fly.rotation.y = k; fly.scale.x = 0.4 + 0.6 * Math.abs(Math.sin(t * 9 + i)); });
      }
    },
    farm(s, turn) {
      const crops = ['#ffcf3a', '#ff7f50', '#7fd24a', '#e66aa6'];
      [[-0.62, 0.45], [0.62, 0.45], [-0.62, -0.5], [0.62, -0.5]].forEach(([dx, dz], f) => {
        const [x, z] = beside(s, dx, dz);
        const b = put(x, z, turn, 1, s.y);
        for (let i = -1.5; i < 2; i++) {
          b.add(box, tint('#8a5a36'), 0, 0.05, i * 0.21, { scale: [1.02, 0.13, 0.13] });
          for (let k = -2; k <= 2; k++) b.add(stone, tint(crops[f]), k * 0.21, 0.17, i * 0.21, { scale: 0.082 });
        }
      });
    },
  };
  for (const s of plan.sites) build[s.kind](s, Math.atan2(s.x, s.z));

  // ---------- Track, trail, flag, lava ----------

  /** A flat band along the ground. */
  const band = (points: [number, number][], width: number, lift: number, paint: (i: number) => Paint, from = 0, wall = false) => {
    const pos: number[] = [];
    const paints: Color[] = [];
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1], [bx, bz] = points[i], [cx, cz] = points[(i + 1) % points.length] ?? points[i];
      const side = (x1: number, z1: number, x2: number, z2: number) => { const l = Math.hypot(x2 - x1, z2 - z1) || 1; return [-(z2 - z1) / l, (x2 - x1) / l]; };
      const [nx, nz] = side(ax, az, bx, bz), [mx, mz] = i + 1 < points.length || wall ? side(bx, bz, cx, cz) : [nx, nz];
      const v = (x: number, z: number, ox: number, oz: number, w: number) => [x + ox * w, ground(x, z) + lift, z + oz * w];
      const a = v(ax, az, nx, nz, from - width), b = v(ax, az, nx, nz, from + width), c = v(bx, bz, mx, mz, from - width), d = v(bx, bz, mx, mz, from + width);
      pos.push(...a, ...b, ...c, ...b, ...d, ...c);
      paints.push(new Color(paint(i)));
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    const col = paints.flatMap((c) => Array.from({ length: 6 }, () => [c.r, c.g, c.b]).flat());
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    const m = new Mesh(g, new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: 2 }));
    m.receiveShadow = true;
    island.add(m);
  };

  if (plan.track) {
    const n = 180;
    const point = (i: number): [number, number] => {
      const a = (i / n) * Math.PI * 2, d = shoreRadius(plan, Math.cos(a), Math.sin(a)) * TRACK_AT;
      return [Math.cos(a) * d, Math.sin(a) * d];
    };
    const loop = Array.from({ length: n + 1 }, (_, i) => point(i));
    band(loop, TRACK_HALF, 0.045, () => tint('#4d4a58'), 0, true);
    band(loop, 0.02, 0.055, (i) => (i % 4 < 2 ? '#ffffff' : tint('#4d4a58')), 0, true);
    for (const side of [-1, 1]) band(loop, 0.045, 0.06, (i) => (i % 4 < 2 ? '#e0403a' : '#fff6ea'), side * TRACK_HALF, true);
    const spline = new CatmullRomCurve3(loop.slice(0, n).map(([x, z]) => new Vector3(x, ground(x, z) + 0.05, z)), true);
    ['#e0403a', '#2f7de0', '#ffc928'].forEach((c, i) => {
      const car = moving(0, 0, 0, 0, 1, (m) => {
        m.add(box, c, 0, 0.09, 0, { scale: [0.2, 0.1, 0.4] }).add(box, '#2a2a38', 0, 0.17, -0.03, { scale: [0.15, 0.08, 0.17] })
          .add(box, c, 0, 0.2, -0.19, { scale: [0.22, 0.03, 0.06] });
        for (const x of [-0.11, 0.11]) for (const z of [-0.13, 0.13]) m.add(tube, '#1c1c26', x, 0.05, z, { rot: [0, 0, Math.PI / 2], scale: [0.055, 0.05, 0.055] });
      });
      const lane = (i - 1) * 0.15;
      ticks.push((t) => {
        const u = (t * (0.05 + i * 0.0035) + 0.22 - i * 0.03) % 1;
        const p = spline.getPointAt(u), d = spline.getTangentAt(u);
        car.position.set(p.x - d.z * lane, p.y, p.z + d.x * lane);
        car.rotation.y = Math.atan2(d.x, d.z);
      });
    });
    // Start line, on the side the camera sees first.
    const a = Math.atan2(-plan.peak.z, -plan.peak.x) + 0.5;
    const [x, z] = [Math.cos(a), Math.sin(a)].map((v) => v * shoreRadius(plan, Math.cos(a), Math.sin(a)) * TRACK_AT);
    const gate = put(x, z, -a);
    for (const s of [-1, 1]) gate.add(tube, '#fff6ea', s * 0.42, 0.45, 0, { scale: [0.04, 0.95, 0.04] });
    for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) gate.add(box, (i + j) % 2 ? '#22222c' : '#ffffff', (i - 3.5) * 0.11, 0.86 + j * 0.11, 0, { scale: [0.11, 0.11, 0.05] });
  }

  plan.trail.forEach(([x, z], i) => {
    if (!i) return;
    const [px, pz] = plan.trail[i - 1];
    for (const t of [0, 0.33, 0.66]) {
      const sx = px + (x - px) * t, sz = pz + (z - pz) * t;
      put(sx, sz, rnd() * 3).add(tube, tint(rnd() < 0.5 ? '#f0dcae' : '#e2c891'), 0, 0.02, 0, { scale: [0.15 + rnd() * 0.05, 0.09, 0.13] });
    }
    if (i % 4 === 2) {
      const l = Math.hypot(x - px, z - pz) || 1, side = i % 8 === 2 ? 0.32 : -0.32;
      put(x - ((z - pz) / l) * side, z + ((x - px) / l) * side)
        .add(tube, '#5f4029', 0, 0.24, 0, { scale: [0.028, 0.5, 0.028] })
        .add(box, '#ffc95a', 0, 0.53, 0, { scale: [0.11, 0.14, 0.11], glow: 1.1 + dusk * 1.4 })
        .add(roof, '#5f4029', 0, 0.64, 0, { rot: [0, Math.PI / 4, 0], scale: [0.11, 0.09, 0.11] });
    }
  });

  if (plan.volcano) {
    const { x, z } = plan.peak;
    const y = ground(x, z);
    still.at(x, y, z, 0, 1, POP_START).add(tube, '#ff5a1a', 0, 0.95, 0, { scale: [0.74, 0.2, 0.74], glow: 1.6 });
    const glow = new PointLight('#ff5a20', 120, 13);
    glow.position.set(x, y + 2.6, z);
    island.add(glow);
    const lava = new MeshStandardMaterial({ color: '#d83a08', emissive: '#ff4a0a', emissiveIntensity: 1 });
    const front = Math.atan2(-z, -x);
    for (const off of [-0.9, 0.25, 1.1]) {
      const pts: Vector3[] = [];
      for (let i = 0; i < 26; i++) {
        const d = 0.62 + i * 0.125, a = front + off + Math.sin(i * 0.5 + off) * 0.14;
        const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        if (plan.sites.some((s) => Math.hypot(s.x - px, s.z - pz) < s.r + 0.15)) break;
        pts.push(new Vector3(px, ground(px, pz) + 0.02, pz));
      }
      if (pts.length > 4) island.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 60, 0.12, 6), lava));
    }
    ticks.push((t) => { lava.emissiveIntensity = 1 + 0.25 * Math.sin(t * 1.8); });
    for (let i = 0; i < 9; i++) {
      const puff = moving(x, y, z, 0, 1, (b) => b.add(ball, mix('#5a4658', '#7a5560', rnd()), 0, 0, 0));
      ticks.push((t) => {
        const k = (t * 0.07 + i / 9) % 1;
        puff.position.set(x + k * k * 3.2, y + 1.4 + k * 5.2, z - k * 0.8);
        puff.scale.setScalar((0.3 + k * 0.85) * Math.min(1, (1 - k) * 4, k * 12) + 0.001);
        puff.rotation.y = i + t * 0.2;
      });
    }
  }
  if (plan.flag) {
    const { x, z } = plan.peak;
    // On the summit, or on the rim of the crater.
    let fx = x, fz = z;
    if (plan.volcano) { const a = Math.atan2(-z, -x) - 0.35; fx = x + Math.cos(a) * 0.95; fz = z + Math.sin(a) * 0.95; }
    const y = ground(fx, fz);
    still.at(fx, y, fz, 0, 1, POP_START + 1.8).add(tube, '#fff6ea', 0, 0.65, 0, { scale: [0.04, 1.4, 0.04] }).add(ball, '#ffc928', 0, 1.38, 0, { scale: 0.08, glow: 0.4 });
    const flag = moving(fx, y + 0.95, fz, 0, 1, (b) => {
      for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) b.add(box, (i + j) % 2 ? '#22222c' : '#ffffff', 0.1 + i * 0.13, j * 0.13, 0, { scale: [0.13, 0.13, 0.03] });
    });
    ticks.push((t) => { flag.rotation.y = 0.5 + 0.18 * Math.sin(t * 2.2); });
  }

  // ---------- Islets, crystals, woods ----------

  for (const i of plan.islets) {
    const d = Math.hypot(i.x, i.z), ux = i.x / d, uz = i.z / d;
    const shore = shoreRadius(plan, i.x, i.z) * 0.97, end = d - i.r * 0.8, turn = Math.atan2(ux, uz);
    const planks = Math.max(3, Math.round((end - shore) / 0.2));
    for (let k = 0; k <= planks; k++) {
      const t = k / planks, at = shore + (end - shore) * t;
      const y = 0.26 - Math.sin(t * Math.PI) * 0.09;
      put(ux * at, uz * at, turn, 1, y).add(box, tint(k % 2 ? '#b98a5c' : '#a0744a'), 0, 0, 0, { scale: [0.42, 0.05, 0.16] });
      if (k % 4 === 0) for (const s of [-1, 1]) still.add(tube, tint('#7b5136'), s * 0.22, 0, 0, { scale: [0.03, 0.62, 0.03] });
    }
    taken.push([ux * (end + 0.2), uz * (end + 0.2), 0.25], [ux * shore, uz * shore, 0.4]);
  }

  /** In front of a landmark, where a tree would hide it from the camera. */
  const inView = (x: number, z: number) => [...views].some(([s, turn]) => {
    const dx = x - s.x, dz = z - s.z, along = dx * Math.sin(turn) + dz * Math.cos(turn);
    return along > 0 && along < s.r + 1.9 && Math.abs(dx * Math.cos(turn) - dz * Math.sin(turn)) < s.r * 0.75;
  });
  const free = (x: number, z: number, gap: number) =>
    !taken.some(([tx, tz, r]) => Math.hypot(tx - x, tz - z) < r + gap)
    && (!plan.trail.length || distanceToPath(plan.trail, x, z) > gap + 0.24)
    && (!plan.track || Math.abs(Math.hypot(x, z) - shoreRadius(plan, x, z) * TRACK_AT) > TRACK_HALF + gap)
    && (!plan.volcano || Math.hypot(x - plan.peak.x, z - plan.peak.z) > 2.6);
  const scatter = (count: number, gap: number, high: number, plant: (x: number, z: number) => void, low = false) => {
    for (let i = 0, tries = 0; i < count && tries < count * 14; tries++) {
      // Some grow on the islets.
      const islet = plan.islets.length && rnd() < 0.05 * plan.islets.length ? plan.islets[Math.floor(rnd() * plan.islets.length)] : null;
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * (islet ? islet.r : plan.radius * 1.1);
      const x = (islet?.x ?? 0) + Math.cos(a) * d, z = (islet?.z ?? 0) + Math.sin(a) * d, y = ground(x, z);
      if (y < 0.2 || y > high || !free(x, z, gap) || (!low && inView(x, z)) || slopeAt(plan, x, z) > 1) continue;
      taken.push([x, z, gap]);
      plant(x, z);
      i++;
    }
  };

  if (plan.fantasy >= 0.6) {
    const c = mix('#4fd8ff', '#b06bff', clamp(mood * 1.4 - 0.2, 0, 1));
    scatter(Math.round(4 + (plan.fantasy - 0.6) * 26), 0.26, 3.4, (x, z) => {
      const b = put(x, z, rnd() * 6, 0.8 + rnd() * 0.5);
      for (const [dx, dz, h, lean] of [[0, 0, 0.95, 0.08], [0.17, 0.06, 0.6, -0.35], [-0.14, 0.1, 0.5, 0.4]]) {
        b.add(gem, c, dx, h * 0.42, dz, { rot: [0, dx * 9, lean], scale: [0.12, h * 0.62, 0.12], glow: 0.45 + dusk * 0.8 });
      }
    });
  }
  const greens = [mood3('#3f9f3c', '#8a9a34', '#4d6350', mood), mood3('#93d24e', '#d0a838', '#6a5a68', mood)];
  scatter(150, 0.17, 3.1, (x, z) => {
    const size = 0.7 + rnd() * 0.55;
    const kind = rnd();
    if (mood > 0.68 && kind < 0.22) {
      // Bare, burnt trees.
      put(x, z, rnd() * 6, size).add(tube, '#3a2c34', 0, 0.35, 0, { scale: [0.045, 0.75, 0.045] })
        .add(tube, '#3a2c34', 0.1, 0.55, 0, { rot: [0, 0, -0.8], scale: [0.025, 0.32, 0.025] }).add(tube, '#3a2c34', -0.08, 0.42, 0, { rot: [0, 0, 0.8], scale: [0.025, 0.26, 0.025] });
    } else if (kind < 0.25 + art * 0.5 - dusk * 0.25) {
      // Round, toy-like trees; the more stylized, the more of them come in candy colors.
      const candy = art > 0.55 && rnd() < (art - 0.4) * 0.6;
      const c = candy ? tint(['#ff9fc4', '#ffb45e', '#8fe0e8', '#c79bff'][Math.floor(rnd() * 4)]).lerp(new Color('#4a3550'), dusk * 0.35) : tint(mix(greens[0], greens[1], rnd()));
      put(x, z, rnd() * 6, size).add(tube, tint('#6e4a30'), 0, 0.14, 0, { scale: [0.055, 0.4, 0.055] })
        .add(ball, c, 0, 0.58, 0, { scale: [0.34, 0.33, 0.34] });
    } else pine(x, z, size, tint(mix(mood3('#2f8a4a', '#6d8a3a', '#465448', mood), greens[0], rnd() * 0.5)));
  });
  scatter(16, 0.12, 4, (x, z) => { put(x, z, rnd() * 6, 0.5 + rnd() * 0.8).add(stone, tint(mix('#a89f95', '#5a4658', dusk)), 0, 0.05, 0, { scale: [0.24, 0.17, 0.2] }); }, true);
  island.add(still.mesh(props, propsDepth));

  // The quest marker over the landmark someone picked.
  const marker = new Group();
  marker.add(new Batch()
    .add(cone, '#ff8a1a', 0, 0.16, 0, { rot: [Math.PI, 0, 0], scale: [0.17, 0.34, 0.17], glow: 0.7 })
    .add(ball, '#ffb21a', 0, 0.4, 0, { scale: [0.2, 0.17, 0.2], glow: 0.7 })
    .mesh(props));
  marker.visible = false;
  scene.add(marker);

  // ---------- Clouds ----------

  const cloudPaint = tint(mood3('#ffffff', '#ffe9d6', '#6b4c66', mood));
  const clouds = Array.from({ length: 9 }, (_, i) => {
    const b = new Batch();
    for (let k = 0; k < 4; k++) b.add(ball, cloudPaint, (k - 1.5) * 0.85, rnd() * 0.35, (rnd() - 0.5) * 0.5, { scale: 0.6 + rnd() * 0.5 - Math.abs(k - 1.5) * 0.14, glow: 0.12 });
    const mesh = b.mesh(props);
    mesh.receiveShadow = false;
    scene.add(mesh);
    return { mesh, angle: (i / 9) * Math.PI * 2 + rnd() * 0.4, far: 19 + rnd() * 9, high: 5.6 + rnd() * 3.6, size: 0.8 + rnd() * 0.7 };
  });

  // ---------- Camera ----------

  const camera = new PerspectiveCamera(34, 1, 0.5, 300);
  const reach = plan.radius + (plan.islets.length ? 2.3 : plan.sites.some((s) => s.kind === 'jetty') ? 1.5 : 0.6);
  interface Pose { turn: number; tilt: number; far: number; x: number; y: number; z: number }
  const whole = (turn: number): Pose => {
    const tall = Math.tan((camera.fov * Math.PI) / 360);
    // Fit the width of the island, but keep the peak in the picture on wide screens.
    const far = Math.max(reach / (tall * camera.aspect), (reach * 0.5 + plan.peak.height * 0.32) / tall) * 0.95 + reach * 0.35;
    return { turn, tilt: 0.34, far, x: 0, y: 0.1 + plan.peak.height * 0.24, z: 0 };
  };
  const now: Pose = whole(front);
  let goal: Pose = whole(front);
  let spot: Spot | null = null;
  let idle = true;
  let spin = 0;

  const nearest = (turn: number, to: number) => turn + Math.atan2(Math.sin(to - turn), Math.cos(to - turn));
  const focus: IslandView['focus'] = (next) => {
    spot = next;
    idle = !next;
    spin = 0;
    if (next) {
      const fit = Math.max(1, 1.15 / camera.aspect);
      const size = Math.max(next.r, next.tall * 0.6);
      goal = { turn: nearest(now.turn, views.get(next) ?? bestTurn(next)), tilt: 0.4, far: (4.6 + size * 3.7) * fit, x: next.x, y: next.y + next.tall * 0.42, z: next.z };
      marker.position.set(next.x, next.y + next.tall + 0.45, next.z);
    } else goal = whole(now.turn);
    marker.visible = !!next;
    wake();
  };

  const view = new Vector3();
  const aim = () => {
    const flat = Math.cos(now.tilt) * now.far;
    camera.position.set(now.x + Math.sin(now.turn) * flat, now.y + Math.sin(now.tilt) * now.far, now.z + Math.cos(now.turn) * flat);
    // Never look out from inside a hill.
    const floor = heightAt(plan, camera.position.x, camera.position.z) + 1;
    if (camera.position.y < floor) camera.position.y = floor;
    camera.lookAt(now.x, now.y, now.z);
    for (const c of clouds) {
      const a = c.angle + time.value * 0.006;
      c.mesh.position.set(Math.sin(a) * c.far, c.high, Math.cos(a) * c.far);
      c.mesh.rotation.y = a;
      // Clouds shrink away before they would drift between the camera and the island.
      c.mesh.scale.setScalar(c.size * clamp(-Math.cos(a - now.turn) * 2.2 + 0.1, 0, 1) + 0.0001);
    }
  };

  // ---------- Drawing ----------

  let frame = 0;
  let last = 0;
  let visible = true;
  let gone = false;
  let shadowsDone = false;

  const paint = () => {
    const r = reveal.value;
    island.position.y = -7 * (1 - ease(r / RISE_SECONDS));
    for (const tick of ticks) tick(time.value);
    marker.rotation.y = time.value * 1.6;
    marker.children[0].position.y = 0.09 * Math.sin(time.value * 3);
    aim();
    if (!shadowsDone) {
      renderer.shadowMap.needsUpdate = true;
      shadowsDone = r > REVEAL_SECONDS;
    }
    renderer.render(scene, camera);
  };

  const step = (stamp: number) => {
    frame = 0;
    if (gone) return;
    if (!canvas.isConnected) { dispose(); return; }
    const dt = Math.min(0.05, (stamp - (last || stamp)) / 1000);
    last = stamp;
    if (!options.still) time.value += dt;
    reveal.value += dt;
    if (!held) {
      now.turn += spin * dt;
      goal.turn += spin * dt;
      spin *= Math.exp(-dt * 2.6);
      if (idle && !options.still) goal.turn += dt * 0.085;
      const k = options.still ? 1 : 1 - Math.exp(-dt * 3.2);
      for (const key of ['turn', 'tilt', 'far', 'x', 'y', 'z'] as const) now[key] += (goal[key] - now[key]) * k;
    }
    paint();
    const moved = Math.abs(spin) > 0.01;
    if (visible && (!options.still || held || moved)) wake();
  };
  function wake() { if (!frame && !gone) frame = requestAnimationFrame(step); }

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!canvas.isConnected) { dispose(); return; }
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (spot) focus(spot);
    else { const w2 = whole(goal.turn); now.far = goal.far = w2.far; }
    paint();
    wake();
  };

  // ---------- Hands ----------

  let held = false;
  let pointer: number | null = null;
  let fromX = 0, fromY = 0, lastX = 0, lastAt = 0, travelled = 0;

  const pick = (x: number, y: number) => {
    let best: number | null = null, bestAt = 46;
    plan.traits.forEach((t, i) => {
      if (!t.spot) return;
      view.set(t.spot.x, t.spot.y + t.spot.tall * 0.4, t.spot.z).project(camera);
      const d = Math.hypot((view.x * 0.5 + 0.5) * canvas.clientWidth - x, (-view.y * 0.5 + 0.5) * canvas.clientHeight - y);
      if (d < bestAt) { bestAt = d; best = i; }
    });
    return best;
  };
  const down = (e: PointerEvent) => {
    if (pointer !== null || e.button !== 0) return;
    pointer = e.pointerId;
    fromX = lastX = e.clientX;
    fromY = e.clientY;
    lastAt = e.timeStamp;
    travelled = 0;
    spin = 0;
    held = true;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('held');
    wake();
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== pointer) return;
    travelled = Math.max(travelled, Math.hypot(e.clientX - fromX, e.clientY - fromY));
    const turn = (-(e.clientX - lastX) / Math.max(320, canvas.clientWidth)) * Math.PI * 1.5;
    const dt = Math.max(1, e.timeStamp - lastAt) / 1000;
    now.turn += turn;
    goal.turn = now.turn;
    spin = clamp(spin * 0.4 + (turn / dt) * 0.6, -5, 5);
    lastX = e.clientX;
    lastAt = e.timeStamp;
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    held = false;
    canvas.classList.remove('held');
    if (e.timeStamp - lastAt > 90 || options.still) spin = 0;
    if (e.type === 'pointerup' && travelled < 6) {
      const box = canvas.getBoundingClientRect();
      spin = 0;
      options.onPick(pick(e.clientX - box.left, e.clientY - box.top));
    }
    wake();
  };
  const key = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowLeft' ? -0.3 : e.key === 'ArrowRight' ? 0.3 : 0;
    if (!by) return;
    e.preventDefault();
    goal.turn += by;
    wake();
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('keydown', key);

  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; last = 0; if (visible) wake(); });
  seen.observe(canvas);

  function dispose() {
    if (gone) return;
    gone = true;
    cancelAnimationFrame(frame);
    sizes.disconnect();
    seen.disconnect();
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      (o.material as Material).dispose();
    });
    sun.shadow.map?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }

  if (!options.still) now.turn = front - 1.5; // swings round as the island rises
  resize();
  return { focus, dispose };
}
