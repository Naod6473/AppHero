// Low-resolution software framebuffer. Every "game pixel" is one texel here;
// the texture is then upscaled by an integer factor with nearest-neighbour sampling.

/** Converts 0xRRGGBB to the little-endian ABGR word used by the Uint32 view. */
export function col(hex: number, a = 255): number {
  const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
  return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

/** Linear mix of two 0xRRGGBB colours. */
export function mixHex(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
}

export class FrameBuffer {
  w = 1;
  h = 1;
  bytes = new Uint8Array(4);
  px = new Uint32Array(this.bytes.buffer);

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.bytes = new Uint8Array(w * h * 4);
    this.px = new Uint32Array(this.bytes.buffer);
  }

  clear(c: number) {
    this.px.fill(c);
  }

  pset(x: number, y: number, c: number) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.px[y * this.w + x] = c;
  }

  /** Additive-ish blend toward colour c with factor t (0..1). */
  blend(x: number, y: number, c: number, t: number) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    const d = this.px[i];
    const r = (d & 255) + ((c & 255) - (d & 255)) * t;
    const g = ((d >> 8) & 255) + (((c >> 8) & 255) - ((d >> 8) & 255)) * t;
    const b = ((d >> 16) & 255) + (((c >> 16) & 255) - ((d >> 16) & 255)) * t;
    this.px[i] = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }

  rect(x: number, y: number, w: number, h: number, c: number) {
    let x0 = Math.max(0, x | 0), y0 = Math.max(0, y | 0);
    const x1 = Math.min(this.w, (x + w) | 0), y1 = Math.min(this.h, (y + h) | 0);
    for (; y0 < y1; y0++) this.px.fill(c, y0 * this.w + x0, y0 * this.w + x1);
  }

  disc(cx: number, cy: number, r: number, c: number) {
    const r2 = r * r;
    const ri = Math.ceil(r);
    for (let dy = -ri; dy <= ri; dy++)
      for (let dx = -ri; dx <= ri; dx++)
        if (dx * dx + dy * dy <= r2) this.pset(cx + dx, cy + dy, c);
  }

  /** Pixel circle outline; `gap` (0..1) leaves a dotted pattern. */
  circle(cx: number, cy: number, r: number, c: number, step = 1) {
    const n = Math.max(8, Math.ceil(2 * Math.PI * r));
    for (let i = 0; i < n; i += step) {
      const a = (i / n) * Math.PI * 2;
      this.pset(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), c);
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, c: number, dotted = 0) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, i = 0;
    // guard against absurd lengths
    for (let guard = 0; guard < 4000; guard++) {
      if (!dotted || ((i++ / dotted) | 0) % 2 === 0) this.pset(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  /** Filled triangle (screen space). */
  tri(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, c: number) {
    const minX = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
    const maxX = Math.min(this.w - 1, Math.ceil(Math.max(ax, bx, cx)));
    const minY = Math.max(0, Math.floor(Math.min(ay, by, cy)));
    const maxY = Math.min(this.h - 1, Math.ceil(Math.max(ay, by, cy)));
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 0.01) return;
    for (let y = minY; y <= maxY; y++) {
      const py = y + 0.5;
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5;
        const w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area;
        const w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 >= 0 && w1 >= 0 && w2 >= 0) this.px[y * this.w + x] = c;
      }
    }
  }

  /** Polygon given in local coords, rotated by angle and translated. Drawn as a triangle fan. */
  poly(pts: number[], x: number, y: number, ang: number, c: number, scale = 1) {
    const cs = Math.cos(ang) * scale, sn = Math.sin(ang) * scale;
    const t: number[] = [];
    for (let i = 0; i < pts.length; i += 2) {
      t.push(x + pts[i] * cs - pts[i + 1] * sn, y + pts[i] * sn + pts[i + 1] * cs);
    }
    for (let i = 2; i + 3 < t.length; i += 2) this.tri(t[0], t[1], t[i], t[i + 1], t[i + 2], t[i + 3], c);
  }
}
