// Debris pixels: a struct-of-arrays pool that can hold tens of thousands of particles.
import { FrameBuffer } from './fb';

export const MAX_DEBRIS = 100000;

export class Debris {
  x = new Float32Array(MAX_DEBRIS);
  y = new Float32Array(MAX_DEBRIS);
  vx = new Float32Array(MAX_DEBRIS);
  vy = new Float32Array(MAX_DEBRIS);
  c = new Uint32Array(MAX_DEBRIS);
  val = new Float32Array(MAX_DEBRIS);
  st = new Uint8Array(MAX_DEBRIS); // 0 free, 1 drifting, 2 pulled by the ship
  private free = new Int32Array(MAX_DEBRIS);
  private freeTop = 0;
  private hi = 0; // high-water mark
  count = 0;
  private lastIdx = -1;

  constructor() { this.reset(); }

  reset() {
    this.st.fill(0);
    for (let i = 0; i < MAX_DEBRIS; i++) this.free[i] = MAX_DEBRIS - 1 - i;
    this.freeTop = MAX_DEBRIS;
    this.hi = 0;
    this.count = 0;
    this.lastIdx = -1;
  }

  spawn(x: number, y: number, vx: number, vy: number, c: number, value: number) {
    if (this.freeTop === 0) {
      // pool full: fold the value into the last particle so nothing is lost
      if (this.lastIdx >= 0) this.val[this.lastIdx] += value;
      return;
    }
    const i = this.free[--this.freeTop];
    this.x[i] = x; this.y[i] = y; this.vx[i] = vx; this.vy[i] = vy;
    this.c[i] = c; this.val[i] = value; this.st[i] = 1;
    if (i >= this.hi) this.hi = i + 1;
    this.count++;
    this.lastIdx = i;
  }

  private kill(i: number) {
    this.st[i] = 0;
    this.free[this.freeTop++] = i;
    this.count--;
  }

  /** Returns the value collected this frame (and number of pixels in `collected`). */
  collected = 0;
  update(dt: number, sx: number, sy: number, magnetR: number, pullAll = false): number {
    const { x, y, vx, vy, st, val } = this;
    const m2 = magnetR * magnetR;
    const dragDrift = Math.exp(-1.6 * dt), dragPull = Math.exp(-2.2 * dt);
    let gained = 0, n = 0;
    let hi = 0;
    for (let i = 0; i < this.hi; i++) {
      const s = st[i];
      if (!s) continue;
      hi = i + 1;
      const dx = sx - x[i], dy = sy - y[i];
      const d2 = dx * dx + dy * dy;
      if (s === 1) {
        // drag, but keep a slow residual drift so clouds keep moving gently
        if (vx[i] * vx[i] + vy[i] * vy[i] > 9) { vx[i] *= dragDrift; vy[i] *= dragDrift; }
        if (d2 < m2 || (pullAll && d2 < m2 * 9)) st[i] = 2;
        else if (d2 > 2600 * 2600) { this.kill(i); continue; }
      } else {
        const d = Math.sqrt(d2) + 0.001;
        if (d < 6) { gained += val[i]; n++; this.kill(i); continue; }
        const acc = 900 + 40000 / d;
        // pull + a swirl so the pixels orbit the ship before being swallowed
        const sw = 0.3 * Math.min(1, d / 70); // swirl fades near the ship so pixels spiral in
        vx[i] = (vx[i] + ((dx / d) * acc + (-dy / d) * acc * sw) * dt) * dragPull;
        vy[i] = (vy[i] + ((dy / d) * acc + (dx / d) * acc * sw) * dt) * dragPull;
      }
      x[i] += vx[i] * dt;
      y[i] += vy[i] * dt;
    }
    this.hi = hi;
    this.collected = n;
    return gained;
  }

  /** Pulls drifting debris within r toward (cx, cy) and destroys what reaches the centre. Returns value destroyed. */
  swallow(cx: number, cy: number, r: number, kill: number, dt: number): number {
    const { x, y, vx, vy, st, val } = this;
    let eaten = 0;
    const r2 = r * r;
    for (let i = 0; i < this.hi; i++) {
      if (st[i] !== 1) continue;
      const dx = cx - x[i], dy = cy - y[i], d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      const d = Math.sqrt(d2) + 0.01;
      if (d < kill) { eaten += val[i]; this.kill(i); continue; }
      const f = 4000 / (d + 10);
      vx[i] += (dx / d) * f * dt - (dy / d) * f * 0.5 * dt;
      vy[i] += (dy / d) * f * dt + (dx / d) * f * 0.5 * dt;
    }
    return eaten;
  }

  /** Switches every drifting particle within r to "pulled by the ship". */
  pullAll(cx: number, cy: number, r: number) {
    const r2 = r * r;
    for (let i = 0; i < this.hi; i++) if (this.st[i] === 1 && (this.x[i] - cx) ** 2 + (this.y[i] - cy) ** 2 < r2) this.st[i] = 2;
  }

  draw(fb: FrameBuffer, camX: number, camY: number) {
    const { x, y, st, c } = this;
    const W = fb.w, H = fb.h, px = fb.px;
    for (let i = 0; i < this.hi; i++) {
      if (!st[i]) continue;
      const sx = (x[i] - camX + 0.5) | 0, sy = (y[i] - camY + 0.5) | 0;
      if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
      px[sy * W + sx] = c[i];
    }
  }
}
