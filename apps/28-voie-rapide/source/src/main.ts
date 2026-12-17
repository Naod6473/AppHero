// Voie rapide : la boucle de jeu.
import * as THREE from "three";
import { Env, CYCLE_SECONDS } from "./env";
import { World, BARRIER_X, LANES, SCENERIES, type SceneryId } from "./world";
import { Traffic } from "./traffic";
import { Cockpit, OFF } from "./cockpit";
import { Fx, Quality } from "./fx";
import { Input } from "./input";
import { Audio } from "./audio";
import { Score, TIERS } from "./rules";
import { CARS } from "./cars";
import { Avatar } from "./avatar";
import { Selfie, type SelfieStatus } from "./selfie";

const KEY = "voierapide_";
const $ = (id: string) => document.getElementById(id)!;
const store = {
  get: (k: string) => { try { return localStorage.getItem(KEY + k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(KEY + k, v); } catch { /* stockage indisponible */ } },
};
const debug = location.search.includes("debug");

const canvas = $("c") as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", stencil: false });
renderer.outputColorSpace = THREE.SRGBColorSpace;

const touch = Input.touchDevice();
const quality = new Quality(!location.search.includes("fixe"));
{
  // on repart du réglage trouvé la dernière fois sur cet appareil
  const [qs, ql] = (store.get("q") || "").split("|").map(Number);
  if (quality.auto && qs >= 0.55 && qs <= 1 && ql >= 0 && ql <= 2) {
    quality.scale = qs;
    quality.level = ql;
  }
}
let car = CARS[Math.max(0, CARS.findIndex((c) => c.id === store.get("car")))] ?? CARS[0];
const env = new Env();
const world = new World();
const traffic = new Traffic(world.scene);
const cockpit = new Cockpit(world.scene, car);
const avatar = new Avatar();
avatar.setCar(car);
cockpit.setPilot(avatar.rt.texture);
const selfie = new Selfie();
selfie.debug = debug;
selfie.noWorker = debug && location.search.includes("noworker");
selfie.badWorker = debug && location.search.includes("badworker");
const fx = new Fx(quality.samples);
const input = new Input(canvas);
const audio = new Audio();
const score = new Score();
cockpit.onWipe = () => audio.wiperClick();

type State = "menu" | "play" | "crash" | "over";
let state: State = "menu";
const V0 = 130 / 3.6;
const VREF = 265 / 3.6;
let baseSpeed = 34; // vitesse « de croisière », qui monte avec le temps
let speed = 34; // vitesse réelle (avec l'élan des frôlements)
let dist = 0;
let playerX = LANES[2];
let vx = 0;
let steer = 0;
let prevSteer = 0;
let gameTime = 0;
const MENU_TIME = 0.87 * CYCLE_SECONDS; // l'écran titre reste en fin d'après-midi, on voit bien la voiture et le décor
let envTime = MENU_TIME;
let shake = 0;
let nearFx = 0;
let flash = 0;
let crashT = 0;
let scrapeSlow = 0;
let hudTimer = 0;
let label = "";
let labelPts = 0;
let labelTier = 0;
let labelAge = 9;
let exterior = false;
let paused = false;
let warm = 3;
let baseFov = 60;
// écran titre : réglage de la caméra pour que la voiture se place à côté du panneau, l'horizon en haut de l'image
let showYaw = 0;
let showPitch = 0;
let showR = 10;
const SHOW_H = 4.8; // au-dessus des camions
let best = Number(store.get("best") || 0);
let scenery = (SCENERIES.find((s) => s.id === store.get("scenery")) ?? SCENERIES[0]).id as SceneryId;
let wasInTunnel = false;
let dark = 0;
world.setScenery(scenery);

const baseAt = (t: number) => Math.min(car.vmax / 3.6, V0 + 0.2 * car.accel * t);
const trafficAt = (base: number) => 68 / 3.6 + 0.3 * (base - V0);
const difficultyAt = (base: number) => Math.max(0, Math.min(1.2, (base - V0) / (VREF - V0)));

function applyQuality() {
  const w = innerWidth, h = innerHeight;
  // plafond de pixels : inutile de calculer du 4K sur un téléphone
  const cap = Math.sqrt((touch ? 2.6e6 : 4.2e6) / (w * h));
  const dpr = Math.max(0.6, Math.min(devicePixelRatio || 1, 2, cap) * quality.scale);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  fx.setSamples(quality.samples);
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  fx.setSize(size.x, size.y);
  cockpit.mirrorEnabled = quality.mirror;
}

/** Sur un écran court, le panneau de l'écran titre se resserre par paliers pour que la voiture reste visible. */
const sheetMq = matchMedia("(max-width: 699px), (max-aspect-ratio: 1/1)");
const lowMq = matchMedia("(max-height: 480px)");
function fitMenu() {
  const m = $("menu");
  m.classList.remove("tight", "tighter");
  if (m.hidden) return;
  // posé en bas, il ne doit pas dépasser les 3/5 de l'écran ; rangé sur le côté, il doit tenir en hauteur
  const limit = sheetMq.matches && !lowMq.matches ? innerHeight * 0.62 : innerHeight - 16;
  if (m.offsetHeight > limit) m.classList.add("tight");
  if (m.offsetHeight > limit) m.classList.add("tighter");
}

function resize() {
  applyQuality();
  fitMenu();
  const aspect = innerWidth / innerHeight;
  const showroom = state === "menu";
  // champ horizontal large en paysage ; en portrait on borne le champ vertical
  const hfov = exterior ? 74 : 96;
  let vfov = (2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(hfov / 2)) / aspect) * 180) / Math.PI;
  vfov = aspect < 1 ? 78 : Math.max(58, Math.min(84, vfov));
  if (showroom) vfov = aspect < 1 ? 56 : 46;
  baseFov = vfov;
  cockpit.camera.aspect = aspect;
  cockpit.layout(aspect);
  if (showroom) {
    // La voiture se cale dans la zone que le panneau laisse libre : à droite s'il est sur le côté, au-dessus s'il est en bas.
    // fh et fc : hauteur de l'horizon et de la voiture à l'écran (0 = tout en haut).
    const r = $("menu").getBoundingClientRect();
    const side = r.width < innerWidth * 0.72;
    const nx = side ? (r.right + innerWidth) / innerWidth - 1 : 0;
    const fh = side ? 0.14 : 0.06;
    const fc = side ? 0.6 : Math.max(0.2, (r.top / innerHeight) * 0.6);
    const tv = Math.tan(THREE.MathUtils.degToRad(vfov / 2));
    showPitch = Math.atan((1 - 2 * fh) * tv);
    const below = showPitch - Math.atan((1 - 2 * fc) * tv); // angle sous l'horizon où l'on veut voir la voiture
    showR = Math.max(7, Math.min(24, (SHOW_H - 0.8) / Math.tan(Math.max(0.12, below))));
    showYaw = Math.atan(nx * tv * aspect);
  }
}
/** Vue en cours : de l'extérieur sur l'écran titre (on y choisit sa voiture), sinon celle que le joueur préfère. */
function applyView() {
  cockpit.setExterior(exterior || state === "menu");
  resize();
}
addEventListener("resize", resize);

// ---------- interface ----------
const menu = $("menu"), over = $("over");
const fr = (n: number) => Math.round(n).toLocaleString("fr-FR");
// Sur apphero.cloud, le site glisse la fiche de l'app dans la page : on montre alors le lien de retour vers elle.
if ((window as unknown as { AH_APP?: unknown }).AH_APP) $("ahLink").hidden = false;
function showBest() {
  $("bestMenu").textContent = best > 0 ? `Record : ${fr(best)}` : "";
}
showBest();
if (touch) {
  $("modes").hidden = false;
  $("hint").textContent = "Glisse le doigt à gauche ou à droite, ou incline le téléphone.";
  if (store.get("mode") === "tilt") setMode("tilt", false);
}
function setMode(m: "touch" | "tilt", ask: boolean) {
  input.mode = m;
  store.set("mode", m);
  document.querySelectorAll<HTMLButtonElement>("#modes button").forEach((b) => b.classList.toggle("on", b.dataset.mode === m));
  if (m === "tilt" && ask) input.requestTilt().then((ok) => { if (!ok) setMode("touch", false); });
}
document.querySelectorAll<HTMLButtonElement>("#modes button").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode as any, true)));

// ---------- écran titre : choix de la voiture et du décor de départ ----------
const STATS: [keyof (typeof CARS)[number]["stats"], string][] = [["vitesse", "Vitesse"], ["agilite", "Agilité"], ["gabarit", "Finesse"]];
function showCar() {
  $("carName").textContent = car.name;
  $("carBlurb").textContent = car.blurb;
  $("carBars").innerHTML = STATS.map(([k, l]) => `<div><span>${l}</span><i>${[1, 2, 3, 4, 5].map((n) => `<b${n <= car.stats[k] ? ' class="on"' : ""}></b>`).join("")}</i></div>`).join("");
}
function pickCar(stepBy: number) {
  car = CARS[(CARS.indexOf(car) + stepBy + CARS.length) % CARS.length];
  store.set("car", car.id);
  cockpit.setCar(car);
  avatar.setCar(car);
  showCar();
  applyView();
}
$("carPrev").addEventListener("click", () => pickCar(-1));
$("carNext").addEventListener("click", () => pickCar(1));
const sceneryBox = $("sceneries");
function pickScenery(id: SceneryId) {
  scenery = id;
  store.set("scenery", id);
  world.setScenery(id);
  showScenery();
}
function showScenery() {
  sceneryBox.querySelectorAll("button").forEach((b) => {
    const on = b.dataset.id === scenery;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
  });
}
for (const sc of SCENERIES) {
  const b = document.createElement("button");
  b.textContent = sc.name;
  b.dataset.id = sc.id;
  b.addEventListener("click", () => pickScenery(sc.id));
  sceneryBox.append(b);
}
showCar();
showScenery();
addEventListener("keydown", (e) => {
  if (state !== "menu" || e.repeat) return;
  if (e.code === "ArrowLeft") pickCar(-1);
  else if (e.code === "ArrowRight") pickCar(1);
  else if (e.code === "ArrowUp" || e.code === "ArrowDown") {
    const i = SCENERIES.findIndex((x) => x.id === scenery) + (e.code === "ArrowDown" ? 1 : -1);
    pickScenery(SCENERIES[(i + SCENERIES.length) % SCENERIES.length].id);
  }
});

// ---------- le pilote du rétroviseur, et la caméra qui l'anime si le joueur le veut ----------
const pilotCanvas = $("pilotPreview") as HTMLCanvasElement;
const btnCam = $("btnCam") as HTMLButtonElement;
const CAM_TEXT: Record<SelfieStatus, [string, string]> = {
  off: ["Mon visage anime le pilote", "Caméra : l'image reste sur ton appareil."],
  loading: ["Démarrage de la caméra…", "La première fois, compte quelques secondes."],
  on: ["Le pilote t'imite", "Appuie pour couper la caméra."],
  denied: ["Caméra refusée", "Autorise-la dans le navigateur, puis réessaie."],
  error: ["Caméra indisponible ici", "Le pilote continue tout seul."],
};
function showCam(st: SelfieStatus) {
  $("camTitle").textContent = CAM_TEXT[st][0];
  $("camNote").textContent = CAM_TEXT[st][1];
  btnCam.classList.toggle("on", st === "on");
  btnCam.classList.toggle("wait", st === "loading");
  btnCam.setAttribute("aria-pressed", String(st === "on"));
}
if (Selfie.available()) {
  btnCam.hidden = false;
  $("pilotNote").hidden = true;
  selfie.onStatus = showCam;
  btnCam.addEventListener("click", () => {
    if (selfie.status === "on") selfie.stop();
    else if (selfie.status !== "loading") selfie.start();
  });
}

/** Retour à l'écran titre, pour changer de voiture ou de décor. */
function toMenu() {
  state = "menu";
  over.hidden = true;
  menu.hidden = false;
  $("btnView").hidden = true;
  cockpit.clearCrack();
  cockpit.clearDrops();
  traffic.heavies = false;
  traffic.reset(2, 60);
  traffic.fill(0.2, V0 - trafficAt(V0));
  world.reset(scenery);
  baseSpeed = speed = 34;
  playerX = LANES[2];
  vx = 0;
  steer = 0;
  shake = 0;
  flash = 0;
  dark = 0.5;
  wasInTunnel = false;
  envTime = MENU_TIME;
  avatar.react("start");
  applyView();
}
$("btnGarage").addEventListener("click", toMenu);

async function startGame() {
  if (state === "play" || state === "crash") return;
  audio.start();
  if (input.mode === "tilt") {
    await input.requestTilt();
    input.recalibrate();
  }
  menu.hidden = true;
  over.hidden = true;
  $("btnView").hidden = false;
  state = "play";
  gameTime = 0;
  envTime = 0;
  baseSpeed = V0;
  speed = V0;
  dist = 0;
  score.reset();
  playerX = LANES[2];
  vx = 0;
  steer = 0;
  shake = 0;
  flash = 0;
  scrapeSlow = 0;
  label = "";
  labelAge = 9;
  cockpit.clearCrack();
  cockpit.clearDrops();
  traffic.heavies = true;
  traffic.reset(2, 58);
  traffic.fill(0, V0 - trafficAt(V0));
  world.reset(scenery);
  wasInTunnel = false;
  dark = 0.5; // on ouvre les yeux au volant
  avatar.react("start");
  applyView();
}
$("btnPlay").addEventListener("click", startGame);
$("btnAgain").addEventListener("click", startGame);
input.onAction = () => {
  if (state === "menu" || (state === "over" && crashT > 1.6)) startGame();
};

const btnSound = $("btnSound");
function toggleMute() {
  audio.setMuted(!audio.muted);
  btnSound.classList.toggle("off", audio.muted);
  store.set("muted", audio.muted ? "1" : "0");
}
if (store.get("muted") === "1") {
  audio.muted = true;
  btnSound.classList.add("off");
}
btnSound.addEventListener("click", (e) => { e.stopPropagation(); toggleMute(); });
input.onToggleMute = toggleMute;
function toggleView() {
  exterior = !exterior;
  applyView();
}
$("btnView").addEventListener("click", (e) => { e.stopPropagation(); toggleView(); });
input.onToggleView = toggleView;

document.addEventListener("visibilitychange", () => {
  paused = document.hidden;
  selfie.setVisible(!paused);
  if (paused) audio.suspend();
  else audio.resume();
});

function crash(hitX: number) {
  state = "crash";
  crashT = 0;
  shake = 1;
  flash = 0.85;
  nearFx = 1;
  audio.crash();
  avatar.react("crash");
  cockpit.crack(Math.max(-1, Math.min(1, (hitX - playerX) / 1.6)));
  if (score.score > best) {
    best = Math.floor(score.score);
    store.set("best", String(best));
  }
  if (navigator.vibrate) navigator.vibrate([80, 40, 120]);
}

function showOver() {
  state = "over";
  const s = Math.floor(score.score);
  $("oScore").textContent = fr(s);
  $("oDist").textContent = `${(dist / 1000).toFixed(1).replace(".", ",")} km`;
  $("oSpeed").textContent = `${Math.round(score.topKmh)} km/h`;
  $("oNear").textContent = String(score.nears);
  $("oCombo").textContent = `×${score.bestMult}`;
  $("oBest").textContent = s >= best && s > 0 ? "Nouveau record !" : `Record : ${fr(best)}`;
  over.hidden = false;
  showBest();
}

// ---------- boucle ----------
let last = performance.now();
const tmp = new THREE.Vector3();
const forced: THREE.Object3D[] = [];

function tick(now: number) {
  requestAnimationFrame(tick);
  const real = (now - last) / 1000;
  const rdt = Math.min(0.05, real);
  last = now;
  if (paused) return;
  if (warm === 0 && quality.tick(real)) {
    applyQuality();
    store.set("q", `${quality.scale.toFixed(2)}|${quality.level}`);
  }
  selfie.tick(now);
  if (!frozen) step(rdt, now / 1000);
  draw(now / 1000);
}

/** Pilote automatique : écran titre, et essais automatiques (?debug). Vise la voie du passage garanti. */
function autopilot(risky: boolean) {
  const rows = traffic.rows;
  let i = 0;
  while (i < rows.length && rows[i].zFront > 1.5) i++;
  if (i >= rows.length) return Math.max(-1, Math.min(1, -vx * 0.1));
  const r0 = rows[i], r1 = rows[i + 1];
  let tx = LANES[r0.path];
  if (risky) {
    // frôle un voisin de la prochaine rangée, du côté où il faudra aller ensuite
    const want = r1 ? Math.sign(r1.path - r0.path) : 0;
    let hug: (typeof traffic.vehicles)[number] | null = null;
    for (const v of traffic.vehicles) {
      if (!v.active || v.z - v.L / 2 > r0.zRear + 1 || v.z + v.L / 2 < r0.zFront - 1) continue;
      const side = Math.sign(v.x - tx);
      const dx = Math.abs(v.x - tx);
      if (dx < 1.5 || dx > 4.4 || (want !== 0 && side !== want)) continue;
      if (!hug || dx < Math.abs(hug.x - tx)) hug = v;
    }
    if (hug) tx = hug.x - Math.sign(hug.x - tx) * ((hug.W + car.width) / 2 + 0.3);
  }
  return Math.max(-1, Math.min(1, (tx - playerX) * 1.1 - vx * 0.1));
}

function step(rdt: number, tt: number) {
  // ralenti au crash
  let timeScale = 1;
  if (state === "crash") {
    crashT += rdt;
    timeScale = crashT < 1.1 ? 0.14 : 0.14 + (crashT - 1.1) * 2;
    if (crashT > 1.5) showOver();
  } else if (state === "over") {
    crashT += rdt;
    timeScale = 0;
  }
  const dt = rdt * timeScale;

  // vitesse et difficulté
  if (state === "play") {
    gameTime += dt;
    baseSpeed = baseAt(gameTime);
    scrapeSlow = Math.max(0, scrapeSlow - dt * 0.15);
    speed = baseSpeed * (1 + 0.1 * score.boost) * (1 - scrapeSlow);
  } else if (state === "menu") {
    baseSpeed += (V0 * 0.95 - baseSpeed) * Math.min(1, rdt);
    speed = baseSpeed;
  }
  const kmh = speed * 3.6;
  const d = state === "menu" ? 0.2 : difficultyAt(baseSpeed);
  const vTraffic = trafficAt(baseSpeed);
  const vRel = Math.max(4, speed - vTraffic);
  const vRelDesign = baseAt(gameTime + 5) * 1.05 - trafficAt(baseAt(gameTime + 5));
  if (state !== "menu") envTime += dt;
  env.update(envTime);
  if (state === "menu") env.rain = 0;

  // direction
  let target = 0;
  if (state === "play") target = bot ? autopilot(bot === 2) : input.steer(rdt);
  else if (state === "menu") {
    input.steer(rdt); // garde la manette réactive
    target = autopilot(false) * 0.7;
  }
  prevSteer = steer;
  steer += (target - steer) * Math.min(1, dt * 12);
  const steerRate = dt > 0 ? (steer - prevSteer) / dt : 0;
  const maxLat = (6.5 + speed * 0.085) * car.grip;
  vx += (steer * maxLat - vx) * Math.min(1, dt * 7.5 * car.grip);
  playerX += vx * dt;
  let scrape = 0;
  const limit = BARRIER_X - 0.3 - car.width / 2;
  if (Math.abs(playerX) > limit) {
    playerX = Math.sign(playerX) * limit;
    if (Math.abs(vx) > 0.5 && Math.sign(vx) === Math.sign(playerX)) {
      scrape = 1;
      shake = Math.max(shake, 0.25);
      if (state === "play") {
        scrapeSlow = Math.min(0.3, scrapeSlow + dt * 0.6);
        if (score.scrape()) {
          audio.lost();
          avatar.react("lost");
        }
      }
    }
    vx *= 0.5;
  }

  const dz = speed * dt;
  dist += dz;
  world.update(dt, dz, dist, playerX, env, speed, state !== "menu");
  // tunnel : plus de pluie, lumière des néons, et l'œil qui s'habitue à l'entrée comme à la sortie
  const tun = world.tun;
  const rain = env.rain * (1 - tun);
  const night = Math.max(env.night, tun * 0.9);
  const inTunnel = tun > 0.5;
  if (inTunnel !== wasInTunnel) {
    wasInTunnel = inTunnel;
    if (inTunnel) dark = 0.45 * (1 - env.night);
    else flash = Math.max(flash, 0.3 * (1 - env.night));
  }
  dark = Math.max(0, dark - rdt * 0.5);

  // trafic, frôlements, collision
  traffic.setLook(night, rain);
  const events = traffic.update(dt, vRel, playerX, car.width, d, vRelDesign, state === "play" || state === "menu");
  for (const e of events) {
    const res = state === "play" ? score.near(e.gap, e.side, kmh) : null;
    audio.whoosh(e.side, !!res || (state === "menu" && e.gap < 0.8), e.heavy);
    if (res) {
      labelTier = 2 - TIERS.indexOf(res.tier);
      label = res.extra || res.label;
      labelPts = res.pts;
      labelAge = 0;
      hudTimer = 0;
      nearFx = Math.max(nearFx, 0.5 + labelTier * 0.25);
      shake = Math.max(shake, 0.1 + labelTier * 0.07);
      audio.combo(score.mult, labelTier);
      avatar.react(labelTier === 2 ? "hair" : labelTier === 1 ? "close" : "near");
      if (navigator.vibrate) navigator.vibrate(12 + labelTier * 10);
    }
  }
  if (state === "play") {
    if (score.frame(dt, dz, kmh)) {
      audio.lost();
      avatar.react("lost");
    }
    const hit = traffic.hit(playerX, car.width);
    if (hit && !godMode) crash(hit.x);
  }

  // sensations : caméra, secousses, inclinaison
  nearFx = Math.max(0, nearFx - rdt * 1.5);
  flash = Math.max(0, flash - rdt * 1.8);
  shake = Math.max(0, shake - rdt * (state === "crash" ? 0.6 : 2.2));
  labelAge += rdt;
  const sn = speed / VREF;
  const amp = 0.0016 + sn * 0.003 + Math.abs(steerRate) * 0.0005 + shake * 0.045;
  const rig = cockpit.rig;
  rig.position.set(playerX - OFF, car.eyeY, 0);
  const cam = cockpit.camera;
  if (state === "menu") {
    // écran titre : la caméra tourne doucement derrière la voiture, au-dessus du trafic
    rig.rotation.set(0, 0, 0);
    const a = (cam.aspect < 1 ? -0.3 : -0.56) + Math.sin(tt * 0.23) * 0.2;
    // jamais au-delà du bord de la chaussée : les lampadaires et les arbres ne traversent pas l'image
    const cx = Math.max(-7.3, Math.min(7.3, playerX + Math.sin(a) * showR));
    const cz = -0.75 + Math.cos(a) * showR;
    cam.position.set(cx - rig.position.x, SHOW_H - car.eyeY, cz);
    cam.rotation.set(-showPitch, Math.atan2(cx - playerX, cz + 0.75) + showYaw, 0);
  } else {
    if (exterior) {
      rig.rotation.set(0, 0, 0);
      tmp.set(OFF, 3.1 - car.eyeY, 8.2);
    } else {
      rig.rotation.set(0, -vx * 0.012, -vx * 0.0055 - steer * 0.012);
      tmp.set(-vx * 0.002, 0, 0);
    }
    cam.position.set(
      tmp.x + (Math.sin(tt * 37) + Math.sin(tt * 23.3)) * amp,
      tmp.y + (Math.sin(tt * 41.7) + Math.sin(tt * 29.1)) * amp * 1.2,
      tmp.z,
    );
    cam.rotation.z = Math.sin(tt * 19) * amp * 0.6;
  }
  const fov = baseFov + score.boost * 5 + nearFx * 1.5;
  if (Math.abs(cam.fov - fov) > 0.01) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
  cockpit.exterior.position.set(playerX, 0, -0.75);
  cockpit.exterior.rotation.y = -vx * 0.03;

  // tableau de bord et affichage tête haute
  const gears = [0, 60, 100, 145, 190, 235, 320];
  let gi = 1;
  while (gi < gears.length - 1 && kmh > gears[gi]) gi++;
  const rpm = 2.2 + ((kmh - gears[gi - 1]) / (gears[gi] - gears[gi - 1])) * 4.4 + Math.sin(tt * 30) * 0.04;
  const stopped = state === "over";
  cockpit.update(dt, { steer, kmh: stopped ? 0 : kmh, rpm: stopped ? 0.8 : rpm, rain, night, speed, chain: score.chain, cabin: world.lampPulse(playerX) });
  // le pilote du rétroviseur
  avatar.light(world.hemi, world.sunLight, night, world.lampPulse(playerX));
  avatar.update(rdt, { steer, speed: sn, shake, mult: score.mult, alive: state === "play" }, selfie.pose);
  hudTimer -= rdt;
  if (hudTimer <= 0) {
    hudTimer = 0.1;
    cockpit.drawHud({ score: score.score, mult: score.mult, kmh, label, pts: labelPts, tier: labelTier, labelAge }, state === "play" || state === "crash");
    if (state === "menu") cockpit.drawRadio("88.4 FM", "VOIE RAPIDE");
    else cockpit.drawRadio("88.4 FM", `${(dist / 1000).toFixed(1)} KM`);
  }

  audio.update({ speed, rpm: rpm * car.engine, steerRate, steer, rain, tunnel: tun, scrape, running: state !== "over", slow: state === "crash" ? 0.6 : state === "over" ? 0.3 : 1, intensity: (score.mult - 1) / 9 });

}

function draw(tt: number) {
  const sn = speed / VREF;
  const rig = cockpit.rig, cam = cockpit.camera;
  const u = fx.mat.uniforms;
  // pas de flou de vitesse sur l'écran titre : on y regarde la voiture
  u.strength.value = state === "menu" ? 0 : nearFx;
  u.speed.value = state === "menu" ? 0 : (state === "play" ? sn : sn * 0.5) + score.boost * 0.5;
  u.time.value = tt;
  u.flash.value = flash;
  u.dark.value = dark;
  // centre du flou = point de fuite de la route
  tmp.set(rig.position.x, car.eyeY, -500).project(cam);
  u.center.value.set(0.5 + tmp.x * 0.5, 0.5 + tmp.y * 0.5);
  // Les toutes premières images affichent TOUT (pluie, halos, fissure…) derrière le menu :
  // les shaders et les textures sont prêts d'avance, pas d'à-coup la première fois qu'il pleut.
  if (warm > 0) world.scene.traverse((o) => { if (!o.visible) { o.visible = true; forced.push(o); } });
  const outside = exterior || state === "menu";
  if (!outside || warm > 0) avatar.render(renderer, warm > 0);
  else if (state === "menu") {
    // écran titre : le pilote s'affiche dans un petit rétroviseur du panneau
    avatar.render(renderer);
    if (previewTick++ % 4 === 0) avatar.preview(renderer, pilotCanvas);
  }
  if ((!outside || warm > 0) && cockpit.mirrorEnabled) cockpit.renderMirror(renderer, world.scene, playerX);
  fx.render(renderer, world.scene, cam, outside, warm > 0);
  if (warm > 0) {
    warm--;
    for (const o of forced) o.visible = false;
    forced.length = 0;
  }
}

let previewTick = 0;
let frozen = false; // essais : la simulation n'avance plus toute seule, seulement avec advance()
let godMode = false;
let bot = 0; // 0 : joueur · 1 : pilote automatique prudent · 2 : pilote automatique qui frôle
if (debug) {
  let simClock = 0;
  (window as any).__vr = {
    setTime: (t: number) => (envTime = t),
    setGame: (t: number) => (gameTime = t),
    god: (on = true) => (godMode = on),
    freeze: (on = true) => (frozen = on),
    bot: (mode: number) => (bot = mode),
    /** Avance la simulation sans rien dessiner (essais rapides). */
    advance: (sec: number) => { for (let i = 0; i < sec * 60 && state !== "over"; i++) step(1 / 60, (simClock += 1 / 60)); },
    draw: () => draw(simClock),
    info: () => ({ state, gameTime, dist, kmh: speed * 3.6, score: Math.floor(score.score), mult: score.mult, nears: score.nears, bestMult: score.bestMult, d: difficultyAt(baseSpeed), active: traffic.vehicles.filter((v) => v.active).length, rows: traffic.rows.length }),
    state: () => ({ state, fps: quality.fps, scale: quality.scale, level: quality.level, score: score.score, mult: score.mult, kmh: speed * 3.6, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }),
    score,
    traffic,
    renderer,
    fx,
    cockpit,
    avatar,
    selfie,
    world,
    quality,
    applyQuality,
    setX: (x: number) => (playerX = x),
    env,
    scenery: (id: SceneryId) => { scenery = id; world.setScenery(id); },
    tunnelIn: (m: number) => world.tunnelIn(dist, m),
  };
}

traffic.heavies = false;
traffic.reset(2, 60);
traffic.fill(0.2, V0 - trafficAt(V0));
$("btnView").hidden = true;
applyView();
requestAnimationFrame(tick);
