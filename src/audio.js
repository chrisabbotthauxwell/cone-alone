// All sound is synthesised: plucked "acoustic guitar" (Karplus-Strong), warm pads, Foley.

const midi = (n) => 440 * 2 ** ((n - 69) / 12);

// A chord progression per district, drifting from warm to late-night.
const SONGS = {
  golden: { bpm: 84, chords: [[48, 55, 60, 64], [45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59]] },
  dusk: { bpm: 92, chords: [[45, 52, 57, 60], [41, 48, 57, 64], [48, 55, 59, 64], [43, 50, 55, 62]] },
  bluehour: { bpm: 72, chords: [[50, 57, 60, 65], [46, 53, 57, 62], [41, 48, 55, 57], [48, 55, 59, 62]] },
  night: { bpm: 100, chords: [[40, 47, 55, 59], [48, 55, 59, 64], [45, 52, 55, 60], [47, 54, 57, 62]] },
  midnight: { bpm: 68, chords: [[41, 48, 57, 64], [43, 50, 59, 64], [40, 47, 55, 62], [45, 52, 60, 64]] },
};
const PATTERN = [0, 2, 1, 3, 2, 1, 3, 2];

export class Audio {
  constructor() {
    this.muted = false;
    this.ctx = null;
    this.plucks = new Map();
    this.song = SONGS.golden;
    this.step = 0;
  }

  /** Must be called from a user gesture. */
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = (this.ctx = new Ctx());
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    this.master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    this.music = ctx.createGain();
    this.music.gain.value = 0.32;
    this.music.connect(this.master);
    this.fx = ctx.createGain();
    this.fx.connect(this.master);

    // Shared echo for the hollow "tap-echo" ding.
    this.echo = ctx.createDelay(1);
    this.echo.delayTime.value = 0.19;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.42;
    this.echo.connect(feedback).connect(this.echo);
    this.echo.connect(this.fx);

    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    // Rubber on concrete: looped noise whose level follows ground speed.
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    this.scrapeFilter = ctx.createBiquadFilter();
    this.scrapeFilter.type = 'bandpass';
    this.scrapeFilter.frequency.value = 700;
    this.scrapeFilter.Q.value = 0.8;
    this.scrape = ctx.createGain();
    this.scrape.gain.value = 0;
    src.connect(this.scrapeFilter).connect(this.scrape).connect(this.fx);
    src.start();

    this.next = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 100);
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.8;
  }

  setSong(name) {
    this.song = SONGS[name] || SONGS.golden;
    this.step = 0;
  }

  pluck(note) {
    if (this.plucks.has(note)) return this.plucks.get(note);
    const rate = this.ctx.sampleRate, n = Math.round(rate / midi(note));
    const buf = this.ctx.createBuffer(1, rate * 2, rate);
    const out = buf.getChannelData(0);
    const ring = Float32Array.from({ length: n }, () => Math.random() * 2 - 1);
    for (let i = 0; i < out.length; i++) {
      const k = i % n;
      out[i] = ring[k];
      ring[k] = (ring[k] + ring[(k + 1) % n]) * 0.4975;
    }
    this.plucks.set(note, buf);
    return buf;
  }

  play(buffer, at, gain, dest) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = buffer;
    g.gain.value = gain;
    s.connect(g).connect(dest);
    s.start(at);
  }

  schedule() {
    const ctx = this.ctx;
    const beat = 60 / this.song.bpm / 2;
    if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.05;
    while (this.next < ctx.currentTime + 0.4) {
      const chord = this.song.chords[Math.floor(this.step / 8) % this.song.chords.length];
      const i = this.step % 8;
      this.play(this.pluck(chord[PATTERN[i]] + 12), this.next + Math.random() * 0.012, i === 0 ? 0.5 : 0.28, this.music);
      if (i === 0) {
        this.play(this.pluck(chord[0]), this.next, 0.5, this.music);
        for (const note of chord.slice(1)) this.pad(midi(note), this.next, beat * 8);
      }
      this.next += beat;
      this.step++;
    }
  }

  pad(freq, at, len) {
    const ctx = this.ctx, g = ctx.createGain(), f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 620;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.045, at + len * 0.4);
    g.gain.linearRampToValueAtTime(0, at + len * 1.1);
    for (const detune of [-7, 7]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = freq;
      o.detune.value = detune;
      o.connect(f);
      o.start(at);
      o.stop(at + len * 1.15);
    }
    f.connect(g).connect(this.music);
  }

  tone(freq, { to = freq, len = 0.15, gain = 0.3, type = 'sine', at = 0, echo = false } = {}) {
    const ctx = this.ctx, t = ctx.currentTime + at;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(this.fx);
    if (echo) g.connect(this.echo);
    o.start(t);
    o.stop(t + len + 0.02);
  }

  burst(freq, { len = 0.12, gain = 0.3, q = 1, type = 'bandpass', at = 0, to = freq } = {}) {
    const ctx = this.ctx, t = ctx.currentTime + at;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f).connect(g).connect(this.fx);
    s.start(t, Math.random() * 0.5);
    s.stop(t + len + 0.02);
  }

  /** Continuous sounds, from the cone's current motion. */
  motion(speed, grounded, upright) {
    if (!this.ctx) return;
    const level = grounded && speed > 0.3 ? Math.min(0.14, speed * 0.025) * (upright ? 1 : 1.8) : 0;
    this.scrape.gain.setTargetAtTime(level, this.ctx.currentTime, 0.05);
    this.scrapeFilter.frequency.setTargetAtTime(upright ? 500 + speed * 90 : 1500, this.ctx.currentTime, 0.1);
  }

  event(e) {
    if (!this.ctx) return;
    const s = e.strength ?? 0.5;
    switch (e.type) {
      case 'thwump': this.tone(130, { to: 45, len: 0.22, gain: 0.35 + s * 0.35 }); this.burst(300, { len: 0.09, gain: 0.25 }); break;
      case 'clatter':
        for (let i = 0; i < 3; i++) this.burst(1500 + Math.random() * 2200, { len: 0.045, gain: 0.1 + s * 0.25, q: 7, at: i * (0.03 + Math.random() * 0.03) });
        break;
      case 'hop': this.burst(500, { to: 1800, len: 0.16, gain: 0.12 }); this.tone(180 + s * 80, { to: 340, len: 0.1, gain: 0.12, type: 'triangle' }); break;
      case 'perfect': [0, 4, 7].forEach((n, i) => this.tone(midi(76 + n), { len: 0.25, gain: 0.13, at: i * 0.05 })); break;
      case 'flop': this.burst(400, { len: 0.18, gain: 0.2 }); break;
      case 'slap': this.tone(110, { to: 55, len: 0.12, gain: 0.2 + s * 0.25 }); this.burst(600, { len: 0.06, gain: 0.1 + s * 0.15 }); break;
      case 'bonk': this.tone(320, { to: 150, len: 0.18, gain: 0.4, type: 'triangle', echo: true }); break;
      case 'ding':
        this.tone(610, { to: 560, len: 0.14, gain: 0.35, type: 'triangle', echo: true });
        this.tone(1370, { to: 1300, len: 0.06, gain: 0.15, echo: true });
        this.burst(2600, { len: 0.03, gain: 0.2, q: 4 });
        break;
      case 'honk': this.tone(330, { len: 0.4, gain: 0.14, type: 'square' }); this.tone(415, { len: 0.4, gain: 0.12, type: 'square' }); break;
      case 'whack': this.tone(90, { to: 40, len: 0.3, gain: 0.6 }); this.burst(900, { len: 0.2, gain: 0.35 }); break;
      case 'woof': for (const at of [0, 0.18]) { this.tone(260, { to: 150, len: 0.11, gain: 0.22, type: 'sawtooth', at }); this.burst(700, { len: 0.08, gain: 0.15, at }); } break;
      case 'oof': this.tone(210, { to: 120, len: 0.2, gain: 0.25, type: 'sawtooth' }); break;
      case 'quack': for (const at of [0, 0.16]) this.tone(520, { to: 360, len: 0.12, gain: 0.14, type: 'square', at }); break;
      case 'coo': case 'pigeon':
        for (const at of [0, 0.17, 0.34]) this.tone(520, { to: 400, len: 0.14, gain: 0.18, at });
        if (e.type === 'pigeon') for (let i = 0; i < 6; i++) this.burst(900, { len: 0.06, gain: 0.18, at: i * 0.07 });
        break;
      case 'splash': this.burst(1800, { to: 300, len: 0.8, gain: 0.5, q: 0.5 }); break;
      case 'fell': this.tone(700, { to: 120, len: 0.45, gain: 0.2 }); break;
      case 'caught': [0, -2, -5].forEach((n, i) => this.tone(midi(60 + n), { len: 0.22, gain: 0.2, type: 'triangle', at: i * 0.16 })); break;
      case 'tape': [0, 7, 12].forEach((n, i) => this.tone(midi(84 + n), { len: 0.3, gain: 0.12, at: i * 0.06 })); break;
      case 'checkpoint': [0, 7].forEach((n, i) => this.tone(midi(72 + n), { len: 0.4, gain: 0.12, at: i * 0.1 })); break;
      case 'halt': this.burst(2500, { to: 900, len: 0.5, gain: 0.12, q: 6 }); break;
      case 'stack': case 'board': this.tone(440, { to: 660, len: 0.12, gain: 0.2, type: 'triangle' }); break;
      case 'goal': [0, 4, 7, 12, 16].forEach((n, i) => this.play(this.pluck(60 + n), this.ctx.currentTime + i * 0.09, 0.5, this.fx)); break;
      default: break;
    }
  }
}
