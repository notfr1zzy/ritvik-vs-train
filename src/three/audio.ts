/**
 * Fully synthesized sound engine — no audio assets needed.
 * Whistle, explosion, Lego clatter, derail clanks and a looping polar wind.
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private windStarted = false;
  enabled = true;

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.5 : 0;
      this.master.connect(this.ctx.destination);
    } catch {
      return null;
    }
    return this.ctx;
  }

  /** Call from any user gesture. */
  resume() {
    const c = this.ensure();
    if (c && c.state === "suspended") void c.resume();
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    const c = this.ensure();
    if (c && this.master) {
      this.master.gain.setTargetAtTime(on ? 0.5 : 0, c.currentTime, 0.06);
    }
  }

  private t() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  startWind() {
    const c = this.ensure();
    if (!c || this.windStarted) return;
    this.windStarted = true;
    const len = 2 * c.sampleRate;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    let v = 0;
    for (let i = 0; i < len; i++) {
      v = v * 0.97 + (Math.random() * 2 - 1) * 0.085;
      d[i] = v * 1.15;
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 430;
    lp.Q.value = 0.7;
    const g = c.createGain();
    g.gain.setValueAtTime(0, c.currentTime);
    g.gain.setTargetAtTime(0.55, c.currentTime + 0.4, 1.4);
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 0.2;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.master!);
    src.start();
    lfo.start();
  }

  whistle() {
    const c = this.ensure();
    if (!c || !this.master) return;
    const t = this.t();
    // D5 + F#5 + A5 — that unmistakable North-Indian-toy-train chord
    const freqs: Array<[number, number]> = [
      [587.33, 0.16],
      [739.99, 0.15],
      [880, 0.17],
    ];
    freqs.forEach(([f, amp], i) => {
      const o = c.createOscillator();
      o.type = "triangle";
      o.frequency.value = f * (i === 1 ? 1.003 : i === 2 ? 0.997 : 1);
      const sub = c.createOscillator();
      sub.type = "sine";
      sub.frequency.value = f * 0.5;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(amp, t + 0.09);
      g.gain.setValueAtTime(amp, t + 1.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.45);
      o.connect(g);
      sub.connect(g);
      g.connect(this.master!);
      o.start(t);
      o.stop(t + 1.5);
      sub.start(t);
      sub.stop(t + 1.5);
    });
    // breathy chuff under the whistle
    const len = Math.floor(0.8 * c.sampleRate);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.4;
    const src = c.createBufferSource();
    src.buffer = buf;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1400;
    bp.Q.value = 1.4;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.12, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.master);
    src.start(t);
  }

  explosion() {
    const c = this.ensure();
    if (!c || !this.master) return;
    const t = this.t();
    // layered noise burst
    const len = Math.floor(1.5 * c.sampleRate);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const p = i / len;
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - p, 2.7);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(950, t);
    lp.frequency.exponentialRampToValueAtTime(52, t + 1.35);
    const g = c.createGain();
    g.gain.setValueAtTime(1.0, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.45);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    src.start(t);
    // sub-bass thump
    const o = c.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(98, t);
    o.frequency.exponentialRampToValueAtTime(33, t + 1.15);
    const og = c.createGain();
    og.gain.setValueAtTime(0.95, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    o.connect(og);
    og.connect(this.master);
    o.start(t);
    o.stop(t + 1.25);
  }

  clatter() {
    const c = this.ensure();
    if (!c || !this.master) return;
    const t0 = this.t();
    for (let i = 0; i < 11; i++) {
      const t = t0 + 0.18 + Math.random() * 1.7;
      const o = c.createOscillator();
      o.type = "square";
      o.frequency.value = 850 + Math.random() * 2350;
      const g = c.createGain();
      const amp = 0.045 + Math.random() * 0.055;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(amp, t + 0.007);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08 + Math.random() * 0.07);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + 0.22);
    }
  }

  clank() {
    const c = this.ensure();
    if (!c || !this.master) return;
    const t = this.t();
    [318, 205, 147].forEach((f, i) => {
      const o = c.createOscillator();
      o.type = "square";
      o.frequency.value = f;
      const bp = c.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = f * 3.2;
      bp.Q.value = 7;
      const g = c.createGain();
      const at = t + i * 0.085;
      const amp = 0.17 - i * 0.04;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(amp, at + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.62);
      o.connect(bp);
      bp.connect(g);
      g.connect(this.master!);
      o.start(at);
      o.stop(at + 0.7);
    });
  }

  /** The severed head boinging along the snow. */
  boing() {
    const c = this.ensure();
    if (!c || !this.master) return;
    const t = this.t();
    const o = c.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(340, t + 0.14);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + 0.36);
  }

  blip() {
    const c = this.ensure();
    if (!c || !this.master) return;
    const t = this.t();
    const o = c.createOscillator();
    o.type = "sine";
    o.frequency.value = 1180;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + 0.12);
  }
}

export const audio = new AudioEngine();
