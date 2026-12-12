// Random events during a sortie: meteor storm, roaming black hole, fleeing cargo ship.
import { col } from './fb';
import { rand } from './rng';
import type { Game } from './game';

interface Meteor { x: number; y: number; vx: number; vy: number; r: number; hp: number; rot: number }
interface Hole { x: number; y: number; vx: number; vy: number; t: number; eaten: number }
interface Cargo { x: number; y: number; vx: number; vy: number; hp: number; maxHp: number; t: number; tier: number; flash: number }

const ROCK = [0x8a7a6a, 0x6a5a4c, 0xa89480].map((c) => col(c));
const HOLE_RIM = [0x7a3dff, 0xb04bff, 0xff5fa2].map((c) => col(c));
const CARGO_A = col(0xa9b2cc), CARGO_B = col(0xffd23d), CARGO_C = col(0x565676), WHITE = col(0xffffff);

export class Events {
  timer = 50;
  storm = 0;
  stormDir = 0;
  private stormCd = 0;
  meteors: Meteor[] = [];
  hole: Hole | null = null;
  cargo: Cargo | null = null;

  reset() { this.timer = rand(45, 70); this.storm = 0; this.meteors.length = 0; this.hole = null; this.cargo = null; }

  update(g: Game, dt: number, dist: number) {
    const s = g.ship;
    if (g.running && !g.endReason && dist > 550 && !g.bosses.current) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = rand(55, 85);
        const k = Math.random();
        if (k < 0.36) { this.storm = 14; this.stormDir = rand(0, Math.PI * 2); g.onAlert('Tempête de météores !', 'warn'); }
        else if (k < 0.68 && !this.hole) {
          const a = rand(0, Math.PI * 2);
          this.hole = { x: s.x + Math.cos(a) * 300, y: s.y + Math.sin(a) * 300, vx: 0, vy: 0, t: 26, eaten: 0 };
          g.onAlert('Trou noir errant détecté !', 'warn');
        } else if (!this.cargo) {
          const a = rand(0, Math.PI * 2), tier = g.tierAt(dist);
          const hp = Math.round(70 * (1 + tier));
          this.cargo = { x: s.x + Math.cos(a) * 240, y: s.y + Math.sin(a) * 240, vx: 0, vy: 0, hp, maxHp: hp, t: 32, tier, flash: 0 };
          g.onAlert('Cargo repéré : pille-le !', 'warn');
        }
        g.onBossAlert();
      }
    }

    // meteor storm
    if (this.storm > 0) {
      this.storm -= dt;
      this.stormCd -= dt;
      if (this.stormCd <= 0) {
        this.stormCd = 0.22;
        const a = this.stormDir + rand(-0.3, 0.3);
        const side = rand(-260, 260);
        const sx = s.x - Math.cos(a) * 330 - Math.sin(a) * side, sy = s.y - Math.sin(a) * 330 + Math.cos(a) * side;
        const sp = rand(100, 160);
        const r = rand(2, 5);
        this.meteors.push({ x: sx, y: sy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r, hp: Math.ceil(r), rot: rand(0, 6) });
      }
    }
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.x += m.vx * dt; m.y += m.vy * dt; m.rot += dt;
      const dx = m.x - s.x, dy = m.y - s.y;
      if (dx * dx + dy * dy < (m.r + 3) ** 2 && g.shipAlive) { g.damageShip(8 + m.r * 2, 'meteor'); this.breakMeteor(g, i, false); continue; }
      if (dx * dx + dy * dy > 700 * 700) this.meteors.splice(i, 1);
    }

    // black hole: pulls the ship and swallows debris
    const h = this.hole;
    if (h) {
      h.t -= dt;
      const dx = s.x - h.x, dy = s.y - h.y, d = Math.hypot(dx, dy) || 1;
      h.vx += (-dy / d * 0.3 + dx / d) * 10 * dt; h.vy += (dx / d * 0.3 + dy / d) * 10 * dt;
      const sp = Math.hypot(h.vx, h.vy); if (sp > 22) { h.vx *= 22 / sp; h.vy *= 22 / sp; }
      h.x += h.vx * dt; h.y += h.vy * dt;
      if (d < 280 && g.shipAlive) {
        const f = Math.min(260, 260000 / (d * d));
        s.vx -= (dx / d) * f * dt; s.vy -= (dy / d) * f * dt;
        if (d < 12) g.damageShip(14, 'hole');
      }
      h.eaten += g.debris.swallow(h.x, h.y, 220, 8, dt);
      if (h.t <= 0) {
        // collapses and spits out part of what it swallowed
        const n = Math.min(400, Math.floor(h.eaten / 4));
        for (let k = 0; k < n; k++) { const a = rand(0, Math.PI * 2), v = rand(30, 140); g.debris.spawn(h.x, h.y, Math.cos(a) * v, Math.sin(a) * v, HOLE_RIM[k % 3], 6 * (1 + g.tierAt(dist))); }
        g.rings.push({ x: h.x, y: h.y, r: 4, vr: 200, life: 0.6, max: 0.6, c: 0xb04bff });
        this.hole = null;
      }
    }

    // cargo ship: flees, drops pixels when hit
    const c = this.cargo;
    if (c) {
      c.t -= dt; c.flash -= dt;
      const dx = c.x - s.x, dy = c.y - s.y, d = Math.hypot(dx, dy) || 1;
      c.vx += (dx / d) * 60 * dt + Math.sin(g.time * 0.8) * 20 * dt; c.vy += (dy / d) * 60 * dt + Math.cos(g.time * 0.7) * 20 * dt;
      const sp = Math.hypot(c.vx, c.vy); if (sp > 72) { c.vx *= 72 / sp; c.vy *= 72 / sp; }
      c.x += c.vx * dt; c.y += c.vy * dt;
      if (c.t <= 0 || d > 900) { this.cargo = null; g.onAlert('Le cargo s\'est échappé', 'warn'); }
    }
  }

  private breakMeteor(g: Game, i: number, reward: boolean) {
    const m = this.meteors[i];
    this.meteors.splice(i, 1);
    const n = Math.round(m.r * m.r * 2);
    for (let k = 0; k < n; k++) {
      const a = rand(0, Math.PI * 2), v = rand(10, 60);
      g.debris.spawn(m.x, m.y, m.vx * 0.3 + Math.cos(a) * v, m.vy * 0.3 + Math.sin(a) * v, ROCK[k % 3], reward ? 4 : 0);
    }
  }

  /** Bullet test against meteors and the cargo. */
  hit(g: Game, x: number, y: number, dmg: number): boolean {
    for (let i = 0; i < this.meteors.length; i++) {
      const m = this.meteors[i];
      if ((m.x - x) ** 2 + (m.y - y) ** 2 < (m.r + 1) ** 2) {
        m.hp -= dmg;
        if (m.hp <= 0) this.breakMeteor(g, i, true);
        return true;
      }
    }
    const c = this.cargo;
    if (c && Math.abs(x - c.x) < 11 && Math.abs(y - c.y) < 7) {
      c.hp -= dmg; c.flash = 0.06;
      const v = Math.round(5 * (1 + c.tier));
      for (let k = 0; k < 4; k++) { const a = rand(0, Math.PI * 2); g.debris.spawn(x, y, Math.cos(a) * 40, Math.sin(a) * 40, CARGO_B, v); }
      if (c.hp <= 0) {
        for (let k = 0; k < 500; k++) { const a = rand(0, Math.PI * 2), sp = rand(20, 160); g.debris.spawn(c.x, c.y, Math.cos(a) * sp, Math.sin(a) * sp, k % 2 ? CARGO_B : WHITE, v * 2); }
        g.addText(c.x, c.y - 8, 'CARGO PILLÉ', col(0xffd23d), 1, 2, -6);
        g.rings.push({ x: c.x, y: c.y, r: 4, vr: 220, life: 0.5, max: 0.5, c: 0xffd23d });
        g.shake = 0.4;
        g.onExplode(3000);
        this.cargo = null;
      }
      return true;
    }
    return false;
  }

  area(g: Game, x: number, y: number, r: number, dmg: number) {
    for (let i = this.meteors.length - 1; i >= 0; i--) if (Math.hypot(this.meteors[i].x - x, this.meteors[i].y - y) < r) this.breakMeteor(g, i, true);
    if (this.cargo && Math.hypot(this.cargo.x - x, this.cargo.y - y) < r + 10) this.hit(g, this.cargo.x, this.cargo.y, dmg);
  }

  draw(g: Game, cx: number, cy: number) {
    const fb = g.fb, v = g.view;
    for (const m of this.meteors) {
      const x = m.x - cx, y = m.y - cy;
      fb.disc(x, y, m.r, ROCK[0]);
      fb.disc(x - m.r * 0.3, y - m.r * 0.3, m.r * 0.45, ROCK[2]);
      fb.pset(x + m.r * 0.4, y + m.r * 0.2, ROCK[1]);
      fb.line(x, y, x - m.vx * 0.08, y - m.vy * 0.08, ROCK[1], 2);
    }
    const h = this.hole;
    if (h) {
      const x = h.x - cx, y = h.y - cy;
      const fade = Math.min(1, h.t / 2);
      v.glow(x, y, 70, 0x5a1a9a, 0.5 * fade);
      for (let ring = 0; ring < 3; ring++) {
        const r = 14 + ring * 7, n = Math.ceil(r * 4);
        for (let i = 0; i < n; i += 2) {
          const a = (i / n) * Math.PI * 2 + g.time * (2.4 - ring * 0.6);
          fb.pset(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.85, HOLE_RIM[(i + ring) % 3]);
        }
      }
      fb.disc(x, y, 10, col(0x000000));
    }
    const c = this.cargo;
    if (c) {
      const x = c.x - cx, y = c.y - cy;
      const a = Math.atan2(c.vy, c.vx);
      v.glow(x, y, 22, 0xffd23d, 0.3);
      fb.poly([11, 0, 6, -6, -10, -6, -10, 6, 6, 6], x, y, a, c.flash > 0 ? WHITE : CARGO_A);
      fb.poly([4, 0, 2, -3, -7, -3, -7, 3, 2, 3], x, y, a, CARGO_C);
      fb.pset(x - Math.cos(a) * 11, y - Math.sin(a) * 11, CARGO_B);
      const frac = c.hp / c.maxHp;
      fb.rect(x - 10, y - 12, 20, 1, CARGO_C);
      fb.rect(x - 10, y - 12, Math.round(20 * frac), 1, CARGO_B);
    }
  }
}
