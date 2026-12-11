// Petit atelier de géométrie low-poly : on empile des boîtes, des troncs de pyramide et des roues,
// et on obtient UNE géométrie fusionnée (un seul appel de dessin par modèle, instanciable).
// Attributs en plus de position/normale/couleur :
//   paint : 1 = carrosserie (teintée par la couleur de l'instance), 0 = couleur fixe (vitres, pneus…)
//   glow  : 1 = feu allumé (rouge à l'arrière, blanc à l'avant), brille la nuit
import * as THREE from "three";

export type V3 = [number, number, number];
/** Rectangle horizontal : x gauche, x droite, z avant (-z), z arrière (+z), hauteur y. */
export type Rect = [number, number, number, number, number];

const _c = new THREE.Color();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _n = new THREE.Vector3();

export class Geo {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  paint: number[] = [];
  glow: number[] = [];

  private push(p: V3, n: THREE.Vector3, c: THREE.Color, paint: number, glow: number) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n.x, n.y, n.z);
    this.col.push(c.r, c.g, c.b);
    this.paint.push(paint);
    this.glow.push(glow);
  }

  tri(a: V3, b: V3, c: V3, color: string, paint = 0, glow = 0) {
    _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    _b.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    _n.crossVectors(_a, _b).normalize();
    _c.set(color);
    this.push(a, _n, _c, paint, glow);
    this.push(b, _n, _c, paint, glow);
    this.push(c, _n, _c, paint, glow);
    return this;
  }

  /** Quadrilatère a b c d, dans le sens inverse des aiguilles vu de l'extérieur. */
  quad(a: V3, b: V3, c: V3, d: V3, color: string, paint = 0, glow = 0) {
    this.tri(a, b, c, color, paint, glow);
    this.tri(a, c, d, color, paint, glow);
    return this;
  }

  /** Triangle visible des deux côtés (feuillage, voiles…). */
  tri2(a: V3, b: V3, c: V3, color: string) {
    this.tri(a, b, c, color);
    this.tri(a, c, b, color);
    return this;
  }

  /** Quadrilatère visible des deux côtés. */
  quad2(a: V3, b: V3, c: V3, d: V3, color: string) {
    this.quad(a, b, c, d, color);
    this.quad(a, d, c, b, color);
    return this;
  }

  /**
   * Empilement d'anneaux (prisme à `sides` côtés) : chaque anneau a un rayon, une hauteur et la couleur
   * de la paroi qui monte jusqu'à l'anneau suivant. `wob` déforme les côtés pour un aspect taillé à la serpe.
   */
  rings(rings: { r: number; y: number; color: string }[], sides: number, cx = 0, cz = 0, wob = 0, seed = 1, cap = true) {
    const j: number[] = [];
    for (let k = 0; k < sides; k++) {
      const h = Math.sin(seed * 91.7 + k * 47.3) * 43758.5453;
      j.push(1 + (h - Math.floor(h) - 0.5) * 2 * wob);
    }
    const pt = (ri: number, k: number): V3 => {
      const a = ((k % sides) / sides) * Math.PI * 2;
      const r = rings[ri].r * j[k % sides];
      return [cx + Math.cos(a) * r, rings[ri].y, cz + Math.sin(a) * r];
    };
    for (let i = 0; i < rings.length - 1; i++)
      for (let k = 0; k < sides; k++) this.quad(pt(i, k + 1), pt(i, k), pt(i + 1, k), pt(i + 1, k + 1), rings[i].color);
    if (cap) {
      const top = rings.length - 1;
      const c: V3 = [cx, rings[top].y, cz];
      for (let k = 0; k < sides; k++) this.tri(c, pt(top, k + 1), pt(top, k), rings[top].color);
    }
    return this;
  }

  /** Tronc de pyramide entre deux rectangles horizontaux (bas, haut). */
  hull(bot: Rect, top: Rect, color: string, paint = 0, glow = 0) {
    const [bx0, bx1, bzf, bzr, by] = bot;
    const [tx0, tx1, tzf, tzr, ty] = top;
    const B0: V3 = [bx0, by, bzf], B1: V3 = [bx1, by, bzf], B2: V3 = [bx1, by, bzr], B3: V3 = [bx0, by, bzr];
    const T0: V3 = [tx0, ty, tzf], T1: V3 = [tx1, ty, tzf], T2: V3 = [tx1, ty, tzr], T3: V3 = [tx0, ty, tzr];
    this.quad(T0, T3, T2, T1, color, paint, glow); // dessus
    this.quad(B0, B1, B2, B3, color, paint, glow); // dessous
    this.quad(B1, B0, T0, T1, color, paint, glow); // avant
    this.quad(B3, B2, T2, T3, color, paint, glow); // arrière
    this.quad(B0, B3, T3, T0, color, paint, glow); // gauche
    this.quad(B1, T1, T2, B2, color, paint, glow); // droite
    return this;
  }

  /** Boîte centrée en (x, y, z). */
  box(w: number, h: number, l: number, x: number, y: number, z: number, color: string, paint = 0, glow = 0) {
    const r: Rect = [x - w / 2, x + w / 2, z - l / 2, z + l / 2, y - h / 2];
    const t: Rect = [x - w / 2, x + w / 2, z - l / 2, z + l / 2, y + h / 2];
    return this.hull(r, t, color, paint, glow);
  }

  /** Ajoute une géométrie Three.js (non indexée ou indexée), déjà placée. */
  add(g: THREE.BufferGeometry, color: string, paint = 0, glow = 0) {
    const ng = g.index ? g.toNonIndexed() : g;
    const p = ng.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      const a: V3 = [p.getX(i), p.getY(i), p.getZ(i)];
      const b: V3 = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)];
      const c: V3 = [p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)];
      this.tri(a, b, c, color, paint, glow);
    }
    return this;
  }

  /** Roue : cylindre couché sur l'axe x. */
  wheel(r: number, w: number, x: number, z: number, color = "#1b1a22", seg = 10) {
    const g = new THREE.CylinderGeometry(r, r, w, seg);
    g.rotateZ(Math.PI / 2);
    g.translate(x, r, z);
    this.add(g, color);
    // enjoliveur
    const cap = new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 6);
    cap.rotateZ(Math.PI / 2);
    cap.translate(x, r, z);
    this.add(cap, "#8a8894");
    return this;
  }

  /** Cylindre couché sur l'axe z (citerne). */
  tank(r: number, l: number, x: number, y: number, z: number, color: string, paint = 0, seg = 12) {
    const g = new THREE.CylinderGeometry(r, r, l, seg);
    g.rotateX(Math.PI / 2);
    g.translate(x, y, z);
    return this.add(g, color, paint);
  }

  /** Recalcule l'attribut glow de chaque sommet à partir de sa position (faux éclairage d'ambiance). */
  shade(fn: (x: number, y: number, z: number) => number) {
    for (let i = 0; i < this.glow.length; i++) this.glow[i] = fn(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]);
    return this;
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("paint", new THREE.Float32BufferAttribute(this.paint, 1));
    g.setAttribute("glow", new THREE.Float32BufferAttribute(this.glow, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/**
 * Matériau partagé pour les modèles construits avec Geo : Lambert + peinture par instance + lueur.
 * dim : à quel point un sommet « allumé » (glow = 1) cesse de recevoir la lumière du décor (0.6 pour des feux,
 * 0 pour une simple lueur d'ambiance qui s'ajoute). tint : couleur de la lueur.
 */
export function paintMaterial(opts: { dim?: number; tint?: string } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  const glowU = { value: 1 };
  const tintU = { value: new THREE.Color(opts.tint ?? "#ffffff") };
  const dim = (opts.dim ?? 0.6).toFixed(2);
  m.onBeforeCompile = (s) => {
    s.uniforms.uGlow = glowU;
    s.uniforms.uGlowTint = tintU;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float paint;\nattribute float glow;\nvarying float vGlow;")
      .replace(
        "#include <color_vertex>",
        `vColor = vec4(color, 1.0);
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb = mix(color.rgb, color.rgb * instanceColor.rgb, paint);
        #endif
        vGlow = glow;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vGlow;\nuniform float uGlow;\nuniform vec3 uGlowTint;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * uGlowTint * vGlow * uGlow;\ndiffuseColor.rgb *= 1.0 - min(vGlow, 1.0) * ${dim};`);
  };
  // deux variantes du shader (dim différent) ne doivent pas partager le même programme compilé
  m.customProgramCacheKey = () => "paint-" + dim;
  (m as any).glowUniform = glowU;
  return m as THREE.MeshLambertMaterial & { glowUniform: { value: number } };
}

/** Texture de halo rond (blanc au centre, transparent au bord). */
export function glowTexture(size = 64, inner = 0.0) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(size / 2, size / 2, size * inner, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.45)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
