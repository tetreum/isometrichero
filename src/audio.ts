/** All sound is made here with the Web Audio API, so the game ships no audio files. */
type Theme = 'marble' | 'ash' | 'gothic' | 'jade' | 'world' | 'meadow';
interface Mood { root: number; scale: number[]; bpm: number; chords: number[][]; pluck: number; pad: OscillatorType; dark: number; drum: string }
/** Scale steps in semitones above the root (a MIDI note); chords are scale degrees. `drum`: x deep, o rim, - rest, one per half beat. */
const MOODS: Record<Theme, Mood> = {
  meadow: { root: 57, scale: [0, 2, 4, 7, 9], bpm: 76, chords: [[0, 2, 3], [1, 3, 4], [0, 2, 4], [1, 2, 4]], pluck: 0.55, pad: 'triangle', dark: 1500, drum: '--------' },
  world: { root: 55, scale: [0, 2, 3, 5, 7, 9, 10], bpm: 92, chords: [[0, 2, 4], [3, 5, 7], [6, 8, 10], [4, 6, 8]], pluck: 0.62, pad: 'triangle', dark: 1400, drum: 'x--ox-o-' },
  marble: { root: 50, scale: [0, 1, 4, 5, 7, 8, 10], bpm: 84, chords: [[0, 2, 4], [1, 3, 5], [0, 2, 4], [6, 8, 10]], pluck: 0.45, pad: 'sawtooth', dark: 620, drum: 'x---x-o-' },
  gothic: { root: 45, scale: [0, 2, 3, 5, 7, 8, 11], bpm: 72, chords: [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8]], pluck: 0.32, pad: 'sawtooth', dark: 480, drum: 'x--x----' },
  jade: { root: 52, scale: [0, 2, 3, 6, 7, 9, 10], bpm: 66, chords: [[0, 2, 4], [1, 3, 5], [6, 8, 10], [0, 2, 4]], pluck: 0.5, pad: 'triangle', dark: 900, drum: 'o---o---' },
  ash: { root: 48, scale: [0, 1, 3, 5, 7, 8, 10], bpm: 100, chords: [[0, 2, 4], [1, 3, 5], [5, 7, 9], [4, 6, 8]], pluck: 0.4, pad: 'sawtooth', dark: 700, drum: 'x-xox-xo' },
};
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

export class Audio {
  private ctx: BaseAudioContext | null = null;
  private music!: GainNode; private sound!: GainNode; private noise!: AudioBuffer;
  private strings = new Map<number, AudioBuffer>();
  private volume = { music: 0.6, sound: 0.8 };
  private mood: Theme | null = null; private next = 0; private beat = 0; private combo = 0; private last = 0;
  private fight = 0;

  /** Browsers only allow sound after a tap, so this is called from the first one. */
  start() {
    if (this.ctx) { void (this.ctx as AudioContext).resume?.(); return; }
    try { this.wire(new AudioContext()); } catch { return; }
    window.setInterval(() => this.schedule(), 90);
    document.addEventListener('visibilitychange', () => { const c = this.ctx as AudioContext; if (document.hidden) void c.suspend(); else void c.resume(); });
  }
  wire(ctx: BaseAudioContext) {
    this.ctx = ctx;
    const out = ctx.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.connect(ctx.destination);
    this.music = ctx.createGain(); this.sound = ctx.createGain(); this.music.connect(out); this.sound.connect(out);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // A small hall, shared by music and effects
    const hall = ctx.createBuffer(2, ctx.sampleRate * 2.2, ctx.sampleRate); for (let c = 0; c < 2; c++) { const h = hall.getChannelData(c); for (let i = 0; i < h.length; i++) h[i] = (Math.random() * 2 - 1) * (1 - i / h.length) ** 3; }
    const rev = ctx.createConvolver(); rev.buffer = hall; const wet = ctx.createGain(); wet.gain.value = 0.28; this.music.connect(rev); this.sound.connect(rev); rev.connect(wet).connect(out);
    this.level(this.volume);
  }
  level(v: { music: number; sound: number }) { this.volume = v; if (!this.ctx) return; this.music.gain.value = v.music * 1.1; this.sound.gain.value = v.sound * 0.9; }
  play(theme: Theme) { if (this.mood === theme) return; this.mood = theme; this.beat = 0; this.next = (this.ctx?.currentTime ?? 0) + 0.4; }
  /** Drums come forward for a while after a fight. */
  tension() { this.fight = (this.ctx?.currentTime ?? 0) + 9; }

  // ---------- music ----------
  schedule(until = (this.ctx?.currentTime ?? 0) + 0.35) {
    if (!this.ctx || !this.mood) return;
    const m = MOODS[this.mood], half = 30 / m.bpm;
    if (this.next < this.ctx.currentTime - 1) this.next = this.ctx.currentTime + 0.05;
    for (; this.next < until; this.next += half, this.beat++) {
      const b = this.beat, bar = Math.floor(b / 8), chord = m.chords[bar % m.chords.length], t = this.next;
      const note = (deg: number) => m.root + m.scale[((deg % m.scale.length) + m.scale.length) % m.scale.length] + 12 * Math.floor(deg / m.scale.length);
      if (b % 8 === 0) { for (const c of chord) this.pad(note(c), t, half * 8.6, m); this.tone(this.music, 'sine', hz(note(chord[0]) - 12), t, half * 7, 0.16); }
      const phrase = Math.sin(bar * 12.9 + (b % 8) * 78.2) * 43758.5, dice = phrase - Math.floor(phrase);
      if (dice < m.pluck && bar % 8 !== 7) this.pluck(note(chord[Math.floor(dice * 97) % 3] + (b % 4 === 0 ? 0 : [0, 2, 4, 1][Math.floor(dice * 31) % 4]) + 7), t, 0.2 + (b % 8 === 0 ? 0.08 : 0));
      const hot = t < this.fight, d = m.drum[b % 8];
      if (d === 'x' && (bar % 4 || hot)) this.drum(t, 62, hot ? 0.5 : 0.22); else if (d === 'o') this.hiss(this.music, t, 0.05, 3200, hot ? 0.12 : 0.05); else if (hot) this.hiss(this.music, t, 0.03, 6000, 0.05);
    }
  }
  private pad(n: number, t: number, len: number, m: Mood) {
    const c = this.ctx!, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(m.dark * 0.6, t); f.frequency.linearRampToValueAtTime(m.dark, t + len / 2); f.frequency.linearRampToValueAtTime(m.dark * 0.5, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.055, t + len * 0.3); g.gain.linearRampToValueAtTime(0, t + len);
    for (const cents of [-7, 6]) { const o = c.createOscillator(); o.type = m.pad; o.frequency.value = hz(n); o.detune.value = cents; o.connect(f); o.start(t); o.stop(t + len); }
    f.connect(g).connect(this.music);
  }
  /** Lyre string (Karplus-Strong), kept per note. */
  private pluck(n: number, t: number, vol: number, out: AudioNode = this.music) {
    const c = this.ctx!; let b = this.strings.get(n);
    if (!b) {
      const sr = c.sampleRate, N = Math.max(2, Math.round(sr / hz(n))), len = Math.floor(sr * 1.8); b = c.createBuffer(1, len, sr); const d = b.getChannelData(0), ring = Float32Array.from({ length: N }, () => Math.random() * 2 - 1);
      for (let i = 0; i < len; i++) { const k = i % N, v = ring[k]; d[i] = v * (1 - i / len); ring[k] = (v + ring[(k + 1) % N]) * 0.4975; }
      this.strings.set(n, b);
    }
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g).connect(out); s.start(t);
  }

  // ---------- building blocks ----------
  private tone(out: AudioNode, type: OscillatorType, f: number, t: number, len: number, vol: number, to = f) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, len / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
  }
  private hiss(out: AudioNode, t: number, len: number, f: number, vol: number, to = f, type: BiquadFilterType = 'bandpass') {
    const c = this.ctx!, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.Q.value = 0.9; b.frequency.setValueAtTime(f, t); if (to !== f) b.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
  }
  private drum(t: number, f: number, vol: number, out: AudioNode = this.music) { this.tone(out, 'sine', f * 2.1, t, 0.34, vol, f * 0.62); this.hiss(out, t, 0.05, 260, vol * 0.5); }
  private fx(run: (t: number, out: AudioNode) => void) { if (this.ctx && this.volume.sound > 0) run(this.ctx.currentTime, this.sound); }

  // ---------- effects ----------
  tap() { this.fx((t, o) => this.tone(o, 'sine', 720, t, 0.07, 0.35, 900)); }
  step() { this.fx((t, o) => this.hiss(o, t, 0.07, 420 + Math.random() * 160, 0.9)); }
  swing() { this.fx((t, o) => this.hiss(o, t, 0.18, 700, 1.1, 3600)); }
  hit(big = false) { this.tension(); this.fx((t, o) => { this.hiss(o, t, big ? 0.22 : 0.12, big ? 900 : 1500, 1.6, 240); this.tone(o, 'triangle', big ? 150 : 230, t, big ? 0.24 : 0.16, 0.9, 52); if (big) this.tone(o, 'square', 1180, t, 0.09, 0.05, 700); }); }
  bones() { this.fx((t, o) => { for (let i = 0; i < 6; i++) this.tone(o, 'triangle', 480 + Math.random() * 900, t + 0.03 + i * 0.05 + Math.random() * 0.03, 0.06, 0.16, 300); }); }
  /** Rises a step with each gain in a row. */
  gain(size = 1) {
    this.fx((t, o) => {
      if (t - this.last > 7) this.combo = 0; this.last = t;
      const up = Math.min(9, this.combo++), s = [0, 2, 4, 7, 9];
      for (let i = 0; i < 3 + Math.round(size); i++) { const k = up + i; this.pluck(69 + s[k % 5] + 12 * Math.floor(k / 5), t + i * 0.055, 0.42, o); }
      this.tone(o, 'sine', 220, t, 0.5, 0.14 * size, 440);
    });
  }
  chest() { this.fx((t, o) => { this.hiss(o, t, 0.12, 500, 0.3, 900); for (let i = 0; i < 7; i++) this.tone(o, 'sine', 1500 + Math.random() * 1800, t + 0.08 + i * 0.045, 0.16, 0.08); }); }
  gate() { this.fx((t, o) => { this.hiss(o, t, 0.7, 300, 0.24, 1800); [62, 66, 69, 74].forEach((n, i) => this.pluck(n, t + i * 0.1, 0.4, o)); }); }
  lose() { this.fx((t, o) => { this.drum(t, 50, 0.9, o); this.hiss(o, t, 0.6, 1200, 0.5, 120, 'lowpass'); this.tone(o, 'sawtooth', 196, t + 0.12, 0.5, 0.12, 82); }); }
  roar() { this.fx((t, o) => { this.tone(o, 'sawtooth', 92, t, 1.1, 0.3, 46); this.tone(o, 'square', 63, t, 1.2, 0.16, 38); this.hiss(o, t, 1.1, 500, 0.4, 160, 'lowpass'); }); }
  strain() { this.fx((t, o) => { this.tone(o, 'sawtooth', 70, t, 1.7, 0.22, 320); this.hiss(o, t, 1.7, 300, 0.3, 2400); }); }
  blast() { this.fx((t, o) => { this.drum(t, 42, 1, o); this.hiss(o, t, 1.4, 5000, 0.55, 140, 'lowpass'); [57, 64, 69, 76, 81].forEach((n, i) => this.pluck(n, t + 0.05 + i * 0.06, 0.55, o)); }); }
  portal() { this.fx((t, o) => { this.tone(o, 'sine', 180, t, 0.9, 0.24, 760); this.hiss(o, t, 0.9, 400, 0.22, 3000); }); }
  shrine() { this.fx((t, o) => [50, 57, 62, 66, 69, 74].forEach((n, i) => { this.tone(o, 'sine', hz(n), t + i * 0.09, 1.6, 0.12); this.pluck(n + 12, t + i * 0.09, 0.3, o); })); }
  fanfare() { this.fx((t, o) => [[57, 61, 64], [59, 62, 66], [64, 68, 71, 76]].forEach((c, i) => c.forEach((n) => { this.tone(o, 'triangle', hz(n), t + i * 0.24, i === 2 ? 1.4 : 0.3, 0.14); this.pluck(n + 12, t + i * 0.24, 0.3, o); }))); }
  buy() { this.fx((t, o) => { this.pluck(74, t, 0.4, o); this.pluck(81, t + 0.07, 0.4, o); }); }
  no() { this.fx((t, o) => { this.tone(o, 'square', 150, t, 0.09, 0.16); this.tone(o, 'square', 120, t + 0.1, 0.12, 0.16); }); }
  talk(pitch = 1) { this.fx((t, o) => { for (let i = 0; i < 4; i++) this.tone(o, 'triangle', (190 + Math.random() * 90) * pitch, t + i * 0.07, 0.06, 0.22); }); }
}
export const audio = new Audio();
export type { Theme as Music };
