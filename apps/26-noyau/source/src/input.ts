// Keyboard (ZQSD / WASD / arrows), mouse, gamepad and twin virtual touch joysticks.

interface Touchy { id: number; ox: number; oy: number; x: number; y: number }
interface Pad { el: HTMLDivElement; knob: HTMLDivElement }

const MOVE_KEYS: Record<string, [number, number]> = {
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
};
// Also accept the *characters* so remapped layouts still work.
const MOVE_CHARS: Record<string, [number, number]> = {
  z: [0, -1], w: [0, -1], s: [0, 1], q: [-1, 0], a: [-1, 0], d: [1, 0],
};

export class Input {
  moveX = 0;
  moveY = 0;
  /** Mouse position in CSS pixels. */
  mouseX = -1;
  mouseY = -1;
  mouseDown = false;
  /** Aim direction from a stick (gamepad / touch), null when unused. */
  stickAim: { x: number; y: number } | null = null;
  stickFire = false;
  /** Dodge dash requested this frame (edge), boost held. */
  dash = false;
  boost = false;
  deploy = false;
  teleport = false;
  private deployQ = false;
  private teleQ = false;
  private padYPrev = false;
  private padBackPrev = false;
  private btnDeploy!: HTMLDivElement;
  private btnTele!: HTMLDivElement;
  /** Which optional touch buttons to show (set by the game each frame). */
  showDeploy = false;
  showTele = false;
  private dashQueued = false;
  private touchBoost = false;
  private padDashPrev = false;
  /** True once any touch was seen: switches to mobile controls (auto-aim). */
  touchMode = false;
  lastDevice: 'mouse' | 'pad' | 'touch' = 'mouse';
  onPause: () => void = () => {};

  private keys = new Set<string>();
  private left: Touchy | null = null;
  private right: Touchy | null = null;
  private padPausePrev = false;
  private _enabled = false;
  private padL: Pad;
  private padR: Pad;
  get enabled() { return this._enabled; }
  set enabled(v: boolean) { this._enabled = v; this.refreshPads(); }

  constructor(root: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' || e.code === 'KeyP') { this.onPause(); return; }
      if ((e.code === 'Space' || e.code === 'KeyE') && !e.repeat) this.dashQueued = true;
      if (e.code === 'KeyF' && !e.repeat) this.deployQ = true;
      if (e.code === 'KeyT' && !e.repeat) this.teleQ = true;
      this.keys.add(e.code);
      this.keys.add('c:' + e.key.toLowerCase());
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      this.keys.delete('c:' + e.key.toLowerCase());
    });
    addEventListener('blur', () => { this.keys.clear(); this.mouseDown = false; });
    root.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      this.mouseX = e.clientX; this.mouseY = e.clientY; this.lastDevice = 'mouse';
    });
    root.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      if (e.button === 0) this.mouseDown = true;
      if (e.button === 2) this.dashQueued = true;
      this.mouseX = e.clientX; this.mouseY = e.clientY; this.lastDevice = 'mouse';
    });
    addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch' && e.button === 0) this.mouseDown = false; });
    root.addEventListener('contextmenu', (e) => e.preventDefault());

    this.padL = this.makePad('l', 'Direction');
    this.padR = this.makePad('r', 'Tir');
    this.btnDash = this.makeButton('dash', 'Esquive', () => { this.dashQueued = true; }, () => {});
    this.btnBoost = this.makeButton('boost', 'Boost', () => { this.touchBoost = true; }, () => { this.touchBoost = false; });
    this.btnDeploy = this.makeButton('deploy', 'Balise', () => { this.deployQ = true; }, () => {});
    this.btnTele = this.makeButton('tele', 'Télé&shy;port', () => { this.teleQ = true; }, () => {});
    if (matchMedia('(pointer: coarse)').matches) this.touchMode = true;
    const opt = { passive: false } as AddEventListenerOptions;
    root.addEventListener('touchstart', (e) => this.touchStart(e), opt);
    root.addEventListener('touchmove', (e) => this.touchMove(e), opt);
    root.addEventListener('touchend', (e) => this.touchEnd(e), opt);
    root.addEventListener('touchcancel', (e) => this.touchEnd(e), opt);
  }

  // Fixed on-screen sticks: always at the same place, lit up while a thumb drives them.
  // A touch anywhere on the left half drives the left stick, anywhere on the right half the right one.
  private makePad(side: 'l' | 'r', label: string): Pad {
    const el = document.createElement('div');
    el.className = 'stick ' + side;
    el.innerHTML = `<div class="knob"></div><span>${label}</span>`;
    document.getElementById('ui')!.appendChild(el);
    return { el, knob: el.querySelector('.knob') as HTMLDivElement };
  }

  private btnDash: HTMLDivElement;
  private btnBoost: HTMLDivElement;
  private makeButton(cls: string, label: string, down: () => void, up: () => void) {
    const el = document.createElement('div');
    el.className = 'tbtn ' + cls;
    el.innerHTML = label;
    document.getElementById('ui')!.appendChild(el);
    const opt = { passive: false } as AddEventListenerOptions;
    el.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); el.classList.add('active'); down(); }, opt);
    const end = (e: TouchEvent) => { e.preventDefault(); e.stopPropagation(); el.classList.remove('active'); up(); };
    el.addEventListener('touchend', end, opt);
    el.addEventListener('touchcancel', end, opt);
    return el;
  }

  private refreshPads() {
    const show = this._enabled && this.touchMode;
    this.btnDash?.classList.toggle('show', show);
    this.btnBoost?.classList.toggle('show', show);
    this.btnDeploy?.classList.toggle('show', show && this.showDeploy);
    this.btnTele?.classList.toggle('show', show && this.showTele);
    for (const [pad, t] of [[this.padL, this.left], [this.padR, this.right]] as [Pad, Touchy | null][]) {
      pad.el.classList.toggle('show', show);
      pad.el.classList.toggle('active', !!t);
      let dx = 0, dy = 0;
      if (t) {
        dx = t.x - t.ox; dy = t.y - t.oy;
        const d = Math.hypot(dx, dy), m = 44;
        if (d > m) { dx *= m / d; dy *= m / d; }
      }
      pad.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    }
  }

  private makeStick(t: Touch): Touchy {
    return { id: t.identifier, ox: t.clientX, oy: t.clientY, x: t.clientX, y: t.clientY };
  }

  private touchStart(e: TouchEvent) {
    if (!this.enabled) return;
    e.preventDefault();
    this.touchMode = true;
    this.lastDevice = 'touch';
    for (const t of Array.from(e.changedTouches)) {
      const leftSide = t.clientX < innerWidth / 2;
      if (leftSide && !this.left) this.left = this.makeStick(t);
      else if (!leftSide && !this.right) this.right = this.makeStick(t);
    }
    this.refreshPads();
  }

  private touchMove(e: TouchEvent) {
    if (!this.enabled) return;
    e.preventDefault();
    for (const t of Array.from(e.changedTouches)) {
      for (const s of [this.left, this.right]) {
        if (s && s.id === t.identifier) {
          s.x = t.clientX; s.y = t.clientY;
          // let the base follow a finger that drags too far
          const dx = s.x - s.ox, dy = s.y - s.oy, d = Math.hypot(dx, dy);
          if (d > 70) { s.ox = s.x - (dx / d) * 70; s.oy = s.y - (dy / d) * 70; }
        }
      }
    }
    this.refreshPads();
  }

  private touchEnd(e: TouchEvent) {
    for (const t of Array.from(e.changedTouches)) {
      if (this.left && this.left.id === t.identifier) this.left = null;
      if (this.right && this.right.id === t.identifier) this.right = null;
    }
    this.refreshPads();
  }

  releaseAll() {
    this.left = this.right = null;
    this.touchBoost = false;
    this.dashQueued = false;
    this.refreshPads();
    this.keys.clear();
    this.mouseDown = false;
  }

  private has(code: string) { return this.keys.has(code); }

  update() {
    let mx = 0, my = 0;
    for (const k in MOVE_KEYS) if (this.has(k)) { mx += MOVE_KEYS[k][0]; my += MOVE_KEYS[k][1]; }
    if (mx === 0 && my === 0) for (const k in MOVE_CHARS) if (this.has('c:' + k)) { mx += MOVE_CHARS[k][0]; my += MOVE_CHARS[k][1]; }
    this.stickAim = null;
    this.stickFire = false;
    this.dash = this.dashQueued;
    this.dashQueued = false;
    this.deploy = this.deployQ; this.deployQ = false;
    this.teleport = this.teleQ; this.teleQ = false;
    if (this.touchMode && this._enabled) this.refreshPads();
    this.boost = this.has('ShiftLeft') || this.has('ShiftRight') || this.touchBoost;

    if (this.left) {
      const dx = this.left.x - this.left.ox, dy = this.left.y - this.left.oy;
      const d = Math.hypot(dx, dy);
      if (d > 6) { const m = Math.min(1, d / 48); mx = (dx / d) * m; my = (dy / d) * m; }
    }
    if (this.right) {
      const dx = this.right.x - this.right.ox, dy = this.right.y - this.right.oy;
      const d = Math.hypot(dx, dy);
      this.stickFire = true; // holding the right stick always fires (auto-aim if not dragged)
      if (d > 10) this.stickAim = { x: dx / d, y: dy / d };
    }

    // Gamepad
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      const dz = (v: number) => (Math.abs(v) < 0.18 ? 0 : v);
      const lx = dz(p.axes[0] ?? 0), ly = dz(p.axes[1] ?? 0);
      const rx = dz(p.axes[2] ?? 0), ry = dz(p.axes[3] ?? 0);
      if (lx || ly) { mx = lx; my = ly; this.lastDevice = 'pad'; }
      if (Math.hypot(rx, ry) > 0.3) {
        const d = Math.hypot(rx, ry);
        this.stickAim = { x: rx / d, y: ry / d };
        this.stickFire = true;
        this.lastDevice = 'pad';
      }
      if (p.buttons[7]?.pressed || p.buttons[5]?.pressed || p.buttons[0]?.pressed) { this.stickFire = true; this.lastDevice = 'pad'; }
      const pd = !!(p.buttons[4]?.pressed || p.buttons[2]?.pressed);
      if (pd && !this.padDashPrev) this.dash = true;
      this.padDashPrev = pd;
      const py = !!p.buttons[3]?.pressed, pb = !!p.buttons[8]?.pressed;
      if (py && !this.padYPrev) this.deploy = true;
      if (pb && !this.padBackPrev) this.teleport = true;
      this.padYPrev = py; this.padBackPrev = pb;
      if (p.buttons[6]?.pressed || p.buttons[1]?.pressed || p.buttons[10]?.pressed) this.boost = true;
      const pause = !!p.buttons[9]?.pressed;
      if (pause && !this.padPausePrev) this.onPause();
      this.padPausePrev = pause;
      break;
    }

    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    this.moveX = mx;
    this.moveY = my;
  }
}
