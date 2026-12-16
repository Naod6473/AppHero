// Enemies. Four kinds:
//  - sentinel: magenta diamond, orbits, charges and fires long violet lasers, lobs red orbs
//  - drone:    small pink dart, comes in swarms and rams the ship (kamikaze)
//  - bastion:  slow heavy hexagon that fires rings of orbs
//  - launcher: keeps its distance and fires homing missiles (they can be shot down)
import { col } from './fb';
import { rand } from './rng';
import type { Game } from './game';

export type EnemyKind = 'sentinel' | 'drone' | 'bastion' | 'launcher';

const C = {
  sentinel: col(0xff2bd6), drone: col(0xff4f8b), bastion: col(0x9a2bff), launcher: col(0xff2bd6),
  hi: col(0xffa8f0), hit: col(0xffc8f4), core: col(0xffd0f4), orange: col(0xff8a2c),
};
const LASER_CORE = col(0xf4d0ff);
const LASER = col(0xb04bff);
const LASER_AIM = col(0x5a2a80);
const ORB = col(0xff3344);
const ORB_HI = col(0xffb0b0);
const MISSILE = col(0xff3344);
const SHAPES: Record<EnemyKind, number[]> = {
  sentinel: [9, 0, 0, 3, -9, 0, 0, -3],
  drone: [5, 0, -4, -3, -2, 0, -4, 3],
  bastion: [10, 0, 5, -9, -5, -9, -10, 0, -5, 9, 5, 9],
  launcher: [7, 0, -2, -7, -6, -5, -4, 0, -6, 5, -2, 7],
};
const RADIUS: Record<EnemyKind, number> = { sentinel: 7, drone: 5, bastion: 11, launcher: 7 };
const DEBRIS_C = [0xff2bd6, 0xb04bff, 0xffffff, 0xff8ae8].map((c) => col(c));

export interface Enemy {
  kind: EnemyKind;
  x: number; y: number; vx: number; vy: number; ang: number;
  hp: number; maxHp: number;
  state: 'move' | 'charge' | 'fire' | 'cool';
  t: number; laserA: number; orbit: number; orbitDir: number; shotCd: number; flash: number; hitDone: boolean;
  value: number; dead?: boolean;
}

interface Orb { x: number; y: number; vx: number; vy: number; life: number; homing: boolean }

const LASER_LEN = 720;

export class Sentinels {
  list: Enemy[] = [];
  orbs: Orb[] = [];
  killed = 0;

  reset() { this.list.length = 0; this.orbs.length = 0; }

  make(kind: EnemyKind, x: number, y: number, tier: number): Enemy {
    const base = { sentinel: 6, drone: 2, bastion: 34, launcher: 10 }[kind];
    const val = { sentinel: 4, drone: 1.5, bastion: 14, launcher: 6 }[kind];
    const hp = Math.round(base * (1 + tier * 0.6));
    return {
      kind, x, y, vx: 0, vy: 0, ang: 0, hp, maxHp: hp, state: 'move', t: rand(1.2, 2.6), laserA: 0,
      orbit: rand(0, Math.PI * 2), orbitDir: Math.random() < 0.5 ? -1 : 1, shotCd: rand(1, 2.5), flash: 0,
      hitDone: false, value: Math.round(val * (1 + tier)),
    };
  }

  /** Spawns a mixed wave; the mix gets nastier with distance. */
  spawnWave(g: Game, dist: number, tier: number) {
    const s = g.ship;
    const at = (d0: number, d1: number) => { const a = rand(0, Math.PI * 2), d = rand(d0, d1); return [s.x + Math.cos(a) * d, s.y + Math.sin(a) * d]; };
    const nSent = Math.min(5, 1 + Math.floor(dist / 1400));
    for (let i = 0; i < nSent; i++) { const [x, y] = at(230, 290); this.list.push(this.make('sentinel', x, y, tier)); }
    if (dist > 700 && Math.random() < 0.75) {
      const [x, y] = at(260, 300);
      const n = 4 + Math.min(8, Math.floor(dist / 700));
      for (let i = 0; i < n; i++) this.list.push(this.make('drone', x + rand(-14, 14), y + rand(-14, 14), tier));
    }
    if (dist > 1300 && Math.random() < 0.6) {
      const n = 1 + (dist > 3000 ? 1 : 0);
      for (let i = 0; i < n; i++) { const [x, y] = at(240, 280); this.list.push(this.make('launcher', x, y, tier)); }
    }
    if (dist > 2000 && Math.random() < 0.5) { const [x, y] = at(250, 290); this.list.push(this.make('bastion', x, y, tier)); }
  }

  nearest(x: number, y: number, range: number): Enemy | null {
    let best: Enemy | null = null, bd = range * range;
    for (const e of this.list) {
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  /** Returns the enemy hit by a projectile at (x, y), if any. Also shoots down homing missiles. */
  bulletHit(g: Game, x: number, y: number, dmg: number, crit: boolean, skip?: Set<unknown>): Enemy | null {
    for (const e of this.list) {
      if (e.dead || (skip && skip.has(e))) continue;
      const r = RADIUS[e.kind];
      const dx = x - e.x, dy = y - e.y;
      if (dx * dx + dy * dy > r * r) continue;
      if (dmg > 0) {
        e.hp -= dmg;
        e.flash = 0.08;
        if (crit) g.addText(x, y - 6, 'CRITICAL', col(0xd4a72c), 1, 0.7, -10);
        if (e.hp <= 0) this.kill(g, e);
      }
      return e;
    }
    for (const o of this.orbs) {
      if (!o.homing || o.life <= 0) continue;
      if ((o.x - x) ** 2 + (o.y - y) ** 2 < 16) {
        o.life = 0;
        g.rings.push({ x: o.x, y: o.y, r: 1, vr: 60, life: 0.2, max: 0.2, c: 0xff8a2c });
        return null;
      }
    }
    return null;
  }

  areaDamage(g: Game, x: number, y: number, r: number, dmg: number) {
    for (const e of [...this.list]) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d > r + RADIUS[e.kind]) continue;
      e.hp -= dmg * (d < r * 0.5 ? 1 : 0.6);
      e.flash = 0.1;
      if (e.hp <= 0) this.kill(g, e);
    }
    for (const o of this.orbs) if (o.homing && Math.hypot(o.x - x, o.y - y) < r) o.life = 0;
  }

  kill(g: Game, e: Enemy) {
    if (e.dead) return;
    e.dead = true;
    this.killed++;
    const n = { sentinel: 90, drone: 25, bastion: 260, launcher: 120 }[e.kind];
    for (let k = 0; k < n; k++) {
      const a = rand(0, Math.PI * 2), sp = rand(20, 110);
      g.debris.spawn(e.x + rand(-3, 3), e.y + rand(-3, 3), Math.cos(a) * sp, Math.sin(a) * sp, DEBRIS_C[k % 4], e.value);
    }
    g.rings.push({ x: e.x, y: e.y, r: 3, vr: e.kind === 'bastion' ? 240 : 160, life: 0.4, max: 0.4, c: 0xff8ae8 });
    g.shake = Math.max(g.shake, e.kind === 'drone' ? 0.08 : 0.2);
    g.onEnemyDeath();
  }

  fireOrb(x: number, y: number, a: number, sp: number, homing = false) {
    this.orbs.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: homing ? 5 : 4, homing });
  }

  update(g: Game, dt: number) {
    const s = g.ship;
    for (const e of this.list) {
      if (e.dead) continue;
      e.flash -= dt;
      e.t -= dt;
      const dx = s.x - e.x, dy = s.y - e.y, d = Math.hypot(dx, dy) || 1;
      const steer = (tx: number, ty: number, acc: number, max: number) => {
        const ax = tx - e.x, ay = ty - e.y, al = Math.hypot(ax, ay) || 1;
        e.vx += (ax / al) * acc * dt;
        e.vy += (ay / al) * acc * dt;
        const sp = Math.hypot(e.vx, e.vy);
        if (sp > max) { e.vx *= max / sp; e.vy *= max / sp; }
      };
      if (e.kind === 'drone') {
        // wobbly direct chase, explodes on contact
        const wob = Math.sin(g.time * 6 + e.orbit * 10) * 30;
        steer(s.x - (dy / d) * wob, s.y + (dx / d) * wob, 420, 175);
        e.ang = Math.atan2(e.vy, e.vx);
        if (d < 8 && g.shipAlive) { g.damageShip(12, 'ram'); this.kill(g, e); continue; }
      } else if (e.kind === 'bastion') {
        e.orbit += e.orbitDir * dt * 0.25;
        steer(s.x + Math.cos(e.orbit) * 150, s.y + Math.sin(e.orbit) * 150, 90, 45);
        e.ang += dt * 0.6;
        e.shotCd -= dt;
        if (e.shotCd <= 0 && d < 320) {
          e.shotCd = rand(2.4, 3.2);
          const n = 12;
          for (let k = 0; k < n; k++) this.fireOrb(e.x, e.y, e.ang + (k / n) * Math.PI * 2, 70);
          g.onEnemyShot();
        }
      } else if (e.kind === 'launcher') {
        e.orbit += e.orbitDir * dt * 0.4;
        steer(s.x + Math.cos(e.orbit) * 190, s.y + Math.sin(e.orbit) * 190, 220, 110);
        e.ang = Math.atan2(dy, dx);
        e.shotCd -= dt;
        if (e.shotCd <= 0 && d < 340) {
          e.shotCd = rand(2.8, 3.6);
          this.fireOrb(e.x, e.y, e.ang + Math.PI / 2 * e.orbitDir, 60, true);
          g.onLaserCharge();
        }
      } else if (e.state === 'move') {
        e.orbit += e.orbitDir * dt * 0.6;
        steer(s.x + Math.cos(e.orbit) * 115, s.y + Math.sin(e.orbit) * 115, 320, 150);
        e.ang = Math.atan2(dy, dx);
        e.shotCd -= dt;
        if (e.shotCd <= 0 && d < 280) {
          e.shotCd = rand(2, 3.2);
          this.fireOrb(e.x, e.y, Math.atan2(dy, dx), 95);
          g.onEnemyShot();
        }
        if (e.t <= 0 && d < 240) {
          e.state = 'charge';
          e.t = 0.85;
          e.laserA = Math.atan2(dy + s.vy * 0.25, dx + s.vx * 0.25);
          g.onLaserCharge();
        }
      } else if (e.state === 'charge') {
        e.vx *= Math.exp(-4 * dt); e.vy *= Math.exp(-4 * dt);
        if (e.t > 0.4) {
          const target = Math.atan2(dy + s.vy * 0.25, dx + s.vx * 0.25);
          let da = target - e.laserA;
          while (da > Math.PI) da -= Math.PI * 2;
          while (da < -Math.PI) da += Math.PI * 2;
          e.laserA += da * Math.min(1, dt * 3);
        }
        e.ang = e.laserA;
        if (e.t <= 0) { e.state = 'fire'; e.t = 0.35; e.hitDone = false; g.onLaserFire(); g.shake = Math.max(g.shake, 0.12); }
      } else if (e.state === 'fire') {
        e.vx *= Math.exp(-4 * dt); e.vy *= Math.exp(-4 * dt);
        if (!e.hitDone) {
          const cx = Math.cos(e.laserA), cy = Math.sin(e.laserA);
          const along = (s.x - e.x) * cx + (s.y - e.y) * cy;
          const perp = Math.abs(-(s.x - e.x) * cy + (s.y - e.y) * cx);
          if (along > 0 && along < LASER_LEN && perp < 4.5) { e.hitDone = true; g.damageShip(22, 'laser'); }
        }
        if (e.t <= 0) { e.state = 'cool'; e.t = rand(1.2, 2.2); }
      } else {
        e.vx *= Math.exp(-1 * dt); e.vy *= Math.exp(-1 * dt);
        e.ang = Math.atan2(dy, dx);
        if (e.t <= 0) { e.state = 'move'; e.t = rand(1.8, 3.4); }
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.kind !== 'drone' && d < RADIUS[e.kind] + 3) { g.damageShip(10, 'ram'); e.vx -= (dx / d) * 120; e.vy -= (dy / d) * 120; }
      if (d > 1500) e.dead = true; // left far behind
    }
    this.list = this.list.filter((e) => !e.dead);

    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.life -= dt;
      if (o.homing) {
        const want = Math.atan2(s.y - o.y, s.x - o.x);
        let cur = Math.atan2(o.vy, o.vx);
        let da = want - cur;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        cur += Math.max(-1, Math.min(1, da)) * 2.2 * dt;
        const sp = Math.min(125, Math.hypot(o.vx, o.vy) + 60 * dt);
        o.vx = Math.cos(cur) * sp; o.vy = Math.sin(cur) * sp;
      }
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      const dx = o.x - s.x, dy = o.y - s.y;
      if (dx * dx + dy * dy < 30) {
        g.damageShip(o.homing ? 16 : 9, 'orb');
        if (o.homing) g.rings.push({ x: o.x, y: o.y, r: 2, vr: 90, life: 0.3, max: 0.3, c: 0xff5040 });
        o.life = 0;
      }
      if (o.life <= 0) this.orbs.splice(i, 1);
    }
  }

  draw(g: Game, cx: number, cy: number) {
    const fb = g.fb, v = g.view;
    for (const o of this.orbs) {
      const x = o.x - cx, y = o.y - cy;
      if (o.homing) {
        const l = Math.hypot(o.vx, o.vy) || 1;
        fb.line(x, y, x - (o.vx / l) * 4, y - (o.vy / l) * 4, MISSILE);
        fb.pset(x, y, ORB_HI);
        v.glow(x, y, 10, 0xff3020, 0.7);
        fb.circle(x, y, 6, LASER_AIM, 3);
      } else {
        v.glow(x, y, 9, 0xff2233, 0.7);
        fb.rect(x - 1, y - 1, 3, 3, ORB);
        fb.pset(x, y, ORB_HI);
      }
    }
    for (const e of this.list) {
      const x = e.x - cx, y = e.y - cy;
      if (x < -60 || y < -60 || x > fb.w + 60 || y > fb.h + 60) {
        if (e.kind !== 'sentinel' || e.state !== 'fire') continue;
      }
      const ca = Math.cos(e.laserA), sa = Math.sin(e.laserA);
      if (e.kind === 'sentinel' && e.state === 'charge') {
        const pulse = ((g.time * 14) | 0) % 2;
        fb.line(x, y, x + ca * LASER_LEN, y + sa * LASER_LEN, pulse ? LASER_AIM : LASER, 3);
        v.glow(x, y, 16 + (0.85 - e.t) * 18, 0xb04bff, 0.5);
      } else if (e.kind === 'sentinel' && e.state === 'fire') {
        const ex = x + ca * LASER_LEN, ey = y + sa * LASER_LEN;
        const w = e.t / 0.35;
        v.beam(x, y, ex, ey, 14 * w + 4, 0x9a2bff, 0.85);
        fb.line(x - sa, y + ca, ex - sa, ey + ca, LASER);
        fb.line(x + sa, y - ca, ex + sa, ey - ca, LASER);
        fb.line(x, y, ex, ey, LASER_CORE);
      }
      const halo = e.kind === 'bastion' ? 26 : e.kind === 'drone' ? 9 : 16;
      v.glow(x, y, halo, e.kind === 'drone' ? 0xff3070 : 0x9a2bff, e.kind === 'drone' ? 0.4 : 0.55);
      fb.poly(SHAPES[e.kind], x, y, e.ang, e.flash > 0 ? C.hit : C[e.kind]);
      if (e.kind === 'bastion') {
        fb.disc(x, y, 3, e.flash > 0 ? C.hit : C.sentinel);
        fb.pset(x, y, C.core);
        // health ring
        const frac = e.hp / e.maxHp;
        const n = Math.ceil(2 * Math.PI * 14 * frac);
        for (let i = 0; i < n; i += 2) { const a = (i / (2 * Math.PI * 14)) * Math.PI * 2 - Math.PI / 2; fb.pset(x + Math.cos(a) * 14, y + Math.sin(a) * 14, C.hi); }
      } else if (e.kind === 'launcher') {
        fb.pset(x + Math.cos(e.ang) * 3, y + Math.sin(e.ang) * 3, C.orange);
        fb.pset(x, y, C.orange);
      } else if (e.kind === 'sentinel') {
        fb.pset(x + Math.cos(e.ang) * 2, y + Math.sin(e.ang) * 2, C.hi);
        fb.pset(x - Math.cos(e.ang) * 2, y - Math.sin(e.ang) * 2, C.hi);
      }
    }
  }
}
