// La caméra du joueur anime le pilote du rétroviseur. Sur demande seulement, et tout reste sur l'appareil :
// l'image passe de la caméra au suivi du visage (un worker de la page), qui ne rend que quelques nombres.
import { POSE_KEYS, neutralPose, toPose, type FacePose } from "./facepose";
import type { Tracker } from "./facetrack";

export type SelfieStatus = "off" | "loading" | "on" | "denied" | "error";

export class Selfie {
  status: SelfieStatus = "off";
  /** Dernière pose vue. null : caméra coupée ou personne devant, le pilote reprend sa vie. */
  pose: FacePose | null = null;
  onStatus: ((s: SelfieStatus) => void) | null = null;
  /** Pour les essais : nombre de poses reçues et dernière erreur. */
  stats = { poses: 0, faces: 0, worker: false, error: "", raw: null as Record<string, number> | null };
  debug = false;
  /** Essais : force le repli (suivi dans la page, sans worker). */
  noWorker = false;
  /** Essais : le worker démarre mais échoue à chaque image. */
  badWorker = false;

  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private worker: Worker | null = null;
  private local: Tracker | null = null; // repli : suivi dans la page, quand le worker ne peut pas tourner
  private busy = false;
  private fails = 0; // images ratées d'affilée
  private switching = false;
  private lastSent = 0;
  private lastSeen = 0;
  private baseYaw = 0;
  private basePitch = 0;
  private seen = 0;

  /** La caméra est-elle utilisable ici ? (Pas dans un cadre qui l'interdit, ni hors https.) */
  static available() {
    if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) return false;
    const policy = (document as any).featurePolicy ?? (document as any).permissionsPolicy;
    try {
      if (policy?.allowsFeature) return !!policy.allowsFeature("camera");
    } catch {
      /* navigateur sans cette interface : on regarde si la page est dans le cadre d'un autre site */
    }
    try {
      return window.top === window.self || !!window.top!.location.href;
    } catch {
      return false; // cadre d'un autre site : la caméra n'y est pas autorisée
    }
  }

  private set(s: SelfieStatus) {
    this.status = s;
    this.onStatus?.(s);
  }

  /** À appeler dans un clic : le navigateur demande alors l'autorisation. */
  async start() {
    if (this.status === "loading" || this.status === "on") return;
    this.set("loading");
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 15 } } });
    } catch (e) {
      const name = (e as Error)?.name;
      this.stats.error = String(e);
      this.set(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "error");
      return;
    }
    // la vidéo n'est jamais montrée : elle sert seulement de source au suivi (iOS exige qu'elle soit dans la page)
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.setAttribute("playsinline", "");
    v.style.cssText = "position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:0.01;pointer-events:none";
    v.srcObject = this.stream;
    document.body.append(v);
    this.video = v;
    try {
      await v.play().catch(() => {});
      await this.boot();
      if (!this.stream) return; // coupée pendant le chargement
      this.baseYaw = this.basePitch = this.seen = 0;
      this.set("on");
    } catch (e) {
      this.stats.error = String((e as Error)?.message ?? e);
      this.stop();
      this.set("error");
    }
  }

  private async boot() {
    const base = new URL("mediapipe", document.baseURI).href;
    try {
      if (this.noWorker) throw new Error("désactivé");
      await this.bootWorker(base);
      this.stats.worker = true;
    } catch (e) {
      // pas de worker utilisable (vieux Safari, par exemple) : on suit le visage dans la page, moins souvent
      this.stats.error = "worker : " + String((e as Error)?.message ?? e);
      this.worker?.terminate();
      this.worker = null;
      const { createTracker } = await import("./facetrack");
      this.local = await createTracker(base, "GPU");
    }
  }

  private bootWorker(base: string) {
    return new Promise<void>((resolve, reject) => {
      const w = new Worker(new URL("./face.worker.ts", import.meta.url));
      this.worker = w;
      const timer = setTimeout(() => reject(new Error("trop long")), 40000);
      w.onerror = (e) => {
        clearTimeout(timer);
        reject(new Error(e.message || "worker"));
      };
      w.onmessage = (e) => {
        const m = e.data;
        if (m.type === "ready") {
          clearTimeout(timer);
          resolve();
        } else if (m.type === "error") {
          clearTimeout(timer);
          this.stats.error = m.message;
          reject(new Error(m.message));
        } else if (m.type === "pose") {
          this.busy = false;
          if (m.raw) this.stats.raw = m.raw;
          if (m.error) {
            this.stats.error = "worker : " + m.error;
            if (++this.fails >= 3) this.toLocal();
          } else {
            this.fails = 0;
            this.onPose(m.pose);
          }
        }
      };
      w.postMessage({ type: "init", base, debug: this.debug, fail: this.badWorker });
    });
  }

  /** Le worker a démarré mais ne suit pas (navigateur sans WebGL dans les workers, par exemple) : la page reprend le suivi. */
  private async toLocal() {
    if (this.switching || !this.worker) return;
    this.switching = true;
    this.worker.terminate();
    this.worker = null;
    this.busy = false;
    this.fails = 0;
    this.stats.worker = false;
    try {
      const { createTracker } = await import("./facetrack");
      const t = await createTracker(new URL("mediapipe", document.baseURI).href, "GPU");
      if (this.status === "on" && this.stream && !this.worker) this.local = t;
      else t.close();
    } catch (e) {
      this.stats.error = String((e as Error)?.message ?? e);
      this.fail();
    }
    this.switching = false;
  }

  /** Le suivi ne marche pas ici : on coupe la caméra et on le dit. */
  private fail() {
    this.stop();
    this.set("error");
  }

  stop() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video?.remove();
    this.video = null;
    this.worker?.terminate();
    this.worker = null;
    this.local?.close();
    this.local = null;
    this.busy = false;
    this.fails = 0;
    this.pose = null;
    if (this.status !== "off") this.set("off");
  }

  /** Onglet caché : on éteint vraiment la caméra, on la rallume au retour. */
  setVisible(visible: boolean) {
    this.stream?.getTracks().forEach((t) => (t.enabled = visible));
    if (!visible) this.pose = null;
  }

  /** À chaque image du jeu : envoie de temps en temps une image de la caméra au suivi. */
  tick(now: number) {
    if (this.pose && now - this.lastSeen > 700) this.pose = null; // plus personne devant la caméra
    if (this.status !== "on" || document.hidden) return;
    if (this.busy) {
      if (this.worker && now - this.lastSent > 6000) this.toLocal(); // le worker ne répond plus
      return;
    }
    const v = this.video;
    if (!v || v.readyState < 2 || !v.videoWidth) return;
    if (now - this.lastSent < (this.worker ? 60 : 125)) return;
    this.lastSent = now;
    if (this.worker) {
      this.busy = true;
      createImageBitmap(v).then(
        (bmp) => {
          if (this.worker) this.worker.postMessage({ type: "frame", bitmap: bmp, t: now }, [bmp]);
          else bmp.close();
        },
        () => (this.busy = false),
      );
    } else if (this.local) {
      try {
        this.onPose(toPose(this.local.detectForVideo(v, now)));
        this.fails = 0;
      } catch (e) {
        this.stats.error = String(e);
        if (++this.fails >= 8) this.fail();
      }
    }
  }

  private onPose(a: Float32Array | null) {
    this.stats.poses++;
    if (!a) return;
    this.stats.faces++;
    const now = performance.now();
    const p = this.pose ?? neutralPose();
    POSE_KEYS.forEach((k, i) => (p[k] = a[i]));
    // On recentre en douceur : un téléphone tenu bas ou une webcam de côté ne doivent pas tordre le cou du pilote.
    const dt = Math.min(0.5, (now - this.lastSeen) / 1000);
    const k = this.seen++ < 3 ? 1 : dt / 6;
    this.baseYaw += (p.yaw - this.baseYaw) * k;
    this.basePitch += (p.pitch - this.basePitch) * k;
    p.yaw -= this.baseYaw * 0.85;
    p.pitch -= this.basePitch * 0.85;
    this.lastSeen = now;
    this.pose = p;
  }
}
