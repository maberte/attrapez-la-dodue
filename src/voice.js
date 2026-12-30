// A small model of a human voice: pulses from the vocal cords, breath noise, and the resonances of throat and mouth.
// It returns plain samples, so it can be checked without a browser.

/** Mouth shape for "ou" when shouting: resonances in Hz and how wide they are. size scales the length of the throat. */
const OU = [[385, 75], [790, 95], [2350, 170], [3300, 240], [4200, 320]];
const W = [[330, 80], [640, 100], [2250, 190], [3250, 260], [4150, 340]]; // lips almost closed, between the two halves of the name

/**
 * syllables: [{at, len, pitch: [Hz at start, peak, end], loud, joined}] in seconds
 * Options: size (1 = a grown man), breath, rough, echo (0 to 1), rnd
 */
export function sing(rate, syllables, { size = 1, breath = 0.05, rough = 0.05, echo = 0.5, rnd = Math.random } = {}) {
  const end = Math.max(...syllables.map((s) => s.at + s.len)), n = Math.ceil((end + 0.12) * rate), dry = new Float32Array(n);
  const mem = OU.map(() => [0, 0]), co = OU.map(() => [0, 0, 0]);
  let phase = 0, wander = 0, last = 0, pre = 0, shim = 1;
  const flow = (p) => (p < 0.42 ? 0.5 - 0.5 * Math.cos(Math.PI * p / 0.42) : p < 0.49 ? Math.cos(Math.PI * (p - 0.42) / 0.14) : 0);
  const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  for (let i = 0; i < n; i++) {
    const t = i / rate; let s = null, amp = 0, f0 = 120, open = 1;
    for (const c of syllables) if (t >= c.at && t < c.at + c.len) s = c;
    if (s) {
      const u = (t - s.at) / s.len, [a, b, c] = s.pitch;
      f0 = u < 0.3 ? a + (b - a) * smooth(u / 0.3) : b + (c - b) * smooth((u - 0.45) / 0.55);
      const inT = s.joined === 'after' ? 0.045 : 0.05, outT = s.joined === 'before' ? 0.05 : Math.min(0.2, s.len * 0.4), low = 0.3;
      const rise = smooth((t - s.at) / inT), fall = smooth((s.at + s.len - t) / outT);
      amp = s.loud * (s.joined === 'after' ? low + (1 - low) * rise : rise) * (s.joined === 'before' ? low + (1 - low) * fall : fall) * (1 - 0.18 * u);
      open = Math.min(s.joined === 'after' ? smooth((t - s.at) / 0.09) : 1, s.joined === 'before' ? smooth((s.at + s.len - t) / 0.08) : 1);
      f0 *= 1 + 0.007 * Math.sin(t * 34) * smooth((t - s.at - 0.18) / 0.15);
    }
    wander += (rnd() - 0.5) * 0.012 - wander * 0.004; f0 *= 1 + wander * 0.12;
    if (i % 32 === 0) for (let k = 0; k < OU.length; k++) { // move the resonances
      const F = (W[k][0] + (OU[k][0] - W[k][0]) * open) / size, B = W[k][1] + (OU[k][1] - W[k][1]) * open, r = Math.exp(-Math.PI * B / rate), c = -r * r, b = 2 * r * Math.cos(2 * Math.PI * F / rate); co[k] = [1 - b - c, b, c];
    }
    // Four small steps per sample keep the pulses clean
    let g = 0; for (let q = 0; q < 4; q++) { phase += f0 / rate / 4; if (phase >= 1) { phase -= 1; shim = 1 + (rnd() - 0.5) * 2 * rough; } g += flow(phase) / 4; }
    let x = ((g - last) * rate / f0 * 0.16 + (rnd() - 0.5) * breath * (0.35 + g)) * amp * shim; last = g;
    for (let k = 0; k < OU.length; k++) { const m = mem[k], y = co[k][0] * x + co[k][1] * m[0] + co[k][2] * m[1]; m[1] = m[0]; m[0] = y; x = y; }
    const y = x - 0.93 * pre + 0.05 * x; pre = x; dry[i] = y + (rnd() - 0.5) * breath * 0.02 * amp * g; // a shout is brighter than speech
  }
  return finish(dry, rate, echo, rnd);
}
/** Evens out the level, strains the loudest parts and adds the echo of the open air. */
export function finish(dry, rate, echo, rnd) {
  const n = dry.length;
  // Level, then a little strain in the loudest parts
  let top = 0; for (const v of dry) top = Math.max(top, Math.abs(v)); for (let i = 0; i < n; i++) dry[i] = Math.tanh(dry[i] / top * 1.7) / Math.tanh(1.7);
  // The park answers: scattered, duller and duller returns from walls and trees
  const out = new Float32Array(n + Math.ceil(rate * 1.1)); out.set(dry);
  for (let k = 0; k < 46; k++) { const d = 0.055 + Math.pow(k / 46, 1.3) * 0.95 + rnd() * 0.02, gain = echo * 0.1 * Math.exp(-d * 3.6) * (rnd() < 0.5 ? -1 : 1), o = Math.round(d * rate), soft = 0.25 + d * 0.5; let lp = 0; for (let i = 0; i < n && i + o < out.length; i++) { lp += (dry[i] - lp) * (1 - soft); out[i + o] += lp * gain; } }
  top = 0; for (const v of out) top = Math.max(top, Math.abs(v)); for (let i = 0; i < out.length; i++) out[i] *= 0.92 / top;
  return out;
}

/** OuOu asking for the ball: "J'aaaiiii !" A buzzing "j", then a mouth that goes slowly from "a" to "é", higher and higher. */
export function jai(rate, rnd = Math.random) {
  // seconds, [resonances], voice, hiss, pitch
  const S = [[0, [300, 1700, 2500, 3400], 0.1, 0.5, 190], [0.09, [310, 1700, 2500, 3400], 0.35, 1, 205], [0.17, [420, 1500, 2450, 3400], 0.5, 0.6, 220], [0.25, [780, 1350, 2500, 3500], 1, 0, 250], [0.6, [760, 1480, 2550, 3500], 1, 0, 285], [0.8, [560, 1850, 2600, 3550], 1, 0, 315], [1.25, [430, 2080, 2700, 3600], 0.95, 0, 345], [1.5, [410, 2100, 2700, 3600], 0, 0, 290]];
  const wide = [90, 120, 190, 260], n = Math.ceil(1.55 * rate), dry = new Float32Array(n), mem = wide.map(() => [0, 0]), co = wide.map(() => [0, 0, 0]), hs = [0, 0], high = vary(rnd, 0.06); let phase = 0, last = 0, pre = 0, wander = 0, k = 0, shim = 1;
  for (let i = 0; i < n; i++) {
    const t = i / rate; while (k < S.length - 2 && t > S[k + 1][0]) k++; const a = S[k], b = S[k + 1], u = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))), e = u * u * (3 - 2 * u), mix = (q) => a[q] + (b[q] - a[q]) * e;
    if (i % 32 === 0) for (let q = 0; q < 4; q++) { const F = a[1][q] + (b[1][q] - a[1][q]) * e, r = Math.exp(-Math.PI * wide[q] / rate), c = -r * r, d = 2 * r * Math.cos(2 * Math.PI * F * 1.03 / rate); co[q] = [1 - d - c, d, c]; }
    wander += (rnd() - 0.5) * 0.012 - wander * 0.004; const f0 = mix(4) * high * (1 + wander * 0.12 + 0.012 * Math.sin(t * 36) * Math.min(1, t));
    let g = 0; for (let q = 0; q < 4; q++) { phase += f0 / rate / 4; if (phase >= 1) { phase -= 1; shim = 1 + (rnd() - 0.5) * 0.16; } g += (phase < 0.42 ? 0.5 - 0.5 * Math.cos(Math.PI * phase / 0.42) : phase < 0.49 ? Math.cos(Math.PI * (phase - 0.42) / 0.14) : 0) / 4; }
    let x = ((g - last) * rate / f0 * 0.16 + (rnd() - 0.5) * 0.06 * (0.35 + g)) * mix(2) * shim; last = g; for (let q = 0; q < 4; q++) { const m = mem[q], y = co[q][0] * x + co[q][1] * m[0] + co[q][2] * m[1]; m[1] = m[0]; m[0] = y; x = y; }
    const r = 0.93, d = 2 * r * Math.cos(2 * Math.PI * 2500 / rate), h = (rnd() - 0.5) * mix(3) * (0.4 + g) * 0.05 + d * hs[0] - r * r * hs[1]; hs[1] = hs[0]; hs[0] = h; dry[i] = x - 0.93 * pre + 0.05 * x + h * 0.35; pre = x;
  }
  return finish(dry, rate, 0.45, rnd);
}

const vary = (rnd, k) => 1 + (rnd() - 0.5) * 2 * k;
/** Olivier calling his friend: "OuOu!", a breath, "OuOu!" */
export function shout(rate, rnd = Math.random) {
  const p = 215 * vary(rnd, 0.05), gap = 0.75 * vary(rnd, 0.15), a = 0.23 * vary(rnd, 0.1), b = 0.5 * vary(rnd, 0.12), c = 0.72 * vary(rnd, 0.12), two = a + b + gap;
  return sing(rate, [
    { at: 0.02, len: a, pitch: [p * 0.84, p, p * 1.02], loud: 0.8, joined: 'before' }, { at: 0.02 + a, len: b, pitch: [p * 1.05, p * 1.3, p * 0.98], loud: 1, joined: 'after' },
    { at: 0.02 + two, len: a, pitch: [p * 0.88, p * 1.05, p * 1.08], loud: 0.85, joined: 'before' }, { at: 0.02 + two + a, len: c, pitch: [p * 1.12, p * 1.4, p * 0.94], loud: 1, joined: 'after' },
  ], { breath: 0.06, rough: 0.07, echo: 0.8, rnd });
}
