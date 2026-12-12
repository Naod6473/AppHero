// PixiJS side: uploads the low-res framebuffer each frame, upscales it by an integer
// factor (nearest neighbour), and adds additive glow sprites on top.
import { Application, BufferImageSource, Container, Sprite, Texture } from 'pixi.js';
import { FrameBuffer } from './fb';

function makeGlowTexture(kind: 'dot' | 'line'): Texture {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d')!;
  if (kind === 'dot') {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
  } else {
    const gr = g.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.5, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
  }
  g.fillRect(0, 0, 64, 64);
  return Texture.from(c);
}

export class View {
  app = new Application();
  fb = new FrameBuffer();
  scale = 3; // device pixels per game pixel (integer)
  dpr = 1;
  private stage = new Container();
  private sprite: Sprite | null = null;
  private source: BufferImageSource | null = null;
  private glowLayer = new Container();
  private pool: Sprite[] = [];
  private used = 0;
  private dotTex!: Texture;
  private lineTex!: Texture;
  /** Screen shake offset in game pixels. */
  shakeX = 0;
  shakeY = 0;

  async init(parent: HTMLElement) {
    this.dpr = Math.min(3, window.devicePixelRatio || 1);
    await this.app.init({
      resizeTo: window,
      background: 0x08080d,
      antialias: false,
      resolution: this.dpr,
      autoDensity: true,
      preference: 'webgl',
      powerPreference: 'high-performance',
    });
    parent.appendChild(this.app.canvas);
    this.app.ticker.stop(); // the game drives rendering itself
    this.dotTex = makeGlowTexture('dot');
    this.lineTex = makeGlowTexture('line');
    this.glowLayer.blendMode = 'add';
    this.app.stage.addChild(this.stage);
    this.resize();
    addEventListener('resize', () => setTimeout(() => this.resize(), 50));
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.app.renderer.resize(w, h);
    const devW = w * this.dpr, devH = h * this.dpr;
    // aim for ~240 game pixels on the short side, integer upscale
    this.scale = Math.max(1, Math.round(Math.min(devW, devH) / 300));
    const fw = Math.ceil(devW / this.scale), fh = Math.ceil(devH / this.scale);
    this.fb.resize(fw, fh);
    this.source?.destroy();
    this.sprite?.destroy();
    this.source = new BufferImageSource({ resource: this.fb.bytes, width: fw, height: fh, scaleMode: 'nearest', autoGenerateMipmaps: false });
    this.sprite = new Sprite(new Texture({ source: this.source }));
    this.stage.removeChildren();
    this.stage.addChild(this.sprite, this.glowLayer);
    this.stage.scale.set(this.scale / this.dpr);
  }

  /** CSS pixel -> game pixel on screen. */
  toGame(cssX: number, cssY: number) {
    return { x: (cssX * this.dpr) / this.scale, y: (cssY * this.dpr) / this.scale };
  }

  beginFrame() {
    this.used = 0;
  }

  private next(tex: Texture): Sprite {
    let s = this.pool[this.used];
    if (!s) {
      s = new Sprite(tex);
      s.anchor.set(0.5);
      this.pool.push(s);
      this.glowLayer.addChild(s);
    }
    this.used++;
    s.texture = tex;
    s.visible = true;
    return s;
  }

  /** Soft additive halo, coordinates in screen game pixels. */
  glow(x: number, y: number, radius: number, color: number, alpha: number) {
    if (x < -radius || y < -radius || x > this.fb.w + radius || y > this.fb.h + radius) return;
    const s = this.next(this.dotTex);
    s.position.set(x + this.shakeX, y + this.shakeY);
    s.rotation = 0;
    s.width = s.height = radius * 2;
    s.tint = color;
    s.alpha = alpha;
  }

  /** Soft additive beam between two points. */
  beam(x0: number, y0: number, x1: number, y1: number, width: number, color: number, alpha: number) {
    const s = this.next(this.lineTex);
    s.position.set((x0 + x1) / 2 + this.shakeX, (y0 + y1) / 2 + this.shakeY);
    s.rotation = Math.atan2(y1 - y0, x1 - x0);
    s.width = Math.hypot(x1 - x0, y1 - y0);
    s.height = width;
    s.tint = color;
    s.alpha = alpha;
  }

  present() {
    for (let i = this.used; i < this.pool.length; i++) this.pool[i].visible = false;
    this.source!.update();
    this.app.render();
  }
}
