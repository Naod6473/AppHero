// Voie rapide : la boucle de jeu.
import * as THREE from "three";
import { Env } from "./env";
import { World, BARRIER_X } from "./world";
import { Traffic, lightMat } from "./traffic";
import { Cockpit, EYE } from "./cockpit";
import { Fx } from "./fx";
import { Input } from "./input";
import { Audio } from "./audio";

const KEY = "voierapide_";
const $ = (id: string) => document.getElementById(id)!;

const canvas = $("c") as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
renderer.outputColorSpace = THREE.SRGBColorSpace;

const env = new Env();
const world = new World();
const traffic = new Traffic(world.scene);
const cockpit = new Cockpit(world.scene);
const fx = new Fx();
const input = new Input(canvas);
const audio = new Audio();
cockpit.onWipe = () => audio.wiperClick();

type State = "menu" | "play" | "crash" | "over";
let state: State = "menu";
let speed = 34; // m/s
let dist = 0;
let score = 0;
let combo = 1;
let comboTimer = 0;
let nearCount = 0;
let playerX = 1.8;
let vx = 0;
let steer = 0;
let prevSteer = 0;
let gameTime = 0;
let envTime = 4;
let shake = 0;
let nearFx = 0;
let flash = 0;
let crashT = 0;
let radioTimer = 0;
let radioMsg = "";
let radioMsgT = 0;
let exterior = false;
let paused = false;
let frame = 0;
let best = Number(localStorage.getItem(KEY + "best") || 0);

const START_SPEED = 130 / 3.6;
const MAX_SPEED = 265 / 3.6;
const PLAYER_LIMIT = BARRIER_X - 0.3 - 0.91;

function resize() {
  const w = innerWidth, h = innerHeight;
  const dpr = Math.min(devicePixelRatio || 1, w * h > 1.5e6 ? 1.25 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  const aspect = w / h;
  // champ horizontal ~80° en paysage ; en portrait on limite le champ vertical
  const hfov = exterior ? 72 : 96;
  let vfov = (2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(hfov / 2)) / aspect) * 180) / Math.PI;
  vfov = aspect < 1 ? 78 : Math.max(56, Math.min(84, vfov));
  cockpit.camera.fov = vfov;
  cockpit.camera.aspect = aspect;
  cockpit.camera.updateProjectionMatrix();
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  fx.setSize(size.x, size.y);
}
addEventListener("resize", resize);
resize();

// ---------- interface ----------
const menu = $("menu"), over = $("over");
function showBest() {
  $("bestMenu").textContent = best > 0 ? `Record : ${best.toLocaleString("fr-FR")}` : "";
}
showBest();
if (Input.touchDevice()) {
  $("modes").hidden = false;
  $("hint").textContent = "Glisse le doigt à gauche ou à droite, ou incline le téléphone.";
  const saved = localStorage.getItem(KEY + "mode");
  if (saved === "tilt") setMode("tilt", false);
}
function setMode(m: "touch" | "tilt", ask: boolean) {
  input.mode = m;
  localStorage.setItem(KEY + "mode", m);
  document.querySelectorAll<HTMLButtonElement>("#modes button").forEach((b) => b.classList.toggle("on", b.dataset.mode === m));
  if (m === "tilt" && ask) input.requestTilt().then((ok) => { if (!ok) setMode("touch", false); });
}
document.querySelectorAll<HTMLButtonElement>("#modes button").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode as any, true)));

async function startGame() {
  if (state === "play" || state === "crash") return;
  audio.start();
  if (input.mode === "tilt") {
    await input.requestTilt();
    input.recalibrate();
  }
  menu.hidden = true;
  over.hidden = true;
  state = "play";
  speed = START_SPEED;
  dist = 0;
  score = 0;
  combo = 1;
  comboTimer = 0;
  nearCount = 0;
  gameTime = 0;
  envTime = 0;
  playerX = 1.8;
  vx = 0;
  steer = 0;
  shake = 0;
  flash = 0;
  cockpit.clearCrack();
  cockpit.clearDrops();
  traffic.reset();
  traffic.prefill(speed, 0);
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
  localStorage.setItem(KEY + "muted", audio.muted ? "1" : "0");
}
if (localStorage.getItem(KEY + "muted") === "1") {
  audio.muted = true;
  btnSound.classList.add("off");
}
btnSound.addEventListener("click", (e) => { e.stopPropagation(); toggleMute(); });
input.onToggleMute = toggleMute;
function toggleView() {
  exterior = !exterior;
  cockpit.setExterior(exterior);
  resize();
}
$("btnView").addEventListener("click", (e) => { e.stopPropagation(); toggleView(); });
input.onToggleView = toggleView;

document.addEventListener("visibilitychange", () => {
  paused = document.hidden;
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
  cockpit.crack(Math.max(-1, Math.min(1, (hitX - playerX) / 1.6)));
  if (score > best) {
    best = Math.floor(score);
    localStorage.setItem(KEY + "best", String(best));
  }
  if (navigator.vibrate) navigator.vibrate([80, 40, 120]);
}

function showOver() {
  state = "over";
  const s = Math.floor(score);
  $("oScore").textContent = s.toLocaleString("fr-FR");
  $("oLine").textContent = `${(dist / 1000).toFixed(1).replace(".", ",")} km · ${nearCount} frôlement${nearCount > 1 ? "s" : ""}`;
  $("oBest").textContent = s >= best && s > 0 ? "Nouveau record !" : `Record : ${best.toLocaleString("fr-FR")}`;
  over.hidden = false;
  showBest();
}

// ---------- boucle ----------
let last = performance.now();
const tmp = new THREE.Vector3();

function tick(now: number) {
  requestAnimationFrame(tick);
  let rdt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (paused) return;
  frame++;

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
    speed = Math.min(MAX_SPEED, START_SPEED + gameTime * 0.2);
  } else if (state === "menu") {
    speed += (34 - speed) * Math.min(1, rdt);
  }
  const difficulty = Math.max(0, Math.min(1, (speed - START_SPEED) / (MAX_SPEED - START_SPEED)));
  envTime += dt;
  env.update(envTime);

  // direction
  let target = 0;
  if (state === "play") target = input.steer(rdt);
  else if (state === "menu") {
    input.steer(rdt); // garde la manette réactive
    const want = traffic.bestLane(playerX);
    target = Math.max(-0.6, Math.min(0.6, (want - playerX) * 0.35 - vx * 0.08));
  }
  prevSteer = steer;
  steer += (target - steer) * Math.min(1, dt * 9);
  const steerRate = dt > 0 ? (steer - prevSteer) / dt : 0;
  const maxLat = 6 + speed * 0.085;
  vx += (steer * maxLat - vx) * Math.min(1, dt * 5);
  playerX += vx * dt;
  let scrape = 0;
  if (Math.abs(playerX) > PLAYER_LIMIT) {
    playerX = Math.sign(playerX) * PLAYER_LIMIT;
    if (Math.abs(vx) > 0.5 && Math.sign(vx) === Math.sign(playerX)) {
      scrape = 1;
      shake = Math.max(shake, 0.25);
      if (state === "play") speed *= 1 - 0.25 * dt;
    }
    vx *= 0.5;
  }

  const dz = speed * dt;
  dist += dz;
  world.update(dt, dz, dist, playerX, env, speed);

  // trafic
  const events = traffic.update(dt, speed, playerX, difficulty, state === "play" || state === "menu");
  for (const e of events) {
    const big = e.kind === "truck" || e.kind === "van";
    audio.whoosh(e.side, e.near, big);
    if (e.near && state === "play") {
      combo = comboTimer > 0 ? Math.min(8, combo + 1) : 1;
      comboTimer = 2.6;
      const pts = 150 * combo * (1 + difficulty);
      score += pts;
      nearCount++;
      nearFx = 1;
      shake = Math.max(shake, 0.18);
      radioMsg = combo > 1 ? `FRÔLÉ x${combo}` : "FRÔLÉ !";
      radioMsgT = 1.1;
      audio.combo(combo);
    } else if (e.near) nearFx = Math.max(nearFx, 0.6);
  }
  if (state === "play") {
    comboTimer -= dt;
    if (comboTimer <= 0) combo = 1;
    score += dz * 0.5 * (1 + difficulty);
    const hit = traffic.hit(playerX);
    if (hit) crash(hit.x);
  }

  // sensations
  nearFx = Math.max(0, nearFx - rdt * 1.6);
  flash = Math.max(0, flash - rdt * 1.8);
  shake = Math.max(0, shake - rdt * (state === "crash" ? 0.6 : 2.2));
  const g = cockpit.group;
  g.position.set(playerX, 0, -0.75);
  g.rotation.set(0, -vx * 0.012, -vx * 0.0055 - steer * 0.012);
  cockpit.exterior.position.copy(g.position);
  cockpit.exterior.rotation.y = -vx * 0.03;
  const sn = speed / MAX_SPEED;
  const amp = 0.0018 + sn * 0.0035 + Math.abs(steerRate) * 0.0006 + shake * 0.05;
  const tt = now / 1000;
  const portrait = innerWidth < innerHeight;
  const base = exterior ? tmp.set(0, 3.1, 8.2) : portrait ? tmp.set(EYE.x + 0.12, EYE.y + 0.02, EYE.z + 0.1) : tmp.copy(EYE);
  cockpit.camera.position.set(
    base.x + (Math.sin(tt * 37) + Math.sin(tt * 23.3)) * amp,
    base.y + (Math.sin(tt * 41.7) + Math.sin(tt * 29.1)) * amp * 1.2,
    base.z,
  );
  cockpit.camera.rotation.z = Math.sin(tt * 19) * amp * 0.6;

  // tableau de bord
  const kmh = speed * 3.6;
  const gearSpan = [0, 60, 100, 145, 190, 235, 300];
  let gi = 1;
  while (gi < gearSpan.length - 1 && kmh > gearSpan[gi]) gi++;
  const rpm = 2.2 + ((kmh - gearSpan[gi - 1]) / (gearSpan[gi] - gearSpan[gi - 1])) * 4.4 + Math.sin(tt * 30) * 0.04;
  cockpit.update(dt, { steer, kmh: state === "over" ? 0 : kmh, rpm: state === "over" ? 0.8 : rpm, rain: env.rain, night: env.night, speed });
  lightMat.color.setScalar(0.6 + env.night * 0.9);

  radioTimer -= rdt;
  radioMsgT -= rdt;
  if (radioTimer <= 0) {
    radioTimer = 0.1;
    if (state === "menu") cockpit.drawRadio("88.4 FM", "VOIE RAPIDE");
    else if (radioMsgT > 0) cockpit.drawRadio(radioMsg, `+${Math.round(150 * combo * (1 + difficulty))}`, Math.max(0, radioMsgT - 0.5) * 2);
    else cockpit.drawRadio(String(Math.floor(score)).padStart(7, "0"), `${(dist / 1000).toFixed(1)} KM${combo > 1 ? "  x" + combo : ""}`);
  }

  audio.update({ speed, rpm, steerRate, steer, rain: env.rain, scrape, running: state !== "over", slow: state === "crash" ? 0.6 : state === "over" ? 0.3 : 1 });

  // rendu
  const u = fx.mat.uniforms;
  u.strength.value = nearFx;
  u.speed.value = state === "play" ? sn : sn * 0.5;
  u.time.value = tt;
  u.flash.value = flash;
  if (!exterior && frame % 2 === 0) cockpit.renderMirror(renderer, world.scene);
  fx.render(renderer, world.scene, cockpit.camera);
}
requestAnimationFrame(tick);
traffic.prefill(speed, 0);

// Outils de test : ?debug dans l'adresse
if (location.search.includes("debug")) (window as any).__vr = { setTime: (t: number) => (envTime = t), god: () => ((traffic as any).hit = () => null) };
