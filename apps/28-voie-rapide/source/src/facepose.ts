// La pose du visage : ce que la caméra voit du joueur, ou ce que le pilote joue tout seul.
// Ce fichier ne dépend de rien, pour être partagé entre la page et le worker de suivi du visage.

/** Angles en radians, vus dans l'image de la caméra (non retournée). */
export type FacePose = {
  yaw: number; // > 0 : tourne la tête vers la droite de l'image
  pitch: number; // > 0 : baisse la tête
  roll: number; // > 0 : penche la tête vers la gauche de l'image
  x: number; // décalage de la tête dans l'image, de -1 à 1
  y: number;
  blinkL: number; // 0 ouvert, 1 fermé (L : l'œil gauche de la personne)
  blinkR: number;
  browL: number; // -1 froncé, 1 levé
  browR: number;
  jaw: number; // 0 bouche fermée, 1 grande ouverte
  smile: number; // -1 boude, 1 sourit
  pucker: number; // 0 à 1 : bouche en « o »
  lookX: number; // regard, de -1 à 1
  lookY: number;
};
export const POSE_KEYS = ["yaw", "pitch", "roll", "x", "y", "blinkL", "blinkR", "browL", "browR", "jaw", "smile", "pucker", "lookX", "lookY"] as const;
export const neutralPose = (): FacePose => ({ yaw: 0, pitch: 0, roll: 0, x: 0, y: 0, blinkL: 0, blinkR: 0, browL: 0, browR: 0, jaw: 0, smile: 0, pucker: 0, lookX: 0, lookY: 0 });

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Ramène v de [a, b] vers [0, 1]. */
const remap = (v: number, a: number, b: number) => clamp((v - a) / (b - a), 0, 1);

/** Résultat du suivi (MediaPipe Face Landmarker), réduit à ce qu'on lit. */
export type TrackResult = {
  faceBlendshapes?: { categories: { categoryName: string; score: number }[] }[];
  facialTransformationMatrixes?: { data: number[] | Float32Array }[];
};

/**
 * Traduit un résultat du suivi en pose (dans l'ordre de POSE_KEYS), ou null si aucun visage n'est visible.
 * Les coefficients d'expression vont de 0 à 1 ; au repos ils ne sont jamais tout à fait nuls, d'où les seuils.
 */
export function toPose(res: TrackResult): Float32Array | null {
  const shapes = res.faceBlendshapes?.[0]?.categories;
  const m = res.facialTransformationMatrixes?.[0]?.data;
  if (!shapes || !m) return null;
  const s: Record<string, number> = {};
  for (const c of shapes) s[c.categoryName] = c.score;
  const g = (k: string) => s[k] ?? 0;
  // matrice 4×4 rangée par colonnes : rotation de la tête (ordre lacet, tangage, roulis) et position en centimètres
  const len = Math.hypot(m[8], m[9], m[10]) || 1;
  const pitch = Math.asin(clamp(-m[9] / len, -1, 1));
  const yaw = Math.atan2(m[8], m[10]);
  const roll = Math.atan2(m[1], m[5]);
  const depth = Math.max(10, Math.abs(m[14]));
  const grin = (g("mouthSmileLeft") + g("mouthSmileRight")) / 2;
  // le suivi voit vite un sourire (0,7 pour un sourire discret, 0,95 pour un grand) : on étale
  const smile = remap(grin, 0.35, 1) - remap((g("mouthFrownLeft") + g("mouthFrownRight")) / 2, 0.06, 0.45);
  // bouche ouverte, ou lèvres écartées sur les dents (grand sourire, mâchoire presque fermée)
  const open = Math.max(remap(g("jawOpen"), 0.06, 0.55), remap((g("mouthUpperUpLeft") + g("mouthUpperUpRight")) / 2, 0.3, 0.9) * 0.4);
  // un grand sourire plisse les yeux et abaisse les sourcils : on le retranche, sinon le pilote sourit d'un air mauvais
  const brow = (side: "Left" | "Right") => remap(g("browInnerUp") * 0.6 + g("browOuterUp" + side) * 0.7, 0.12, 0.7) - remap(g("browDown" + side) - grin * 0.8, 0.35, 0.75);
  const out = new Float32Array(POSE_KEYS.length);
  out.set([
    yaw,
    pitch,
    roll,
    clamp((m[12] / depth) * 2.2, -1, 1),
    clamp((m[13] / depth) * 2.2, -1, 1),
    remap(g("eyeBlinkLeft"), 0.3, 0.65),
    remap(g("eyeBlinkRight"), 0.3, 0.65),
    brow("Left"),
    brow("Right"),
    open,
    clamp(smile, -1, 1),
    remap(Math.max(g("mouthPucker") - 0.2, g("mouthFunnel")), 0.3, 0.75),
    clamp((g("eyeLookOutLeft") - g("eyeLookInLeft") + g("eyeLookInRight") - g("eyeLookOutRight")) * 0.8, -1, 1),
    clamp((g("eyeLookUpLeft") + g("eyeLookUpRight") - g("eyeLookDownLeft") - g("eyeLookDownRight")) * 0.8, -1, 1),
  ]);
  return out;
}
