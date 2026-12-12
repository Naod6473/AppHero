// Bosses, met at distance milestones during a sortie.
//  - Gardien: a big violet star fortress. Spiral orb barrages, aimed volleys, and a sweeping laser.
//  - Ruche:   a pulsing hive. Releases drone swarms, homing missiles and rings of orbs.
// Both get faster and angrier under half health.
import { col } from './fb';
import { rand } from './rng';
import type { Game } from './game';

export type BossKind = 'warden' | 'hive';

const C = {
  body: col(0x9a2bff), rim: col(0xff2bd6), core: col(0xffd0f4), hit: col(0xd890ff), dark: col(0x3a1050),
  hive: col(0xff4f8b), hiveDark: col(0x5a1030), laser: col(0xb04bff), laserCore: col(0xf4d0ff), aim: col(0x5a2a80),
};

export interface Boss {
  kind: BossKind; name: string;
  x: number; y: number; vx: number; vy: number; ang: number;
  hp: number; maxHp: number; tier: number;
  attack: string; t: number; k: number; cd: number;
  laserA: number; laserDir: number; flash: number; orbit: number; entering: number;
}

const LASER_LEN = 520;

export class Bosses {
  current: Boss | null = null;
  next = 1700;
  killed = 0;

  reset() { this.current = null; this.next = 1700; this.killed = 0; }

  radius(b: Boss) { return b.kind === 'warden' ? 20 : 18; }

  spawn(g: Game, dist: number, tier: number) {
    const s = g.ship;
    const kind: BossKind = this.killed % 2 === 0 ? 'warden' : 'hive';
    const a = rand(0, Math.PI * 2);
    const hp = Math.round((kind === 'warden' ? 260 : 220) * (1 + tier * 0.7));
    this.current = {
      kind, name: kind === 'warden' ? 'GARDIEN' : 'RUCHE',
      x: s.x + Math.cos(a) * 320, y: s.y + Math.sin(a) * 320, vx: 0, vy: 0, ang: 0,
      hp, maxHp: hp, tier, attack: 'idle', t: 1.5, k: 0, cd: 0, laserA: 0, laserDir: 1, flash: 0, orbit: a + Math.PI, entering: 1.5,
    };
    this.next = dist + 2000;
    g.onAlert(kind === 'warden' ? 'BOSS : le Gardien arrive !' : 'BOSS : la Ruche arrive !', 'boss');
    g.onBossAlert();
    g.bossClean = true;
  }

  update(g: Game, dt: number) {
    const b = this.current;
    if (!b) return;
    const s = g.ship;
    const S = g.sentinels;
    b.flash -= dt;
    b.entering -= dt;
    const dx = s.x - b.x, dy = s.y - b.y, d = Math.hypot(dx, dy) || 1;
    const angry = b.hp < b.maxHp * 0.5 ? 1.5 : 1;
    // keep a distance, circling slowly
    b.orbit += dt * 0.18;
    const want = b.kind === 'warden' ? 170 : 210;
    const tx = s.x + Math.cos(b.orbit) * want, ty = s.y + Math.sin(b.orbit) * want;
    const ax = tx - b.x, ay = ty - b.y, al = Math.hypot(ax, ay) || 1;
    const sweeping = b.attack === 'sweep' && b.k === 1;
    b.vx += (ax / al) * 120 * dt; b.vy += (ay / al) * 120 * dt;
    const sp = Math.hypot(b.vx, b.vy), max = sweeping ? 15 : 60;
    if (sp > max) { b.vx *= max / sp; b.vy *= max / sp; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.ang += dt * (b.kind === 'warden' ? 0.5 : -0.3) * angry;

    // attacks
    b.t -= dt * angry;
    if (b.attack === 'idle') {
      if (b.t <= 0) {
        const list = b.kind === 'warden' ? ['spiral', 'volley', 'sweep'] : ['brood', 'missiles', 'ring'];
        b.attack = list[(Math.random() * list.length) | 0];
        b.k = 0; b.cd = 0;
        b.t = { spiral: 3.2, volley: 2.4, sweep: 3.4, brood: 1.2, missiles: 2, ring: 2.6 }[b.attack]!;
        if (b.attack === 'sweep') { b.laserA = Math.atan2(dy, dx) - 1.1; b.laserDir = Math.random() < 0.5 ? 1 : -1; if (b.laserDir < 0) b.laserA += 2.2; g.onLaserCharge(); }
      }
    } else {
      b.cd -= dt * angry;
      switch (b.attack) {
        case 'spiral':
          if (b.cd <= 0) { b.cd = 0.07; for (let arm = 0; arm < 3; arm++) S.fireOrb(b.x, b.y, b.ang * 4 + (arm * Math.PI * 2) / 3, 80); }
          break;
        case 'volley':
          if (b.cd <= 0) {
            b.cd = 0.45;
            const a = Math.atan2(dy, dx);
            for (let k = -2; k <= 2; k++) S.fireOrb(b.x, b.y, a + k * 0.14, 120);
            g.onEnemyShot();
          }
          break;
        case 'sweep':
          // 1 s telegraph, then a rotating beam
          if (b.k === 0 && b.t < 2.4) { b.k = 1; g.onLaserFire(); }
          if (b.k === 1) {
            b.laserA += b.laserDir * 0.9 * dt * angry;
            const cxl = Math.cos(b.laserA), cyl = Math.sin(b.laserA);
            const along = dx * cxl + dy * cyl, perp = Math.abs(-dx * cyl + dy * cxl);
            if (along > 0 && along < LASER_LEN && perp < 5) g.damageShip(18, 'laser');
          }
          break;
        case 'brood':
          if (b.k === 0) {
            b.k = 1;
            const n = 6 + Math.round(b.tier * 2);
            for (let i = 0; i < n; i++) S.list.push(S.make('drone', b.x + rand(-12, 12), b.y + rand(-12, 12), b.tier));
            g.onEnemyShot();
          }
          break;
        case 'missiles':
          if (b.cd <= 0 && b.k < 4) { b.cd = 0.4; b.k++; S.fireOrb(b.x, b.y, b.ang + b.k * 1.6, 70, true); g.onLaserCharge(); }
          break;
        case 'ring':
          if (b.cd <= 0) { b.cd = 0.8; for (let k = 0; k < 16; k++) S.fireOrb(b.x, b.y, (k / 16) * Math.PI * 2 + b.k * 0.2, 75); b.k++; g.onEnemyShot(); }
          break;
      }
      if (b.t <= 0) { b.attack = 'idle'; b.t = rand(0.8, 1.6); }
    }
    if (d < this.radius(b) + 4) { g.damageShip(15, 'ram'); s.vx += (dx / d) * 160; s.vy += (dy / d) * 160; }
    if (d > 1600) this.current = null; // escaped
  }

  /** Bullet test; returns true if the boss was hit. */
  hit(g: Game, x: number, y: number, dmg: number): boolean {
    const b = this.current;
    if (!b || b.entering > 0) return false;
    const r = this.radius(b);
    if ((x - b.x) ** 2 + (y - b.y) ** 2 > r * r) return false;
    b.hp -= dmg;
    b.flash = 0.06;
    if (b.hp <= 0) this.kill(g, b);
    return true;
  }

  area(g: Game, x: number, y: number, r: number, dmg: number) {
    const b = this.current;
    if (b && Math.hypot(b.x - x, b.y - y) < r + this.radius(b)) this.hit(g, b.x, b.y, dmg);
  }

  kill(g: Game, b: Boss) {
    this.current = null;
    this.killed++;
    const value = Math.round(18 * (1 + b.tier));
    const cols = [0xff2bd6, 0x9a2bff, 0xffffff, 0xf08a2c, 0xffd0f4].map((c) => col(c));
    let total = 0;
    for (let k = 0; k < 1400; k++) {
      const a = rand(0, Math.PI * 2), sp = rand(30, 220);
      g.debris.spawn(b.x + rand(-8, 8), b.y + rand(-8, 8), Math.cos(a) * sp, Math.sin(a) * sp, cols[k % 5], value);
      total += value;
    }
    g.addText(b.x, b.y - 10, 'BOSS VAINCU', col(0xff2bd6), 1, 2.5, -6);
    g.addText(b.x, b.y + 4, '+' + total.toLocaleString('en-US'), col(0xffffff), 2, 2.8, -4);
    g.rings.push({ x: b.x, y: b.y, r: 6, vr: 320, life: 0.8, max: 0.8, c: 0xff8ae8 });
    g.rings.push({ x: b.x, y: b.y, r: 3, vr: 200, life: 1, max: 1, c: 0xffffff });
    g.shake = 0.9;
    g.bossesKilled++;
    if (g.bossClean) g.cleanBoss++;
    g.onExplode(8000);
  }

  draw(g: Game, cx: number, cy: number) {
    const b = this.current;
    if (!b) return;
    const fb = g.fb, v = g.view;
    const x = b.x - cx, y = b.y - cy;
    if (b.attack === 'sweep') {
      const ca = Math.cos(b.laserA), sa = Math.sin(b.laserA);
      const ex = x + ca * LASER_LEN, ey = y + sa * LASER_LEN;
      if (b.k === 0) fb.line(x, y, ex, ey, ((g.time * 14) | 0) % 2 ? C.aim : C.laser, 3);
      else {
        v.beam(x, y, ex, ey, 22, 0x9a2bff, 0.9);
        fb.line(x - sa, y + ca, ex - sa, ey + ca, C.laser);
        fb.line(x + sa, y - ca, ex + sa, ey - ca, C.laser);
        fb.line(x, y, ex, ey, C.laserCore);
      }
    }
    const fl = b.flash > 0;
    if (b.kind === 'warden') {
      v.glow(x, y, 48, 0x9a2bff, 0.6);
      // eight-pointed star fortress
      const pts: number[] = [];
      for (let i = 0; i < 16; i++) { const r = i % 2 ? 9 : 20; const a = (i / 16) * Math.PI * 2; pts.push(Math.cos(a) * r, Math.sin(a) * r); }
      fb.poly([0, 0, ...pts, pts[0], pts[1]], x, y, b.ang, fl ? C.hit : C.body);
      fb.disc(x, y, 7, fl ? C.hit : C.rim);
      fb.disc(x, y, 3, C.core);
      fb.circle(x, y, 13, C.dark, 1);
    } else {
      v.glow(x, y, 44, 0xff3070, 0.5);
      const pulse = 1 + Math.sin(g.time * 5) * 0.08;
      for (let i = 0; i < 6; i++) {
        const a = b.ang + (i / 6) * Math.PI * 2;
        fb.disc(x + Math.cos(a) * 10 * pulse, y + Math.sin(a) * 10 * pulse, 6, fl ? C.hit : i % 2 ? C.hive : C.rim);
      }
      fb.disc(x, y, 8 * pulse, fl ? C.hit : C.hiveDark);
      fb.disc(x, y, 3, C.core);
    }
    // health ring
    const frac = b.hp / b.maxHp, R = this.radius(b) + 6;
    const n = Math.ceil(2 * Math.PI * R);
    for (let i = 0; i < n * frac; i += 2) { const a = (i / n) * Math.PI * 2 - Math.PI / 2; fb.pset(x + Math.cos(a) * R, y + Math.sin(a) * R, C.rim); }
  }
}
