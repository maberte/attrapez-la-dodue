// Models Suzie, a black Labrador, from soft blended shapes, and gives her a skeleton. No outside files are used.
// The vertex colour of the coat holds the direction in which the hair lies (rgb) and its length (a, 1 = 20 mm); src/dog.js draws the hair.
import fs from 'node:fs'; import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, prune } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend(); }); } };
const THREE = await import('three'); const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
await MeshoptEncoder.ready; await MeshoptSimplifier.ready; const LITE = !!process.env.LITE, OUT = (LITE ? 'public/assets-lite' : 'public/assets') + '/models/suzie.glb', CELL = 0.0032, WANT = LITE ? 7000 : 20000;

// Bones: name, parent, joint position in metres. She looks along +z.
const BONES = [['body', null, 0, 0.47, -0.24], ['chest', 'body', 0, 0.48, -0.02], ['neck', 'chest', 0, 0.54, 0.24], ['head', 'neck', 0, 0.70, 0.39], ['tail1', 'body', 0, 0.52, -0.35], ['tail2', 'tail1', 0, 0.435, -0.47], ['tail3', 'tail2', 0, 0.37, -0.56]];
for (const [s, k] of [['L', 1], ['R', -1]]) BONES.push([`fu${s}`, 'chest', k * 0.082, 0.42, 0.19], [`fl${s}`, `fu${s}`, k * 0.09, 0.275, 0.135], [`fp${s}`, `fl${s}`, k * 0.086, 0.095, 0.155], [`hu${s}`, 'body', k * 0.08, 0.44, -0.25], [`hl${s}`, `hu${s}`, k * 0.095, 0.285, -0.185], [`hp${s}`, `hl${s}`, k * 0.09, 0.15, -0.325], [`ht${s}`, `hp${s}`, k * 0.09, 0.042, -0.302], [`ear${s}`, 'head', k * 0.062, 0.782, 0.41]);
const B = Object.fromEntries(BONES.map((b, i) => [b[0], i]));

// Distances: tapered capsule (radius may be [across, up]), ellipsoid, and a rounded triangle for the ears
const V = (a) => new THREE.Vector3(...a);
const cap = (bone, a, ra, b, rb, k = 0.03) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, [ax, ay] = [ra].flat().length > 1 ? ra : [ra, ra], [bx, by] = [rb].flat().length > 1 ? rb : [rb, rb]; return { bone: B[bone], k, f: (x, y, z) => { const t = Math.max(0, Math.min(1, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / L)), rx = ax + (bx - ax) * t, ry = ay + (by - ay) * t, m = Math.min(rx, ry); return (Math.hypot((x - a[0] - d[0] * t) / rx, (y - a[1] - d[1] * t) / ry, (z - a[2] - d[2] * t) / m) - 1) * m; } }; };
const ell = (bone, c, r, k = 0.03, rot = 0, roll = 0, yaw = 0) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rot, yaw, roll)).invert(), v = new THREE.Vector3(); return { bone: B[bone], k, f: (x, y, z) => { v.set(x - c[0], y - c[1], z - c[2]).applyQuaternion(q); const a = Math.hypot(v.x / r[0], v.y / r[1], v.z / r[2]), b = Math.hypot(v.x / r[0] ** 2, v.y / r[1] ** 2, v.z / r[2] ** 2); return b < 1e-9 ? -Math.min(...r) : a * (a - 1) / b; } }; };
const tri = (bone, A, C, D, r, k) => { const T = new THREE.Triangle(V(A), V(C), V(D)), p = new THREE.Vector3(), q = new THREE.Vector3(); return { bone: B[bone], k, f: (x, y, z) => T.closestPointToPoint(p.set(x, y, z), q).distanceTo(p) - r }; };
const EYE = [0.0352, 0.7535, 0.4925], LOOK = V([0.42, 0.1, 0.9]).normalize();
const parts = [
  // Trunk: deep ribs, a broad breast, a tucked-up belly and a level back
  ell('chest', [0, 0.432, 0.075], [0.106, 0.148, 0.205]), ell('chest', [0, 0.43, 0.2], [0.082, 0.1, 0.078], 0.06), ell('chest', [0, 0.35, 0.09], [0.06, 0.058, 0.13], 0.05), ell('chest', [0, 0.535, 0.1], [0.05, 0.04, 0.13], 0.06), ell('body', [0, 0.478, -0.12], [0.09, 0.094, 0.19], 0.05), ell('body', [0, 0.488, -0.255], [0.09, 0.088, 0.105], 0.05),
  cap('neck', [0, 0.495, 0.195], [0.1, 0.106], [0, 0.672, 0.37], [0.071, 0.076], 0.07), cap('neck', [0, 0.50, 0.255], 0.05, [0, 0.655, 0.41], 0.036, 0.05),
  // Head: broad skull with a furrow, cheeks, brows, a clear stop, a square muzzle with hanging lips
  ell('head', [0, 0.754, 0.424], [0.0665, 0.062, 0.08], 0.03), cap('head', [0, 0.733, 0.478], [0.0455, 0.035], [0, 0.7245, 0.58], [0.037, 0.03], 0.028), ell('head', [0, 0.734, 0.588], [0.0315, 0.0255, 0.0245], 0.02), cap('head', [0, 0.6975, 0.455], 0.033, [0, 0.6885, 0.57], [0.025, 0.0175], 0.012),
  cap('tail1', [0, 0.522, -0.325], 0.043, [0, 0.435, -0.47], 0.034, 0.04), cap('tail2', [0, 0.435, -0.47], 0.034, [0, 0.37, -0.56], 0.025, 0.01), cap('tail3', [0, 0.37, -0.56], 0.025, [0, 0.318, -0.655], 0.008, 0.01),
];
const holes = [ell('head', [0, 0.819, 0.462], [0.006, 0.012, 0.04], 0.018)]; // carved out: furrow of the brow, mouth, eye openings
for (const [s, k] of [['L', 1], ['R', -1]]) {
  parts.push(
    ell('head', [k * 0.037, 0.722, 0.437], [0.034, 0.042, 0.05], 0.03), ell('head', [k * 0.0275, 0.7765, 0.4755], [0.0225, 0.0135, 0.021], 0.018, 0.3, -k * 0.35), ell('head', [k * 0.0225, 0.7075, 0.556], [0.0205, 0.0245, 0.039], 0.014, 0, k * 0.15), ell('head', [k * 0.011, 0.708, 0.587], [0.0165, 0.0155, 0.0185], 0.012), ell('head', [k * 0.027, 0.7, 0.513], [0.0145, 0.019, 0.032], 0.016),
    ell('head', [k * EYE[0], EYE[1], EYE[2] - 0.0015], [0.0168, 0.0148, 0.0158], 0.009, 0, 0, k * 0.45),
    tri(`ear${s}`, [k * 0.052, 0.784, 0.438], [k * 0.054, 0.777, 0.372], [k * 0.0735, 0.781, 0.446], 0.006, 0.02), tri(`ear${s}`, [k * 0.054, 0.777, 0.372], [k * 0.0735, 0.781, 0.446], [k * 0.077, 0.767, 0.368], 0.006, 0.016), tri(`ear${s}`, [k * 0.0735, 0.781, 0.446], [k * 0.077, 0.767, 0.368], [k * 0.085, 0.682, 0.44], 0.0048, 0.012), tri(`ear${s}`, [k * 0.077, 0.767, 0.368], [k * 0.085, 0.682, 0.44], [k * 0.0835, 0.716, 0.402], 0.0048, 0.012),
    // Shoulder, foreleg with its muscle, wrist, paw
    ell(`fu${s}`, [k * 0.075, 0.435, 0.15], [0.041, 0.115, 0.064], 0.045, 0.35), cap(`fu${s}`, [k * 0.082, 0.40, 0.185], 0.05, [k * 0.09, 0.285, 0.13], 0.04), ell(`fu${s}`, [k * 0.091, 0.283, 0.112], [0.022, 0.03, 0.024], 0.025), cap(`fl${s}`, [k * 0.09, 0.275, 0.135], 0.037, [k * 0.087, 0.185, 0.145], 0.0275, 0.025), cap(`fl${s}`, [k * 0.087, 0.19, 0.145], 0.028, [k * 0.086, 0.095, 0.155], 0.0235, 0.015), ell(`fl${s}`, [k * 0.086, 0.105, 0.156], [0.0265, 0.026, 0.0265], 0.015), cap(`fp${s}`, [k * 0.086, 0.095, 0.155], 0.0245, [k * 0.086, 0.04, 0.17], 0.0265, 0.012), ell(`fp${s}`, [k * 0.086, 0.029, 0.188], [0.0345, 0.025, 0.036], 0.014), ell(`fp${s}`, [k * 0.086, 0.014, 0.172], [0.028, 0.014, 0.032], 0.01),
    // Thigh, knee, shin, hock with its tendon, paw
    ell(`hu${s}`, [k * 0.072, 0.405, -0.24], [0.049, 0.128, 0.098], 0.05, -0.3), cap(`hu${s}`, [k * 0.078, 0.41, -0.235], 0.068, [k * 0.094, 0.295, -0.185], 0.05), cap(`hl${s}`, [k * 0.095, 0.29, -0.188], 0.047, [k * 0.092, 0.21, -0.262], 0.032, 0.03), cap(`hl${s}`, [k * 0.092, 0.21, -0.262], 0.031, [k * 0.09, 0.15, -0.322], 0.0225, 0.02), cap(`hl${s}`, [k * 0.093, 0.27, -0.258], 0.022, [k * 0.09, 0.168, -0.346], 0.0105, 0.03), ell(`hp${s}`, [k * 0.09, 0.155, -0.336], [0.021, 0.024, 0.022], 0.015), cap(`hp${s}`, [k * 0.09, 0.15, -0.328], 0.0225, [k * 0.09, 0.045, -0.302], 0.0235, 0.012), ell(`ht${s}`, [k * 0.09, 0.028, -0.278], [0.033, 0.024, 0.036], 0.014), ell(`ht${s}`, [k * 0.09, 0.014, -0.294], [0.026, 0.014, 0.032], 0.01));
  for (const q of [-1.5, -0.5, 0.5, 1.5]) for (const [p, x, z] of [['fp', 0.086, 0.217], ['ht', 0.09, -0.249]]) parts.push(ell(p + s, [k * x + q * 0.0165, 0.022, z - Math.abs(q) * 0.0085], [0.0098, 0.0175, 0.019], 0.005, 0.35, 0, q * 0.12), ell(p + s, [k * x + q * 0.0172, 0.012, z + 0.011 - Math.abs(q) * 0.0085], [0.0088, 0.0115, 0.0115], 0.005));
  holes.push(cap('head', [k * 0.002, 0.7025, 0.609], 0.0009, [k * 0.027, 0.6935, 0.58], 0.0012, 0.0035), cap('head', [k * 0.027, 0.6935, 0.58], 0.0012, [k * 0.0375, 0.6925, 0.505], 0.0024, 0.004), cap('head', [k * 0.0375, 0.6925, 0.505], 0.0026, [k * 0.041, 0.7, 0.484], 0.0015, 0.005));
  holes.push(ell('head', [k * EYE[0] + k * LOOK.x * 0.0125, EYE[1] + LOOK.y * 0.0125 - 0.0004, EYE[2] + LOOK.z * 0.0125], [0.0108, 0.0056, 0.0135], 0.002, 0, -k * 0.2, k * 0.437));
}
holes.push(cap('head', [0, 0.722, 0.618], 0.0014, [0, 0.702, 0.606], 0.0016, 0.004)); // the line under the nose
const field = (x, y, z) => { let d = 1; for (const p of parts) { const e = p.f(x, y, z); if (e > d + p.k) continue; const h = Math.max(p.k - Math.abs(d - e), 0) / p.k; d = Math.min(d, e) - h * h * p.k * 0.25; } if (z > 0.38 && y > 0.66 && d < 0.02) for (const p of holes) { const e = -p.f(x, y, z), h = Math.max(p.k - Math.abs(d - e), 0) / p.k; d = Math.max(d, e) + h * h * p.k * 0.25; } return d; };

/** Surface nets; blocks far from the surface are skipped. */
function polygonize(f, lo, size, cell, block = 5) {
  const n = size.map((v) => Math.ceil(v / cell / block) * block + 1), D = new Float32Array(n[0] * n[1] * n[2]).fill(1), at = (i, j, k) => (k * n[1] + j) * n[0] + i, P = (i, j, k) => [lo[0] + (i + 0.5) * cell, lo[1] + j * cell, lo[2] + k * cell], reach = block * cell * 1.75;
  for (let k = 0; k < n[2]; k += block) for (let j = 0; j < n[1]; j += block) for (let i = 0; i < n[0]; i += block) { const c = block / 2, m = f(...P(i + c, j + c, k + c)); for (let c2 = k; c2 < Math.min(n[2], k + block); c2++) for (let b = j; b < Math.min(n[1], j + block); b++) for (let a = i; a < Math.min(n[0], i + block); a++) D[at(a, b, c2)] = Math.abs(m) > reach ? m : f(...P(a, b, c2)); }
  const vid = new Int32Array(D.length).fill(-1), pos = [], ix = [];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let c = 0, s = [0, 0, 0]; const v = (a) => D[at(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))];
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const p = v(a), q = v(a | b); if (p < 0 === q < 0) continue; const t = p / (p - q); s[0] += (a & 1) + (b === 1 ? t : 0); s[1] += ((a >> 1) & 1) + (b === 2 ? t : 0); s[2] += (a >> 2) + (b === 4 ? t : 0); c++; }
    if (!c) continue; vid[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + 0.5 + s[0] / c) * cell, lo[1] + (j + s[1] / c) * cell, lo[2] + (k + s[2] / c) * cell);
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) { const a = D[at(i, j, k)] < 0;
    for (const [u, p, q] of [[at(i + 1, j, k), [0, 1, 0], [0, 0, 1]], [at(i, j + 1, k), [0, 0, 1], [1, 0, 0]], [at(i, j, k + 1), [1, 0, 0], [0, 1, 0]]]) { if (a === D[u] < 0) continue; const w = (x, y) => vid[at(i - p[0] * x - q[0] * y, j - p[1] * x - q[1] * y, k - p[2] * x - q[2] * y)], A = w(1, 1), Bv = w(0, 1), C = w(0, 0), E = w(1, 0); a ? ix.push(A, Bv, C, A, C, E) : ix.push(A, C, Bv, A, E, C); } }
  return { pos: new Float32Array(pos), ix: new Uint32Array(ix) };
}
/** Fewer triangles where the surface is smooth, then only the points still in use. */
function lighter({ pos, ix }, want, error = 1) {
  const [out] = MeshoptSimplifier.simplify(ix, pos, 3, Math.min(ix.length, Math.floor(want) * 3), error, []), map = new Map(), p = [], i2 = []; for (const i of out) { if (!map.has(i)) { map.set(i, p.length / 3); p.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); } i2.push(map.get(i)); } return { pos: p, ix: i2 };
}
const normal = (f, x, y, z, e = 0.0012) => new THREE.Vector3(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
function weights(x, y, z) { const w = new Map(); for (const p of parts) { const d = Math.max(0, p.f(x, y, z)); w.set(p.bone, Math.max(w.get(p.bone) || 0, Math.exp(-d / 0.02))); } const t = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), S = t.reduce((a, b) => a + b[1], 0); while (t.length < 4) t.push([0, 0]); return t.map(([i, v]) => [i, v / S]); }

// The head keeps more points than the rest: it is made finer, and simplified apart, by splitting the triangles
const whole = polygonize(field, [-0.17, -0.02, -0.69], [0.34, 0.86, 1.34], CELL), headTris = [], restTris = [];
for (let i = 0; i < whole.ix.length; i += 3) { const a = whole.ix[i]; (whole.pos[a * 3 + 1] > 0.67 && whole.pos[a * 3 + 2] > 0.41 ? headTris : restTris).push(whole.ix[i], whole.ix[i + 1], whole.ix[i + 2]); }
const LOCK = ['LockBorder'], thin = (list, want) => MeshoptSimplifier.simplify(new Uint32Array(list), whole.pos, 3, Math.min(list.length, Math.floor(want) * 3), 1, LOCK)[0], both = [...thin(restTris, WANT * 0.5), ...thin(headTris, WANT * 0.5)], { pos, ix } = lighter({ pos: whole.pos, ix: new Uint32Array(both) }, 1e9);
const N = pos.length / 3, nor = [], si = [], sw = [], col = [], cl = (v) => Math.max(0, Math.min(1, v)), st = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// How the hair lies on each part, and how long it is (mm)
const LIE = { body: [0, -0.35, -1], chest: [0, -0.45, -1], neck: [0, -0.8, -0.65], head: [0, 0.25, -1], tail1: [0, -0.55, -0.8], tail2: [0, -0.55, -0.8], tail3: [0, -0.5, -0.85], fu: [0, -1, -0.35], fl: [0, -1, -0.12], fp: [0, -0.8, 0.5], hu: [0, -0.9, -0.6], hl: [0, -0.9, -0.5], hp: [0, -0.8, 0.45], ht: [0, -0.8, 0.5], ear: [0, -1, 0.1] }, LONG = { body: 11, chest: 11, neck: 14, head: 5, tail1: 15, tail2: 13, tail3: 11, fu: 9, fl: 5.5, fp: 3, hu: 11, hl: 7, hp: 3.5, ht: 3, ear: 6 };
const COLLAR = { c: V([0, 0.605, 0.302]), n: V([0, 0.175, 0.175]).normalize(), half: 0.0115 };
for (let i = 0; i < N; i++) {
  const [x, y, z] = pos.slice(i * 3, i * 3 + 3), g = normal(field, x, y, z); nor.push(...g.toArray()); const t = weights(x, y, z); si.push(...t.map((q) => q[0])); sw.push(...t.map((q) => q[1]));
  const lie = new THREE.Vector3(); let L = 0; for (const [b, w] of t) { const k = BONES[b][0].replace(/[LR]$/, ''); lie.addScaledVector(V(LIE[k]).normalize(), w); L += LONG[k] * w; }
  if (y < 0.6 && z > 0.12 && t.some(([b]) => b === B.chest || b === B.neck)) { const f = st(0.35, 0.9, g.z); lie.lerp(V([x * 2, -1, 0]), f); } // the breast: straight down
  lie.x += Math.sign(x) * 0.25 * Math.max(0, g.y); lie.addScaledVector(g, -lie.dot(g)); if (lie.lengthSq() < 1e-4) lie.set(0, -g.z, g.y); lie.normalize();
  if (z > 0.46 && y > 0.66) L *= 1 - 0.72 * st(0.47, 0.56, z); const eye = Math.hypot(Math.abs(x) - EYE[0] - 0.005, y - EYE[1], z - EYE[2] - 0.011); L *= st(0.009, 0.026, eye); L *= st(0.012, 0.03, Math.hypot(x * 0.8, y - 0.735, z - 0.613)); // short on the muzzle, none on the lids and round the nose
  const band = Math.abs(V([x, y, z]).sub(COLLAR.c).dot(COLLAR.n)); if (t[0][0] === B.neck || t[0][0] === B.chest) L *= 0.2 + 0.8 * st(COLLAR.half, COLLAR.half + 0.02, band); if (y < 0.02) L *= 0.4;
  col.push(lie.x * 0.5 + 0.5, lie.y * 0.5 + 0.5, lie.z * 0.5 + 0.5, cl(L / 20));
}
const skinned = (g, S, W) => { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(S, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); return g; };
const geo = new THREE.BufferGeometry(); geo.setIndex([...ix]); for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 4]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); skinned(geo, si, sw);
const bones = BONES.map(([name]) => Object.assign(new THREE.Bone(), { name })), root = new THREE.Group(); root.name = 'suzie';
BONES.forEach(([, p, x, y, z], i) => { const q = p ? BONES[B[p]] : null; bones[i].position.set(x - (q ? q[2] : 0), y - (q ? q[3] : 0), z - (q ? q[4] : 0)); (q ? bones[B[p]] : root).add(bones[i]); });
const skeleton = new THREE.Skeleton(bones), wear = (g, m) => { const o = new THREE.SkinnedMesh(g, m); root.add(o); root.updateMatrixWorld(true); o.bind(skeleton); return o; };
wear(geo, new THREE.MeshStandardMaterial({ name: 'coat', color: '#0b0a0a', roughness: 0.6 }));

// A woven collar that lies on the neck, with its buckle
{ const u = V([1, 0, 0]), v = COLLAR.n.clone().cross(u), n = 72, P = [], S = [], W = [], I = [], prof = [[-1, 0], [-0.94, 1], [0.94, 1], [1, 0]]; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); for (const [h, o] of prof) { const c = COLLAR.c.clone().addScaledVector(COLLAR.n, h * COLLAR.half); let r = 0.03; while (r < 0.16 && field(c.x + d.x * r, c.y + d.y * r, c.z + d.z * r) < 0) r += 0.0007; const p = c.addScaledVector(d, r + (o ? 0.0062 : 0.001)), t = weights(p.x, p.y, p.z); P.push(p.x, p.y, p.z); S.push(...t.map((q) => q[0])); W.push(...t.map((q) => q[1])); } if (i < n) for (let k = 0; k < 3; k++) { const q = i * 4 + k; I.push(q, q + 1, q + 4, q + 4, q + 1, q + 5); } }
  const g = new THREE.BufferGeometry(); g.setIndex(I); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); wear(skinned(g, S, W), new THREE.MeshStandardMaterial({ name: 'collar', color: '#7a0e14', roughness: 0.75, side: THREE.DoubleSide })); }
const piece = (bone, g, name, o = {}) => { const b = BONES[B[bone]]; g = g.clone().translate(-b[2], -b[3], -b[4]); bones[B[bone]].add(new THREE.Mesh(g, Object.assign(new THREE.MeshStandardMaterial(o), { name }))); };
{ let r = 0.03; const c = COLLAR.c, v = V([0, -COLLAR.n.z, COLLAR.n.y]); while (field(0, c.y + v.y * r, c.z + v.z * r) < 0) r += 0.0007; const q = c.clone().addScaledVector(v, r + 0.012); piece('neck', new THREE.TorusGeometry(0.0085, 0.0014, 8, 24).translate(q.x, q.y - 0.004, q.z), 'ring', { color: '#8d9094', roughness: 0.45, metalness: 1 }); piece('neck', new THREE.CylinderGeometry(0.0125, 0.0125, 0.0018, 28).rotateX(Math.PI / 2).rotateX(-0.35).translate(q.x, q.y - 0.023, q.z + 0.001), 'tag', { color: '#6d5c36', roughness: 0.62, metalness: 0.8 }); }
// Eyes: brown iris, black pupil and a dark rim, drawn as rings round the direction she looks in
for (const k of [1, -1]) { const g = new THREE.SphereGeometry(0.0118, 32, 64).rotateX(Math.PI / 2), p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const a = Math.acos(cl(p.getZ(i) / 0.0118)), f = Math.atan2(p.getY(i), p.getX(i)), v = 0.8 + 0.2 * Math.sin(f * 17) * Math.sin(f * 7 + 1); c.push(...(a < 0.3 ? [0.002, 0.002, 0.002] : a < 0.66 ? [0.1 * v, 0.034 * v, 0.011 * v].map((q) => q * (1 - 0.55 * st(0.5, 0.66, a))) : a < 0.76 ? [0.012, 0.007, 0.005] : [0.09, 0.075, 0.066])); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.rotateX(-Math.asin(LOOK.y)).rotateY(Math.atan2(LOOK.x, LOOK.z) * 0.72 * k).translate(k * EYE[0], EYE[1], EYE[2]); piece('head', g, 'eye', { vertexColors: true, roughness: 0.04 }); }
// Nose: a broad pad with two nostrils
{ const pad = [ell('head', [0, 0.7375, 0.61], [0.0215, 0.0135, 0.0125], 0.006), ell('head', [0, 0.7275, 0.613], [0.0085, 0.01, 0.0085], 0.008), ell('head', [0.0125, 0.735, 0.612], [0.0105, 0.0098, 0.0112], 0.004), ell('head', [-0.0125, 0.735, 0.612], [0.0105, 0.0098, 0.0112], 0.004)], cut = [cap('head', [0, 0.746, 0.626], 0.0009, [0, 0.72, 0.623], 0.0011, 0.003)]; for (const k of [1, -1]) cut.push(ell('head', [k * 0.0098, 0.7345, 0.6245], [0.0048, 0.0042, 0.008], 0.003), cap('head', [k * 0.012, 0.733, 0.6225], 0.0021, [k * 0.0215, 0.7285, 0.612], 0.0012, 0.003));
  const f = (x, y, z) => { let d = 1; for (const p of pad) { const e = p.f(x, y, z), h = Math.max(p.k - Math.abs(d - e), 0) / p.k; d = Math.min(d, e) - h * h * p.k * 0.25; } for (const p of cut) { const e = -p.f(x, y, z), h = Math.max(p.k - Math.abs(d - e), 0) / p.k; d = Math.max(d, e) + h * h * p.k * 0.25; } return d; };
  const m = lighter(polygonize(f, [-0.03, 0.71, 0.59], [0.06, 0.05, 0.05], 0.0009), LITE ? 900 : 2600), q = []; for (let i = 0; i < m.pos.length; i += 3) q.push(...normal(f, m.pos[i], m.pos[i + 1], m.pos[i + 2], 0.0005).toArray()); const g = new THREE.BufferGeometry(); g.setIndex(m.ix); g.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); piece('head', g, 'nose', { color: '#0d0c0d', roughness: 0.32 }); }
for (const [s, k] of [['L', 1], ['R', -1]]) for (const q of [-1.5, -0.5, 0.5, 1.5]) for (const [p, x, z] of [['fp', 0.086, 0.234], ['ht', 0.09, -0.232]]) piece(p + s, new THREE.ConeGeometry(0.0036, 0.013, 8).rotateX(2.0).translate(k * x + q * 0.0174, 0.0115, z - Math.abs(q) * 0.0085), 'nail', { color: '#141211', roughness: 0.4 });
const scene = new THREE.Scene(); scene.add(root);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }), d = await io.readBinary(new Uint8Array(await new GLTFExporter().parseAsync(scene, { binary: true })));
await d.transform(prune({ keepLeaves: true, keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' })); await io.write(OUT, d); console.log('suzie', N, 'points', ix.length / 3, 'triangles', (fs.statSync(OUT).size / 1e6).toFixed(2), 'MB');
