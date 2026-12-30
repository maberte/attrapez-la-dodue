// Models Suzie, a black Labrador, from soft blended shapes, and gives her a skeleton. No outside files are used.
import fs from 'node:fs'; import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, weld, prune } from '@gltf-transform/functions'; import { MeshoptEncoder } from 'meshoptimizer';
globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend(); }); } };
const THREE = await import('three'); const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
await MeshoptEncoder.ready; const LITE = !!process.env.LITE, OUT = (LITE ? 'public/assets-lite' : 'public/assets') + '/models/suzie.glb', CELL = LITE ? 0.013 : 0.0085;

// Bones: name, parent, joint position in metres. She looks along +z.
const BONES = [['body', null, 0, 0.47, -0.24], ['chest', 'body', 0, 0.48, -0.02], ['neck', 'chest', 0, 0.54, 0.24], ['head', 'neck', 0, 0.70, 0.39], ['tail1', 'body', 0, 0.52, -0.35], ['tail2', 'tail1', 0, 0.435, -0.47], ['tail3', 'tail2', 0, 0.37, -0.56]];
for (const [s, k] of [['L', 1], ['R', -1]]) BONES.push([`fu${s}`, 'chest', k * 0.082, 0.42, 0.19], [`fl${s}`, `fu${s}`, k * 0.09, 0.275, 0.135], [`fp${s}`, `fl${s}`, k * 0.086, 0.095, 0.155], [`hu${s}`, 'body', k * 0.08, 0.44, -0.25], [`hl${s}`, `hu${s}`, k * 0.095, 0.285, -0.185], [`hp${s}`, `hl${s}`, k * 0.09, 0.15, -0.325]);
const B = Object.fromEntries(BONES.map((b, i) => [b[0], i]));

// Distance to a tapered capsule and to an ellipsoid
const cap = (bone, a, ra, b, rb, k = 0.03) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; return { bone: B[bone], k, f: (x, y, z) => { const t = Math.max(0, Math.min(1, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / L)); return Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - ra - (rb - ra) * t; } }; };
const ell = (bone, c, r, k = 0.03, rot = 0, roll = 0) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rot, 0, roll)).invert(), v = new THREE.Vector3(); return { bone: B[bone], k, f: (x, y, z) => { v.set(x - c[0], y - c[1], z - c[2]).applyQuaternion(q); const a = Math.hypot(v.x / r[0], v.y / r[1], v.z / r[2]), b = Math.hypot(v.x / r[0] ** 2, v.y / r[1] ** 2, v.z / r[2] ** 2); return b < 1e-9 ? -Math.min(...r) : a * (a - 1) / b; } }; };
const parts = [
  ell('chest', [0, 0.435, 0.09], [0.112, 0.15, 0.215]), ell('chest', [0, 0.41, 0.185], [0.085, 0.115, 0.085], 0.07), ell('body', [0, 0.462, -0.12], [0.098, 0.108, 0.2], 0.05), ell('body', [0, 0.47, -0.25], [0.102, 0.108, 0.115], 0.05),
  cap('neck', [0, 0.51, 0.20], 0.1, [0, 0.665, 0.365], 0.069, 0.09),
  ell('head', [0, 0.742, 0.425], [0.07, 0.063, 0.085], 0.03), cap('head', [0, 0.722, 0.47], 0.05, [0, 0.716, 0.578], 0.036, 0.022), ell('head', [0, 0.722, 0.585], [0.037, 0.03, 0.033], 0.015), ell('head', [0, 0.765, 0.478], [0.045, 0.024, 0.03], 0.02), cap('head', [0, 0.69, 0.46], 0.034, [0, 0.665, 0.556], 0.017, 0.008),
  cap('tail1', [0, 0.52, -0.33], 0.04, [0, 0.435, -0.47], 0.032, 0.03), cap('tail2', [0, 0.435, -0.47], 0.032, [0, 0.37, -0.56], 0.024, 0.01), cap('tail3', [0, 0.37, -0.56], 0.024, [0, 0.325, -0.64], 0.009, 0.01),
];
for (const [s, k] of [['L', 1], ['R', -1]]) parts.push(
  ell('head', [k * 0.074, 0.728, 0.412], [0.0125, 0.058, 0.036], 0.01, 0.12, k * 0.2), ell('head', [k * 0.06, 0.775, 0.415], [0.022, 0.014, 0.03], 0.014, 0, -k * 0.5),
  ell(`fu${s}`, [k * 0.078, 0.40, 0.17], [0.05, 0.105, 0.065], 0.04, 0.35), cap(`fu${s}`, [k * 0.082, 0.42, 0.185], 0.052, [k * 0.09, 0.275, 0.135], 0.04), cap(`fl${s}`, [k * 0.09, 0.275, 0.135], 0.038, [k * 0.086, 0.095, 0.155], 0.0255, 0.02), cap(`fp${s}`, [k * 0.086, 0.095, 0.155], 0.026, [k * 0.086, 0.035, 0.168], 0.027, 0.01), ell(`fp${s}`, [k * 0.086, 0.026, 0.187], [0.035, 0.026, 0.047], 0.015),
  ell(`hu${s}`, [k * 0.076, 0.40, -0.235], [0.055, 0.125, 0.092], 0.04, -0.35), cap(`hu${s}`, [k * 0.08, 0.42, -0.24], 0.07, [k * 0.095, 0.285, -0.185], 0.05), cap(`hl${s}`, [k * 0.095, 0.285, -0.185], 0.047, [k * 0.09, 0.15, -0.325], 0.0255, 0.025), cap(`hp${s}`, [k * 0.09, 0.15, -0.325], 0.026, [k * 0.09, 0.04, -0.30], 0.025, 0.012), ell(`hp${s}`, [k * 0.09, 0.026, -0.275], [0.034, 0.026, 0.046], 0.015),
  ...[-1.5, -0.5, 0.5, 1.5].flatMap((q) => [ell(`fp${s}`, [k * 0.086 + q * 0.0155, 0.02, 0.222 - Math.abs(q) * 0.006], [0.0095, 0.017, 0.018], 0.005), ell(`hp${s}`, [k * 0.09 + q * 0.015, 0.02, -0.241 - Math.abs(q) * 0.006], [0.009, 0.017, 0.018], 0.005)]));
const field = (x, y, z) => { let d = 1; for (const p of parts) { const e = p.f(x, y, z); if (e > d + p.k) continue; const h = Math.max(p.k - Math.abs(d - e), 0) / p.k; d = Math.min(d, e) - h * h * p.k * 0.25; } return d; };

// Surface nets
const lo = [-0.17, -0.02, -0.68], n = [0.34, 0.86, 1.34].map((v) => Math.ceil(v / CELL)), D = new Float32Array(n[0] * n[1] * n[2]), at = (i, j, k) => (k * n[1] + j) * n[0] + i;
for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) D[at(i, j, k)] = field(lo[0] + (i + 0.5) * CELL, lo[1] + j * CELL, lo[2] + k * CELL);
const vid = new Int32Array(D.length).fill(-1), pos = [], ix = [];
for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
  let c = 0, s = [0, 0, 0]; const v = (a) => D[at(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))];
  for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const p = v(a), q = v(a | b); if (p < 0 === q < 0) continue; const t = p / (p - q); s[0] += (a & 1) + (b === 1 ? t : 0); s[1] += ((a >> 1) & 1) + (b === 2 ? t : 0); s[2] += (a >> 2) + (b === 4 ? t : 0); c++; }
  if (!c) continue; vid[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + 0.5 + s[0] / c) * CELL, lo[1] + (j + s[1] / c) * CELL, lo[2] + (k + s[2] / c) * CELL);
}
for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) { const a = D[at(i, j, k)] < 0;
  for (const [u, p, q] of [[at(i + 1, j, k), [0, 1, 0], [0, 0, 1]], [at(i, j + 1, k), [0, 0, 1], [1, 0, 0]], [at(i, j, k + 1), [1, 0, 0], [0, 1, 0]]]) { if (a === D[u] < 0) continue; const w = (x, y) => vid[at(i - p[0] * x - q[0] * y, j - p[1] * x - q[1] * y, k - p[2] * x - q[2] * y)], A = w(1, 1), Bv = w(0, 1), C = w(0, 0), E = w(1, 0); a ? ix.push(A, Bv, C, A, C, E) : ix.push(A, C, Bv, A, E, C); } }

const N = pos.length / 3, nor = [], uv = [], si = [], sw = [], col = [];
for (let i = 0; i < N; i++) {
  const [x, y, z] = pos.slice(i * 3, i * 3 + 3), e = 0.003, g = new THREE.Vector3(field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)).normalize(); nor.push(...g.toArray());
  const w = new Map(); for (const p of parts) { const d = Math.max(0, p.f(x, y, z)); w.set(p.bone, Math.max(w.get(p.bone) || 0, Math.exp(-d / 0.02))); }
  const t = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), S = t.reduce((a, b) => a + b[1], 0); while (t.length < 4) t.push([0, 0]); si.push(...t.map((q) => q[0])); sw.push(...t.map((q) => q[1] / S));
  const leg = /^[fh][lp]/.test(BONES[t[0][0]][0]); uv.push(...(leg ? [y * 5, (Math.abs(x) + z) * 5] : [z * 5, (Math.abs(x) - y) * 5]));
  // Black coat, a touch browner under the belly and inside the ears; dark skin inside the mouth
  const under = Math.max(0, -g.y) * 0.5; col.push(0.0135 + under * 0.004, 0.0125 + under * 0.002, 0.0125);
}
const geo = new THREE.BufferGeometry(); geo.setIndex(ix);
for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3], ['skinWeight', sw, 4]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
const bones = BONES.map(([name]) => Object.assign(new THREE.Bone(), { name })), root = new THREE.Group(); root.name = 'suzie';
BONES.forEach(([, p, x, y, z], i) => { const q = p ? BONES[B[p]] : null; bones[i].position.set(x - (q ? q[2] : 0), y - (q ? q[3] : 0), z - (q ? q[4] : 0)); (q ? bones[B[p]] : root).add(bones[i]); });
const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial({ name: 'coat', vertexColors: true, roughness: 0.68, metalness: 0 })); root.add(mesh); root.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
// Eyes, nose, tongue, collar: small solid pieces on the bones
const piece = (bone, g, name, color, rough) => { const b = BONES[B[bone]]; bones[B[bone]].add(new THREE.Mesh(g.translate(-b[2], -b[3], -b[4]), Object.assign(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: name === 'tag' ? 1 : 0 }), { name }))); };
for (const k of [1, -1]) { piece('head', new THREE.SphereGeometry(0.0125, 16, 12).translate(k * 0.0375, 0.7515, 0.4905), 'eye', '#3a1c0a', 0.06); piece('head', new THREE.SphereGeometry(0.0072, 12, 10).translate(k * 0.0405, 0.7525, 0.4968), 'pupil', '#040302', 0.05); }
piece('head', new THREE.SphereGeometry(1, 18, 14).scale(0.0185, 0.0135, 0.013).translate(0, 0.737, 0.6115), 'nose', '#0b0a0b', 0.28);
{ const g = new THREE.SphereGeometry(1, 16, 12).scale(0.0165, 0.0045, 0.045); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setY(i, p.getY(i) - Math.max(0, z) ** 2 * 11 - Math.abs(p.getX(i)) * -0.12); } g.computeVertexNormals(); piece('head', g.rotateX(0.25).translate(0, 0.6815, 0.567), 'tongue', '#b9565c', 0.4); }
const slope = Math.atan2(0.155, 0.165), c = [0, 0.612, 0.309];
piece('neck', new THREE.TorusGeometry(0.083, 0.0065, 10, 40).scale(1, 1, 1.5).rotateX(-slope).translate(...c), 'collar', '#a3161b', 0.6); piece('neck', new THREE.CylinderGeometry(0.016, 0.016, 0.003, 20).rotateX(Math.PI / 2).translate(0, 0.548, 0.383), 'tag', '#a98a48', 0.55);
const scene = new THREE.Scene(); scene.add(root);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }), d = await io.readBinary(new Uint8Array(await new GLTFExporter().parseAsync(scene, { binary: true })));
await d.transform(weld(), prune({ keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' })); await io.write(OUT, d); console.log('suzie', N, 'points', ix.length / 3, 'triangles', (fs.statSync(OUT).size / 1e6).toFixed(2), 'MB');
