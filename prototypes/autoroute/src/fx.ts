// Rendu en trois temps, pour que le flou de vitesse ne touche QUE le dehors :
//   1. le monde (route, trafic, décor) dans une texture ;
//   2. une passe plein écran : flou radial + franges colorées sur les bords, traits de vitesse, vignette, flash ;
//   3. l'habitacle par-dessus, parfaitement net (compteurs, volant, affichage tête haute).
// La passe est légère : 6 lectures de texture au lieu de 27, et une seule quand il n'y a pas d'effet.
import * as THREE from "three";
import { LAYER_COCKPIT, LAYER_EXTERIOR } from "./world";

const VS = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FS = /* glsl */ `
uniform sampler2D tDiffuse; uniform float strength; uniform float speed; uniform float time; uniform float flash; uniform vec3 flashColor; uniform vec2 center; uniform float dark;
varying vec2 vUv;
float hash(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  vec2 d = vUv - center;
  float dl = length(d);
  // moins de flou au-dessus du point de fuite : le ciel et les étoiles ne filent pas, la route si
  float edge = smoothstep(0.14, 0.62, dl * 1.2) * (1.0 - 0.7 * smoothstep(0.02, 0.3, d.y));
  float k = (strength * 0.12 + speed * 0.022) * edge;
  vec3 col;
  if (k < 0.002) {
    col = textureLod(tDiffuse, vUv, 0.0).rgb;
  } else {
    vec3 acc = vec3(0.0);
    vec3 ws = vec3(0.0);
    for (int i = 0; i < 6; i++) {
      float t = float(i) / 5.0;
      vec3 w = vec3(1.25 - t, 1.0 - abs(t - 0.5) * 1.2, 0.25 + t);
      acc += textureLod(tDiffuse, center + d * (1.0 - k * (t * 1.5 - 0.25)), 0.0).rgb * w;
      ws += w;
    }
    col = acc / ws;
    float ang = atan(d.y, d.x);
    float seg = floor(ang * 64.0);
    float line = step(0.84, hash(seg + floor(time * 16.0) * 13.1));
    float band = fract(dl * 3.0 - time * 5.0 - hash(seg) * 3.0);
    col += line * smoothstep(0.75, 1.0, band) * edge * edge * (strength * 0.55 + max(speed - 0.75, 0.0) * 0.3);
  }
  col *= 1.0 - smoothstep(0.5, 1.05, dl * 1.25) * 0.4;
  col *= 1.0 - dark;
  col = mix(col, flashColor, flash);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  // tramage, APRÈS la conversion vers l'écran : il casse les bandes des dégradés sombres sans faire de grain visible
  gl_FragColor.rgb += (hash(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) - 0.5) / 255.0;
}`;

export class Fx {
  rt: THREE.WebGLRenderTarget;
  mat: THREE.ShaderMaterial;
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private w = 4;
  private h = 4;

  constructor(samples: number) {
    this.rt = this.makeRT(samples);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VS,
      fragmentShader: FS,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDiffuse: { value: this.rt.texture },
        strength: { value: 0 },
        speed: { value: 0 },
        time: { value: 0 },
        flash: { value: 0 },
        flashColor: { value: new THREE.Color("#fff") },
        center: { value: new THREE.Vector2(0.5, 0.6) },
        dark: { value: 0 },
      },
    });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    q.frustumCulled = false;
    this.scene.add(q);
  }

  private makeRT(samples: number) {
    // 8 bits sRGB : le GPU encode à l'écriture et décode à la lecture, donc pas de bandes dans les nuits sombres
    return new THREE.WebGLRenderTarget(this.w, this.h, { samples, type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace });
  }

  setSamples(samples: number) {
    if (this.rt.samples === samples) return;
    this.rt.dispose();
    this.rt = this.makeRT(samples);
    this.mat.uniforms.tDiffuse.value = this.rt.texture;
  }

  setSize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.rt.setSize(w, h);
  }

  /** all : dessine aussi la vue qui n'est pas affichée, sur un seul pixel, pour préparer ses shaders (premières images). */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, exterior: boolean, all = false) {
    // Le dehors : plans de coupe éloignés, pour une bonne précision de profondeur jusqu'à l'horizon
    camera.near = 0.5;
    camera.far = 2400;
    camera.updateProjectionMatrix();
    camera.layers.set(0);
    if (exterior || all) camera.layers.enable(LAYER_EXTERIOR);
    renderer.setRenderTarget(this.rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.cam);
    if (!exterior || all) {
      // L'habitacle : tout près de l'œil, rendu par-dessus avec ses propres plans de coupe
      camera.near = 0.03;
      camera.far = 12;
      camera.updateProjectionMatrix();
      camera.layers.set(LAYER_COCKPIT);
      renderer.autoClear = false;
      renderer.clearDepth();
      if (exterior) {
        renderer.setScissor(0, 0, 1, 1);
        renderer.setScissorTest(true);
      }
      renderer.render(scene, camera);
      renderer.setScissorTest(false);
      renderer.autoClear = true;
    }
  }
}

/**
 * Qualité adaptative : on mesure le temps réel des images, et si l'appareil peine on baisse d'abord
 * la résolution, puis l'anticrénelage et le rétroviseur. On remonte prudemment quand ça tourne bien.
 * Cas particulier : un écran bridé à 30 images par seconde (mode économie d'énergie d'un iPhone, par exemple).
 * Baisser la qualité n'y change rien ; on s'en aperçoit après deux essais et on rend toute la qualité.
 */
export class Quality {
  scale = 1;
  level = 2; // 2 : tout · 1 : anticrénelage allégé · 0 : sans anticrénelage ni vue arrière
  fps = 60;
  capped = false; // écran bridé à 30 images par seconde
  private acc = 0;
  private n = 0;
  private slow = 0;
  private fast = 0;
  private upWait = 12;
  private sinceUp = 99;
  private tries30 = 0;

  constructor(public auto = true) {}

  /** À chaque image, avec le temps réel écoulé (non plafonné). Retourne true quand un réglage vient de changer. */
  tick(dt: number) {
    if (dt > 0.5) return false; // onglet en arrière-plan, redimensionnement…
    this.acc += dt;
    this.n++;
    if (this.n < 30 && this.acc < 1.2) return false;
    const avg = this.acc / this.n;
    this.acc = 0;
    this.n = 0;
    this.fps = 1 / avg;
    if (!this.auto) return false;
    this.sinceUp++;
    const near30 = avg > 1 / 32 && avg < 1 / 28;
    if (this.capped) {
      if (avg > 1 / 26) return this.down(0.84);
      return false;
    }
    if (near30 && this.tries30 >= 2) {
      // deux baisses n'ont rien changé : c'est l'écran qui est bridé, pas l'appareil qui peine
      this.capped = true;
      this.scale = 1;
      this.level = 2;
      return true;
    }
    if (avg > 1 / 32) {
      // vraiment lent : on baisse franchement, sans attendre
      this.slow = 0;
      this.fast = 0;
      if (near30) this.tries30++;
      else this.tries30 = 0;
      return this.down(0.72);
    }
    this.tries30 = 0;
    if (avg > 1 / 49) {
      this.fast = 0;
      if (++this.slow >= 2) {
        this.slow = 0;
        return this.down(0.84);
      }
    } else if (avg < 1 / 57) {
      this.slow = 0;
      if (++this.fast >= this.upWait && (this.scale < 1 || this.level < 2)) {
        this.fast = 0;
        this.sinceUp = 0;
        if (this.scale < 1) this.scale = Math.min(1, this.scale / 0.9);
        else this.level++;
        return true;
      }
    } else {
      this.slow = 0;
      this.fast = 0;
    }
    return false;
  }

  private down(f: number) {
    if (this.sinceUp < 4) this.upWait = Math.min(120, this.upWait * 2); // on venait de remonter : on attendra plus longtemps
    if (this.scale > 0.56) this.scale = Math.max(0.55, this.scale * f);
    else if (this.level > 0) this.level--;
    else return false;
    return true;
  }

  get samples() {
    return this.level === 2 ? 4 : this.level === 1 ? 2 : 0;
  }

  get mirror() {
    return this.level > 0;
  }
}
