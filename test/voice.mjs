// Checks the voices: pitch, vowel, pause and level. Writes WAV files when given a folder.
import fs from 'node:fs'; import { shout, tease } from '../src/voice.js'; import { rng } from '../src/layout.js';
const RATE = 44100, dir = process.argv[2];
const wav = (d) => { const b = Buffer.alloc(44 + d.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + d.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(d.length * 2, 40); d.forEach((v, i) => b.writeInt16LE(Math.round(v * 32000), 44 + i * 2)); return b; };
for (const [name, f] of [['shout', shout], ['tease', tease]]) for (const seed of [1, 2]) {
  const t0 = performance.now(), d = f(RATE, rng(seed)), ms = performance.now() - t0; if (d.some((v) => !Number.isFinite(v))) throw new Error('NaN');
  const line = []; for (let t = 0; t + 0.05 < d.length / RATE; t += 0.1) {
    const s = d.subarray(t * RATE | 0, (t * RATE | 0) + 2205), rms = Math.sqrt(s.reduce((a, v) => a + v * v, 0) / s.length); let best = 0, lag = 0;
    for (let L = 80; L < 500; L++) { let c = 0, e = 1e-9; for (let i = 0; i + L < s.length; i++) { c += s[i] * s[i + L]; e += s[i] ** 2 + s[i + L] ** 2; } if (2 * c / e > best + 0.02) { best = 2 * c / e; lag = L; } }
    line.push(`${rms.toFixed(2)}${rms > 0.08 ? '@' + Math.round(RATE / lag) : ''}`);
  }
  const at = name === 'shout' ? 0.45 : 0.6, s = d.subarray(at * RATE | 0, (at * RATE | 0) + 4096), P = (F) => { let a = 0, b = 0; s.forEach((v, i) => { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / 4096); a += v * w * Math.cos(2 * Math.PI * F * i / RATE); b += v * w * Math.sin(2 * Math.PI * F * i / RATE); }); return a * a + b * b; };
  const band = (a, b) => { let m = 0; for (let F = a; F < b; F += 10) m = Math.max(m, P(F)); return m; }, ref = band(150, 550);
  console.log(name, seed, `${(d.length / RATE).toFixed(2)} s, made in ${ms.toFixed(0)} ms`, 'level@pitch each 0.1 s:', line.join(' ')); console.log('  dB below F1: F2', (10 * Math.log10(band(600, 1050) / ref)).toFixed(0), '| 1.2-1.9k', (10 * Math.log10(band(1200, 1900) / ref)).toFixed(0), '| F3', (10 * Math.log10(band(2000, 2700) / ref)).toFixed(0), '| 5-8k', (10 * Math.log10(band(5000, 8000) / ref)).toFixed(0));
  if (dir && seed === 1) fs.writeFileSync(`${dir}/${name}.wav`, wav(d));
}
