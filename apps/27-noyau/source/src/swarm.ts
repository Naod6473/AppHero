// Swarms ("nuées"): living clouds of pixels shaped like small planets. They drift, then hunt the
// ship once it comes close. Every pixel is a unit: shooting it pops it into debris, touching it hurts.
import { col } from './fb';
import { mulberry32 } from './rng';
import type { Game } from './game';

const PALETTES = [
  [0xb6ff3d, 0x23876a, 0xe8194a],
  [0xffd23d, 0xf08a2c, 0xe8194a],
  [0x35e0e6, 0x3f6cff, 0xe8194a],
  [0xff5fa2, 0x7a3dff, 0xe8194a],
];

export class Swarm {
  id: string;
  cx: number; cy: number; vx = 0; vy = 0;
  R: number;
  n: number;
  x: Float32Array; y: Float32Array; hx: Float32Array; hy: Float32Array; ph: Float32Array;
  alive: Uint8Array;
  c: Uint32Array;
  val: Float32Array;
  count: number;
  total = 0;
  hunting = false;
  dead = false;
  speed: number;
  dmg: number;
  wander: number;
  private t = 0;

  constructor(id: string, seed: number, x: number, y: number, tier: number) {
    const rng = mulberry32(seed);
    this.id = id;
    this.cx = x; this.cy = y;
    this.R = Math.min(48, (13 + rng() * 9) * (1 + tier * 0.35));
    const pal = PALETTES[(rng() * PALETTES.length) | 0];
    const pts: number[] = [];
    // sparse disc of units, in concentric colour bands like a planet
    const R = this.R;
    for (let gy = -R; gy <= R; gy += 2)
      for (let gx = -R; gx <= R; gx += 2) {
        const jx = gx + (rng() - 0.5) * 1.6, jy = gy + (rng() - 0.5) * 1.6;
        const d = Math.hypot(jx, jy) / R;
        if (d <= 1 && rng() < 0.72) pts.push(jx, jy, d);
      }
    this.n = pts.length / 3;
    this.x = new Float32Array(this.n); this.y = new Float32Array(this.n);
    this.hx = new Float32Array(this.n); this.hy = new Float32Array(this.n);
    this.ph = new Float32Array(this.n);
    this.alive = new Uint8Array(this.n).fill(1);
    this.c = new Uint32Array(this.n);
    this.val = new Float32Array(this.n);
    for (let i = 0; i < this.n; i++) {
      const hx = pts[i * 3], hy = pts[i * 3 + 1], d = pts[i * 3 + 2];
      this.hx[i] = hx; this.hy[i] = hy;
      this.x[i] = x + hx; this.y[i] = y + hy;
      this.ph[i] = rng() * Math.PI * 2;
      const band = d > 0.72 ? 0 : d > 0.35 ? 1 : 2;
      this.c[i] = col(pal[band]);
      this.val[i] = Math.round((band + 1) * 3 * (1 + tier * 0.8));
    }
    this.count = this.n;
    this.speed = 52 + tier * 14;
    this.dmg = 5 + tier * 2;
    this.wander = rng() * Math.PI * 2;
  }

  update(g: Game, dt: number) {
    this.t += dt;
    const s = g.ship;
    const dx = s.x - this.cx, dy = s.y - this.cy, d = Math.hypot(dx, dy) || 1;
    if (!this.hunting && d < 230 && g.shipAlive) { this.hunting = true; g.onAlert('Nuée en approche !', 'swarm'); }
    if (this.hunting && d > 700) this.hunting = false;
    let tx: number, ty: number, acc: number;
    if (this.hunting && g.shipAlive) { tx = dx / d; ty = dy / d; acc = 90; }
    else { this.wander += (Math.sin(this.t * 0.7) * 0.6) * dt; tx = Math.cos(this.wander); ty = Math.sin(this.wander); acc = 20; }
    this.vx += tx * acc * dt; this.vy += ty * acc * dt;
    const sp = Math.hypot(this.vx, this.vy), max = this.hunting ? this.speed : 14;
    if (sp > max) { this.vx *= max / sp; this.vy *= max / sp; }
    this.cx += this.vx * dt; this.cy += this.vy * dt;

    // units follow their slot around the centre, the whole cloud slowly swirling and breathing
    const rot = this.t * 0.6, cr = Math.cos(rot), sr = Math.sin(rot);
    const breathe = 1 + Math.sin(this.t * 2.2) * 0.08;
    const k = 1 - Math.exp(-6 * dt);
    let hurt = false;
    for (let i = 0; i < this.n; i++) {
      if (!this.alive[i]) continue;
      const wob = Math.sin(this.t * 3 + this.ph[i]) * 1.5;
      const hx = (this.hx[i] * cr - this.hy[i] * sr) * breathe + wob;
      const hy = (this.hx[i] * sr + this.hy[i] * cr) * breathe + Math.cos(this.t * 2.6 + this.ph[i]) * 1.5;
      this.x[i] += (this.cx + hx - this.x[i]) * k;
      this.y[i] += (this.cy + hy - this.y[i]) * k;
      if (!hurt && g.shipAlive) {
        const ux = this.x[i] - s.x, uy = this.y[i] - s.y;
        if (ux * ux + uy * uy < 20) {
          hurt = true;
          // the units that touch the ship burst on it
          if (g.invuln <= 0) { this.pop(g, i, false); g.damageShip(this.dmg, 'swarm'); }
        }
      }
    }
  }

  private pop(g: Game, i: number, reward = true) {
    if (!this.alive[i]) return;
    this.alive[i] = 0;
    this.count--;
    const a = Math.random() * Math.PI * 2, sp = 15 + Math.random() * 40;
    if (reward) { g.debris.spawn(this.x[i], this.y[i], Math.cos(a) * sp, Math.sin(a) * sp, this.c[i], this.val[i]); this.total += this.val[i]; }
    if (this.count <= 0) this.die(g);
  }

  private die(g: Game) {
    this.dead = true;
    g.addText(this.cx, this.cy, '+' + Math.floor(this.total).toLocaleString('en-US'), col(0xffffff), 2, 2.2, -4);
    g.rings.push({ x: this.cx, y: this.cy, r: 4, vr: 200, life: 0.5, max: 0.5, c: 0xb6ff3d });
    g.planetsDestroyed++;
    g.swarmsKilled++;
    g.onExplode(400);
  }

  /** Bullet test: pops units within radius r. Returns true when something was hit. */
  hit(g: Game, x: number, y: number, r: number): boolean {
    if (this.dead) return false;
    const ext = this.R * 1.25 + r;
    if (Math.abs(x - this.cx) > ext || Math.abs(y - this.cy) > ext) return false;
    const r2 = Math.max(2.4, r) ** 2;
    let any = false;
    for (let i = 0; i < this.n; i++) {
      if (!this.alive[i]) continue;
      const ux = this.x[i] - x, uy = this.y[i] - y;
      if (ux * ux + uy * uy < r2) { this.pop(g, i); any = true; if (r < 2.5) break; }
    }
    if (any) this.hunting = true;
    return any;
  }

  draw(g: Game, cx: number, cy: number) {
    const fb = g.fb;
    const sx = this.cx - cx, sy = this.cy - cy;
    if (sx < -80 || sy < -80 || sx > fb.w + 80 || sy > fb.h + 80) return;
    g.view.glow(sx, sy, this.R * 1.6, this.hunting ? 0xff3050 : 0x3dff5a, this.hunting ? 0.22 : 0.12);
    for (let i = 0; i < this.n; i++) if (this.alive[i]) fb.pset(this.x[i] - cx, this.y[i] - cy, this.c[i]);
  }
}
