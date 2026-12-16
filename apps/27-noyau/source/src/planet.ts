// Pixel planets: a grid of palette indices made of irregular concentric layers.
import { FrameBuffer, col } from './fb';
import { mulberry32, Rng } from './rng';

export const CORE_HEX = 0xe8194a;
const CRUSTS = [0x3dff5a, 0xf08a2c, 0x35e0e6, 0xff5fa2, 0xffd23d, 0xb6ff3d];
const MANTLES = [0x34345a, 0xa9b2cc, 0x3f6cff, 0xf08a2c, 0x7a3dff, 0x23876a, 0x565676, 0xffd23d, 0x2b2b44];
export const RING_HEX = 0x3dff5a;
export const HOLE = 255;

export type PlanetSpecial = 'unstable' | 'crystal' | 'chest' | null;

export interface Planet {
  special: PlanetSpecial;
  id: string;
  x: number;
  y: number;
  R: number;
  size: number;
  half: number;
  grid: Uint8Array; // 0 = empty, 1..L = layer (1 = crust, L = core), 255 = black hole
  hp: Uint8Array;
  hex: number[]; // per layer index (1-based)
  colors: Uint32Array;
  layerHp: number[];
  layerValue: number[];
  core: number; // index of core layer
  coreR: number;
  ring: { r: number; c: number; seed: number } | null;
  state: 'ok' | 'critical' | 'dead';
  critT: number;
  pixels: number;
  touched: boolean;
  flash: number;
}

function pick<T>(rng: Rng, a: T[]): T { return a[(rng() * a.length) | 0]; }

/** Builds a planet. `tier` grows with the distance from the base (0 = next to it). */
export function makePlanet(id: string, seed: number, x: number, y: number, tier: number, small = false, special: PlanetSpecial = null): Planet {
  const rng = mulberry32(seed);
  const R = small ? 7 + rng() * 5 : Math.min(100, (24 + rng() * 16) * (1 + tier * 0.4));
  let L = small ? 2 : 3 + ((rng() * 3) | 0);
  if (R > 45) L = Math.max(L, 4);

  // Palette
  const hex: number[] = [0];
  const crust = small ? 0x3dff5a : pick(rng, CRUSTS);
  hex.push(crust);
  for (let l = 2; l < L; l++) {
    let c = pick(rng, MANTLES);
    for (let t = 0; t < 8 && (c === hex[l - 1] || c === crust); t++) c = pick(rng, MANTLES);
    hex.push(c);
  }
  hex.push(CORE_HEX);
  if (special === 'crystal') { hex[1] = 0xe6fbff; for (let l = 2; l < L; l++) hex[l] = l % 2 ? 0x7fd8ff : 0xb0ecff; }
  if (special === 'chest') { hex[1] = 0xffd23d; if (L > 2) hex[2] = 0x8a5a1a; }
  if (special === 'unstable') hex[L] = 0xfff07a;

  // Layer boundaries, outer (1) to core (L). Fractions of R.
  const bounds: number[] = new Array(L + 1).fill(0);
  bounds[1] = 1;
  const coreF = small ? 0.45 + rng() * 0.15 : 0.2 + rng() * 0.12;
  const crustT = 0.07 + rng() * 0.08;
  bounds[2] = 1 - crustT;
  for (let l = 3; l <= L; l++) bounds[l] = 0; // filled below
  if (L >= 3) {
    // split [coreF, bounds[2]] for middle layers and core
    const mids = L - 2; // number of layers between crust and core
    for (let i = 1; i <= mids; i++) {
      const t = i / (mids + 0.0);
      bounds[2 + i] = bounds[2] - (bounds[2] - coreF) * Math.min(1, t * (0.85 + rng() * 0.25));
    }
    bounds[L] = coreF;
  } else {
    bounds[2] = coreF;
  }

  // Each boundary is wobbly: a sum of sines (bigger blobs inside, jagged crust outside).
  const SAMPLES = 128;
  const radius: Float32Array[] = [];
  for (let l = 1; l <= L; l++) {
    const arr = new Float32Array(SAMPLES);
    const waves: number[][] = [];
    const nw = 4;
    const amp = l === 1 ? 0.035 : 0.04 + rng() * 0.05;
    for (let w = 0; w < nw; w++) waves.push([2 + ((rng() * 6) | 0), rng() * Math.PI * 2, amp * (0.4 + rng() * 0.6)]);
    for (let s = 0; s < SAMPLES; s++) {
      const a = (s / SAMPLES) * Math.PI * 2;
      let f = 1;
      for (const [k, ph, am] of waves) f += Math.sin(k * a + ph) * am;
      arr[s] = bounds[l] * R * f;
    }
    if (l === 1) {
      // "gnawed" outer edge: a few dents and fine jitter
      const dents = 2 + ((rng() * 4) | 0);
      for (let d = 0; d < dents; d++) {
        const c = (rng() * SAMPLES) | 0, w = 2 + ((rng() * 6) | 0), depth = 1 + rng() * Math.max(1.5, R * 0.06);
        for (let j = -w; j <= w; j++) arr[(c + j + SAMPLES) % SAMPLES] -= depth * (1 - Math.abs(j) / (w + 1));
      }
      for (let s = 0; s < SAMPLES; s++) arr[s] += (rng() - 0.5) * 1.4;
    }
    radius.push(arr);
  }

  const half = Math.ceil(R * 1.2) + 2;
  const size = half * 2 + 1;
  const grid = new Uint8Array(size * size);
  const hp = new Uint8Array(size * size);
  const hardBase = 1 + Math.floor(tier / 2);
  const layerHp = [0];
  const layerValue = [0];
  for (let l = 1; l <= L; l++) {
    layerHp.push(Math.min(9, hardBase + Math.floor(((l - 1) / Math.max(1, L - 1)) * 2)));
    layerValue.push(Math.round(l * (1 + tier * 0.8) * (special === 'crystal' ? 2 : special === 'chest' ? 1.5 : 1)));
  }
  let pixels = 0;
  for (let gy = 0; gy < size; gy++) {
    for (let gx = 0; gx < size; gx++) {
      const dx = gx - half, dy = gy - half;
      const d = Math.hypot(dx, dy);
      let a = Math.atan2(dy, dx);
      if (a < 0) a += Math.PI * 2;
      const fs = (a / (Math.PI * 2)) * SAMPLES;
      const s0 = Math.floor(fs) % SAMPLES, s1 = (s0 + 1) % SAMPLES, t = fs - Math.floor(fs);
      let layer = 0;
      for (let l = L; l >= 1; l--) {
        const r = radius[l - 1][s0] * (1 - t) + radius[l - 1][s1] * t;
        if (d <= r) { layer = l; break; }
      }
      if (layer) {
        grid[gy * size + gx] = layer;
        hp[gy * size + gx] = layerHp[layer];
        pixels++;
      }
    }
  }

  const colors = new Uint32Array(256);
  for (let l = 1; l <= L; l++) colors[l] = col(hex[l]);
  colors[HOLE] = col(0x000000);

  let ring = !small && rng() < 0.4 ? { r: R * (1.3 + rng() * 0.35), c: col(RING_HEX), seed: (rng() * 1e9) | 0 } : null;
  if (special === 'chest') ring = { r: R * 1.35, c: col(0xffd23d), seed: 7 };
  if (special === 'unstable') ring = { r: R * 1.4, c: col(0xff5a3a), seed: 3 };

  return {
    special, id, x, y, R, size, half, grid, hp, hex, colors, layerHp, layerValue, core: L,
    coreR: bounds[L] * R, ring, state: 'ok', critT: 0, pixels, touched: false, flash: 0,
  };
}

/** Layer index at a world position (0 if empty). */
export function cellAt(p: Planet, wx: number, wy: number): number {
  const gx = Math.round(wx - p.x) + p.half, gy = Math.round(wy - p.y) + p.half;
  if (gx < 0 || gy < 0 || gx >= p.size || gy >= p.size) return 0;
  return p.grid[gy * p.size + gx];
}

export type PixelCb = (wx: number, wy: number, layer: number) => void;

/** Damages cells in a radius. Removed cells call `cb`. Returns true if a core pixel was removed. */
export function carve(p: Planet, wx: number, wy: number, radius: number, power: number, cb: PixelCb): boolean {
  const cx = Math.round(wx - p.x) + p.half, cy = Math.round(wy - p.y) + p.half;
  const ri = Math.ceil(radius), r2 = radius * radius + 0.5;
  let coreHit = false;
  p.touched = true;
  for (let dy = -ri; dy <= ri; dy++) {
    const gy = cy + dy;
    if (gy < 0 || gy >= p.size) continue;
    for (let dx = -ri; dx <= ri; dx++) {
      const gx = cx + dx;
      if (gx < 0 || gx >= p.size || dx * dx + dy * dy > r2) continue;
      const i = gy * p.size + gx;
      const l = p.grid[i];
      if (!l || l === HOLE) continue;
      // the centre of the impact hits hardest
      const dmg = dx === 0 && dy === 0 ? power + 1 : power;
      if (p.hp[i] > dmg) { p.hp[i] -= dmg; continue; }
      p.grid[i] = 0;
      p.hp[i] = 0;
      p.pixels--;
      if (l === p.core) coreHit = true;
      cb(gx - p.half + p.x, gy - p.half + p.y, l);
    }
  }
  return coreHit;
}

/** Turns every remaining cell into a callback (used by the explosion). */
export function shatter(p: Planet, cb: PixelCb) {
  for (let gy = 0; gy < p.size; gy++)
    for (let gx = 0; gx < p.size; gx++) {
      const i = gy * p.size + gx;
      const l = p.grid[i];
      if (!l) continue;
      cb(gx - p.half + p.x, gy - p.half + p.y, l === HOLE ? p.core : l);
      p.grid[i] = 0;
    }
  p.pixels = 0;
}

/** Grows the black hole at the centre while the planet is critical. */
export function growHole(p: Planet, r: number) {
  const r2 = r * r, ri = Math.ceil(r);
  for (let dy = -ri; dy <= ri; dy++)
    for (let dx = -ri; dx <= ri; dx++) {
      if (dx * dx + dy * dy > r2) continue;
      const gx = p.half + dx, gy = p.half + dy;
      if (gx < 0 || gy < 0 || gx >= p.size || gy >= p.size) continue;
      const i = gy * p.size + gx;
      if (p.grid[i]) p.grid[i] = HOLE;
    }
}

const HOLE_RIM = col(0x5a1a7a);
const FLASH = col(0xffffff);

const UNSTABLE_A = col(0xfff07a), UNSTABLE_B = col(0xff5a3a);
export function drawPlanet(fb: FrameBuffer, p: Planet, camX: number, camY: number, time: number) {
  if (p.special === 'unstable') p.colors[p.core] = ((time * (p.state === 'critical' ? 4 : 1.2)) | 0) % 2 ? UNSTABLE_A : UNSTABLE_B;
  const ox = Math.round(p.x - p.half - camX), oy = Math.round(p.y - p.half - camY);
  if (ox > fb.w || oy > fb.h || ox + p.size < 0 || oy + p.size < 0) {
    if (!p.ring) return;
  } else {
    const W = fb.w, px = fb.px, grid = p.grid, colors = p.colors, size = p.size;
    const flash = p.flash > 0;
    const y0 = Math.max(0, -oy), y1 = Math.min(size, fb.h - oy);
    const x0 = Math.max(0, -ox), x1 = Math.min(size, W - ox);
    for (let gy = y0; gy < y1; gy++) {
      const row = gy * size, out = (oy + gy) * W + ox;
      for (let gx = x0; gx < x1; gx++) {
        const l = grid[row + gx];
        if (!l) continue;
        if (l === HOLE) {
          // purple rim where the hole touches matter
          const n = grid[row + gx - 1] !== HOLE || grid[row + gx + 1] !== HOLE || grid[row + gx - size] !== HOLE || grid[row + gx + size] !== HOLE;
          px[out + gx] = n ? HOLE_RIM : colors[HOLE];
        } else px[out + gx] = flash && ((gx + gy) & 1) ? FLASH : colors[l];
      }
    }
  }
  if (p.ring && p.state !== 'dead') {
    const cx = p.x - camX, cy = p.y - camY, r = p.ring.r;
    if (cx + r < 0 || cy + r < 0 || cx - r > fb.w || cy - r > fb.h) return;
    const n = Math.ceil(2 * Math.PI * r);
    const rot = time * 0.05;
    for (let i = 0; i < n; i++) {
      // dotted gaps that drift slowly
      if (((i * 2654435761 + p.ring.seed) >>> 0) % 100 < 8) continue;
      const a = (i / n) * Math.PI * 2 + rot;
      fb.pset(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), p.ring.c);
    }
  }
}
