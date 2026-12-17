// Prépare le dossier public/mediapipe/ : le moteur du suivi du visage (copié depuis node_modules)
// et son modèle (gardé dans le dépôt ; téléchargé ici s'il manque). Lancé avant « dev » et « build ».
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "public", "mediapipe");
mkdirSync(out, { recursive: true });
for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
  const src = join(root, "node_modules", "@mediapipe", "tasks-vision", "wasm", f);
  const dst = join(out, f);
  if (!existsSync(dst) || statSync(dst).size !== statSync(src).size) copyFileSync(src, dst);
}
const model = join(out, "face_landmarker.task");
if (!existsSync(model)) {
  const url = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    writeFileSync(model, Buffer.from(await res.arrayBuffer()));
    console.log("modèle du suivi du visage téléchargé");
  } catch (e) {
    console.warn("modèle du suivi du visage introuvable (la caméra restera indisponible) :", e.message);
  }
}
