// Suivi du visage avec MediaPipe Face Landmarker. Tout tourne sur l'appareil : le modèle et le moteur sont
// servis avec le jeu (dossier mediapipe/), l'image de la caméra n'est jamais envoyée ni enregistrée.
// Ce module est chargé à la demande, seulement quand le joueur active la caméra.
import type { FaceLandmarker } from "@mediapipe/tasks-vision";

export type Tracker = FaceLandmarker;

/** base : adresse absolue du dossier mediapipe/ (moteur wasm + modèle). */
export async function createTracker(base: string, delegate: "CPU" | "GPU"): Promise<Tracker> {
  const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const files = await FilesetResolver.forVisionTasks(base);
  return FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: `${base}/face_landmarker.task`, delegate },
    runningMode: "VIDEO",
    numFaces: 1,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true,
  });
}
