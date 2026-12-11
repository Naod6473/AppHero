// L'habitacle, construit autour de l'œil du conducteur (origine du « rig »).
// Tout est placé en angles vus depuis l'œil, pour que la composition reste lisible quelle que soit la voiture :
//   horizon 0° · bout du capot -11° · haut du tableau de bord -15° · haut du volant -19°
//   cadrans de -21° à -31° (ils tiennent dans la moitié haute du volant) · moyeu -33°
// Les pièces fixes sont fusionnées en UNE géométrie (un seul appel de dessin).
import * as THREE from "three";
import { LAYER_COCKPIT, LAYER_EXTERIOR } from "./world";
import { Geo, paintMaterial, glowTexture } from "./lowpoly";
import type { CarSpec } from "./cars";
import { CHAIN_TIME, MAX_MULT } from "./rules";
import { MIRROR_W, MIRROR_H } from "./avatar";

export const PITCH = -0.16;
export const OFF = 0.2; // le conducteur est assis un peu à gauche de l'axe de la voiture
// L'habitacle est volontairement plus large que la voiture : les montants restent au bord de l'écran
// et ne cachent pas les voies. Le bout du capot, lui, fait la vraie largeur (c'est lui qui sert de repère).
const CAB_L = -0.95;
const CAB_R = 1.35;
const DASH_Y = -0.34;
const GLASS_RX = 0.809;
const WHEEL = new THREE.Vector3(0, -0.37, -0.48);
const WHEEL_TILT = -0.45;
const WHEEL_R = 0.195;
const DIAL = new THREE.Vector3(0, -0.309, -0.62);
const DIAL_RX = -0.4625;
const DIAL_R = 0.058;
const DIAL_DX = 0.068;
const HUD_COLOR = "#7dffd6";

function dialTexture(max: number, step: number, label: string, red: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d")!;
  x.fillStyle = "#0d0c13";
  x.beginPath();
  x.arc(128, 128, 127, 0, Math.PI * 2);
  x.fill();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  x.strokeStyle = "#d23a3a";
  x.lineWidth = 9;
  x.beginPath();
  x.arc(128, 128, 108, a0 + (a1 - a0) * (red / max), a1);
  x.stroke();
  x.fillStyle = "#f4efe2";
  x.strokeStyle = "#f4efe2";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = `bold ${max > 99 ? 25 : 28}px system-ui, sans-serif`;
  for (let v = 0; v <= max + 1e-6; v += step / 2) {
    const a = a0 + (a1 - a0) * (v / max);
    const major = Math.abs(v / step - Math.round(v / step)) < 1e-6;
    x.lineWidth = major ? 5 : 2.5;
    x.beginPath();
    x.moveTo(128 + Math.cos(a) * 116, 128 + Math.sin(a) * 116);
    x.lineTo(128 + Math.cos(a) * (major ? 96 : 104), 128 + Math.sin(a) * (major ? 96 : 104));
    x.stroke();
    if (major) x.fillText(String(Math.round(v)), 128 + Math.cos(a) * 73, 128 + Math.sin(a) * 73);
  }
  x.font = "bold 17px system-ui, sans-serif";
  x.fillStyle = "#ff9c3a";
  x.fillText(label, 128, 186);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Plan avec UV choisies : un morceau du rendu arrière, inversé gauche-droite comme dans un miroir. */
function mirrorPlane(w: number, h: number, u0: number, u1: number, v0 = 0, v1 = 1) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  uv.setXY(0, u1, v1);
  uv.setXY(1, u0, v1);
  uv.setXY(2, u1, v0);
  uv.setXY(3, u0, v0);
  return g;
}

/** Lueur des compteurs reçue en un point de l'habitacle (repère du rig). */
function cabinGlow(x: number, y: number, z: number) {
  const dx = x, dy = y + 0.26, dz = z + 0.5;
  return 0.1 + 0.95 / (1 + (dx * dx + dy * dy + dz * dz) / 0.085);
}

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _z = new THREE.Vector3(0, 0, 1);

export type HudState = { score: number; mult: number; kmh: number; label: string; pts: number; tier: number; labelAge: number };

export class Cockpit {
  rig = new THREE.Group(); // suit l'œil du conducteur (position, lacet, roulis)
  exterior = new THREE.Group();
  camera = new THREE.PerspectiveCamera(60, 1, 0.04, 2400);
  mirrorCam = new THREE.PerspectiveCamera(31, MIRROR_W / MIRROR_H, 0.6, 600);
  mirrorRT = new THREE.WebGLRenderTarget(512, Math.round((512 * MIRROR_H) / MIRROR_W), { type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace });
  spec!: CarSpec;
  mirrorEnabled = true;
  onWipe: (() => void) | null = null;

  private interior = new THREE.Group();
  // la nuit, l'habitacle est éclairé par la lueur des compteurs (attribut glow, plus fort près des cadrans)
  private interiorMat = paintMaterial({ dim: 0, tint: "#ffc48a" });
  private extMat = paintMaterial();
  private shadowMat = new THREE.MeshBasicMaterial({ map: glowTexture(64, 0.25), color: "#05040a", transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  private wheelSpin = new THREE.Group();
  private handLocal: THREE.Vector3[] = [];
  private arms: THREE.Mesh[] = [];
  private elbows = [new THREE.Vector3(-0.3, -0.52, 0.12), new THREE.Vector3(0.3, -0.52, 0.12)];
  private speedNeedle = new THREE.Group();
  private rpmNeedle = new THREE.Group();
  private gaugeMats: THREE.MeshBasicMaterial[] = [];
  private needleMat = new THREE.MeshBasicMaterial({ color: "#ff5a2a" });
  private speedTex = dialTexture(300, 50, "km/h", 250);
  private rpmTex = dialTexture(8, 1, "x1000 tr/min", 6.5);
  private radioCanvas = document.createElement("canvas");
  private radioTex: THREE.CanvasTexture;
  private radioMat: THREE.MeshBasicMaterial;
  private radioKey = "";
  private hudCanvas = document.createElement("canvas");
  private hudTex: THREE.CanvasTexture;
  private hud: THREE.Mesh;
  private hudBar: THREE.Mesh;
  private hudKey = "";
  private centreMirror = new THREE.Group();
  private mirrorMat: THREE.MeshBasicMaterial;
  // le pilote, posé devant la vue arrière (sa texture est prémultipliée, d'où le mélange « un / un moins alpha »)
  private pilotMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  private sideMirror!: THREE.Mesh;
  private glass = new THREE.Group();
  private drops: THREE.InstancedMesh;
  private dropData: { x: number; y: number; s: number; alive: boolean }[] = [];
  private wipers: THREE.Group[] = [];
  private wipeAngle = 0;
  private wipeT = 0;
  private wipePivots = [new THREE.Vector2(-0.55, 0.03), new THREE.Vector2(0.25, 0.03)];
  private crackCanvas = document.createElement("canvas");
  private crackTex: THREE.CanvasTexture;
  private crackMesh: THREE.Mesh;
  private dummy = new THREE.Object3D();
  private aspect = 1.6;
  private glassW = 2.3;

  constructor(private scene: THREE.Scene, spec: CarSpec) {
    scene.add(this.rig);
    this.rig.add(this.camera);
    this.camera.rotation.order = "YXZ"; // lacet puis tangage (vue de l'écran titre) ; sans lacet, rien ne change
    this.camera.rotation.x = PITCH;
    this.rig.add(this.interior);

    // Autoradio
    this.radioCanvas.width = 256;
    this.radioCanvas.height = 80;
    this.radioTex = new THREE.CanvasTexture(this.radioCanvas);
    this.radioTex.colorSpace = THREE.SRGBColorSpace;
    this.radioMat = new THREE.MeshBasicMaterial({ map: this.radioTex });

    // Affichage tête haute : score, multiplicateur, frôlements, projetés au bas du pare-brise
    this.hudCanvas.width = 512;
    this.hudCanvas.height = 160;
    this.hudTex = new THREE.CanvasTexture(this.hudCanvas);
    this.hudTex.colorSpace = THREE.SRGBColorSpace;
    this.hudTex.anisotropy = 4;
    const hudMat = new THREE.MeshBasicMaterial({ map: this.hudTex, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false });
    this.hud = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.125), hudMat);
    this.hud.position.set(0, -0.19, -1.134);
    this.hud.rotation.x = -0.166;
    this.hud.renderOrder = 20;
    this.hud.visible = false;
    const barGeo = new THREE.PlaneGeometry(1, 1);
    barGeo.translate(0.5, 0, 0);
    this.hudBar = new THREE.Mesh(barGeo, new THREE.MeshBasicMaterial({ color: HUD_COLOR, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false }));
    this.hudBar.position.set(-0.19, -0.022, 0.001);
    this.hudBar.renderOrder = 21;
    this.hud.add(this.hudBar);
    this.rig.add(this.hud);

    // Rétroviseurs : rendu de la scène vers l'arrière
    this.mirrorMat = new THREE.MeshBasicMaterial({ map: this.mirrorRT.texture });

    // Pare-brise : plan incliné invisible sur lequel vivent gouttes, essuie-glaces et fissure
    this.glass.rotation.x = GLASS_RX;
    this.rig.add(this.glass);
    const dropMat = new THREE.MeshBasicMaterial({ color: "#a8ccff", transparent: true, opacity: 0.5, depthWrite: false });
    this.drops = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 7), dropMat, 150);
    for (let i = 0; i < 150; i++) this.dropData.push({ x: 0, y: 0, s: 0, alive: false });
    this.drops.instanceMatrix.array.fill(0);
    this.drops.position.z = 0.004;
    this.drops.frustumCulled = false;
    this.glass.add(this.drops);
    const wipMat = new THREE.MeshLambertMaterial({ color: "#1c1a22" });
    for (const p of this.wipePivots) {
      const w = new THREE.Group();
      w.position.set(p.x, p.y, 0.012);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.012, 0.012), wipMat);
      arm.position.x = 0.33;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.022, 0.02), wipMat);
      blade.position.set(0.36, 0.012, 0.004);
      w.add(arm, blade);
      this.glass.add(w);
      this.wipers.push(w);
    }
    this.crackCanvas.width = 1024;
    this.crackCanvas.height = 512;
    this.crackTex = new THREE.CanvasTexture(this.crackCanvas);
    this.crackTex.colorSpace = THREE.SRGBColorSpace;
    this.crackMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.86), new THREE.MeshBasicMaterial({ map: this.crackTex, transparent: true, depthWrite: false, opacity: 0.95 }));
    this.crackMesh.position.set(0, 0.45, 0.006);
    this.crackMesh.visible = false;
    this.glass.add(this.crackMesh);

    scene.add(this.exterior);
    this.mirrorCam.layers.set(0);
    scene.add(this.mirrorCam);

    this.setCar(spec);
    this.drawRadio("88.4 FM", "VOIE RAPIDE");
  }

  /** (Re)construit l'habitacle pour la voiture choisie. */
  setCar(spec: CarSpec) {
    this.spec = spec;
    // nettoyage
    for (const c of [...this.interior.children]) {
      this.interior.remove(c);
      c.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry && m.geometry !== this.mirrorPlaneGeo && m.geometry !== this.pilotPlaneGeo) m.geometry.dispose();
      });
    }
    this.gaugeMats.length = 0;
    this.arms.length = 0;
    this.handLocal.length = 0;
    this.wheelSpin = new THREE.Group();
    this.speedNeedle = new THREE.Group();
    this.rpmNeedle = new THREE.Group();
    this.needleMat.color.set(spec.needle);

    const cx = OFF, hw = spec.width / 2;
    const L = CAB_L, R = CAB_R, W = R - L, mx = (L + R) / 2;
    const g = new Geo();
    const rot = (geo: THREE.BufferGeometry, rx: number, rz: number, x: number, y: number, z: number, color: string) => {
      if (rz) geo.rotateZ(rz);
      if (rx) geo.rotateX(rx);
      geo.translate(x, y, z);
      g.add(geo, color);
    };

    // Capot (vu à travers le pare-brise) : un trapèze qui se resserre jusqu'à la vraie largeur de la voiture
    const h = spec.hood;
    const zN = -1.22, zF = -1.25 - h.len;
    const xl0 = L + 0.06, xr0 = R - 0.06, xl1 = cx - hw, xr1 = cx + hw;
    const hoodTop = (x0n: number, x1n: number, x0f: number, x1f: number, lift: number, color: string) => {
      const a: [number, number, number] = [x0n, h.yNear + lift, zN], b: [number, number, number] = [x1n, h.yNear + lift, zN];
      const c: [number, number, number] = [x1f, h.yFar + lift, zF], d: [number, number, number] = [x0f, h.yFar + lift, zF];
      g.quad(a, b, c, d, color);
    };
    hoodTop(xl0, xr0, xl1, xr1, 0, spec.body);
    // nez du capot (petite face avant, plus sombre grâce à l'éclairage)
    g.quad([xl1, h.yFar, zF], [xr1, h.yFar, zF], [xr1, h.yFar - 0.12, zF - 0.06], [xl1, h.yFar - 0.12, zF - 0.06], spec.body);
    if (h.bulge) {
      const bw = (xr1 - xl1) * 0.2;
      hoodTop(cx - bw * 1.25, cx + bw * 1.25, cx - bw, cx + bw, h.bulge, spec.body);
      g.quad([cx - bw * 1.25, h.yNear, zN], [cx - bw * 1.25, h.yNear + h.bulge, zN], [cx - bw, h.yFar + h.bulge, zF], [cx - bw, h.yFar, zF], spec.body);
      g.quad([cx + bw * 1.25, h.yNear + h.bulge, zN], [cx + bw * 1.25, h.yNear, zN], [cx + bw, h.yFar, zF], [cx + bw, h.yFar + h.bulge, zF], spec.body);
    }
    if (spec.stripe) for (const sgn of [-1, 1]) hoodTop(cx + sgn * 0.17 - 0.085, cx + sgn * 0.17 + 0.085, cx + sgn * 0.15 - 0.075, cx + sgn * 0.15 + 0.075, 0.004, spec.stripe);
    g.box(W - 0.08, 0.035, 0.09, mx, DASH_Y - 0.015, -1.275, spec.frame);

    // Tableau de bord
    g.box(W - 0.02, 0.05, 0.6, mx, DASH_Y - 0.025, -0.985, spec.dashTop);
    g.box(W - 0.04, 0.5, 0.56, mx, DASH_Y - 0.3, -0.98, spec.dash);
    // Nacelle des compteurs
    rot(new THREE.BoxGeometry(0.39, 0.03, 0.14), -0.25, 0, 0, -0.212, -0.7, spec.dashTop);
    for (const s of [-1, 1]) rot(new THREE.BoxGeometry(0.022, 0.15, 0.13), -0.25, 0, s * 0.19, -0.28, -0.675, spec.dashTop);
    rot(new THREE.BoxGeometry(0.37, 0.18, 0.02), DIAL_RX, 0, 0, -0.3152, -0.6325, spec.frame);
    g.box(0.37, 0.12, 0.08, 0, -0.33, -0.735, spec.dashTop);
    // cerclage des cadrans (le « contour »)
    for (const s of [-1, 1]) {
      const ring = new THREE.TorusGeometry(DIAL_R + 0.003, 0.0042, 6, 30);
      ring.translate(s * DIAL_DX, 0, 0.002);
      rot(ring, DIAL_RX, 0, DIAL.x, DIAL.y, DIAL.z, "#b9b5c6");
    }
    // colonne de direction
    const col = new THREE.CylinderGeometry(0.034, 0.046, 0.3, 7);
    col.rotateX(Math.PI / 2);
    rot(col, WHEEL_TILT, 0, WHEEL.x, WHEEL.y - 0.0696, WHEEL.z - 0.144, spec.frame);
    // console centrale, autoradio, aérations, boîte à gants
    const kx = 0.44; // console centrale, à droite du volant
    g.box(0.36, 0.46, 0.5, kx, DASH_Y - 0.44, -0.6, spec.trim);
    g.box(0.3, 0.1, 0.04, kx, -0.5, -0.69, spec.frame);
    for (const x of [-0.36, kx + 0.34, kx + 0.66]) {
      g.box(0.2, 0.065, 0.02, x, -0.44, -0.695, spec.frame);
      for (let i = 0; i < 3; i++) g.box(0.18, 0.006, 0.024, x, -0.455 + i * 0.016, -0.693, spec.trim);
    }
    g.box(0.5, 0.012, 0.02, kx + 0.52, -0.56, -0.695, spec.frame);
    // Montants, traverse, toit, pare-soleil
    rot(new THREE.BoxGeometry(0.07, 0.94, 0.09), GLASS_RX, 0, L + 0.08, -0.03, -0.925, spec.frame);
    rot(new THREE.BoxGeometry(0.07, 0.94, 0.09), GLASS_RX, 0, R - 0.08, -0.03, -0.925, spec.frame);
    g.box(W, 0.09, 0.2, mx, 0.325, -0.57, spec.frame);
    g.box(W, 0.04, 1.7, mx, 0.39, 0.3, spec.dashTop);
    rot(new THREE.BoxGeometry(0.36, 0.02, 0.15), 0.35, 0, 0, 0.3, -0.5, spec.trim);
    rot(new THREE.BoxGeometry(0.36, 0.02, 0.15), 0.35, 0, kx + 0.4, 0.3, -0.5, spec.trim);
    // Portières et vitres latérales
    g.box(0.08, 0.62, 1.9, L - 0.02, -0.6, -0.3, spec.dash);
    g.box(0.1, 0.03, 1.9, L - 0.02, -0.285, -0.3, spec.dashTop);
    g.box(0.06, 0.66, 0.07, L, 0.04, 0.52, spec.frame);
    g.box(0.06, 0.05, 1.2, L, 0.345, -0.05, spec.frame);
    g.box(0.08, 0.62, 1.9, R + 0.02, -0.6, -0.3, spec.dash);
    g.box(0.1, 0.03, 1.9, R + 0.02, -0.285, -0.3, spec.dashTop);
    g.box(0.06, 0.66, 0.07, R, 0.04, 0.52, spec.frame);
    // Rétroviseur extérieur gauche (coque couleur carrosserie)
    g.box(0.27, 0.17, 0.09, L - 0.1, -0.2, -1.2, spec.body);
    g.box(0.1, 0.04, 0.06, L + 0.03, -0.26, -1.2, spec.frame);

    const interior = new THREE.Mesh(g.shade(cabinGlow).build(), this.interiorMat);
    this.interior.add(interior);

    // Cadrans (faces + aiguilles)
    const gauges = new THREE.Group();
    gauges.position.copy(DIAL);
    gauges.rotation.x = DIAL_RX;
    const needleShape = new THREE.Shape();
    needleShape.moveTo(-0.0042, -0.012);
    needleShape.lineTo(0.0042, -0.012);
    needleShape.lineTo(0.0014, 0.047);
    needleShape.lineTo(-0.0014, 0.047);
    needleShape.closePath();
    const needleGeo = new THREE.ShapeGeometry(needleShape);
    const capGeo = new THREE.CircleGeometry(0.0085, 12);
    const capMat = new THREE.MeshBasicMaterial({ color: "#2a2830" });
    const mk = (tex: THREE.Texture, x: number, needle: THREE.Group) => {
      const m = new THREE.MeshBasicMaterial({ map: tex });
      this.gaugeMats.push(m);
      const face = new THREE.Mesh(new THREE.CircleGeometry(DIAL_R, 36), m);
      face.position.x = x;
      needle.position.set(x, 0, 0.003);
      needle.add(new THREE.Mesh(needleGeo, this.needleMat));
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(x, 0, 0.005);
      gauges.add(face, needle, cap);
    };
    mk(this.speedTex, -DIAL_DX, this.speedNeedle);
    mk(this.rpmTex, DIAL_DX, this.rpmNeedle);
    this.interior.add(gauges);

    // Écran de l'autoradio
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.0625), this.radioMat);
    screen.position.set(kx - 0.02, -0.5, -0.668);
    this.interior.add(screen);

    // Volant et mains (une seule géométrie qui tourne)
    const wg = new Geo();
    wg.add(new THREE.TorusGeometry(WHEEL_R, 0.019, 7, 26), "#1d1b24");
    const hub = new THREE.CylinderGeometry(0.05, 0.056, 0.04, 10);
    hub.rotateX(Math.PI / 2);
    wg.add(hub, spec.trim);
    const spokeAngles = spec.spokes === 3 ? [Math.PI, 0, -Math.PI / 2] : [Math.PI, 0];
    for (const a of spokeAngles) {
      const sp = new THREE.BoxGeometry(0.15, spec.spokes === 3 ? 0.032 : 0.044, 0.016);
      sp.rotateZ(a);
      sp.translate(Math.cos(a) * 0.118, Math.sin(a) * 0.118, 0);
      wg.add(sp, "#24222c");
    }
    for (const a of [Math.PI * 0.935, Math.PI * 0.065]) {
      const hx = Math.cos(a) * WHEEL_R, hy = Math.sin(a) * WHEEL_R;
      const hand = new THREE.BoxGeometry(0.072, 0.095, 0.07);
      hand.rotateZ(a - Math.PI / 2);
      hand.translate(hx, hy, 0.012);
      wg.add(hand, spec.glove);
      const thumb = new THREE.BoxGeometry(0.03, 0.06, 0.035);
      thumb.rotateZ(a - Math.PI / 2 + (hx < 0 ? -0.9 : 0.9));
      thumb.translate(hx * 0.8, hy + 0.035, 0.03);
      wg.add(thumb, spec.glove);
      this.handLocal.push(new THREE.Vector3(hx, hy - 0.03, 0.03));
    }
    const wheelTilt = new THREE.Group();
    wheelTilt.position.copy(WHEEL);
    wheelTilt.rotation.x = WHEEL_TILT;
    const ct = Math.cos(WHEEL_TILT), st = Math.sin(WHEEL_TILT);
    wg.shade((x, y, z) => cabinGlow(WHEEL.x + x, WHEEL.y + y * ct - z * st, WHEEL.z + y * st + z * ct));
    this.wheelSpin.add(new THREE.Mesh(wg.build(), this.interiorMat));
    wheelTilt.add(this.wheelSpin);
    this.interior.add(wheelTilt);
    const armGeo = new Geo().box(0.062, 0.055, 1, 0, 0, 0, spec.sleeve).shade(() => 0.45).build();
    for (let i = 0; i < 2; i++) {
      const arm = new THREE.Mesh(armGeo, this.interiorMat);
      this.interior.add(arm);
      this.arms.push(arm);
    }

    // Rétroviseur central (placé par layout) et miroir du rétro gauche
    for (const c of [...this.centreMirror.children]) this.centreMirror.remove(c);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(MIRROR_W + 0.03, MIRROR_H + 0.025, 0.03), new THREE.MeshLambertMaterial({ color: spec.frame }));
    const mir = new THREE.Mesh(this.mirrorPlaneGeo, this.mirrorMat);
    mir.position.z = 0.017;
    const pilot = new THREE.Mesh(this.pilotPlaneGeo, this.pilotMat);
    pilot.position.z = 0.0185;
    pilot.renderOrder = 5;
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 0.02), frame.material);
    stem.position.set(0, (MIRROR_H + 0.025) / 2 + 0.045, -0.01);
    this.centreMirror.add(frame, mir, pilot, stem);
    this.interior.add(this.centreMirror);
    this.sideMirror = new THREE.Mesh(mirrorPlane(0.22, 0.13, 0.62, 1.0, 0.0, 0.62), this.mirrorMat);
    this.sideMirror.position.set(L - 0.1, -0.2, -1.153);
    this.aim(this.sideMirror, -0.1, 0, 0);
    this.interior.add(this.sideMirror);

    // Pare-brise
    this.glass.position.set(mx, DASH_Y, -1.25);
    this.glassW = W;

    this.rig.traverse((o) => o.layers.set(LAYER_COCKPIT));
    this.camera.layers.set(0);
    this.camera.layers.enable(LAYER_COCKPIT);

    // Modèle extérieur (vue de derrière, écran de choix)
    for (const c of [...this.exterior.children]) {
      this.exterior.remove(c);
      (c as THREE.Mesh).geometry.dispose();
    }
    const model = spec.model();
    const ext = new THREE.InstancedMesh(model.geo, this.extMat, 1);
    ext.setMatrixAt(0, new THREE.Matrix4());
    ext.setColorAt(0, new THREE.Color(spec.body));
    ext.frustumCulled = false;
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(model.W + 0.9, model.L + 1.1), this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    shadow.renderOrder = 1;
    this.exterior.add(shadow, ext);
    this.exterior.traverse((o) => o.layers.set(LAYER_EXTERIOR));
    this.layout(this.aspect);
  }

  private mirrorPlaneGeo = mirrorPlane(MIRROR_W, MIRROR_H, 0.02, 0.98, 0.0, 1.0);
  private pilotPlaneGeo = mirrorPlane(MIRROR_W, MIRROR_H, 0, 1);

  /** Branche la texture du pilote (avatar.ts) sur le rétroviseur central. */
  setPilot(tex: THREE.Texture) {
    this.pilotMat.map = tex;
    this.pilotMat.needsUpdate = true;
  }

  /** Place le rétroviseur central selon le format de l'écran (en portrait, il se recentre). */
  layout(aspect: number) {
    this.aspect = aspect;
    const m = this.centreMirror;
    if (aspect < 0.9) {
      m.position.set(0, 0.249, -0.62);
      m.scale.setScalar(0.92);
    } else {
      m.position.set(0.36, 0.186, -0.67);
      m.scale.setScalar(1);
    }
    this.aim(m, m.position.x * 0.45, 0, 0);
    this.hud.scale.setScalar(aspect < 0.9 ? 1 : 1.3);
  }

  /** Oriente un objet (dont la face regarde +z) vers un point donné dans le repère du rig. */
  private aim(o: THREE.Object3D, x: number, y: number, z: number) {
    const dx = x - o.position.x, dy = y - o.position.y, dz = z - o.position.z;
    o.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0, "YXZ");
  }

  setExterior(on: boolean) {
    this.camera.layers.set(0);
    this.camera.layers.enable(on ? LAYER_EXTERIOR : LAYER_COCKPIT);
    this.camera.rotation.set(on ? -0.17 : PITCH, 0, 0);
  }

  drawRadio(l1: string, l2: string) {
    const key = l1 + "|" + l2;
    if (key === this.radioKey) return;
    this.radioKey = key;
    const x = this.radioCanvas.getContext("2d")!;
    x.fillStyle = "#1a0e08";
    x.fillRect(0, 0, 256, 80);
    x.fillStyle = "#ffae3a";
    x.textAlign = "center";
    x.font = "bold 34px ui-monospace, Menlo, Consolas, monospace";
    x.fillText(l1, 128, 36);
    x.font = "bold 20px ui-monospace, Menlo, Consolas, monospace";
    x.fillText(l2, 128, 66);
    this.radioTex.needsUpdate = true;
  }

  /** Redessine l'affichage tête haute (seulement si quelque chose a changé). */
  drawHud(s: HudState, show: boolean) {
    this.hud.visible = show;
    if (!show) return;
    const labelOn = s.label !== "" && s.labelAge < 1.25;
    const key = `${s.score | 0}|${s.mult}|${s.kmh | 0}|${labelOn ? s.label + s.pts : ""}`;
    if (key === this.hudKey) return;
    this.hudKey = key;
    const x = this.hudCanvas.getContext("2d")!;
    x.fillStyle = "#000";
    x.fillRect(0, 0, 512, 160);
    // multiplicateur
    const hot = s.mult >= MAX_MULT ? "#ff9ad5" : s.mult >= 5 ? "#ffd166" : HUD_COLOR;
    x.fillStyle = hot;
    x.globalAlpha = s.mult > 1 ? 1 : 0.45;
    x.textAlign = "left";
    x.font = "italic 900 84px system-ui, -apple-system, 'Segoe UI', sans-serif";
    x.fillText(`×${s.mult}`, 10, 84);
    x.globalAlpha = 1;
    // score et vitesse
    x.fillStyle = HUD_COLOR;
    x.textAlign = "right";
    x.font = "700 50px ui-monospace, Menlo, Consolas, monospace";
    x.fillText(String(s.score | 0).padStart(6, "0"), 502, 58);
    x.globalAlpha = 0.7;
    x.font = "700 24px ui-monospace, Menlo, Consolas, monospace";
    x.fillText(`${s.kmh | 0} km/h`, 502, 92);
    x.globalAlpha = 1;
    if (labelOn) {
      x.fillStyle = s.tier === 2 ? "#ff9ad5" : s.tier === 1 ? "#ffd166" : HUD_COLOR;
      x.textAlign = "center";
      x.font = "italic 900 34px system-ui, -apple-system, 'Segoe UI', sans-serif";
      x.fillText(`${s.label}  +${s.pts.toLocaleString("fr-FR")}`, 256, 146);
    }
    this.hudTex.needsUpdate = true;
  }

  crack(u: number) {
    const c = this.crackCanvas, x = c.getContext("2d")!;
    x.clearRect(0, 0, c.width, c.height);
    const cx = 392 + u * 300, cy = 300;
    x.strokeStyle = "rgba(235,245,255,0.9)";
    x.lineCap = "round";
    const ray = (a: number, len: number, w: number) => {
      let px = cx, py = cy;
      x.lineWidth = w;
      x.beginPath();
      x.moveTo(px, py);
      for (let i = 0; i < 8; i++) {
        a += (Math.random() - 0.5) * 0.5;
        px += Math.cos(a) * (len / 8);
        py += Math.sin(a) * (len / 8);
        x.lineTo(px, py);
      }
      x.stroke();
    };
    for (let i = 0; i < 16; i++) ray((i / 16) * Math.PI * 2 + Math.random() * 0.3, 160 + Math.random() * 500, 2 + Math.random() * 2);
    for (let r = 40; r < 220; r += 50 + Math.random() * 30) {
      x.lineWidth = 1.5;
      x.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.35) {
        const rr = r * (0.8 + Math.random() * 0.4);
        const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.8;
        if (a === 0) x.moveTo(px, py);
        else x.lineTo(px, py);
      }
      x.stroke();
    }
    x.fillStyle = "rgba(255,255,255,0.5)";
    x.beginPath();
    x.arc(cx, cy, 16, 0, Math.PI * 2);
    x.fill();
    this.crackTex.needsUpdate = true;
    this.crackMesh.visible = true;
  }

  clearCrack() {
    this.crackMesh.visible = false;
  }

  clearDrops() {
    for (const d of this.dropData) d.alive = false;
  }

  update(dt: number, o: { steer: number; kmh: number; rpm: number; rain: number; night: number; speed: number; chain: number; cabin: number }) {
    const spin = -o.steer * 1.05;
    this.wheelSpin.rotation.z = spin;
    this.speedNeedle.rotation.z = Math.PI * 0.75 - (Math.min(o.kmh, 308) / 300) * Math.PI * 1.5;
    this.rpmNeedle.rotation.z = Math.PI * 0.75 - (o.rpm / 8) * Math.PI * 1.5;
    // Bras : du coude (fixe) à la main (qui tourne avec le volant), sans passer par les matrices
    const cs = Math.cos(spin), sn = Math.sin(spin), ct = Math.cos(WHEEL_TILT), st = Math.sin(WHEEL_TILT);
    for (let i = 0; i < 2; i++) {
      const h = this.handLocal[i];
      const x1 = h.x * cs - h.y * sn, y1 = h.x * sn + h.y * cs, z1 = h.z;
      _v.set(WHEEL.x + x1, WHEEL.y + y1 * ct - z1 * st, WHEEL.z + y1 * st + z1 * ct);
      const e = this.elbows[i];
      const arm = this.arms[i];
      _w.subVectors(_v, e);
      const len = _w.length();
      arm.position.addVectors(_v, e).multiplyScalar(0.5);
      arm.quaternion.setFromUnitVectors(_z, _w.divideScalar(len));
      arm.scale.z = len;
    }
    // Éclairage : cadrans rétroéclairés la nuit, un peu de lumière de ville dans l'habitacle
    const lit = 0.62 + o.night * 0.5;
    for (const m of this.gaugeMats) m.color.setScalar(lit);
    this.radioMat.color.setScalar(0.8 + o.night * 0.3);
    this.interiorMat.glowUniform.value = o.night * (0.5 + o.cabin * 1.3);
    this.extMat.glowUniform.value = 0.75 + o.night * 1.6;
    this.hudBar.scale.set(Math.max(0.0001, (o.chain / CHAIN_TIME) * 0.115), 0.006, 1);
    this.hudBar.visible = o.chain > 0;

    // Gouttes sur le pare-brise
    if (o.rain > 0.02 && Math.random() < o.rain * (6 + o.speed * 0.25) * dt) {
      for (const d of this.dropData) {
        if (d.alive) continue;
        d.alive = true;
        d.x = (Math.random() - 0.5) * (this.glassW - 0.2);
        d.y = 0.05 + Math.random() * 0.8;
        d.s = 0.006 + Math.random() * 0.012;
        break;
      }
    }
    // Essuie-glaces : allers-retours tant qu'il pleut
    const prev = this.wipeAngle;
    if (o.rain > 0.08 || this.wipeT > 0) {
      const period = 1.25 - o.rain * 0.35;
      const before = this.wipeT;
      this.wipeT += dt / period;
      if (this.wipeT >= 1) this.wipeT = o.rain > 0.08 ? this.wipeT % 1 : 0;
      if ((before < 0.5 && this.wipeT >= 0.5) || this.wipeT < before) this.onWipe?.();
      this.wipeAngle = Math.sin(Math.min(1, this.wipeT) * Math.PI) * 1.95;
    } else this.wipeAngle = 0;
    for (const w of this.wipers) w.rotation.z = this.wipeAngle;
    const lo = Math.min(prev, this.wipeAngle) - 0.04, hi = Math.max(prev, this.wipeAngle) + 0.04;
    const sweeping = hi - lo > 0.09;
    const arr = this.drops.instanceMatrix.array;
    let any = false;
    for (let i = 0; i < this.dropData.length; i++) {
      const d = this.dropData[i];
      const o16 = i * 16;
      if (d.alive) {
        any = true;
        d.y += o.speed * 0.0016 * dt * (0.5 + d.s * 40);
        if (d.y > 0.88) d.alive = false;
        if (sweeping) {
          for (const p of this.wipePivots) {
            const dx = d.x - p.x, dy = d.y - p.y;
            const r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
            if (r < 0.7 && a >= lo && a <= hi) d.alive = false;
          }
        }
      }
      if (d.alive) {
        arr[o16] = d.s;
        arr[o16 + 5] = d.s * 1.25;
        arr[o16 + 10] = 1;
        arr[o16 + 15] = 1;
        arr[o16 + 12] = d.x;
        arr[o16 + 13] = d.y;
      } else if (arr[o16] !== 0) {
        arr[o16] = arr[o16 + 5] = 0;
        any = true;
      }
    }
    if (any) this.drops.instanceMatrix.needsUpdate = true;
    this.drops.visible = any;
  }

  /** Rendu de la vue arrière dans la texture des rétroviseurs. */
  renderMirror(renderer: THREE.WebGLRenderer, scene: THREE.Scene, playerX: number) {
    this.mirrorCam.position.set(playerX, 1.25, 2.2);
    this.mirrorCam.rotation.set(0, Math.PI, 0);
    this.mirrorCam.rotateX(-0.03);
    renderer.setRenderTarget(this.mirrorRT);
    renderer.render(scene, this.mirrorCam);
    renderer.setRenderTarget(null);
  }
}
