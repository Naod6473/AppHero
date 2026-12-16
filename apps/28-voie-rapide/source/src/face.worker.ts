// Le suivi du visage tourne ici, à l'écart, pour ne jamais faire sauter une image du jeu.
// La page envoie une image de la caméra de temps en temps ; on répond par une pose (quelques nombres).
import { createTracker, type Tracker } from "./facetrack";
import { toPose } from "./facepose";

type In = { type: "init"; base: string; debug?: boolean; fail?: boolean } | { type: "frame"; bitmap: ImageBitmap; t: number };
const ctx = self as unknown as { postMessage(m: unknown, transfer?: Transferable[]): void; onmessage: ((e: MessageEvent<In>) => void) | null };
let tracker: Tracker | null = null;
let debug = false; // essais : on renvoie aussi les coefficients bruts, pour régler les seuils
let fail = false; // essais : chaque image échoue, pour vérifier que la page reprend le suivi à son compte

ctx.onmessage = async (e) => {
  const m = e.data;
  if (m.type === "init") {
    debug = !!m.debug;
    fail = !!m.fail;
    try {
      tracker = await createTracker(m.base, "CPU");
      ctx.postMessage({ type: "ready" });
    } catch (err) {
      ctx.postMessage({ type: "error", message: String((err as Error)?.message ?? err) });
    }
  } else if (m.type === "frame") {
    let pose: Float32Array | null = null;
    let raw: Record<string, number> | undefined;
    let error: string | undefined;
    try {
      if (fail) throw new Error("essai");
      if (tracker) {
        const res = tracker.detectForVideo(m.bitmap, m.t);
        pose = toPose(res);
        if (debug && pose) {
          raw = {};
          for (const c of res.faceBlendshapes[0].categories) raw[c.categoryName] = Math.round(c.score * 100) / 100;
          raw.matrix = res.facialTransformationMatrixes[0].data.map((v) => Math.round(v * 100) / 100) as unknown as number;
        }
      }
    } catch (err) {
      error = String((err as Error)?.message ?? err);
    }
    m.bitmap.close();
    ctx.postMessage({ type: "pose", pose, raw, error });
  }
};
