// L'intérieur de la voiture : tableau de bord années 80, compteurs à aiguilles, autoradio (qui affiche le score),
// volant et mains, rétroviseurs, pare-brise avec gouttes et essuie-glaces, et la fissure du crash.
import * as THREE from "three";
import { LAYER_COCKPIT, LAYER_EXTERIOR } from "./world";
import { vehicleParts, bodyMat, lightMat } from "./traffic";

// Repère du cockpit : origine au centre de la voiture, au sol. Avant = -z. Le conducteur est à gauche.
export const EYE = new THREE.Vector3(-0.38, 1.16, 1.0);

const lam = (c: string) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });

function dial(max: number, step: number, label: string, red: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d")!;
  x.fillStyle = "#0e0d14";
  x.beginPath();
  x.arc(128, 128, 126, 0, Math.PI * 2);
  x.fill();
  x.strokeStyle = "#4a4656";
  x.lineWidth = 6;
  x.stroke();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  // zone rouge
  x.strokeStyle = "#d23a3a";
  x.lineWidth = 10;
  x.beginPath();
  x.arc(128, 128, 104, a0 + (a1 - a0) * (red / max), a1);
  x.stroke();
  x.fillStyle = "#f1ece0";
  x.strokeStyle = "#f1ece0";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = "bold 22px system-ui, sans-serif";
  for (let v = 0; v <= max + 1e-6; v += step / 2) {
    const a = a0 + (a1 - a0) * (v / max);
    const major = Math.abs(v / step - Math.round(v / step)) < 1e-6;
    x.lineWidth = major ? 4 : 2;
    x.beginPath();
    x.moveTo(128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110);
    x.lineTo(128 + Math.cos(a) * (major ? 92 : 100), 128 + Math.sin(a) * (major ? 92 : 100));
    x.stroke();
    if (major) x.fillText(String(Math.round(v)), 128 + Math.cos(a) * 72, 128 + Math.sin(a) * 72);
  }
  x.font = "bold 16px system-ui, sans-serif";
  x.fillStyle = "#ff9c3a";
  x.fillText(label, 128, 176);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Plan avec UV choisies (pour afficher un morceau du rendu des rétroviseurs, en miroir). */
function mirrorPlane(w: number, h: number, u0: number, u1: number, v0 = 0, v1 = 1) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // ordre PlaneGeometry : (0,1) (1,1) (0,0) (1,0) → on inverse en x pour l'effet miroir
  uv.setXY(0, u1, v1);
  uv.setXY(1, u0, v1);
  uv.setXY(2, u1, v0);
  uv.setXY(3, u0, v0);
  return g;
}

export class Cockpit {
  group = new THREE.Group(); // suit la voiture (position, lacet, roulis)
  exterior = new THREE.Group();
  camera: THREE.PerspectiveCamera;
  mirrorCam = new THREE.PerspectiveCamera(26, 3.6, 0.5, 700);
  mirrorRT = new THREE.WebGLRenderTarget(384, 108);
  private wheelSpin = new THREE.Group();
  private hands: THREE.Mesh[] = [];
  private arms: THREE.Mesh[] = [];
  private elbows = [new THREE.Vector3(-0.7, 0.62, 1.05), new THREE.Vector3(-0.06, 0.62, 1.05)];
  private speedNeedle = new THREE.Group();
  private rpmNeedle = new THREE.Group();
  private gaugeMat: THREE.MeshBasicMaterial[] = [];
  private radioCanvas = document.createElement("canvas");
  private radioCtx: CanvasRenderingContext2D;
  private radioTex: THREE.CanvasTexture;
  private radioMat: THREE.MeshBasicMaterial;
  private glass = new THREE.Group();
  private drops: THREE.InstancedMesh;
  private dropData: { x: number; y: number; s: number; alive: boolean }[] = [];
  private wipers: THREE.Group[] = [];
  private wipeAngle = 0;
  private wipeT = 0;
  private wipePivots = [new THREE.Vector2(-0.72, 0.03), new THREE.Vector2(0.06, 0.03)];
  private crackCanvas = document.createElement("canvas");
  private crackTex: THREE.CanvasTexture;
  private crackMat: THREE.MeshBasicMaterial;
  private dummy = new THREE.Object3D();
  private v = new THREE.Vector3();
  private interiorMats: THREE.MeshLambertMaterial[] = [];
  onWipe: (() => void) | null = null;

  constructor(scene: THREE.Scene) {
    const g = this.group;
    scene.add(g);
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.04, 2000);
    this.camera.position.copy(EYE);
    this.camera.rotation.x = -0.1;
    g.add(this.camera);

    const dash = lam("#575070");
    const dashTop = lam("#3a3546");
    const trim = lam("#5a5466");
    const frame = lam("#2a2632");
    const hood = lam("#c23a40");
    const skin = lam("#c98d68");
    this.interiorMats.push(dash, dashTop, trim, frame, skin);

    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      g.add(m);
      return m;
    };
    const B = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

    // Capot rouge, vu à travers le pare-brise
    add(B(1.72, 0.12, 2.1), hood, 0, 0.86, -1.25, -0.035);
    add(B(1.6, 0.04, 0.06), lam("#8e2a30"), 0, 0.93, -0.26);
    // Tableau de bord
    add(B(1.86, 0.46, 0.56), dash, 0, 0.74, 0.04);
    add(B(1.86, 0.05, 0.62), dashTop, 0, 0.985, 0.02);
    // Casquette des compteurs
    add(B(0.52, 0.06, 0.16), dashTop, EYE.x, 1.0, 0.3);
    add(B(0.5, 0.22, 0.03), frame, EYE.x, 0.9, 0.355);
    // Console centrale
    add(B(0.34, 0.5, 0.5), trim, 0.06, 0.45, 0.5);
    // Grilles d'aération
    for (const x of [-0.78, 0.2, 0.7]) add(B(0.2, 0.06, 0.02), frame, x, 0.9, 0.325);
    // Montants, toit, portière
    for (const s of [-1, 1]) {
      add(B(0.06, 0.7, 0.08), frame, s * 0.84, 1.2, 0.09, 0.87, 0, -s * 0.06);
    }
    add(B(1.9, 0.1, 0.22), frame, 0, 1.46, 0.42);
    add(B(1.9, 0.04, 1.4), lam("#38333f"), 0, 1.53, 1.1);
    add(B(0.08, 0.6, 1.9), dash, -0.92, 0.72, 0.85);
    add(B(0.06, 0.05, 1.5), frame, -0.92, 1.03, 0.95);
    add(B(0.06, 0.5, 0.06), frame, -0.92, 1.25, 1.62);
    add(B(0.08, 0.6, 1.9), dash, 0.92, 0.72, 0.85);
    add(B(0.06, 0.48, 0.08), frame, 0.9, 1.26, 1.6);

    // Rétroviseurs : un rendu bas de gamme de la scène vers l'arrière
    const rt = this.mirrorRT.texture;
    const mMat = new THREE.MeshBasicMaterial({ map: rt });
    const centre = new THREE.Mesh(mirrorPlane(0.3, 0.085, 0.08, 0.92, 0.1, 0.9), mMat);
    const cFrame = new THREE.Mesh(B(0.33, 0.11, 0.03), frame);
    const cMir = new THREE.Group();
    cMir.add(cFrame, centre);
    centre.position.z = 0.017;
    cMir.position.set(0.02, 1.36, 0.36);
    g.add(cMir);
    cMir.lookAt(this.v.copy(EYE).add(new THREE.Vector3(0.2, 0, 0)));
    add(B(0.02, 0.1, 0.02), frame, 0.02, 1.43, 0.37);
    const side = new THREE.Mesh(mirrorPlane(0.2, 0.12, 0.62, 1.0, 0.0, 0.62), mMat);
    const sFrame = new THREE.Mesh(B(0.24, 0.16, 0.06), lam("#c23a40"));
    const sMir = new THREE.Group();
    sMir.add(sFrame, side);
    side.position.z = 0.032;
    sMir.position.set(-1.12, 1.0, 0.02);
    g.add(sMir);
    sMir.lookAt(this.v.copy(EYE).add(new THREE.Vector3(-0.1, 0, 0)));

    // Compteurs
    const mkGauge = (tex: THREE.Texture, x: number, needle: THREE.Group) => {
      const m = new THREE.MeshBasicMaterial({ map: tex });
      this.gaugeMat.push(m);
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.085, 28), m);
      const holder = new THREE.Group();
      holder.position.set(x, 0.9, 0.41);
      holder.rotation.x = -0.25;
      holder.add(face);
      const n = new THREE.Mesh(B(0.006, 0.07, 0.004), new THREE.MeshBasicMaterial({ color: "#ff5a2a" }));
      n.position.y = 0.03;
      needle.add(n);
      needle.position.z = 0.004;
      holder.add(needle);
      const cap = new THREE.Mesh(new THREE.CircleGeometry(0.012, 10), new THREE.MeshBasicMaterial({ color: "#333" }));
      cap.position.z = 0.006;
      holder.add(cap);
      g.add(holder);
    };
    mkGauge(dial(280, 40, "km/h", 240), EYE.x - 0.105, this.speedNeedle);
    mkGauge(dial(8, 1, "x1000 tr/min", 6.5), EYE.x + 0.105, this.rpmNeedle);

    // Autoradio : son écran affiche le score
    this.radioCanvas.width = 320;
    this.radioCanvas.height = 96;
    this.radioCtx = this.radioCanvas.getContext("2d")!;
    this.radioTex = new THREE.CanvasTexture(this.radioCanvas);
    this.radioTex.colorSpace = THREE.SRGBColorSpace;
    this.radioMat = new THREE.MeshBasicMaterial({ map: this.radioTex });
    const radio = new THREE.Group();
    radio.add(new THREE.Mesh(B(0.3, 0.09, 0.04), frame));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.06), this.radioMat);
    screen.position.set(-0.02, 0, 0.021);
    radio.add(screen);
    for (const kx of [0.11, 0.12]) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 8), trim);
      knob.rotation.x = Math.PI / 2;
      knob.position.set(kx === 0.11 ? 0.115 : -0.13, 0, 0.025);
      radio.add(knob);
    }
    radio.position.set(0.06, 0.74, 0.34);
    radio.rotation.x = -0.12;
    g.add(radio);
    this.drawRadio("APPUIE", "POUR DÉMARRER");

    // Volant (incliné) et mains
    const wheelTilt = new THREE.Group();
    wheelTilt.position.set(EYE.x, 0.84, 0.5);
    wheelTilt.rotation.x = -0.42;
    g.add(wheelTilt);
    wheelTilt.add(this.wheelSpin);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.024, 6, 18), frame);
    this.wheelSpin.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.05, 8), trim);
    hub.rotation.x = Math.PI / 2;
    this.wheelSpin.add(hub);
    for (const a of [Math.PI / 2 + 2.2, Math.PI / 2 - 2.2, -Math.PI / 2]) {
      const sp = new THREE.Mesh(B(0.18, 0.03, 0.02), frame);
      sp.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0);
      sp.rotation.z = a;
      this.wheelSpin.add(sp);
    }
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.3, 6), frame);
    column.rotation.x = Math.PI / 2;
    column.position.z = -0.16;
    wheelTilt.add(column);
    for (const a of [Math.PI * 0.86, Math.PI * 0.14]) {
      const h = new THREE.Mesh(B(0.07, 0.085, 0.06), skin);
      h.position.set(Math.cos(a) * 0.185, Math.sin(a) * 0.185, 0.015);
      h.rotation.z = a - Math.PI / 2;
      this.wheelSpin.add(h);
      this.hands.push(h);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.05, 1), skin);
      g.add(arm);
      this.arms.push(arm);
    }

    // Pare-brise : un plan invisible incliné, sur lequel vivent les gouttes et les essuie-glaces
    this.glass.position.set(0, 0.99, -0.17);
    this.glass.rotation.x = 0.87;
    g.add(this.glass);
    const dropMat = new THREE.MeshBasicMaterial({ color: "#9ec4ff", transparent: true, opacity: 0.55, depthWrite: false });
    this.drops = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 7), dropMat, 140);
    for (let i = 0; i < 140; i++) {
      this.dropData.push({ x: 0, y: 0, s: 0, alive: false });
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.drops.setMatrixAt(i, this.dummy.matrix);
    }
    this.drops.position.z = 0.004;
    this.drops.frustumCulled = false;
    this.glass.add(this.drops);
    for (const p of this.wipePivots) {
      const w = new THREE.Group();
      w.position.set(p.x, p.y, 0.01);
      const arm = new THREE.Mesh(B(0.62, 0.012, 0.012), frame);
      arm.position.x = 0.31;
      const blade = new THREE.Mesh(B(0.58, 0.02, 0.02), frame);
      blade.position.set(0.33, 0.012, 0.004);
      w.add(arm, blade);
      this.glass.add(w);
      this.wipers.push(w);
    }
    // Fissure (dessinée au moment du crash)
    this.crackCanvas.width = 1024;
    this.crackCanvas.height = 512;
    this.crackTex = new THREE.CanvasTexture(this.crackCanvas);
    this.crackTex.colorSpace = THREE.SRGBColorSpace;
    this.crackMat = new THREE.MeshBasicMaterial({ map: this.crackTex, transparent: true, depthWrite: false, opacity: 0.95 });
    const crack = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.66), this.crackMat);
    crack.position.set(0, 0.33, 0.006);
    crack.visible = false;
    crack.name = "crack";
    this.glass.add(crack);

    g.traverse((o) => o.layers.set(LAYER_COCKPIT));
    this.camera.layers.enable(0);
    this.camera.layers.enable(LAYER_COCKPIT);

    // Voiture vue de l'extérieur (vue bonus)
    const ext = vehicleParts("car", "#c23a40");
    const eb = new THREE.Mesh(ext.body, bodyMat);
    const el = new THREE.Mesh(ext.lights, lightMat);
    this.exterior.add(eb, el);
    this.exterior.traverse((o) => o.layers.set(LAYER_EXTERIOR));
    scene.add(this.exterior);

    this.mirrorCam.layers.set(0);
    scene.add(this.mirrorCam);
  }

  setExterior(on: boolean) {
    this.camera.layers.set(0);
    this.camera.layers.enable(on ? LAYER_EXTERIOR : LAYER_COCKPIT);
    if (on) {
      this.camera.position.set(0, 3.1, 8.2);
      this.camera.rotation.set(-0.16, 0, 0);
    } else {
      this.camera.position.copy(EYE);
      this.camera.rotation.set(-0.1, 0, 0);
    }
  }

  drawRadio(l1: string, l2: string, flash = 0) {
    const x = this.radioCtx;
    x.fillStyle = flash > 0 ? `rgb(${40 + flash * 60},${18 + flash * 20},10)` : "#160c08";
    x.fillRect(0, 0, 320, 96);
    x.fillStyle = "#ffae3a";
    x.shadowColor = "#ff7a1a";
    x.shadowBlur = 10;
    x.textAlign = "center";
    x.font = "bold 40px ui-monospace, Menlo, monospace";
    x.fillText(l1, 160, 44);
    x.font = "bold 24px ui-monospace, Menlo, monospace";
    x.fillText(l2, 160, 80);
    x.shadowBlur = 0;
    this.radioTex.needsUpdate = true;
  }

  crack(u: number) {
    const c = this.crackCanvas, x = c.getContext("2d")!;
    x.clearRect(0, 0, c.width, c.height);
    const cx = 512 + u * 380, cy = 300;
    x.strokeStyle = "rgba(235,245,255,0.9)";
    x.lineCap = "round";
    const ray = (a: number, len: number, w: number) => {
      let px = cx, py = cy;
      x.lineWidth = w;
      x.beginPath();
      x.moveTo(px, py);
      const steps = 8;
      for (let i = 0; i < steps; i++) {
        a += (Math.random() - 0.5) * 0.5;
        px += Math.cos(a) * (len / steps);
        py += Math.sin(a) * (len / steps);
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
        if (a === 0) x.moveTo(px, py); else x.lineTo(px, py);
      }
      x.stroke();
    }
    x.fillStyle = "rgba(255,255,255,0.5)";
    x.beginPath();
    x.arc(cx, cy, 16, 0, Math.PI * 2);
    x.fill();
    this.crackTex.needsUpdate = true;
    this.glass.getObjectByName("crack")!.visible = true;
  }

  clearCrack() {
    this.glass.getObjectByName("crack")!.visible = false;
  }

  clearDrops() {
    for (const d of this.dropData) d.alive = false;
  }

  /** steer : -1..1, angle du volant. */
  update(dt: number, o: { steer: number; kmh: number; rpm: number; rain: number; night: number; speed: number }) {
    this.wheelSpin.rotation.z = -o.steer * 1.7;
    this.speedNeedle.rotation.z = Math.PI * 0.75 * 0 + (-(o.kmh / 280) * Math.PI * 1.5 + Math.PI * 0.75);
    this.rpmNeedle.rotation.z = -(o.rpm / 8) * Math.PI * 1.5 + Math.PI * 0.75;
    // Bras : de l'épaule (fixe) jusqu'à la main (qui tourne avec le volant)
    this.group.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++) {
      const hand = this.hands[i].getWorldPosition(this.v);
      const elbow = this.elbows[i].clone().applyMatrix4(this.group.matrixWorld);
      const arm = this.arms[i];
      const len = elbow.distanceTo(hand);
      const mid = elbow.clone().add(hand).multiplyScalar(0.5);
      arm.position.copy(this.group.worldToLocal(mid));
      arm.scale.set(1, 1, len);
      arm.lookAt(hand);
    }
    // Éclairage du tableau la nuit (et un peu de lumière de la ville dans l'habitacle)
    for (const m of this.interiorMats) m.emissive.setRGB(0.009, 0.007, 0.015).multiplyScalar(o.night);
    for (const m of this.gaugeMat) m.color.setScalar(0.65 + o.night * 0.45);
    this.radioMat.color.setScalar(0.8 + o.night * 0.3);

    // Gouttes
    const rate = o.rain * (6 + o.speed * 0.25);
    if (o.rain > 0.02 && Math.random() < rate * dt) {
      const d = this.dropData.find((x) => !x.alive);
      if (d) {
        d.alive = true;
        d.x = (Math.random() - 0.5) * 1.6;
        d.y = 0.04 + Math.random() * 0.58;
        d.s = 0.006 + Math.random() * 0.012;
      }
    }
    // Essuie-glaces : allers-retours tant qu'il pleut (ou qu'il reste des gouttes)
    const prev = this.wipeAngle;
    const anyDrop = this.dropData.some((d) => d.alive);
    if (o.rain > 0.08 || this.wipeT > 0 || (anyDrop && o.rain > 0.01)) {
      const period = 1.25 - o.rain * 0.35;
      const before = this.wipeT;
      this.wipeT += dt / period;
      if (this.wipeT >= 1) {
        this.wipeT = o.rain > 0.08 ? this.wipeT % 1 : 0;
      }
      if ((before < 0.5 && this.wipeT >= 0.5) || this.wipeT < before) this.onWipe?.();
      const t = this.wipeT;
      this.wipeAngle = Math.sin(Math.min(1, t) * Math.PI) * 1.95;
    } else this.wipeAngle = 0;
    for (const w of this.wipers) w.rotation.z = this.wipeAngle;
    const lo = Math.min(prev, this.wipeAngle) - 0.04, hi = Math.max(prev, this.wipeAngle) + 0.04;
    let i = 0;
    for (const d of this.dropData) {
      if (d.alive) {
        d.y += o.speed * 0.0016 * dt * (0.5 + d.s * 40);
        if (d.y > 0.64) d.alive = false;
        if (hi - lo > 0.05) {
          for (const p of this.wipePivots) {
            const dx = d.x - p.x, dy = d.y - p.y;
            const r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
            if (r < 0.66 && a >= lo && a <= hi) d.alive = false;
          }
        }
      }
      this.dummy.position.set(d.x, d.y, 0);
      this.dummy.scale.set(d.alive ? d.s : 0, d.alive ? d.s * 1.25 : 0, 1);
      this.dummy.updateMatrix();
      this.drops.setMatrixAt(i++, this.dummy.matrix);
    }
    this.drops.instanceMatrix.needsUpdate = true;
  }

  renderMirror(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    this.group.updateMatrixWorld(true);
    const p = new THREE.Vector3(0, 1.3, 1.6).applyMatrix4(this.group.matrixWorld);
    this.mirrorCam.position.copy(p);
    const t = new THREE.Vector3(0, 1.0, 40).applyMatrix4(this.group.matrixWorld);
    this.mirrorCam.lookAt(t);
    renderer.setRenderTarget(this.mirrorRT);
    renderer.render(scene, this.mirrorCam);
    renderer.setRenderTarget(null);
  }
}
