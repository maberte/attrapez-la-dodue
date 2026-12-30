// The race road: a closed country lane through low hills. Pure data, so it can be tested in Node.
// A place on the road is (s, d): metres along it, and metres to the right of its middle.
import { noise, rng } from './layout.js';
export const ROAD = 4.8;       // half the width of the tarmac
export const LAND = 480;       // metres of land around it
const CORNERS = [[0, 165], [75, 150], [118, 95], [178, 70], [170, -5], [115, -35], [128, -100], [70, -165], [0, -140], [-45, -172], [-120, -150], [-165, -88], [-118, -40], [-172, 25], [-150, 98], [-88, 105], [-62, 160]];
const base = (x, z) => (noise(x * 0.012 + 3, z * 0.012 + 8) - 0.5) * 15 + (noise(x * 0.035 + 20, z * 0.035) - 0.5) * 3;
const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

export class Track {
  constructor() {
    const n = CORNERS.length, raw = [];
    for (let i = 0; i < n; i++) for (let k = 0; k < 40; k++) {
      const t = k / 40, p = [-1, 0, 1, 2].map((o) => CORNERS[(i + o + n) % n]);
      raw.push([0, 1].map((c) => 0.5 * (2 * p[1][c] + (p[2][c] - p[0][c]) * t + (2 * p[0][c] - 5 * p[1][c] + 4 * p[2][c] - p[3][c]) * t * t + (3 * p[1][c] - p[0][c] - 3 * p[2][c] + p[3][c]) * t * t * t)));
    }
    // Rounds the sharpest corners
    for (let r = 0; r < 260; r++) { const c = raw.map((p) => [...p]), m = raw.length; for (let i = 0; i < m; i++) for (const k of [0, 1]) raw[i][k] = c[i][k] * 0.5 + (c[(i + 1) % m][k] + c[(i - 1 + m) % m][k]) * 0.25; }
    const acc = [0]; for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length]; acc.push(acc[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    this.length = acc.at(-1); const N = this.N = Math.round(this.length / 2); this.step = this.length / N;
    this.p = []; let j = 0;
    for (let i = 0; i < N; i++) { const s = i * this.step; while (acc[j + 1] < s) j++; const t = (s - acc[j]) / (acc[j + 1] - acc[j]), a = raw[j], b = raw[(j + 1) % raw.length]; this.p.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t }); }
    const q = (i) => this.p[(i + N) % N];
    for (let i = 0; i < N; i++) q(i).rot = Math.atan2(q(i + 1).x - q(i - 1).x, q(i + 1).z - q(i - 1).z);
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const k0 = this.p.map((_, i) => -wrap(q(i + 1).rot - q(i - 1).rot) / (2 * this.step)), h0 = this.p.map((p) => base(p.x, p.z));
    for (let i = 0; i < N; i++) { let k = 0, h = 0, w = 0; for (let o = -4; o <= 4; o++) k += k0[(i + o + N) % N] / 9; for (let o = -12; o <= 12; o++) { const g = 13 - Math.abs(o); h += h0[(i + o + N) % N] * g; w += g; } q(i).bend = k; q(i).y = h / w; }
  }
  /** World place and heading for (s, d). bend is positive where the road turns right. */
  at(s, d = 0) {
    const { N } = this, f = ((s / this.step) % N + N) % N, i = Math.floor(f), t = f - i, a = this.p[i], b = this.p[(i + 1) % N];
    const turn = Math.atan2(Math.sin(b.rot - a.rot), Math.cos(b.rot - a.rot)), rot = a.rot + turn * t, mixed = (k) => a[k] + (b[k] - a[k]) * t;
    const x = mixed('x') - Math.cos(rot) * d, z = mixed('z') + Math.sin(rot) * d;
    return { x, z, rot, bend: mixed('bend'), y: Math.abs(d) < 5 ? mixed('y') : this.height(x, z) };
  }
  /** Nearest place on the road to a point. */
  near(x, z, stride = 3) {
    const { p, N } = this; let best = 1e9, bi = 0;
    for (let i = 0; i < N; i += stride) { const q = (p[i].x - x) ** 2 + (p[i].z - z) ** 2; if (q < best) { best = q; bi = i; } }
    for (let o = -stride + 1; o < stride; o++) { const i = (bi + o + N) % N, q = (p[i].x - x) ** 2 + (p[i].z - z) ** 2; if (q < best) { best = q; bi = i; } }
    const c = p[bi], fx = Math.sin(c.rot), fz = Math.cos(c.rot), along = (x - c.x) * fx + (z - c.z) * fz;
    const t = Math.abs(along) / this.step, o = p[(bi + Math.sign(along) + N) % N];
    return { s: bi * this.step + along, d: -(x - c.x) * fz + (z - c.z) * fx, dist: Math.sqrt(best), y: c.y + (o.y - c.y) * Math.min(1, t) };
  }
  height(x, z) {
    const r = this.near(x, z), d = Math.abs(r.d) < r.dist ? Math.min(r.dist, Math.max(Math.abs(r.d), r.dist - 1)) : r.dist, far = Math.max(Math.abs(x), Math.abs(z)) - 200;
    const land = base(x, z) + (far > 0 ? Math.min(14, far * far * 0.02) : 0), k = ease((d - 7) / 20);
    return (r.y - 0.16 * ease((d - ROAD + 0.4) / 1.5)) * (1 - k) + land * k;
  }
  /** Trees, bushes and stones beside the road. */
  scenery(seed = 5) {
    const R = rng(seed), out = [], cells = new Map(), key = (x, z) => `${Math.round(x / 3)},${Math.round(z / 3)}`;
    const put = (type, d0, d1, scale, room) => {
      const c = this.at(R() * this.length), side = R() < 0.5 ? -1 : 1, d = side * (d0 + (d1 - d0) * R()), x = c.x - Math.cos(c.rot) * d, z = c.z + Math.sin(c.rot) * d;
      if (this.near(x, z).dist < d0 - 0.5 || Math.max(Math.abs(x), Math.abs(z)) > LAND / 2 - 8 || (room && cells.has(key(x, z)))) return;
      if (room) cells.set(key(x, z), 1);
      out.push({ type, x, z, rot: R() * 6.28, scale: scale[0] + (scale[1] - scale[0]) * R() });
    };
    for (let i = 0; i < 210; i++) put(R() < 0.5 ? 'treeA' : 'treeB', 12, 46, [0.85, 1.5], true);
    for (let i = 0; i < 700; i++) { const a = R() * 6.283, r = 170 + R() * 75, x = Math.sin(a) * r * 1.08, z = Math.cos(a) * r; if (this.near(x, z).dist > 24 && Math.max(Math.abs(x), Math.abs(z)) < LAND / 2 - 6 && !cells.has(key(x, z))) { cells.set(key(x, z), 1); out.push({ type: R() < 0.5 ? 'treeA' : 'treeB', x, z, rot: R() * 6.28, scale: 1 + R() * 0.8 }); } } // woods on the hills around
    for (let i = 0; i < 200; i++) put(['shrubA', 'shrubB', 'shrubC'][i % 3], 11, 28, [0.9, 1.7], true);
    for (let i = 0; i < 34; i++) put('boulder', 12, 28, [0.7, 1.5], true);
    for (let i = 0; i < 60; i++) put(['rocksA', 'rocksB'][i % 2], 10.4, 18, [0.8, 1.6]);
    return out;
  }
}
