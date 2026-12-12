// Procedural universe: sectors generated from a seed around the ship.
import { Planet, makePlanet } from './planet';
import { hash3, mulberry32 } from './rng';
import { Swarm } from './swarm';

export const SECTOR = 520;

export interface Hourglass { id: string; x: number; y: number; taken: boolean }

interface Sector { planets: Planet[]; glasses: Hourglass[] }

export function tierAt(dist: number) { return Math.max(0, (dist - 300) / 1300); }

export class Universe {
  sectors = new Map<string, Sector>();
  destroyed = new Set<string>();
  planets: Planet[] = [];
  glasses: Hourglass[] = [];
  swarms: Swarm[] = [];
  private lastKey = '';

  constructor(public seed: number) {}

  private gen(sx: number, sy: number): Sector {
    const rng = mulberry32(hash3(sx, sy, this.seed));
    const cx = (sx + 0.5) * SECTOR, cy = (sy + 0.5) * SECTOR;
    const dist = Math.hypot(cx, cy);
    const planets: Planet[] = [];
    const glasses: Hourglass[] = [];
    const tier = tierAt(dist);
    const tooClose = (x: number, y: number, r: number) => Math.hypot(x, y) < 170 + r;
    const roll = rng();
    if (roll > 0.18 && dist > 650 && roll < 0.4) {
      // a living swarm instead of a planet
      const x = cx + (rng() - 0.5) * SECTOR * 0.4, y = cy + (rng() - 0.5) * SECTOR * 0.4;
      const id = `${sx},${sy},w`;
      if (!this.destroyed.has(id)) this.swarms.push(new Swarm(id, (rng() * 1e9) | 0, x, y, tier));
    } else if (roll > 0.18) {
      const x = cx + (rng() - 0.5) * SECTOR * 0.4, y = cy + (rng() - 0.5) * SECTOR * 0.4;
      const id = `${sx},${sy},0`;
      const sr = rng();
      const special = dist < 500 ? null : sr < 0.12 ? 'unstable' : sr < 0.2 ? 'crystal' : sr < 0.26 ? 'chest' : null;
      const p = makePlanet(id, (rng() * 1e9) | 0, x, y, tier, false, special);
      if (!this.destroyed.has(id) && !tooClose(x, y, p.half)) planets.push(p);
    }
    const smalls = rng() < 0.55 ? 1 + ((rng() * 2) | 0) : 0;
    for (let i = 0; i < smalls; i++) {
      const x = cx + (rng() - 0.5) * SECTOR * 0.9, y = cy + (rng() - 0.5) * SECTOR * 0.9;
      const id = `${sx},${sy},s${i}`;
      const p = makePlanet(id, (rng() * 1e9) | 0, x, y, tier, true);
      const clear = planets.every((q) => Math.hypot(q.x - x, q.y - y) > q.half + p.half + 30);
      if (clear && !this.destroyed.has(id) && !tooClose(x, y, p.half)) planets.push(p);
    }
    if (rng() < 0.32) {
      const x = cx + (rng() - 0.5) * SECTOR * 0.9, y = cy + (rng() - 0.5) * SECTOR * 0.9;
      const id = `${sx},${sy},h`;
      if (!this.destroyed.has(id) && planets.every((q) => Math.hypot(q.x - x, q.y - y) > q.half + 20) && Math.hypot(x, y) > 200)
        glasses.push({ id, x, y, taken: false });
    }
    return { planets, glasses };
  }

  /** Loads the sectors around (x, y) and drops far, untouched ones. Returns true when the lists changed. */
  update(x: number, y: number): boolean {
    const sx = Math.floor(x / SECTOR), sy = Math.floor(y / SECTOR);
    const key = sx + ',' + sy;
    if (key === this.lastKey) return false;
    this.lastKey = key;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const k = `${sx + dx},${sy + dy}`;
        if (!this.sectors.has(k)) this.sectors.set(k, this.gen(sx + dx, sy + dy));
      }
    for (const [k, s] of this.sectors) {
      const [kx, ky] = k.split(',').map(Number);
      if (Math.max(Math.abs(kx - sx), Math.abs(ky - sy)) > 3) {
        for (const p of s.planets) if (p.state === 'dead') this.destroyed.add(p.id);
        for (const g of s.glasses) if (g.taken) this.destroyed.add(g.id);
        if (s.planets.every((p) => !p.touched || p.state === 'dead')) this.sectors.delete(k);
      }
    }
    for (const w of this.swarms) if (w.dead) this.destroyed.add(w.id);
    this.swarms = this.swarms.filter((w) => !w.dead && Math.hypot(w.cx - x, w.cy - y) < 2600);
    this.planets = [];
    this.glasses = [];
    for (const s of this.sectors.values()) {
      for (const p of s.planets) if (p.state !== 'dead') this.planets.push(p);
      for (const g of s.glasses) if (!g.taken) this.glasses.push(g);
    }
    return true;
  }

  refresh() { this.lastKey = ''; }
}

// ---------- zones (biomes) ----------
export type Biome = 'normal' | 'ice' | 'nebula' | 'red';
export const BIOME_NAMES: Record<Biome, string> = { normal: 'Espace profond', ice: 'Champ de glace', nebula: 'Nébuleuse', red: 'Zone rouge' };
export const BIOME_BG: Record<Biome, number> = { normal: 0x08080d, ice: 0x081624, nebula: 0x160a24, red: 0x1e070b };
const ZONE = SECTOR * 3;

export function biomeAt(seed: number, x: number, y: number): Biome {
  if (Math.hypot(x, y) < 900) return 'normal';
  const zx = Math.floor(x / ZONE), zy = Math.floor(y / ZONE);
  const h = hash3(zx, zy, seed ^ 0x5bd1) % 100;
  return h < 50 ? 'normal' : h < 67 ? 'ice' : h < 84 ? 'nebula' : 'red';
}
