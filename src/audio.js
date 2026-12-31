// All sounds are synthesised, except Stephane's shout, which is a recording.
import { shout, jai } from './voice.js';
let ctx, master, noiseBuf;
/** iPhones treat web sounds like ringtones: silent mode mutes them. Asking for "playback" makes them behave like a video. */
let quiet;
function session(on) {
  try {
    if (navigator.audioSession) { navigator.audioSession.type = on ? 'playback' : 'ambient'; return; }
    if (!/iP(hone|ad|od)/.test(navigator.userAgent) && !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return;
    // Older iPhones: an audio element playing silence has the same effect
    if (!quiet) { const n = 8000, b = new DataView(new ArrayBuffer(44 + n)), w = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); b.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); w(36, 'data'); b.setUint32(40, n, true); for (let i = 0; i < n; i++) b.setUint8(44 + i, 128); quiet = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); quiet.loop = true; quiet.setAttribute('playsinline', ''); }
    if (on) quiet.play().catch(() => {}); else quiet.pause();
  } catch { /* the phone decides */ }
}
/** Phones stop the sound after a call, a lock or an app switch, and only start it again during a touch. */
const wake = () => { if (!ctx || document.hidden) return; if (ctx.state !== 'running') ctx.resume().catch(() => {}); if (quiet?.paused && sound.on) quiet.play().catch(() => {}); };
for (const e of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(e, wake, { capture: true, passive: true });
document.addEventListener('visibilitychange', wake);

export const sound = {
  on: true,
  init() {
    session(this.on);
    if (ctx) return wake();
    ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume();
    master = ctx.createGain(); master.gain.value = this.on ? 0.8 : 0; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.record();
    // Wind in the leaves
    const w = ctx.createBufferSource(); w.buffer = noiseBuf; w.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.5;
    const g = ctx.createGain(); g.gain.value = 0.035;
    const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 0.09; lg.gain.value = 0.018; l.connect(lg).connect(g.gain); l.start();
    w.connect(f).connect(g).connect(master); w.start();
    const bird = () => { if (ctx.state === 'running') this.bird(); setTimeout(bird, 2500 + Math.random() * 6000); };
    setTimeout(bird, 1500);
  },
  set(on) { this.on = on; session(on); wake(); if (master) master.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.05); },
  listener(x, y, z, fx, fz) {
    if (!ctx) return;
    const l = ctx.listener;
    if (l.positionX) { l.positionX.value = x; l.positionY.value = y; l.positionZ.value = z; l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz; }
    else { l.setPosition(x, y, z); l.setOrientation(fx, 0, fz, 0, 1, 0); }
  },
  at(p, ref = 5) {
    if (!p) return master;
    const n = ctx.createPanner(); n.panningModel = 'HRTF'; n.refDistance = ref; n.rolloffFactor = 0.9;
    n.positionX.value = p.x; n.positionY.value = 1.5; n.positionZ.value = p.z; n.connect(master); return n;
  },
  // A sung vowel: a buzzing source through three formant filters
  voice(p, notes, formants, gain = 0.5, ref = 5) {
    if (!ctx) return;
    const out = this.at(p, ref); let t = ctx.currentTime + 0.02;
    for (const [f0, f1, dur, gap = 0.04] of notes) {
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + dur);
      const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 5.5; vg.gain.value = f0 * 0.012; vib.connect(vg).connect(o.frequency);
      const e = ctx.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(gain, t + Math.min(0.05, dur * 0.3)); e.gain.setValueAtTime(gain, t + dur * 0.65); e.gain.linearRampToValueAtTime(0, t + dur);
      for (const [f, q, a] of formants) { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const g = ctx.createGain(); g.gain.value = a; o.connect(b).connect(g).connect(e); }
      e.connect(out); o.start(t); vib.start(t); o.stop(t + dur); vib.stop(t + dur);
      t += dur + gap;
    }
  },
  // Olivier's shout comes from the voice model; OuOu never calls. A few versions are made at the start, so no two in a row are the same.
  takes: { shout: [], angry: [], jai: [] },
  record() {
    const make = { shout, jai }, todo = ['shout', 'jai', 'shout', 'jai', 'shout', 'jai', 'shout'];
    fetch('/sounds/stephane.wav').then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no))).then((b) => this.takes.angry.push(b)).catch(() => {}); // a real recording; without it, the bubble still shows
    const next = () => { const k = todo.shift(); if (!k) return; const d = make[k](ctx.sampleRate), b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.copyToChannel(d, 0); this.takes[k].push(b); setTimeout(next, 120); };
    next();
  },
  say(kind, p, gain, ref) {
    const list = this.takes[kind]; if (!ctx || !list.length) return 0;
    if (list.length > 1) list.push(list.splice(Math.floor(Math.random() * (list.length - 1)), 1)[0]); // the last one played waits its turn
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = list.at(-1); s.playbackRate.value = 0.98 + Math.random() * 0.04; g.gain.value = gain; s.connect(g).connect(this.at(p, ref)); s.start(); return s.buffer.duration;
  },
  yell(p) { return this.say('shout', p, 0.85, 9); },
  /** Stephane, louder than the engines, which drop back while he shouts. Returns the length in seconds. */
  rage(p) { const s = this.say('angry', p, 1.35, 22); this.hush = ctx ? ctx.currentTime + s * 0.8 : 0; return s; },
  /** OuOu wants the ball. */
  jai(p) { return this.say('jai', p, 1.1, 14); },
  whistle(n = 1) { for (let i = 0; i < n; i++) for (const [f, g] of [[2350, 0.05], [2470, 0.04]]) this.reed(f, i === n - 1 ? 0.55 : 0.16, i * 0.24, g); },
  boot(p, hard = 1) { this.noise(p, 170, 0.12, 1.3 * hard, 0, 'lowpass'); this.noise(p, 900, 0.05, 0.6 * hard); },
  clap(p) { this.noise(p, 1200, 0.07, 1); this.noise(p, 260, 0.12, 0.9, 0, 'lowpass'); },
  hush: 0,
  /** A musical car horn: five notes on two trumpets. */
  horn() { [[392, 0.1], [392, 0.1], [392, 0.1], [523, 0.26], [659, 0.34]].reduce((d, [f, l]) => { for (const [k, g] of [[1, 0.1], [1.26, 0.07]]) this.reed(f * k, l, d, g); return d + l + 0.035; }, 0); },
  reed(f, dur, delay, gain) { if (!ctx) return; const t = ctx.currentTime + delay, o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f; b.type = 'lowpass'; b.frequency.value = 2600; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.015); g.gain.setValueAtTime(gain, t + dur - 0.02); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(b).connect(g).connect(master); o.start(t); o.stop(t + dur); },
  whoosh(up) { this.noise(null, up ? 700 : 1300, 0.7, 0.35); },
  tumble(p) { for (let i = 0; i < 9; i++) this.noise(p, 320 + Math.random() * 500, 0.13, 0.75, i * 0.05 + Math.random() * 0.05, 'lowpass'); },
  /** Leaves moving where OuOu hides: the only thing that gives him away. */
  rustle(p) { for (let i = 0; i < 7; i++) this.noise(p, 2300 + Math.random() * 2600, 0.09 + Math.random() * 0.1, 0.3 + Math.random() * 0.3, i * 0.1 + Math.random() * 0.06 + (i > 3 ? 0.35 : 0)); },
  giggle(p) { const n = []; for (let i = 0; i < 7; i++) n.push([330 - i * 14, 270 - i * 12, 0.085, 0.055]); this.voice(p, n, [[520, 5, 1.3], [1700, 8, 0.45], [2500, 9, 0.15]], 0.7); },
  yelp(p) { this.voice(p, [[260, 480, 0.28]], [[640, 5, 1.3], [1150, 7, 0.7], [2500, 9, 0.12]], 0.8); },
  // Pat: a yelp of pain, then a groan
  ouch(p) { this.voice(p, [[230, 330, 0.16, 0.03], [320, 170, 0.42, 0.3], [170, 125, 0.7]], [[760, 5, 1.2], [1250, 7, 0.6], [2500, 9, 0.12]], 0.8); },
  // Olivier hit by a smelly garment: a soft thud, then two coughs
  squelch() { this.noise(null, 260, 0.2, 0.7, 0, 'lowpass'); },
  cough() { for (const [d, f] of [[0.35, 700], [0.62, 600]]) { this.noise(null, f, 0.16, 0.5, d); this.noise(null, 1700, 0.1, 0.2, d); } },
  /** One running engine. key: which car; k: 0 idle to 1 flat out; null stops it. */
  motors: {},
  engine(key, k, p, load = 1) {
    if (!ctx) return;
    let m = this.motors[key];
    if (k === null) { if (m) { m.g.gain.setTargetAtTime(0, ctx.currentTime, 0.15); for (const o of m.all) o.stop(ctx.currentTime + 1); delete this.motors[key]; } return; }
    if (!m) {
      m = this.motors[key] = { all: [], g: ctx.createGain(), f: ctx.createBiquadFilter(), pan: ctx.createPanner() }; m.g.gain.value = 0; m.f.type = 'lowpass'; m.f.Q.value = 1.4; m.pan.refDistance = 5; m.pan.rolloffFactor = 1.1;
      const shape = ctx.createWaveShaper(), c = new Float32Array(257); for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 2.6); shape.curve = c;
      m.osc = [[1, 'sawtooth', 0.5], [0.5, 'square', 0.32], [2.01, 'sawtooth', 0.16]].map(([r, type, v]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; g.gain.value = v; o.connect(g).connect(shape); o.start(); m.all.push(o); return [o, r]; });
      const n = ctx.createBufferSource(), ng = ctx.createGain(); n.buffer = noiseBuf; n.loop = true; ng.gain.value = 0.12; n.connect(ng).connect(shape); n.start(); m.all.push(n);
      shape.connect(m.f).connect(m.g).connect(m.pan).connect(master);
    }
    // Four gears: the note climbs, then drops at each change
    const t = ctx.currentTime, q = Math.min(3.999, k * 4), gear = Math.floor(q), rev = 0.36 + 0.5 * (gear ? 0.35 + 0.65 * (q - gear) : q) + gear * 0.035, f = 42 + 120 * rev;
    for (const [o, r] of m.osc) o.frequency.setTargetAtTime(f * r, t, 0.05);
    m.f.frequency.setTargetAtTime(350 + 1900 * rev * (0.5 + 0.5 * load), t, 0.06); m.g.gain.setTargetAtTime((0.1 + 0.16 * rev * (0.55 + 0.45 * load)) * (t < this.hush ? 0.4 : 1), t, 0.08);
    m.pan.positionX.value = p.x; m.pan.positionY.value = p.y; m.pan.positionZ.value = p.z;
  },
  crash(p, force) { this.noise(p, 240, 0.35, 0.9 * force + 0.2, 0, 'lowpass'); this.noise(p, 2600, 0.22, 0.5 * force + 0.1); for (const f of [410, 733, 1190]) this.tone(f * (0.9 + Math.random() * 0.2), 0.18, 0, 0.05 * force + 0.02); },
  skid(p, long = 0.7) { this.noise(p, 1900, long, 0.55); this.noise(p, 1250, long * 0.8, 0.4, 0.05); },
  // Suzie: short, deep barks
  bark(p, n = 2) { const N = []; for (let i = 0; i < n; i++) N.push([310, 150, 0.13, 0.19]); this.voice(p, N, [[480, 3, 1.5], [1050, 4, 0.9], [2100, 6, 0.25]], 0.9, 6); for (let i = 0; i < n; i++) this.noise(p, 900, 0.12, 0.3, 0.02 + i * 0.32); },
  puff(p) { for (let i = 0; i < 4; i++) this.noise(p, 900, 0.22, 0.16, i * 0.42); },
  noise(p, freq, dur, gain, delay = 0, type = 'bandpass') {
    if (!ctx) return;
    const t = ctx.currentTime + delay, s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = 0.9;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + dur * 0.2); g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    s.connect(f).connect(g).connect(this.at(p)); s.start(t, Math.random()); s.stop(t + dur);
  },
  step(p, dirt, heavy) { this.noise(p, dirt ? 520 : 1500, 0.11, heavy ? 0.3 : 0.14); if (heavy) this.noise(p, 90, 0.14, 0.55, 0, 'lowpass'); },
  tone(f, dur, delay = 0, gain = 0.14) {
    if (!ctx) return; const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0006, t + dur); o.connect(g).connect(master); o.start(t); o.stop(t + dur);
  },
  pickup() { this.tone(660, 0.14); this.tone(990, 0.22, 0.07); },
  fanfare(big) { (big ? [392, 523, 659, 784, 659, 784, 1047] : [523, 659, 784]).forEach((f, i) => this.tone(f, 0.4, i * 0.13, 0.17)); },
  lose() { [392, 349, 311, 262].forEach((f, i) => this.tone(f, 0.5, i * 0.24, 0.15)); },
  bird() {
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), p = this.at({ x: (Math.random() - 0.5) * 90, z: (Math.random() - 0.5) * 90 }, 14);
    const b = 2300 + Math.random() * 1700, n = 2 + Math.floor(Math.random() * 5); g.gain.value = 0;
    for (let i = 0; i < n; i++) { const s = t + i * 0.13; o.frequency.setValueAtTime(b * (1 + Math.random() * 0.25), s); o.frequency.exponentialRampToValueAtTime(b * 0.8, s + 0.09); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.09, s + 0.02); g.gain.linearRampToValueAtTime(0, s + 0.1); }
    o.connect(g).connect(p); o.start(t); o.stop(t + n * 0.13 + 0.1);
  },
};
