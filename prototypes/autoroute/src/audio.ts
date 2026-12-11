// Tout le son est fabriqué en direct avec la Web Audio API : rien à télécharger, aucun droit à payer.
// Moteur, vent, pluie, crissements, « whoosh » des frôlements, clic des essuie-glaces, crash,
// et une musique synthwave générée (basse, arpèges, nappes, batterie).

const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

export class Audio {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfx!: GainNode;
  private noise!: AudioBuffer;
  private engA!: OscillatorNode;
  private engB!: OscillatorNode;
  private engGain!: GainNode;
  private engFilter!: BiquadFilterNode;
  private windGain!: GainNode;
  private windFilter!: BiquadFilterNode;
  private rainGain!: GainNode;
  private squealGain!: GainNode;
  private scrapeGain!: GainNode;
  private reverb!: ConvolverNode;
  private nextStep = 0;
  private step = 0;
  private timer: number | null = null;
  muted = false;
  musicOn = true;
  private intensity = 0; // 0..1 : suit le multiplicateur, la musique s'étoffe quand le combo monte

  start() {
    if (this.ctx) {
      this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.42;
    this.musicBus.connect(this.master);
    this.sfx = ctx.createGain();
    this.sfx.connect(this.master);

    // bruit blanc réutilisable
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // réverbe simple (réponse impulsionnelle générée)
    this.reverb = ctx.createConvolver();
    const ir = ctx.createBuffer(2, ctx.sampleRate * 2.2, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const ch = ir.getChannelData(c);
      for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ch.length, 3);
    }
    this.reverb.buffer = ir;
    const rvGain = ctx.createGain();
    rvGain.gain.value = 0.35;
    this.reverb.connect(rvGain).connect(this.musicBus);

    // moteur : deux oscillateurs filtrés, le pitch suit le régime
    this.engFilter = ctx.createBiquadFilter();
    this.engFilter.type = "lowpass";
    this.engFilter.frequency.value = 500;
    this.engGain = ctx.createGain();
    this.engGain.gain.value = 0;
    this.engA = ctx.createOscillator();
    this.engA.type = "sawtooth";
    this.engB = ctx.createOscillator();
    this.engB.type = "square";
    const bGain = ctx.createGain();
    bGain.gain.value = 0.5;
    this.engA.connect(this.engFilter);
    this.engB.connect(bGain).connect(this.engFilter);
    this.engFilter.connect(this.engGain).connect(this.sfx);
    this.engA.start();
    this.engB.start();

    const loopNoise = (type: BiquadFilterType, f: number, q: number) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const flt = ctx.createBiquadFilter();
      flt.type = type;
      flt.frequency.value = f;
      flt.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(flt).connect(g).connect(this.sfx);
      src.start();
      return { g, flt };
    };
    const w = loopNoise("bandpass", 500, 0.6);
    this.windGain = w.g;
    this.windFilter = w.flt;
    this.rainGain = loopNoise("highpass", 3000, 0.4).g;
    this.squealGain = loopNoise("bandpass", 2600, 9).g;
    this.scrapeGain = loopNoise("bandpass", 1400, 2).g;

    this.nextStep = ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
  }

  suspend() {
    this.ctx?.suspend();
  }

  resume() {
    this.ctx?.resume();
  }

  /** Mise à jour continue : vitesse (m/s), régime (0..8), direction, pluie, frottement. */
  update(o: { speed: number; rpm: number; steerRate: number; steer: number; rain: number; scrape: number; running: boolean; slow: number; intensity?: number; tunnel?: number }) {
    const ctx = this.ctx;
    if (!ctx) return;
    this.intensity = o.intensity ?? 0;
    const t = ctx.currentTime;
    const on = o.running ? 1 : 0;
    const f = 28 + o.rpm * 16;
    this.engA.frequency.setTargetAtTime(f * o.slow, t, 0.05);
    this.engB.frequency.setTargetAtTime(f * 0.5 * o.slow, t, 0.05);
    this.engFilter.frequency.setTargetAtTime(300 + o.rpm * 120, t, 0.1);
    const s = Math.min(1, o.speed / 75);
    // dans un tunnel, le bruit de roulement gonfle et devient plus sourd, le moteur résonne
    const tn = o.tunnel ?? 0;
    this.windGain.gain.setTargetAtTime((0.02 + s * s * 0.16) * (1 + tn * 0.9) * on, t, 0.1);
    this.windFilter.frequency.setTargetAtTime((300 + s * 900) * (1 - tn * 0.45), t, 0.1);
    this.engGain.gain.setTargetAtTime(0.12 * (1 + tn * 0.5) * on, t, 0.1);
    this.rainGain.gain.setTargetAtTime(o.rain * 0.06, t, 0.3);
    const sq = Math.max(0, Math.min(1, (Math.abs(o.steerRate) * Math.abs(o.steer) - 0.9) * 0.5)) * s;
    this.squealGain.gain.setTargetAtTime(sq * 0.09 * on, t, 0.05);
    this.scrapeGain.gain.setTargetAtTime(o.scrape * 0.25 * on, t, 0.03);
    this.musicBus.gain.setTargetAtTime(this.musicOn ? 0.42 * o.slow : 0, t, 0.2);
  }

  private burst(dur: number, type: BiquadFilterType, f0: number, f1: number, q: number, gain: number, pan = 0, when = 0) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const flt = ctx.createBiquadFilter();
    flt.type = type;
    flt.Q.value = q;
    flt.frequency.setValueAtTime(f0, t);
    flt.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = ctx.createStereoPanner();
    p.pan.setValueAtTime(pan, t);
    p.pan.linearRampToValueAtTime(pan * 0.2, t + dur);
    src.connect(flt).connect(g).connect(p).connect(this.sfx);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  /** Un véhicule qu'on dépasse. near = frôlement. */
  whoosh(side: number, near: boolean, big: boolean) {
    if (!this.ctx) return;
    if (near) this.burst(0.55, "bandpass", 3200, 280, 1.4, big ? 0.9 : 0.7, side * 0.8);
    else this.burst(0.4, "bandpass", 1600, 300, 1.2, big ? 0.28 : 0.16, side * 0.6);
  }

  wiperClick() {
    if (!this.ctx) return;
    this.burst(0.06, "highpass", 2500, 1800, 1, 0.05);
  }

  private blip(f: number, when: number, dur: number, vol: number, type: OscillatorType = "triangle") {
    const ctx = this.ctx!;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** Frôlement réussi : la note monte avec le multiplicateur, et s'enrichit quand c'est passé très près. */
  combo(level: number, tier = 0) {
    if (!this.ctx) return;
    const scale = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
    const n = 69 + scale[Math.max(0, Math.min(scale.length - 1, level - 1))];
    this.blip(NOTE(n), 0, 0.26, 0.085);
    if (tier >= 1) this.blip(NOTE(n + 7), 0.06, 0.24, 0.07);
    if (tier >= 2) {
      this.blip(NOTE(n + 12), 0.12, 0.3, 0.07);
      this.blip(NOTE(n + 19), 0.18, 0.36, 0.05, "sine");
    }
  }

  /** Le multiplicateur est retombé. */
  lost() {
    if (!this.ctx) return;
    this.blip(NOTE(64), 0, 0.2, 0.06, "sawtooth");
    this.blip(NOTE(57), 0.11, 0.34, 0.06, "sawtooth");
  }

  crash() {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    this.burst(1.2, "lowpass", 2400, 120, 0.7, 1.0);
    this.burst(0.9, "highpass", 6000, 3000, 0.5, 0.35, 0, 0.05);
    for (let i = 0; i < 8; i++) this.burst(0.12, "bandpass", 5000 + Math.random() * 3000, 4000, 6, 0.2, Math.random() * 2 - 1, 0.1 + Math.random() * 0.6);
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(90, t);
    o.frequency.exponentialRampToValueAtTime(30, t + 0.6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + 0.9);
  }

  // ---------------- musique ----------------
  private readonly bpm = 112;
  // la mineur → fa → do → sol, puis ré mineur → fa → mi
  private readonly chords = [
    [57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62],
    [57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59],
  ];

  private schedule() {
    const ctx = this.ctx!;
    const stepDur = 60 / this.bpm / 4;
    while (this.nextStep < ctx.currentTime + 0.12) {
      this.playStep(this.step, this.nextStep, stepDur);
      this.nextStep += stepDur;
      this.step++;
    }
  }

  private playStep(step: number, t: number, sd: number) {
    const bar = Math.floor(step / 16) % this.chords.length;
    const s = step % 16;
    const ch = this.chords[bar];
    const section = Math.floor(step / 128) % 4; // la musique évolue un peu toutes les 8 mesures
    // batterie
    if (s % 4 === 0) this.kick(t);
    if (s === 4 || s === 12) this.snare(t);
    const hot = this.intensity;
    if (s % 2 === 1 || ((section >= 2 || hot > 0.3) && s % 2 === 0)) this.hat(t, s % 4 === 2 ? 0.05 : 0.03);
    if (hot > 0.55 && (s === 10 || s === 14)) this.snare(t, 0.14);
    // basse en croches
    if (s % 2 === 0) this.tone("sawtooth", NOTE(ch[0] - 24 + (s % 8 === 6 ? 12 : 0)), t, sd * 1.8, 0.16, 700, false);
    // arpège
    if (section !== 1 || s % 2 === 0) {
      const seq = [0, 1, 2, 1, 2, 0, 1, 2];
      const n = ch[seq[s % 8]] + 12 + (s >= 8 && section >= 2 ? 12 : 0);
      this.tone("square", NOTE(n), t, sd * 0.9, 0.035, 2400 + hot * 1800, true);
      // quand le combo est haut, une deuxième voix à l'octave vient doubler l'arpège
      if (hot > 0.4 && s % 2 === 0) this.tone("sawtooth", NOTE(n + 12), t, sd * 0.7, 0.012 + hot * 0.012, 3600, true);
    }
    // nappe au début de chaque mesure
    if (s === 0) for (const n of ch) this.pad(NOTE(n), t, sd * 16);
  }

  private tone(type: OscillatorType, f: number, t: number, dur: number, vol: number, cutoff: number, wet: boolean) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    const flt = ctx.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.setValueAtTime(cutoff, t);
    flt.frequency.exponentialRampToValueAtTime(cutoff * 0.3, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(flt).connect(g).connect(this.musicBus);
    if (wet) g.connect(this.reverb);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private pad(f: number, t: number, dur: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.03, t + 0.6);
    g.gain.setValueAtTime(0.03, t + dur - 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const flt = ctx.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.value = 1100;
    for (const det of [-9, 9]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(flt);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    flt.connect(g).connect(this.musicBus);
    g.connect(this.reverb);
  }

  private kick(t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g).connect(this.musicBus);
    o.start(t);
    o.stop(t + 0.32);
  }

  private snare(t: number, vol = 0.32) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const flt = ctx.createBiquadFilter();
    flt.type = "bandpass";
    flt.frequency.value = 1800;
    flt.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    src.connect(flt).connect(g).connect(this.musicBus);
    g.connect(this.reverb);
    src.start(t, Math.random());
    src.stop(t + 0.25);
  }

  private hat(t: number, vol: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const flt = ctx.createBiquadFilter();
    flt.type = "highpass";
    flt.frequency.value = 7500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    src.connect(flt).connect(g).connect(this.musicBus);
    src.start(t, Math.random());
    src.stop(t + 0.06);
  }
}
