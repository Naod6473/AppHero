// Core gameplay: ship, camera, shooting, planets.
import { FrameBuffer, col, mixHex } from './fb';
import { Input } from './input';
import { Planet, cellAt, carve, drawPlanet, growHole, shatter } from './planet';
import { View } from './view';
import { Debris } from './debris';
import { drawTextCentered, fmtInt } from './font';
import { rand, clamp } from './rng';
import { Sentinels } from './enemies';
import { Bosses } from './boss';
import { Events } from './events';
import { Biome, BIOME_BG, BIOME_NAMES, biomeAt } from './universe';
import type { ModuleId } from './modules';
import { Universe, Hourglass, tierAt } from './universe';
import { Stats, computeStats } from './upgrades';
import type { SaveData } from './save';
import { ShipDef, WeaponDef, shipDef, weaponDef } from './loadout';

export type BuffId = 'rapid' | 'magnet' | 'shield';
export const BUFF_NAMES: Record<BuffId, string> = { rapid: 'Tir rapide', magnet: 'Aimant', shield: 'Bouclier' };
export interface SortieResult {
  ok: boolean; reason: 'base' | 'destroyed' | 'fuel'; collected: number; deposited: number; lost: number;
  planets: number; sentinels: number; bosses: number; maxDist: number; time: number;
}

const BG = col(0x08080d);
const SHIP = col(0xe8194a);
const SHIP_DARK = col(0x8a0f2c);
const BULLET = col(0xffffff);
const CROSS = col(0xffffff);
const CROSS_DOT = col(0xff2a3a);
const MUSTARD = col(0xd4a72c);
const WHITE = col(0xffffff);
const SHADOW = col(0x08080d);
const TRAIL_W = col(0xe8e8f0);
const TRAIL_G = col(0x3dff5a);
const ORANGES = [0xf08a2c, 0xff9b3d, 0xd8702a, 0xf5a04a].map((c) => col(c));

const SHIELD = col(0x35e0e6);
const BASE_A = col(0xcfd6ea);
const BASE_B = col(0x35e0e6);
const BASE_DIM = col(0x2a5a66);
const BASE_LIGHT = col(0xff3344);
const GLASS_C = col(0xf08a2c);
const GLASS_SAND = col(0xffd9a0);
const GLASS_RING = col(0xa0202e);
const GLASS = ['#######', '.#ooo#.', '..#o#..', '...#...', '..#.#..', '.#.o.#.', '#######'];

interface FloatText { x: number; y: number; s: string; c: number; scale: number; life: number; max: number; vy: number }
interface Ring { x: number; y: number; r: number; vr: number; life: number; max: number; c: number }

// Arrow-shaped ship: nose, back-left, notch, back-right
const MISSILE = col(0xff8a2c);
const RAIL = col(0x35e0e6);
const PUFF_A = col(0x8a8fa8);
const PUFF_B = col(0x3a3d50);
const SHIELD_DIM = col(0x1f7c86);
const RADAR_RIM = col(0x3a3d58);
const RADAR_SWARM = col(0xb6ff3d);
const MINE = col(0x565676), MINE_LIGHT = col(0xff3344);
const CRATE = col(0xffd23d), CRATE_DARK = col(0x8a5a1a);
const DRONE = col(0x3dff5a);
const GHOST_A = col(0x1f7c86);
const GHOST_B = col(0x123a44);
const FLAME = col(0xf0c23d);
const RADAR_DIM = col(0x23243a);
const RADAR_ENEMY = col(0xff2bd6);

interface Bullet {
  x: number; y: number; vx: number; vy: number; life: number;
  kind: 'b' | 'm' | 'r'; pierce: number; hit?: Set<unknown>; tx?: number; ty?: number;
}

// Star layers (parallax): positions inside a repeating 512x512 tile.
const TILE = 512;
const starLayers = [0.15, 0.35, 0.6].map((f, li) => {
  const n = [90, 45, 18][li];
  const s: number[] = [];
  let seed = 1234 + li * 999;
  const r = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < n; i++) s.push(r() * TILE, r() * TILE, r());
  return { f, s, big: li === 2 };
});

export class Game {
  fb: FrameBuffer;
  time = 0;
  ship = { x: 0, y: 0, vx: 0, vy: 0, ang: -Math.PI / 2 };
  camX = 0;
  camY = 0;
  aimX = 0;
  aimY = 0;
  bullets: Bullet[] = [];
  universe = new Universe(1);
  get planets(): Planet[] { return this.universe.planets; }
  fireCd = 0;
  autoFire = false;
  debris = new Debris();
  texts: FloatText[] = [];
  rings: Ring[] = [];
  trail: { x: number; y: number; t: number }[] = [];
  trailT = 0;
  shake = 0;
  /** pixels carried by the ship (not yet deposited) */
  cargo = 0;
  pickup = { value: 0, t: 0 };
  planetsDestroyed = 0;
  sentinels = new Sentinels();
  hp = 100;
  maxHp = 100;
  invuln = 0;
  hurt = 0;
  threatT = 18;
  shipDead = 0;
  shipAlive = true;
  bumpCd = 0;

  stats: Stats = computeStats({ levels: { damage: 0, fireRate: 0, speed: 0, fuel: 0, magnet: 0, crit: 0, armor: 0 } } as SaveData);
  fuel = 100;
  engineOut = false;
  lowFuelWarned = false;
  buffs: Record<BuffId, number> = { rapid: 0, magnet: 0, shield: 0 };
  // sortie bookkeeping
  running = false;
  sortieTime = 0;
  collected = 0;
  maxDist = 0;
  leftBase = false;
  endT = 0;
  endReason: SortieResult['reason'] | null = null;
  onSortieEnd: (r: SortieResult) => void = () => {};

  constructor(public view: View, public input: Input) {
    this.fb = view.fb;
    this.universe.update(0, 0);
  }

  startSortie(save: SaveData) {
    this.stats = computeStats(save);
    this.hull = shipDef(save.ship);
    this._hc = undefined;
    this.weapon = weaponDef(save.weapon);
    this.shieldCharge = this.hull.shieldRegen ? 1 : 0;
    this.events.reset();
    this.combo = 0; this.comboIdle = 0; this.bestCombo = 1;
    this.biome = 'normal'; this.bg = BG;
    this.valueMul = 1 + 0.1 * (save.cores || 0);
    this.stats.dmg *= 1 + 0.04 * (save.cores || 0);
    this.modules = [...(save.equipped || [])];
    this.mines.length = 0; this.crates.length = 0;
    this.pulseT = 5; this.mineCd = 3.5;
    this.outposts = []; this.outpostsLeft = save.station?.outpost || 0;
    this.canTeleport = (save.station?.teleport || 0) > 0; this.teleportT = 0;
    this.swarmsKilled = 0; this.chains = 0; this.cleanBoss = 0; this.bossClean = false;
    this.puffs.length = 0;
    this.ghosts.length = 0;
    this.boostEnergy = 1;
    this.dashCd = 0;
    this.flashes.length = 0;
    this.autoFire = save.settings.autoFire;
    this.universe = new Universe((Math.random() * 2 ** 31) | 0);
    this.universe.update(0, 0);
    const s = this.ship;
    s.x = 0; s.y = 0; s.vx = 0; s.vy = -20; s.ang = -Math.PI / 2;
    this.hp = this.maxHp = this.stats.maxHp;
    this.fuel = this.stats.maxFuel;
    this.engineOut = false;
    this.lowFuelWarned = false;
    this.buffs = { rapid: 0, magnet: 0, shield: 0 };
    this.bullets.length = 0;
    this.debris.reset();
    this.sentinels.reset();
    this.bosses.reset();
    this.bossesKilled = 0;
    this.sentinels.killed = 0;
    this.texts.length = 0;
    this.rings.length = 0;
    this.trail.length = 0;
    this.cargo = 0;
    this.collected = 0;
    this.planetsDestroyed = 0;
    this.maxDist = 0;
    this.leftBase = false;
    this.sortieTime = 0;
    this.threatT = 22;
    this.shipAlive = true;
    this.invuln = 1;
    this.endReason = null;
    this.running = true;
  }

  endSortie(reason: SortieResult['reason']) {
    if (this.endReason) return;
    this.endReason = reason;
    this.endT = reason === 'base' ? 0.6 : 2.4;
  }

  private finishSortie() {
    const reason = this.endReason!;
    const ok = reason === 'base';
    const lost = ok ? 0 : Math.floor(this.cargo * 0.5);
    this.running = false;
    this.onSortieEnd({
      ok, reason, collected: Math.floor(this.collected), deposited: Math.floor(this.cargo - lost), lost,
      planets: this.planetsDestroyed, sentinels: this.sentinels.killed, bosses: this.bossesKilled, maxDist: Math.floor(this.maxDist), time: this.sortieTime,
    });
  }

  dashCd = 0;
  dashT = 0;
  dodging = 0;
  strafeSide = 1;
  boostEnergy = 1;
  boostDelay = 0;
  boosting = false;
  wasBoosting = false;
  ghosts: { x: number; y: number; ang: number; t: number }[] = [];
  onDash() {}
  onBossAlert() {}
  onModuleFound: (id: ModuleId | null, bonus: number) => void = () => {};
  events = new Events();
  combo = 0; // multiplier = 1 + combo
  comboIdle = 0;
  bestCombo = 1;
  biome: Biome = 'normal';
  bg = BG;
  valueMul = 1;
  modules: ModuleId[] = [];
  droneAng = 0;
  droneCd = 0;
  rearCd = 0;
  pulseT = 5;
  mineCd = 3.5;
  mines: { x: number; y: number; t: number }[] = [];
  outposts: { x: number; y: number; used: boolean }[] = [];
  outpostsLeft = 0;
  canTeleport = false;
  teleportT = 0;
  crates: { x: number; y: number; t: number }[] = [];
  swarmsKilled = 0;
  chains = 0;
  cleanBoss = 0;
  bossClean = false;
  get comboMul() { return 1 + this.combo; }
  bosses = new Bosses();
  bossesKilled = 0;
  onBoost() {}
  hull: ShipDef = shipDef('arrow');
  get hullColor() { return this._hc ?? (this._hc = col(this.hull.color)); }
  private _hc: number | undefined;
  weapon: WeaponDef = weaponDef('blaster');
  shieldCharge = 0;
  puffs: { x: number; y: number; t: number }[] = [];
  flashes: { x: number; y: number; t: number }[] = [];
  onBoom() {}

  get fireRate() { return this.stats.fireRate * (this.buffs.rapid > 0 ? 2 : 1); }
  get magnetR() { return this.stats.magnetR * (this.buffs.magnet > 0 ? 3 : 1); }

  /** Background animation for menus: the ship drifts slowly, nothing can be hurt. */
  idle(dt: number) {
    this.time += dt;
    const s = this.ship;
    s.vx = 14; s.vy = -6; s.ang = Math.atan2(s.vy, s.vx);
    s.x += s.vx * dt; s.y += s.vy * dt;
    this.universe.update(s.x, s.y);
    this.camX = s.x - this.fb.w / 2;
    this.camY = s.y - this.fb.h / 2;
    this.debris.update(dt, s.x, s.y, 0);
    for (let i = this.texts.length - 1; i >= 0; i--) { const t = this.texts[i]; t.life -= dt; if (t.life <= 0) this.texts.splice(i, 1); }
  }

  update(dt: number) {
    this.time += dt;
    const s = this.ship, inp = this.input, st = this.stats;
    inp.update();
    this.invuln -= dt;
    this.hurt = Math.max(0, this.hurt - dt);
    this.bumpCd -= dt;
    if (this.running) this.sortieTime += dt;
    if (this.endReason) {
      this.endT -= dt;
      if (this.endT <= 0 && this.running) this.finishSortie();
    }
    if (this.hull.shieldRegen) this.shieldCharge = Math.min(1, this.shieldCharge + dt / this.hull.shieldRegen);
    for (let i = this.puffs.length - 1; i >= 0; i--) if ((this.puffs[i].t -= dt) <= 0) this.puffs.splice(i, 1);
    for (let i = this.flashes.length - 1; i >= 0; i--) if ((this.flashes[i].t -= dt) <= 0) this.flashes.splice(i, 1);
    for (const k in this.buffs) this.buffs[k as BuffId] = Math.max(0, this.buffs[k as BuffId] - dt);
    if (this.universe.update(s.x, s.y)) {/* sectors changed */}

    // movement
    const ctl = this.shipAlive && !this.engineOut && !this.endReason ? 1 : 0;
    const thrust = Math.hypot(inp.moveX, inp.moveY) * ctl;
    if (this.running && !this.endReason) {
      this.fuel -= (0.9 + 2.0 * thrust) * dt;
      if (!this.lowFuelWarned && this.fuel < this.stats.maxFuel * 0.25) {
        this.lowFuelWarned = true;
        this.onAlert('Carburant bas : rentre à la base !', 'warn');
      }
      if (this.fuel <= 0 && !this.engineOut) {
        this.fuel = 0;
        this.engineOut = true;
        this.onAlert('Panne sèche !', 'warn');
        this.onEngineOut();
        // close to the base, the station tows the ship home without losses
        this.endSortie(Math.hypot(s.x, s.y) < 260 ? 'base' : 'fuel');
      }
    }
    // boost: held, drains a small energy gauge and extra fuel
    this.dashCd -= dt;
    this.dashT -= dt;
    this.boostDelay -= dt;
    const boosting = ctl > 0 && inp.boost && this.boostEnergy > 0.02 && thrust > 0.1;
    if (boosting) {
      this.boostEnergy = Math.max(0, this.boostEnergy - dt / 2.6);
      this.boostDelay = 0.7;
      if (this.running) this.fuel -= 2.5 * dt;
      if (!this.wasBoosting) this.onBoost();
    } else if (this.boostDelay <= 0) this.boostEnergy = Math.min(1, this.boostEnergy + dt / 4);
    this.wasBoosting = boosting;
    this.boosting = boosting;
    // dash / strafe dodge: short burst with invulnerability
    if (inp.dash && ctl > 0 && this.dashCd <= 0) {
      let dx = inp.moveX, dy = inp.moveY;
      if (Math.hypot(dx, dy) < 0.2) {
        // no direction held: strafe sideways relative to the aim
        const a = Math.atan2(this.aimY - s.y, this.aimX - s.x) + (Math.PI / 2) * this.strafeSide;
        this.strafeSide *= -1;
        dx = Math.cos(a); dy = Math.sin(a);
      }
      const l = Math.hypot(dx, dy) || 1;
      const sp = st.maxSpeed * 3.4;
      s.vx = (dx / l) * sp; s.vy = (dy / l) * sp;
      this.dashT = 0.17;
      this.dashCd = 0.9;
      this.invuln = Math.max(this.invuln, 0.28);
      this.dodging = 0.28;
      if (this.running) this.fuel -= 1.2;
      this.onDash();
    }
    this.dodging -= dt;
    const accel = st.accel * (boosting ? 1.9 : 1);
    s.vx += inp.moveX * accel * dt * ctl;
    s.vy += inp.moveY * accel * dt * ctl;
    const ice = this.biome === 'ice' ? 0.2 : 1;
    const drag = Math.exp(-(this.dashT > 0 ? 0 : (thrust > 0 ? 0.6 : this.engineOut ? 0.3 : 1.6) * ice) * dt);
    s.vx *= drag; s.vy *= drag;
    const sp = Math.hypot(s.vx, s.vy);
    const cap = this.dashT > 0 ? st.maxSpeed * 3.4 : st.maxSpeed * (boosting ? 1.8 : 1);
    if (sp > cap) {
      // slow down smoothly after a boost or a dash instead of snapping
      const k = this.dashT > 0 ? cap / sp : Math.max(cap / sp, Math.exp(-3 * dt));
      s.vx *= k; s.vy *= k;
    }
    if (this.dashT > 0 || boosting) this.ghosts.push({ x: s.x, y: s.y, ang: s.ang, t: 0.22 });
    s.x += s.vx * dt; s.y += s.vy * dt;
    this.collidePlanets();
    if (sp > 8 && this.dashT <= 0) {
      const target = Math.atan2(s.vy, s.vx);
      let d = target - s.ang;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      s.ang += d * Math.min(1, dt * 10);
    }

    // dotted trail when flying fast
    this.trailT -= dt;
    for (let i = this.ghosts.length - 1; i >= 0; i--) if ((this.ghosts[i].t -= dt) <= 0) this.ghosts.splice(i, 1);
    if (sp > st.maxSpeed * 0.75 && this.trailT <= 0) {
      this.trailT = 0.035;
      this.trail.push({ x: s.x - Math.cos(s.ang) * 5, y: s.y - Math.sin(s.ang) * 5, t: this.time });
    }
    while (this.trail.length && this.time - this.trail[0].t > 0.7) this.trail.shift();

    // camera follows the ship (+ screen shake)
    this.shake = Math.max(0, this.shake - dt);
    const sh = this.shake * 10;
    this.camX = s.x - this.fb.w / 2 + (Math.random() - 0.5) * sh;
    this.camY = s.y - this.fb.h / 2 + (Math.random() - 0.5) * sh;

    // aiming: right stick (touch / gamepad), auto-aim on mobile, or the mouse cursor
    let wantFire = false;
    this.target = null;
    if (inp.stickAim) {
      this.aimX = s.x + inp.stickAim.x * 100;
      this.aimY = s.y + inp.stickAim.y * 100;
      wantFire = inp.stickFire;
    } else if (inp.lastDevice === 'touch' || inp.lastDevice === 'pad') {
      const t = this.findTarget();
      if (t) { this.target = t; this.aimX = t.x; this.aimY = t.y; }
      else { this.aimX = s.x + Math.cos(s.ang) * 100; this.aimY = s.y + Math.sin(s.ang) * 100; }
      wantFire = inp.lastDevice === 'touch' ? !!t || inp.stickFire : inp.stickFire;
    } else {
      const g = this.view.toGame(inp.mouseX, inp.mouseY);
      this.aimX = g.x + this.camX;
      this.aimY = g.y + this.camY;
      wantFire = inp.mouseDown || this.autoFire;
    }

    // shooting
    this.fireCd -= dt;
    const firing = this.shipAlive && !this.endReason && wantFire;
    if (firing && this.fireCd <= 0) {
      const w = this.weapon;
      this.fireCd = 1 / (this.fireRate * w.rate);
      if (this.running) this.fuel = Math.max(0.01, this.fuel - w.fuel);
      this.onShoot(w.id);
      const a = Math.atan2(this.aimY - s.y, this.aimX - s.x);
      const shoot = (ang: number, ox = 0, oy = 0) => {
        const jit = ang + (Math.random() - 0.5) * 0.05;
        if (w.id === 'missile') {
          const sp = 150;
          this.bullets.push({ x: s.x + ox, y: s.y + oy, vx: Math.cos(jit) * sp + s.vx * 0.5, vy: Math.sin(jit) * sp + s.vy * 0.5, life: 2.4, kind: 'm', pierce: 0, tx: this.aimX, ty: this.aimY });
        } else if (w.id === 'rail') {
          const sp = st.bulletSpeed * 1.7;
          this.bullets.push({ x: s.x + ox, y: s.y + oy, vx: Math.cos(jit) * sp, vy: Math.sin(jit) * sp, life: 0.7, kind: 'r', pierce: 14 + Math.round(st.carveR * 4), hit: new Set() });
        } else {
          this.bullets.push({ x: s.x + ox, y: s.y + oy, vx: Math.cos(jit) * st.bulletSpeed + s.vx * 0.3, vy: Math.sin(jit) * st.bulletSpeed + s.vy * 0.3, life: 0.9, kind: 'b', pierce: 0 });
        }
      };
      if (w.id === 'triple') { shoot(a - 0.17); shoot(a); shoot(a + 0.17); }
      else shoot(a);
      // side guns (Trident hull): small extra shots from the wings
      for (let g = 0; g < this.hull.sideGuns; g++) {
        const side = g % 2 ? 1 : -1;
        const ox = Math.cos(s.ang + Math.PI / 2) * 6 * side, oy = Math.sin(s.ang + Math.PI / 2) * 6 * side;
        this.bullets.push({ x: s.x + ox, y: s.y + oy, vx: Math.cos(a) * st.bulletSpeed, vy: Math.sin(a) * st.bulletSpeed, life: 0.8, kind: 'b', pierce: 0 });
      }
    }

    // bullets: step pixel by pixel so they never skip through thin crust
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      let dead = b.life <= 0;
      if (b.kind === 'm') {
        // homing: nearest enemy around the missile, otherwise the aim point
        const t = this.sentinels.nearest(b.x, b.y, 200);
        const tx = t ? t.x : b.tx!, ty = t ? t.y : b.ty!;
        const want = Math.atan2(ty - b.y, tx - b.x);
        let cur = Math.atan2(b.vy, b.vx);
        let da = want - cur;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        cur += Math.max(-1, Math.min(1, da)) * 6 * dt;
        const sp = Math.min(380, Math.hypot(b.vx, b.vy) + 420 * dt);
        b.vx = Math.cos(cur) * sp; b.vy = Math.sin(cur) * sp;
        if (!t && Math.hypot(b.tx! - b.x, b.ty! - b.y) < 4) { this.missileBoom(b.x, b.y); dead = true; }
        if (Math.random() < 0.6) this.puffs.push({ x: b.x, y: b.y, t: 0.35 });
        if (b.life <= 0) this.missileBoom(b.x, b.y);
      }
      const dist = Math.hypot(b.vx, b.vy) * dt;
      const steps = Math.max(1, Math.ceil(dist));
      const sx = (b.vx * dt) / steps, sy = (b.vy * dt) / steps;
      let lastCarve = -9;
      for (let k = 0; k < steps && !dead; k++) {
        b.x += sx; b.y += sy;
        const [dmg, crit] = this.bulletDamage();
        const e = this.sentinels.bulletHit(this, b.x, b.y, b.kind === 'm' ? 0 : b.kind === 'r' ? dmg * 1.6 : dmg, crit, b.hit);
        if (e) {
          this.onHit(crit);
          if (b.kind === 'm') { this.missileBoom(b.x, b.y); dead = true; break; }
          if (b.kind === 'r') { b.hit!.add(e); continue; }
          dead = true; break;
        }
        if (this.bosses.current && !(b.hit && b.hit.has(this.bosses))) {
          if (this.bosses.hit(this, b.x, b.y, b.kind === 'm' ? 0 : b.kind === 'r' ? dmg * 1.6 : dmg)) {
            this.onHit(crit);
            if (b.kind === 'm') { this.missileBoom(b.x, b.y); dead = true; break; }
            if (b.kind === 'r') { b.hit!.add(this.bosses); continue; }
            dead = true; break;
          }
        }
        if (this.events.hit(this, b.x, b.y, b.kind === 'm' ? 4 : dmg)) {
          if (b.kind === 'm') this.missileBoom(b.x, b.y);
          if (b.kind !== 'r') { dead = true; break; }
        }
        let swarmHit = false;
        for (const w of this.universe.swarms) {
          if (b.kind === 'm') { if (w.hit(this, b.x, b.y, 0)) { this.missileBoom(b.x, b.y); dead = true; swarmHit = true; break; } }
          else if (w.hit(this, b.x, b.y, crit ? 5 : b.kind === 'r' ? 3.6 : 3.2)) { swarmHit = true; if (b.kind !== 'r' || --b.pierce <= 0) dead = true; break; }
        }
        if (swarmHit) { this.onHit(crit); if (dead) break; }
        for (const p of this.planets) {
          if (p.state === 'dead') continue;
          const dx = b.x - p.x, dy = b.y - p.y;
          if (dx * dx + dy * dy > p.half * p.half * 2) continue;
          if (cellAt(p, b.x, b.y)) {
            if (b.kind === 'm') { this.missileBoom(b.x, b.y); dead = true; }
            else if (b.kind === 'r') {
              // tunnel: carve every couple of pixels while inside matter
              if (k - lastCarve >= 2) { this.hitPlanet(p, b.x, b.y, 0.8); lastCarve = k; b.pierce--; }
              if (b.pierce <= 0) dead = true;
            } else { this.hitPlanet(p, b.x, b.y); dead = true; }
            break;
          }
        }
      }
      if (dead) this.bullets.splice(i, 1);
    }

    // base: dock to deposit, refuel, and end the sortie
    const dist = Math.hypot(s.x, s.y);
    this.maxDist = Math.max(this.maxDist, dist);
    if (dist > 140) this.leftBase = true;
    if (this.running && this.leftBase && dist < 26 && this.shipAlive && !this.endReason) {
      this.endSortie('base');
      this.onDock();
    }

    // hourglasses: temporary power-ups
    for (const h of this.universe.glasses) {
      if (h.taken) continue;
      const dx = h.x - s.x, dy = h.y - s.y;
      if (dx * dx + dy * dy < 14 * 14 && this.shipAlive) this.takeGlass(h);
    }

    // sentinels: the further from the base, the more often and the more of them
    this.sentinels.update(this, dt);
    this.bosses.update(this, dt);
    this.updateExtras(dt, dist);
    for (const w of this.universe.swarms) if (!w.dead) w.update(this, dt);
    if (this.running && !this.endReason && this.shipAlive && !this.bosses.current && dist > this.bosses.next) this.bosses.spawn(this, dist, this.tierAt(dist));
    if (dist > 450 && this.shipAlive && !this.endReason) {
      this.threatT -= dt;
      if (this.threatT <= 0) {
        this.sentinels.spawnWave(this, dist, this.tierAt(dist));
        this.threatT = clamp(38 - dist / 160, 12, 38) * rand(0.8, 1.2) * (this.biome === 'red' ? 0.6 : 1);
        this.onAlert('Sentinels incoming!');
      }
    }

    // planets going critical, then exploding
    for (const p of this.planets) {
      if (p.state !== 'critical') continue;
      p.critT += dt;
      growHole(p, Math.max(1, p.coreR * 1.5 * Math.min(1, p.critT / 1.1)));
      if (p.critT >= 1.35) this.explode(p);
    }

    // debris and collection
    const gained = this.debris.update(dt, s.x, s.y, this.shipAlive ? this.magnetR : 0, this.buffs.magnet > 0);
    if (gained > 0) {
      const biomeMul = this.biome === 'red' ? 2 : 1;
      const got = gained * this.comboMul * this.valueMul * biomeMul;
      this.combo = Math.min(4, this.combo + this.debris.collected * 0.004);
      this.comboIdle = 0;
      this.bestCombo = Math.max(this.bestCombo, this.comboMul);
      this.cargo += got;
      this.collected += got;
      this.pickup.value += got;
      this.pickup.t = 1.2;
      this.onCollect(this.debris.collected);
    }
    this.comboIdle += dt;
    if (this.comboIdle > 1.6) this.combo = Math.max(0, this.combo - dt * 0.8);
    this.pickup.t -= dt;
    if (this.pickup.t <= 0) this.pickup.value = 0;

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      r.r += r.vr * dt;
      r.vr *= Math.exp(-2 * dt);
      if (r.life <= 0) this.rings.splice(i, 1);
    }
  }

  tierAt(dist: number) { return tierAt(dist); }

  hasModule(id: ModuleId) { return this.modules.includes(id); }

  /** Zones, events, modules, outposts, teleporter and chest crates. */
  updateExtras(dt: number, dist: number) {
    const s = this.ship, inp = this.input;
    // zone
    const b = biomeAt(this.universe.seed, s.x, s.y);
    if (b !== this.biome) {
      this.biome = b;
      if (this.running) this.onAlert('Zone : ' + BIOME_NAMES[b] + (b === 'red' ? ' (gains x2, danger x2)' : b === 'ice' ? ' (ça glisse)' : b === 'nebula' ? ' (radar brouillé)' : ''), 'zone');
    }
    const target = BIOME_BG[this.biome];
    this.bgHex = mixHex(this.bgHex, target, Math.min(1, dt * 2));
    this.bg = col(this.bgHex);
    this.events.update(this, dt, dist);

    if (!this.running || !this.shipAlive || this.endReason) return;
    // drone ally: orbits and fires at the nearest target
    if (this.hasModule('drone')) {
      this.droneAng += dt * 2.2;
      this.droneCd -= dt;
      const dx = s.x + Math.cos(this.droneAng) * 14, dy = s.y + Math.sin(this.droneAng) * 14;
      if (this.droneCd <= 0) {
        const e = this.sentinels.nearest(dx, dy, 200);
        const t = e ? { x: e.x, y: e.y } : this.bosses.current ? { x: this.bosses.current.x, y: this.bosses.current.y } : this.target;
        if (t && Math.hypot(t.x - dx, t.y - dy) < 220) {
          this.droneCd = 0.32;
          const a = Math.atan2(t.y - dy, t.x - dx);
          this.bullets.push({ x: dx, y: dy, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, life: 0.7, kind: 'b', pierce: 0 });
        }
      }
    }
    // rear turret: shoots enemies around, behind first
    if (this.hasModule('rear')) {
      this.rearCd -= dt;
      if (this.rearCd <= 0) {
        const e = this.sentinels.nearest(s.x, s.y, 220);
        if (e) {
          this.rearCd = 0.25;
          const a = Math.atan2(e.y - s.y, e.x - s.x) + rand(-0.05, 0.05);
          const bx = s.x - Math.cos(s.ang) * 5, by = s.y - Math.sin(s.ang) * 5;
          this.bullets.push({ x: bx, y: by, vx: Math.cos(a) * 400, vy: Math.sin(a) * 400, life: 0.6, kind: 'b', pierce: 0 });
        }
      }
    }
    // magnet pulse
    if (this.hasModule('pulse')) {
      this.pulseT -= dt;
      if (this.pulseT <= 0) {
        this.pulseT = 5;
        const r = this.magnetR * 4.5;
        this.debris.pullAll(s.x, s.y, r);
        this.rings.push({ x: s.x, y: s.y, r: 8, vr: r * 2.2, life: 0.45, max: 0.45, c: 0x35e0e6 });
        this.onPulse();
      }
    }
    // mines
    if (this.hasModule('mines')) {
      this.mineCd -= dt;
      if (this.mineCd <= 0 && this.mines.length < 6) { this.mineCd = 3.5; this.mines.push({ x: s.x, y: s.y, t: 0 }); }
    }
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.t += dt;
      if (m.t > 30) { this.mines.splice(i, 1); continue; }
      if (m.t < 0.6) continue;
      let trig = !!this.sentinels.nearest(m.x, m.y, 18);
      const bo = this.bosses.current;
      if (bo && Math.hypot(bo.x - m.x, bo.y - m.y) < 30) trig = true;
      for (const w of this.universe.swarms) if (!w.dead && Math.hypot(w.cx - m.x, w.cy - m.y) < w.R + 8) trig = true;
      if (trig) { this.mines.splice(i, 1); this.missileBoom(m.x, m.y); }
    }

    // outposts: deploy a beacon that refuels and repairs once
    if (inp.deploy && this.outpostsLeft > 0 && dist > 200) {
      this.outpostsLeft--;
      this.outposts.push({ x: s.x, y: s.y + 20, used: false });
      this.onAlert('Avant-poste déployé', 'zone');
      this.onPowerUp();
    }
    for (const o of this.outposts) {
      if (o.used || Math.hypot(o.x - s.x, o.y - s.y) > 22) continue;
      o.used = true;
      this.fuel = this.stats.maxFuel;
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.4);
      this.lowFuelWarned = false;
      this.addText(o.x, o.y - 14, 'PLEIN FAIT', col(0x35e0e6), 1, 1.6, -8);
      this.onDock();
    }
    // teleporter: hold still for 2.5 s to warp home with the cargo
    if (this.canTeleport && inp.teleport && this.teleportT <= 0) { this.teleportT = 0.0001; this.onAlert('Téléportation… ne prends pas de coup', 'zone'); }
    if (this.teleportT > 0) {
      this.teleportT += dt;
      if (this.teleportT >= 2.5) { this.teleportT = 0; this.canTeleport = false; this.endSortie('base'); this.onDock(); }
    }
    // chest crates
    for (let i = this.crates.length - 1; i >= 0; i--) {
      const c = this.crates[i];
      c.t += dt;
      if (c.t > 0.8 && Math.hypot(c.x - s.x, c.y - s.y) < 14) {
        this.crates.splice(i, 1);
        this.onModuleFound(null, Math.round(2000 * (1 + this.tierAt(dist))));
        this.onPowerUp();
      }
    }
  }

  onPulse() {}

  drawExtras(cx: number, cy: number) {
    const fb = this.fb, v = this.view, s = this.ship;
    for (const m of this.mines) {
      const x = m.x - cx, y = m.y - cy;
      const on = m.t > 0.6 && ((this.time * 4) | 0) % 2;
      fb.rect(x - 1, y - 1, 3, 3, MINE);
      fb.pset(x, y, on ? MINE_LIGHT : MINE);
      if (on) v.glow(x, y, 6, 0xff3344, 0.5);
    }
    for (const o of this.outposts) {
      const x = o.x - cx, y = o.y - cy;
      fb.rect(x - 3, y - 1, 7, 3, o.used ? BASE_DIM : BASE_A);
      fb.rect(x - 1, y - 3, 3, 7, o.used ? BASE_DIM : BASE_A);
      if (!o.used) { fb.circle(x, y, 9, BASE_B, 3); v.glow(x, y, 16, 0x35e0e6, 0.3); }
    }
    for (const c of this.crates) {
      const x = c.x - cx, y = c.y - cy + Math.sin(this.time * 3) * 1.5;
      v.glow(x, y, 16, 0xffd23d, 0.6);
      fb.rect(x - 3, y - 3, 7, 7, CRATE);
      fb.rect(x - 3, y, 7, 1, CRATE_DARK);
      fb.rect(x, y - 3, 1, 7, CRATE_DARK);
      fb.circle(x, y, 10, CRATE, 3);
    }
    if (this.hasModule('drone') && this.shipAlive && this.running) {
      const x = s.x - cx + Math.cos(this.droneAng) * 14, y = s.y - cy + Math.sin(this.droneAng) * 14;
      fb.rect(x - 1, y - 1, 3, 3, DRONE);
      fb.pset(x, y, WHITE);
      v.glow(x, y, 6, 0x3dff5a, 0.4);
    }
    if (this.teleportT > 0) {
      const k = this.teleportT / 2.5;
      fb.circle(s.x - cx, s.y - cy, 20 * (1 - k) + 6, BASE_B, 2);
      v.glow(s.x - cx, s.y - cy, 30 * k + 8, 0x35e0e6, 0.6 * k);
    }
  }
  bgHex = 0x08080d;

  target: { x: number; y: number; r: number } | null = null;
  /** Auto-aim: nearest sentinel in range, otherwise the nearest planet. */
  findTarget(): { x: number; y: number; r: number } | null {
    const s = this.ship;
    let best: { x: number; y: number; r: number } | null = null, bd = 230;
    for (const e of this.sentinels.list) {
      const d = Math.hypot(e.x - s.x, e.y - s.y);
      if (d < bd) { bd = d; best = { x: e.x, y: e.y, r: 10 }; }
    }
    const bo = this.bosses.current;
    if (bo && Math.hypot(bo.x - s.x, bo.y - s.y) < 300) return { x: bo.x, y: bo.y, r: 18 };
    for (const w of this.universe.swarms) {
      if (w.dead) continue;
      const d = Math.hypot(w.cx - s.x, w.cy - s.y);
      if (d < 220 && d < bd) { bd = d; best = { x: w.cx, y: w.cy, r: 19 }; }
    }
    if (best) return best;
    bd = 1e9;
    for (const p of this.planets) {
      if (p.state === 'dead') continue;
      const d = Math.hypot(p.x - s.x, p.y - s.y) - p.R;
      if (d < 170 && d < bd) { bd = d; best = { x: p.x, y: p.y, r: p.R + 4 }; }
    }
    return best;
  }

  bulletDamage(): [number, boolean] {
    const crit = Math.random() < this.stats.crit;
    return [this.stats.dmg * (crit ? 2.5 : 1), crit];
  }

  takeGlass(h: Hourglass) {
    h.taken = true;
    const ids: BuffId[] = ['rapid', 'magnet', 'shield'];
    const b = ids[(Math.random() * 3) | 0];
    this.buffs[b] = 12;
    this.addText(h.x, h.y - 10, BUFF_NAMES[b].toUpperCase(), col(0xf08a2c), 1, 1.4, -10);
    this.onPowerUp();
  }

  /** Keeps the ship out of planet matter; bumping hurts when fast. */
  collidePlanets() {
    const s = this.ship;
    for (const p of this.planets) {
      if (p.state === 'dead') continue;
      const dx = s.x - p.x, dy = s.y - p.y, d = Math.hypot(dx, dy) || 1;
      if (d > p.half + 6) continue;
      let solid = false;
      for (let k = 0; k < 8 && !solid; k++) {
        const a = (k / 8) * Math.PI * 2;
        if (cellAt(p, s.x + Math.cos(a) * 3, s.y + Math.sin(a) * 3)) solid = true;
      }
      if (!solid) continue;
      const nx = dx / d, ny = dy / d;
      for (let k = 0; k < 12; k++) {
        s.x += nx; s.y += ny;
        let still = false;
        for (let j = 0; j < 8; j++) { const a = (j / 8) * Math.PI * 2; if (cellAt(p, s.x + Math.cos(a) * 3, s.y + Math.sin(a) * 3)) still = true; }
        if (!still) break;
      }
      const vn = s.vx * nx + s.vy * ny;
      if (vn < 0) {
        const speed = -vn;
        s.vx -= 1.6 * vn * nx; s.vy -= 1.6 * vn * ny;
        if (speed > 35 && this.bumpCd <= 0) { this.bumpCd = 0.4; this.damageShip(4 + speed * 0.1, 'planet'); }
      }
    }
  }

  damageShip(amount: number, _src: string) {
    if (!this.shipAlive || this.invuln > 0) return;
    if (this.shielded()) { this.onShieldHit(); this.invuln = 0.2; return; }
    this.hp -= amount * this.armorMult();
    if (this.combo > 0.5) this.addText(this.ship.x, this.ship.y + 14, 'COMBO PERDU', col(0xff3344), 1, 1, -8);
    this.combo = 0;
    if (this.bosses.current) this.bossClean = false;
    this.teleportT = 0;
    this.invuln = 0.35;
    this.hurt = 0.35;
    this.shake = Math.max(this.shake, 0.2);
    this.onDamage();
    if (this.hp <= 0) { this.hp = 0; this.destroyShip(); }
  }

  shielded() {
    if (this.buffs.shield > 0) return true;
    if (this.hull.shieldRegen && this.shieldCharge >= 1) { this.shieldCharge = 0; return true; }
    return false;
  }
  armorMult() { return this.stats.armor; }

  destroyShip() {
    this.shipAlive = false;
    this.shipDead = 2.2;
    const s = this.ship;
    for (let k = 0; k < 160; k++) {
      const a = rand(0, Math.PI * 2), sp = rand(10, 120);
      this.debris.spawn(s.x, s.y, Math.cos(a) * sp, Math.sin(a) * sp, k % 3 ? SHIP : WHITE, 0);
    }
    this.rings.push({ x: s.x, y: s.y, r: 2, vr: 200, life: 0.7, max: 0.7, c: 0xff5070 });
    this.shake = 0.6;
    this.onShipDestroyed();
    this.endSortie('destroyed');
  }

  // hooks for audio / UI (filled in later)
  onAlert(_msg: string, _cls = '') {}
  onShoot(_w = 'blaster') {}
  onDock() {}
  onEngineOut() {}
  onPowerUp() {}
  onDamage() {}
  onShieldHit() {}
  onShipDestroyed() {}
  onEnemyDeath() {}
  onEnemyShot() {}
  onLaserCharge() {}
  onLaserFire() {}
  onCollect(_n: number) {}
  onHit(_crit: boolean) {}
  onExplode(_size: number) {}

  addText(x: number, y: number, s: string, c: number, scale = 1, life = 0.8, vy = -14) {
    this.texts.push({ x, y, s, c, scale, life, max: life, vy });
  }

  /** Missile explosion: wide crater in planets and area damage to enemies. */
  missileBoom(x: number, y: number) {
    const st = this.stats;
    for (const p of this.planets) {
      if (p.state === 'dead') continue;
      if (Math.hypot(x - p.x, y - p.y) > p.half + 8) continue;
      this.hitPlanet(p, x, y, 2.6, 1);
    }
    this.sentinels.areaDamage(this, x, y, 24, st.dmg * 4);
    this.bosses.area(this, x, y, 24, st.dmg * 4);
    this.events.area(this, x, y, 24, st.dmg * 4);
    for (const w of this.universe.swarms) w.hit(this, x, y, 9);
    this.rings.push({ x, y, r: 2, vr: 120, life: 0.3, max: 0.3, c: 0xffd9a0 });
    this.flashes.push({ x, y, t: 0.15 });
    this.shake = Math.max(this.shake, 0.12);
    this.onBoom();
  }

  hitPlanet(p: Planet, x: number, y: number, rMul = 1, extraPower = 0) {
    const st = this.stats;
    const crit = Math.random() < st.crit;
    const r = (crit ? st.carveR * 2.3 : st.carveR) * rMul;
    const ncx = x - p.x, ncy = y - p.y, nl = Math.hypot(ncx, ncy) || 1;
    const nx = ncx / nl, ny = ncy / nl;
    const core = carve(p, x, y, r, st.power + extraPower + (crit ? 1 : 0), (wx, wy, l) => {
      const sp = rand(12, 55);
      const a = Math.atan2(ny, nx) + rand(-1.1, 1.1);
      this.debris.spawn(wx, wy, Math.cos(a) * sp, Math.sin(a) * sp, p.colors[l], p.layerValue[l]);
    });
    if (crit) this.addText(x + rand(-6, 6), y - 6 + rand(-4, 4), 'CRITICAL', MUSTARD, 1, 0.7, -10);
    if (p.special === 'crystal' && rMul >= 1 && Math.random() < 0.22) {
      // crystal sends some shots back at the ship
      const a = Math.atan2(this.ship.y - y, this.ship.x - x) + rand(-0.25, 0.25);
      this.sentinels.fireOrb(x + nx * 3, y + ny * 3, a, 110);
    }
    this.onHit(crit);
    if (core && p.state === 'ok') {
      p.state = 'critical';
      p.critT = 0;
      this.addText(p.x, p.y - p.coreR - 8, 'CRITICAL', MUSTARD, 1, 1.4, -6);
      this.onCritical();
    }
  }

  onCritical() {}

  explode(p: Planet) {
    p.state = 'dead';
    let total = 0, n = 0;
    shatter(p, (wx, wy, l) => {
      const dx = wx - p.x, dy = wy - p.y, d = Math.hypot(dx, dy) || 1;
      const sp = 40 + Math.random() * 70 + d * 1.6;
      const a = Math.atan2(dy, dx) + rand(-0.15, 0.15);
      const c = Math.random() < 0.82 ? ORANGES[(Math.random() * ORANGES.length) | 0] : p.colors[l];
      const v = p.layerValue[l];
      total += v; n++;
      this.debris.spawn(wx, wy, Math.cos(a) * sp, Math.sin(a) * sp, c, v);
    });
    this.planetsDestroyed++;
    this.addText(p.x, p.y, '+' + fmtInt(total), WHITE, 2, 2.6, -4);
    this.rings.push({ x: p.x, y: p.y, r: p.R * 0.6, vr: 260, life: 0.6, max: 0.6, c: 0xffd9a0 });
    this.rings.push({ x: p.x, y: p.y, r: p.R * 0.3, vr: 180, life: 0.8, max: 0.8, c: 0xf08a2c });
    this.shake = Math.min(0.6, 0.25 + p.R / 150);
    this.onExplode(n);
    if (p.special === 'unstable') {
      // chain reaction: nearby planets go critical, the blast hurts the ship too
      let chained = 0;
      for (const q of this.planets) {
        if (q === p || q.state !== 'ok') continue;
        if (Math.hypot(q.x - p.x, q.y - p.y) < p.R * 4 + q.R + 160) { q.state = 'critical'; q.critT = 0.3; chained++; this.addText(q.x, q.y - q.coreR - 8, 'CRITICAL', MUSTARD, 1, 1.2, -6); }
      }
      for (const w of this.universe.swarms) if (Math.hypot(w.cx - p.x, w.cy - p.y) < p.R * 3 + 60) w.hit(this, w.cx, w.cy, w.R * 1.5);
      this.sentinels.areaDamage(this, p.x, p.y, p.R * 3, 50);
      if (Math.hypot(this.ship.x - p.x, this.ship.y - p.y) < p.R * 2.2) this.damageShip(20, 'blast');
      this.rings.push({ x: p.x, y: p.y, r: p.R, vr: 420, life: 0.5, max: 0.5, c: 0xff5a3a });
      this.shake = 0.8;
      if (chained) { this.chains++; this.addText(p.x, p.y + 14, 'RÉACTION EN CHAÎNE x' + chained, col(0xff5a3a), 1, 2, -4); }
    }
    if (p.special === 'chest') this.crates.push({ x: p.x, y: p.y, t: 0 });
  }

  draw() {
    const fb = this.fb;
    fb.clear(this.bg);
    this.drawStars();
    const cx = Math.round(this.camX), cy = Math.round(this.camY);
    this.drawBase(cx, cy);
    for (const p of this.planets) if (p.state !== 'dead') drawPlanet(fb, p, cx, cy, this.time);
    for (const h of this.universe.glasses) if (!h.taken) this.drawGlass(h, cx, cy);
    this.debris.draw(fb, cx, cy);
    for (const r of this.rings) {
      const t = r.life / r.max;
      fb.circle(r.x - cx, r.y - cy, r.r, col(mixHex(0x08080d, r.c, t)), t > 0.5 ? 1 : 2);
    }

    // trail: curved dotted line, white and green
    for (let i = 0; i < this.trail.length; i += 2) {
      const p = this.trail[i];
      fb.pset(p.x - cx, p.y - cy, i % 4 === 0 ? TRAIL_W : TRAIL_G);
    }

    // bullets: short dotted white dashes
    for (const p of this.puffs) fb.pset(p.x - cx, p.y - cy, p.t > 0.2 ? PUFF_A : PUFF_B);
    for (const f of this.flashes) { fb.disc(f.x - cx, f.y - cy, 2 + (0.15 - f.t) * 40, f.t > 0.08 ? WHITE : ORANGES[0]); this.view.glow(f.x - cx, f.y - cy, 26, 0xffa040, 0.7); }
    for (const b of this.bullets) {
      const x = b.x - cx, y = b.y - cy;
      const l = Math.hypot(b.vx, b.vy) || 1;
      const ux = b.vx / l, uy = b.vy / l;
      if (b.kind === 'm') {
        fb.line(x, y, x - ux * 3, y - uy * 3, MISSILE);
        fb.pset(x, y, WHITE);
        this.view.glow(x - ux * 3, y - uy * 3, 7, 0xff8a2c, 0.6);
      } else if (b.kind === 'r') {
        fb.line(x, y, x - ux * 7, y - uy * 7, RAIL);
        fb.pset(x, y, WHITE);
        this.view.glow(x - ux * 3, y - uy * 3, 8, 0x35e0e6, 0.45);
      } else {
        fb.pset(x, y, BULLET);
        fb.pset(x - ux * 2, y - uy * 2, BULLET);
      }
    }

    for (const w of this.universe.swarms) if (!w.dead) w.draw(this, cx, cy);
    this.sentinels.draw(this, cx, cy);
    this.bosses.draw(this, cx, cy);
    this.events.draw(this, cx, cy);
    this.drawExtras(cx, cy);

    const s = this.ship;
    for (const gh of this.ghosts) fb.poly(this.hull.shape, gh.x - cx, gh.y - cy, gh.ang, gh.t > 0.12 ? GHOST_A : GHOST_B);
    if (this.shipAlive && this.boosting) {
      const bx = s.x - cx - Math.cos(s.ang) * 7, by = s.y - cy - Math.sin(s.ang) * 7;
      fb.line(bx, by, bx - Math.cos(s.ang) * (3 + Math.random() * 4), by - Math.sin(s.ang) * (3 + Math.random() * 4), FLAME);
      this.view.glow(bx, by, 10, 0xf0c23d, 0.6);
    }
    if (this.shipAlive && !(this.invuln > 0 && this.dodging <= 0 && ((this.time * 20) | 0) % 2)) {
      fb.poly(this.hull.shape, s.x - cx, s.y - cy, s.ang, this.hurt > 0.25 ? WHITE : this.hullColor);
      if (this.hull.shieldRegen && this.shieldCharge >= 1) fb.circle(s.x - cx, s.y - cy, 9, SHIELD_DIM, 3);
      fb.pset(s.x - cx - Math.cos(s.ang) * 3, s.y - cy - Math.sin(s.ang) * 3, SHIP_DARK);
      this.view.glow(s.x - cx, s.y - cy, 10, 0xe8194a, 0.25);
      if (this.buffs.shield > 0) {
        const blink = this.buffs.shield < 2 && ((this.time * 8) | 0) % 2;
        if (!blink) {
          fb.circle(s.x - cx, s.y - cy, 9, SHIELD, 2);
          this.view.glow(s.x - cx, s.y - cy, 16, 0x35e0e6, 0.3);
        }
      }
    }

    // floating texts
    for (const t of this.texts) {
      if (t.life < 0.25 && ((t.life * 20) | 0) % 2) continue; // blink out
      drawTextCentered(fb, t.s, t.x - cx, t.y - cy, t.c, t.scale, SHADOW);
    }
    if (this.pickup.value > 0) {
      drawTextCentered(fb, '+' + fmtInt(this.pickup.value), s.x - cx, s.y - cy - 14, WHITE, 1, SHADOW);
      fb.circle(s.x - cx, s.y - cy, Math.min(this.stats.magnetR, 16), col(0xc0203a), 3);
    }

    if (this.target && this.running) {
      const t = this.target;
      const r = t.r < 20 ? t.r : 6;
      const tx = t.r < 20 ? t.x : this.aimX, ty = t.r < 20 ? t.y : this.aimY;
      fb.circle(tx - cx, ty - cy, r, CROSS_DOT, 2);
    }
    if (this.running) this.drawRadar();
    this.drawCrosshair();
  }

  /** Small radar in the top-right corner: base, planets, enemies, hourglasses. */
  drawRadar() {
    const fb = this.fb, R = 28, RANGE = 1100;
    const ox = fb.w - R - 6, oy = R + 6;
    const k = R / RANGE, s = this.ship;
    for (let y = -R; y <= R; y++)
      for (let x = -R; x <= R; x++) {
        const d2 = x * x + y * y;
        if (d2 <= R * R) fb.blend(ox + x, oy + y, 0x0a0a14, 0.75);
      }
    fb.circle(ox, oy, R, RADAR_RIM, 1);
    fb.circle(ox, oy, R * 0.5, RADAR_DIM, 3);
    const plot = (wx: number, wy: number, c: number, size = 0, clampEdge = false) => {
      let x = (wx - s.x) * k, y = (wy - s.y) * k;
      const d = Math.hypot(x, y);
      if (d > R - 2) { if (!clampEdge) return; x *= (R - 2) / d; y *= (R - 2) / d; }
      if (size) fb.disc(ox + x, oy + y, size, c); else fb.pset(ox + x, oy + y, c);
    };
    for (const p of this.planets) if (p.state !== 'dead') plot(p.x, p.y, p.colors[1], Math.max(0.6, p.R * k));
    for (const h of this.universe.glasses) if (!h.taken) plot(h.x, h.y, GLASS_C);
    if (this.biome === 'nebula') {
      // jammed: static noise, only the base shows
      for (let i = 0; i < 90; i++) { const a = Math.random() * Math.PI * 2, r = Math.random() * (R - 1); fb.pset(ox + Math.cos(a) * r, oy + Math.sin(a) * r, Math.random() < 0.5 ? RADAR_RIM : PUFF_A); }
      plot(0, 0, BASE_B, 1, true);
      return;
    }
    for (const e of this.sentinels.list) plot(e.x, e.y, RADAR_ENEMY);
    for (const c of this.crates) plot(c.x, c.y, CRATE, 1);
    for (const o of this.outposts) if (!o.used) plot(o.x, o.y, BASE_B, 1, true);
    if (this.events.cargo) plot(this.events.cargo.x, this.events.cargo.y, CRATE, 1);
    if (this.events.hole) plot(this.events.hole.x, this.events.hole.y, RADAR_ENEMY, 2);
    for (const w of this.universe.swarms) if (!w.dead) plot(w.cx, w.cy, w.hunting ? RADAR_ENEMY : RADAR_SWARM, Math.max(1, w.R * k));
    if (this.bosses.current) plot(this.bosses.current.x, this.bosses.current.y, ((this.time * 6) | 0) % 2 ? WHITE : RADAR_ENEMY, 2, true);
    // base: always shown, pinned to the rim when far away
    const blink = ((this.time * 3) | 0) % 2;
    plot(0, 0, blink ? BASE_B : BASE_A, 1, true);
    fb.pset(ox, oy, WHITE);
  }

  drawBase(cx: number, cy: number) {
    const fb = this.fb, x = -cx, y = -cy;
    if (x < -60 || y < -60 || x > fb.w + 60 || y > fb.h + 60) return;
    this.view.glow(x, y, 40, 0x35e0e6, 0.18);
    // rotating ring of modules
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + this.time * 0.25;
      const mx = x + Math.cos(a) * 20, my = y + Math.sin(a) * 20;
      fb.rect(mx - 1, my - 1, 3, 3, i % 2 ? BASE_A : BASE_B);
    }
    fb.circle(x, y, 20, BASE_DIM, 2);
    // core: a cross-shaped hub with blinking lights
    fb.rect(x - 6, y - 2, 13, 5, BASE_A);
    fb.rect(x - 2, y - 6, 5, 13, BASE_A);
    fb.rect(x - 1, y - 1, 3, 3, BASE_B);
    const blink = ((this.time * 2) | 0) % 2;
    fb.pset(x - 6, y, blink ? BASE_LIGHT : BASE_A);
    fb.pset(x + 6, y, blink ? BASE_A : BASE_LIGHT);
    if (this.leftBase && this.running) fb.circle(x, y, 26, BASE_DIM, 4);
  }

  drawGlass(h: Hourglass, cx: number, cy: number) {
    const x = Math.round(h.x - cx), y = Math.round(h.y - cy + Math.sin(this.time * 2 + h.x) * 2);
    if (x < -20 || y < -20 || x > this.fb.w + 20 || y > this.fb.h + 20) return;
    this.view.glow(x, y, 16, 0x8a4a1a, 0.6);
    for (let r = 0; r < GLASS.length; r++)
      for (let c = 0; c < GLASS[r].length; c++)
        if (GLASS[r][c] !== '.') this.fb.pset(x - 3 + c, y - 4 + r, GLASS[r][c] === '#' ? GLASS_C : GLASS_SAND);
    this.fb.circle(x, y, 11, GLASS_RING, 3);
  }

  drawStars() {
    const fb = this.fb;
    for (const L of starLayers) {
      const ox = this.camX * L.f, oy = this.camY * L.f;
      for (let i = 0; i < L.s.length; i += 3) {
        let x = (L.s[i] - ox) % TILE, y = (L.s[i + 1] - oy) % TILE;
        if (x < 0) x += TILE;
        if (y < 0) y += TILE;
        const b = L.s[i + 2];
        const c = b > 0.7 ? 0xffffff : b > 0.35 ? 0x9aa0b8 : 0x4a4e66;
        const cc = col(c);
        for (let tx = x; tx < fb.w; tx += TILE)
          for (let ty = y; ty < fb.h; ty += TILE) {
            fb.pset(tx, ty, cc);
            if (L.big && b > 0.8) { fb.pset(tx + 1, ty, cc); fb.pset(tx, ty + 1, cc); fb.pset(tx + 1, ty + 1, cc); }
          }
      }
    }
  }

  drawCrosshair() {
    if (this.input.touchMode || !this.running) return;
    const g = this.view.toGame(this.input.mouseX, this.input.mouseY);
    const x = Math.round(g.x), y = Math.round(g.y);
    for (let k = 2; k <= 4; k++) {
      this.fb.pset(x + k, y, CROSS); this.fb.pset(x - k, y, CROSS);
      this.fb.pset(x, y + k, CROSS); this.fb.pset(x, y - k, CROSS);
    }
    this.fb.pset(x, y, CROSS_DOT);
  }
}
