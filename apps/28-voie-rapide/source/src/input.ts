// Contrôles : clavier (← → / A D / Q D), glisser au doigt, inclinaison du téléphone, manette.
// Tout se résume à une direction analogique entre -1 (gauche) et 1 (droite).

export type Mode = "touch" | "tilt";

export class Input {
  mode: Mode = "touch";
  private keys = new Set<string>();
  private keySteer = 0;
  private touchId: number | null = null;
  private touchX0 = 0;
  private touchSteer = 0;
  private tilt = 0;
  private tiltZero: number | null = null;
  private hasTilt = false;
  gamepadAny = false;
  onAction: (() => void) | null = null;
  onToggleView: (() => void) | null = null;
  onToggleMute: (() => void) | null = null;

  constructor(private el: HTMLElement) {
    addEventListener("keydown", (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === "Space" || e.code === "Enter") this.onAction?.();
      if (e.code === "KeyV" || e.code === "KeyC") this.onToggleView?.();
      if (e.code === "KeyM") this.onToggleMute?.();
      if (["ArrowLeft", "ArrowRight", "Space", "ArrowUp", "ArrowDown"].includes(e.code)) e.preventDefault();
    });
    addEventListener("keyup", (e) => this.keys.delete(e.code));
    addEventListener("blur", () => this.keys.clear());

    el.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      this.touchId = e.pointerId;
      this.touchX0 = e.clientX;
      this.touchSteer = 0;
      el.setPointerCapture?.(e.pointerId);
    });
    el.addEventListener("pointermove", (e) => {
      if (e.pointerId !== this.touchId) return;
      const w = Math.min(innerWidth, 900);
      this.touchSteer = Math.max(-1, Math.min(1, (e.clientX - this.touchX0) / (w * 0.22)));
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId === this.touchId) {
        this.touchId = null;
        this.touchSteer = 0;
      }
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);

    addEventListener("deviceorientation", (e) => {
      if (e.gamma == null || e.beta == null) return;
      this.hasTilt = true;
      const ang = (screen.orientation?.angle ?? (window as any).orientation ?? 0) as number;
      let t = e.gamma;
      if (ang === 90) t = e.beta;
      else if (ang === -90 || ang === 270) t = -e.beta;
      if (this.tiltZero === null) this.tiltZero = t;
      this.tilt = t;
    });
    addEventListener("orientationchange", () => (this.tiltZero = null));
  }

  static touchDevice() {
    return matchMedia("(pointer: coarse)").matches;
  }

  /** À appeler dans un clic (iOS exige un geste de l'utilisateur pour donner l'accès au gyroscope). */
  async requestTilt() {
    const D = (window as any).DeviceOrientationEvent;
    try {
      if (D && typeof D.requestPermission === "function") {
        const r = await D.requestPermission();
        if (r !== "granted") return false;
      }
    } catch {
      return false;
    }
    this.tiltZero = null;
    return true;
  }

  recalibrate() {
    this.tiltZero = null;
  }

  /** Direction voulue, entre -1 et 1. */
  steer(dt: number) {
    const l = this.keys.has("ArrowLeft") || this.keys.has("KeyA") || this.keys.has("KeyQ");
    const r = this.keys.has("ArrowRight") || this.keys.has("KeyD");
    const target = (r ? 1 : 0) - (l ? 1 : 0);
    // le clavier monte en douceur pour rester « analogique », mais vite : il faut pouvoir slalomer
    const rate = target === 0 ? 9 : target * this.keySteer < 0 ? 12 : 5.5;
    this.keySteer += Math.max(-rate * dt, Math.min(rate * dt, target - this.keySteer));
    let s = this.keySteer;

    if (this.touchId !== null && this.mode === "touch") s = this.touchSteer;
    if (this.mode === "tilt" && this.hasTilt && this.tiltZero !== null) {
      const t = (this.tilt - this.tiltZero) / 20;
      s += Math.abs(t) < 0.06 ? 0 : t;
    }
    // manette
    const pads = navigator.getGamepads?.() ?? [];
    for (const p of pads) {
      if (!p) continue;
      const ax = p.axes[0] ?? 0;
      if (Math.abs(ax) > 0.12) s = ax;
      if (p.buttons[14]?.pressed) s = -1;
      if (p.buttons[15]?.pressed) s = 1;
      const pressed = p.buttons[0]?.pressed || p.buttons[9]?.pressed;
      if (pressed && !this.gamepadAny) this.onAction?.();
      this.gamepadAny = !!pressed;
    }
    return Math.max(-1, Math.min(1, s));
  }
}
