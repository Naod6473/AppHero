// Post-traitement léger : flou radial et aberration chromatique sur les bords (frôlements, vitesse),
// traits de vitesse, vignette et flash du crash. Une seule passe plein écran.
import * as THREE from "three";

const VS = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FS = /* glsl */ `
uniform sampler2D tDiffuse; uniform float strength; uniform float speed; uniform float time; uniform float flash; uniform vec3 flashColor; uniform float aspect;
varying vec2 vUv;
float hash(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  vec2 c = vec2(0.5, 0.56);
  vec2 d = vUv - c;
  float r = length(d * vec2(aspect, 1.0)) / max(aspect, 1.0);
  float edge = smoothstep(0.16, 0.62, length(d * 1.25));
  float k = (strength * 0.10 + speed * 0.018) * edge;
  vec3 acc = vec3(0.0);
  const int N = 9;
  for (int i = 0; i < N; i++) {
    float t = float(i) / float(N - 1);
    vec2 uv = c + d * (1.0 - k * t);
    acc.r += texture2D(tDiffuse, uv + d * k * 0.35).r;
    acc.g += texture2D(tDiffuse, uv).g;
    acc.b += texture2D(tDiffuse, uv - d * k * 0.35).b;
  }
  vec3 col = acc / float(N);
  // traits de vitesse
  float ang = atan(d.y, d.x);
  float seg = floor(ang * 70.0);
  float line = step(0.82, hash(seg + floor(time * 18.0) * 13.1));
  float band = fract(length(d) * 3.0 - time * 5.0 - hash(seg) * 3.0);
  col += vec3(1.0) * line * smoothstep(0.75, 1.0, band) * edge * edge * (strength * 0.6 + max(speed - 0.6, 0.0) * 0.25);
  // vignette
  col *= 1.0 - smoothstep(0.45, 1.0, length(d * vec2(1.0, 1.1))) * 0.45;
  col = mix(col, flashColor, flash);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

export class Fx {
  rt: THREE.WebGLRenderTarget;
  mat: THREE.ShaderMaterial;
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor() {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType });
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
        aspect: { value: 1 },
      },
    });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    q.frustumCulled = false;
    this.scene.add(q);
  }

  setSize(w: number, h: number) {
    this.rt.setSize(w, h);
    this.mat.uniforms.aspect.value = w / h;
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    renderer.setRenderTarget(this.rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.cam);
  }
}
