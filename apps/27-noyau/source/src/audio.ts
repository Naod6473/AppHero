// All sounds and music are synthesised with the Web Audio API (no audio files, no licences).

export class Audio {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  private noise!: AudioBuffer;
  private last: Record<string, number> = {};
  private pickupCombo = 0;
  private musicOn = false;
  private nextStep = 0;
  private step = 0;
  private timer = 0;
  music = 0.6;
  sfx = 0.8;

  /** Must be called from a user gesture (iOS). */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      this.master.connect(comp).connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain();
      this.musicBus = this.ctx.createGain();
      this.sfxBus.connect(this.master);
      this.musicBus.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.setVolumes(this.music, this.sfx);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setVolumes(music: number, sfx: number) {
    this.music = music;
    this.sfx = sfx;
    if (!this.ctx) return;
    this.musicBus.gain.value = music * 0.5;
    this.sfxBus.gain.value = sfx * 0.7;
  }

  private ok(name: string, gapMs: number) {
    if (!this.ctx || this.sfx <= 0) return false;
    const now = performance.now();
    if (now - (this.last[name] ?? 0) < gapMs) return false;
    this.last[name] = now;
    return true;
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, when = 0, bus?: GainNode) {
    const c = this.ctx!, t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus ?? this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noiseHit(dur: number, vol: number, filter: BiquadFilterType, f0: number, f1 = f0, when = 0, bus?: GainNode) {
    const c = this.ctx!, t = c.currentTime + when;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(bus ?? this.sfxBus);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  shoot(w = 'blaster') {
    if (w === 'missile') { if (this.ok('shootm', 120)) { this.noiseHit(0.25, 0.12, 'bandpass', 900, 3000); this.tone('sawtooth', 200, 500, 0.2, 0.04); } return; }
    if (w === 'rail') { if (this.ok('shootr', 80)) { this.tone('sawtooth', 2400, 300, 0.12, 0.06); this.tone('sine', 120, 60, 0.12, 0.12); } return; }
    if (this.ok('shoot', 70)) this.tone('square', w === 'triple' ? 900 : 1100, 500, 0.04, 0.035);
  }
  boom() { if (this.ok('boom', 60)) { this.noiseHit(0.35, 0.3, 'lowpass', 2500, 100); this.tone('sine', 120, 40, 0.3, 0.3); } }
  hit(crit: boolean) {
    if (crit) {
      if (!this.ok('crit', 60)) return;
      this.tone('square', 1320, 1320, 0.06, 0.07);
      this.tone('square', 1980, 1980, 0.08, 0.05, 0.05);
    } else if (this.ok('hit', 45)) this.noiseHit(0.04, 0.12, 'bandpass', 2400, 900);
  }
  critical() {
    if (!this.ok('critical', 200)) return;
    this.tone('sawtooth', 110, 900, 1.3, 0.12);
    this.tone('square', 220, 1800, 1.3, 0.05);
  }
  explode(size: number) {
    if (!this.ok('explode', 100)) return;
    const k = Math.min(1, size / 6000);
    this.noiseHit(1.6 + k, 0.55, 'lowpass', 4000, 60);
    this.tone('sine', 140, 28, 1.2 + k, 0.7);
    this.tone('square', 70, 30, 0.6, 0.12);
  }
  collect(n: number) {
    if (!this.ok('collect', 40)) return;
    this.pickupCombo = Math.min(40, this.pickupCombo + Math.min(4, n));
    const f = 700 + this.pickupCombo * 22;
    this.tone('sine', f, f * 1.25, 0.04, 0.05);
  }
  decayCombo(dt: number) { this.pickupCombo = Math.max(0, this.pickupCombo - dt * 25); }
  alert() {
    if (!this.ok('alert', 1000)) return;
    for (let i = 0; i < 3; i++) {
      this.tone('square', 880, 860, 0.14, 0.09, i * 0.3);
      this.tone('square', 587, 580, 0.14, 0.09, i * 0.3 + 0.15);
    }
  }
  laserCharge() { if (this.ok('lc', 120)) this.tone('sawtooth', 120, 700, 0.85, 0.05); }
  laserFire() {
    if (!this.ok('lf', 80)) return;
    this.tone('sawtooth', 1200, 140, 0.4, 0.12);
    this.noiseHit(0.35, 0.15, 'highpass', 3000, 800);
  }
  enemyShot() { if (this.ok('es', 120)) this.tone('sine', 420, 160, 0.14, 0.08); }
  damage() {
    if (!this.ok('dmg', 120)) return;
    this.tone('square', 160, 60, 0.18, 0.18);
    this.noiseHit(0.15, 0.25, 'lowpass', 1800, 200);
  }
  shield() { if (this.ok('sh', 120)) this.tone('triangle', 1500, 2400, 0.12, 0.1); }
  shipDestroyed() {
    this.noiseHit(1.4, 0.6, 'lowpass', 3000, 50);
    this.tone('sawtooth', 300, 30, 1.2, 0.2);
  }
  enemyDeath() {
    if (!this.ok('ed', 60)) return;
    this.noiseHit(0.45, 0.35, 'lowpass', 3500, 120);
    this.tone('square', 600, 80, 0.3, 0.1);
  }
  powerUp() { [523, 659, 784, 1047].forEach((f, i) => this.tone('square', f, f, 0.09, 0.07, i * 0.07)); }
  dock() { [392, 523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, 0.15, 0.12, i * 0.08)); }
  engineOut() { this.tone('sawtooth', 400, 40, 1.2, 0.15); }
  dash() { if (this.ok('dash', 100)) { this.noiseHit(0.18, 0.2, 'bandpass', 600, 2600); this.tone('sine', 300, 900, 0.12, 0.06); } }
  boostStart() { if (this.ok('boost', 300)) { this.noiseHit(0.5, 0.18, 'lowpass', 400, 1600); this.tone('sawtooth', 80, 160, 0.5, 0.05); } }
  bossAlert() {
    if (!this.ok('bossal', 2000)) return;
    for (let i = 0; i < 4; i++) { this.tone('sawtooth', 110, 105, 0.35, 0.16, i * 0.45); this.tone('square', 220, 200, 0.35, 0.05, i * 0.45); }
  }
  click() { if (this.ok('click', 30)) this.tone('square', 660, 880, 0.05, 0.06); }

  // ---------- music: a small step sequencer, 124 BPM, A minor ----------
  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    this.nextStep = this.ctx.currentTime + 0.1;
    this.step = 0;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  stopMusic() {
    this.musicOn = false;
    clearInterval(this.timer);
  }

  private schedule() {
    const c = this.ctx!;
    const spb = 60 / 124 / 4; // 16th notes
    while (this.nextStep < c.currentTime + 0.12) {
      this.playStep(this.step, this.nextStep - c.currentTime);
      this.nextStep += spb;
      this.step = (this.step + 1) % 128;
    }
  }

  private playStep(i: number, when: number) {
    const bus = this.musicBus;
    const s = i % 16, bar = (i >> 4) % 8;
    const roots = [55, 55, 43.65, 49, 55, 55, 41.2, 49]; // A1 A1 F1 G1 A1 A1 E1 G1
    const root = roots[bar];
    // kick
    if (s % 4 === 0) this.tone('sine', 150, 40, 0.28, 0.9, when, bus);
    // hats
    if (s % 4 === 2) this.noiseHit(0.05, 0.18, 'highpass', 8000, 6000, when, bus);
    else if (s % 2 === 1 && bar >= 2) this.noiseHit(0.025, 0.06, 'highpass', 9000, 7000, when, bus);
    // clap on 2 and 4 in the second half
    if (bar >= 4 && (s === 4 || s === 12)) this.noiseHit(0.12, 0.2, 'bandpass', 1500, 1000, when, bus);
    // rolling bass (off-beat 16ths, ducked by the kick)
    if (s % 4 !== 0) this.bass(root * (s % 8 === 6 ? 2 : 1), when);
    // arpeggio sparkle
    if (bar >= 2 && s % 2 === 0) {
      const arp = [4, 3, 2.5, 3, 6, 4, 3, 2][(s / 2) % 8];
      this.tone('square', root * arp * 2, root * arp * 2, 0.08, 0.025, when, bus);
    }
  }

  private bass(f: number, when: number) {
    const c = this.ctx!, t = c.currentTime + when;
    const o = c.createOscillator(), flt = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.value = f;
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(900, t);
    flt.frequency.exponentialRampToValueAtTime(150, t + 0.11);
    flt.Q.value = 6;
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(flt).connect(g).connect(this.musicBus);
    o.start(t);
    o.stop(t + 0.14);
  }
}
