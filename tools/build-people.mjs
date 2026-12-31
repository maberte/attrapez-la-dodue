// Converts the two Rocketbox people and their movements to compressed GLB files, and gives OuOu his round shape.
import fs from 'node:fs'; import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, resample, textureCompress, weld, dedup, prune } from '@gltf-transform/functions'; import { MeshoptEncoder } from 'meshoptimizer';
globalThis.window = globalThis.self = globalThis; globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(v) {} }) };
globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend(); }); } };
const THREE = await import('three'); const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js'); const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
const S = await import('./restyle.mjs'), LOOKS = { olivier: [S.restyleHead, S.restyleBody], ouou: [S.restyleHead2, S.restyleBody2], pat: [S.restyleHead3, S.restyleBody3] };
await MeshoptEncoder.ready; const RAW = 'raw-assets/rocketbox/', LITE = !!process.env.LITE, OUT = LITE ? 'public/assets-lite/models/' : 'public/assets/models/'; fs.mkdirSync(OUT, { recursive: true });
const load = (f) => { const b = fs.readFileSync(RAW + f); return new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''); };
const CLIPS = { idle: 'm_idle_breathe_01', neutral: 'm_idle_neutral_01', look: 'm_idle_look_around_01', nervous: 'm_idle_nervous_03', crouch: 'm_crouch_idle', walk: 'm_walk_neutral', jog: 'm_run_neutral', sprint: 'm_run_fast_01', funny: 'm_run_funny_02', tired: 'm_run_injured', laugh: 'm_gestic_laugh_loud', cheer: 'm_cheer_03' };
const USE = { olivier: ['idle', 'look', 'walk', 'jog', 'sprint', 'cheer', 'tired'], ouou: ['idle', 'nervous', 'crouch', 'walk', 'jog', 'funny', 'tired', 'laugh'], pat: ['idle', 'crouch', 'jog', 'sprint', 'tired', 'laugh'], player: ['idle', 'nervous', 'crouch', 'walk', 'jog', 'sprint', 'tired', 'cheer'] };
// The three footballers share one figure; each has a kit and a head of hair
const { TEAM } = await import('./kits.mjs');

function tga(f) { const b = fs.readFileSync(RAW + f), o = 18 + b[0], w = b.readUInt16LE(12), h = b.readUInt16LE(14), c = b[16] / 8, top = b[17] & 32; if (b[2] !== 2) throw new Error(f + ' compressed TGA'); const d = Buffer.alloc(w * h * c);
  for (let y = 0; y < h; y++) { const s = o + (top ? y : h - 1 - y) * w * c; for (let x = 0; x < w; x++) { const i = s + x * c, k = (y * w + x) * c; d[k] = b[i + 2]; d[k + 1] = b[i + 1]; d[k + 2] = b[i]; if (c === 4) d[k + 3] = b[i + 3]; } } return { d, w, h, c }; }
const png = ({ d, w, h, c }) => sharp(d, { raw: { width: w, height: h, channels: c } }).png({ compressionLevel: 1 }).toBuffer();

const partName = (mesh, i) => [].concat(mesh.material)[i].name.split('_')[1];
/** Rounds the body in its rest pose. Lengths are in centimetres; each vertex moves away from the axis of the bones that hold it. */
function fatten(mesh, amount = 0.65) {
  const g = mesh.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, bones = mesh.skeleton.bones, bind = mesh.bindMatrix;
  const inv = bind.clone().invert(), head = mesh.skeleton.boneInverses.map((m) => new THREE.Vector3().setFromMatrixPosition(m.clone().invert()).applyMatrix4(inv));
  const at = (n) => head[bones.findIndex((b) => b.name === n)];
  const up = at('Bip01_Head').clone().sub(at('Bip01_Pelvis')).normalize(), fwd = at('Bip01_L_Toe0').clone().sub(at('Bip01_L_Foot')); fwd.addScaledVector(up, -fwd.dot(up)).normalize();
  const H = (v) => v.dot(up), zp = H(at('Bip01_Pelvis')), zn = H(at('Bip01_Neck')), zs = (zn - zp);
  const bump = (x, c, w) => Math.exp(-((x - c) ** 2) / (2 * w * w));
  const child = bones.map((b) => { const c = b.children.find((q) => q.isBone && !/Finger|Twist/.test(q.name)) || b.children.find((q) => q.isBone); return c ? head[bones.indexOf(c)] : null; });
  const old = P.array.slice(), v = new THREE.Vector3(), d = new THREE.Vector3(), sum = new THREE.Vector3(), a = new THREE.Vector3(), ax = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i); sum.set(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const w = SW.getComponent(i, k), bi = SI.getComponent(i, k); if (!w) continue; const n = bones[bi].name;
      if (/Pelvis|Spine|Clavicle/.test(n) || n === 'Bip01') {
        const t = (H(v) - zp) / zs; // 0 at the hips, 1 at the neck
        d.copy(v).sub(at('Bip01_Spine')); d.addScaledVector(up, -d.dot(up)); const f = d.dot(fwd), s = d.clone().addScaledVector(fwd, -f);
        const belly = bump(t, 0.2, 0.3), chest = bump(t, 0.72, 0.16), seat = bump(t, -0.12, 0.2);
        sum.addScaledVector(s, w * (0.62 * belly + 0.16 * chest + 0.2 * seat)); sum.addScaledVector(fwd, w * (f > 0 ? f * (1.25 * belly + 0.4 * chest) : f * (0.35 * belly + 0.1 * chest + 0.45 * seat)));
        sum.addScaledVector(up, -w * 3.5 * belly * Math.max(0, f) / 12);
      } else if (/Thigh|Calf|UpperArm|Forearm|Neck/.test(n)) {
        const c = child[bi] || head[bi]; ax.copy(c).sub(head[bi]).normalize(); a.copy(v).sub(head[bi]); a.addScaledVector(ax, -a.dot(ax));
        sum.addScaledVector(a, w * (/Thigh/.test(n) ? 0.42 : /Calf/.test(n) ? 0.26 : /UpperArm/.test(n) ? 0.42 : /Forearm/.test(n) ? 0.24 : 0.34));
      } else if (!/Hand|Finger|Foot|Toe|Eye/.test(n)) { // head and face: fuller cheeks and chin
        const c = at('Bip01_Head'), h = (H(v) - H(c)), q = bump(h, 2, 5); d.copy(v).sub(c); d.addScaledVector(up, -d.dot(up)); const f = d.dot(fwd); d.addScaledVector(fwd, -f); sum.addScaledVector(d, w * 0.27 * q); if (h < 3 && f > 0) sum.addScaledVector(fwd, w * f * 0.05 * q);
      } else if (/Hand|Finger/.test(n)) { a.copy(v).sub(head[bi]); }
    }
    v.addScaledVector(sum, amount); P.setXYZ(i, v.x, v.y, v.z);
  }
  bend(mesh, old);
}
/** Turns the original normals by as much as the surface turned since the positions in old. */
function bend(mesh, old) {
  const P = mesh.geometry.attributes.position, v = new THREE.Vector3(), g = mesh.geometry;
  const face = (arr) => { const m = new Map(), key = (i) => `${old[i * 3].toFixed(3)},${old[i * 3 + 1].toFixed(3)},${old[i * 3 + 2].toFixed(3)}`, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); for (let i = 0; i < P.count; i += 3) { A.fromArray(arr, i * 3); B.fromArray(arr, i * 3 + 3); C.fromArray(arr, i * 3 + 6); B.sub(A); C.sub(A); B.cross(C); for (let k = 0; k < 3; k++) { const q = key(i + k); m.has(q) ? m.get(q).add(B) : m.set(q, B.clone()); } } for (const x of m.values()) x.normalize(); return [m, key]; };
  const [n0, key] = face(old), [n1] = face(P.array), N = g.attributes.normal; for (let i = 0; i < P.count; i++) { const k = key(i); v.fromBufferAttribute(N, i).sub(n0.get(k)).add(n1.get(k)).normalize(); N.setXYZ(i, v.x, v.y, v.z); }
}

/** Lifts the corners of the mouth and the cheeks. */
function smile(mesh, amount) {
  const { position: P, skinIndex: I, skinWeight: W } = mesh.geometry.attributes, B = mesh.skeleton.bones;
  for (let i = 0; i < P.count; i++) for (let k = 0; k < 4; k++) { const n = B[I.getComponent(i, k)].name, w = W.getComponent(i, k) * amount, s = Math.sign(P.getX(i)); if (/MouthCorner/.test(n)) P.setXYZ(i, P.getX(i) + s * 0.75 * w, P.getY(i) + 0.25 * w, P.getZ(i) + 0.95 * w); else if (/InnerEyebrow|MiddleEyebrow/.test(n)) P.setZ(i, P.getZ(i) + 0.22 * w); else if (/Cheek/.test(n)) P.setXYZ(i, P.getX(i) + s * 0.2 * w, P.getY(i) - 0.35 * w, P.getZ(i) + 0.35 * w); }
}

/** Irons out the step where the stock hair used to start. m marks the scalp in the head texture. */
function smooth(mesh, part, m, rounds = 24) {
  const { position: P, uv: U } = mesh.geometry.attributes, old = P.array.slice(), id = new Map(), of = [], pos = [], near = [], free = [];
  for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map((v) => v.toFixed(3)).join(); if (!id.has(k)) { id.set(k, pos.length); pos.push([P.getX(i), P.getY(i), P.getZ(i)]); near.push(new Set()); free.push(partName(mesh, part[i]) === 'head'); } const q = id.get(k); of.push(q); if (m[Math.min(2047, (1 - U.getY(i)) * 2048 | 0) * 2048 + Math.min(2047, U.getX(i) * 2048 | 0)] < 128) free[q] = false; }
  for (let i = 0; i < P.count; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { near[of[i + a]].add(of[i + b]); near[of[i + b]].add(of[i + a]); }
  for (let r = 0; r < rounds; r++) for (const k of [0.5, -0.47]) { const next = pos.map((p, i) => { if (!free[i]) return p; const s = [0, 0, 0]; for (const n of near[i]) for (let c = 0; c < 3; c++) s[c] += pos[n][c]; return p.map((v, c) => v + (s[c] / near[i].size - v) * k); }); next.forEach((p, i) => { pos[i] = p; }); }
  of.forEach((q, i) => P.setXYZ(i, ...pos[q])); bend(mesh, old);
}
/** Pat's cap and earbuds, fixed to the head bone. */
function hat(mesh, part) {
  const P = mesh.geometry.attributes.position, box = new THREE.Box3(), ears = new THREE.Box3(), v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) if (partName(mesh, part[i]) === 'head') { v.fromBufferAttribute(P, i); if (v.z > 173) box.expandByPoint(v); if (v.z > 163 && v.z < 171 && v.x > 6.5) ears.expandByPoint(v); }
  const c = box.getCenter(new THREE.Vector3()); c.y -= 0.5; const rx = (box.max.x - box.min.x) / 2 + 0.7, ry = (box.max.y - box.min.y) / 2 + 1.5, rim = 172.6, top = box.max.z + 0.7 - rim, W = 72, H = 18, pos = [], uv = [], ix = [];
  const tiltZ = (y) => (c.y - y) * -0.06; // sits a little lower at the front
  for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { const a = (i / W - 0.5) * Math.PI * 2, t = j / H, e = Math.pow(Math.cos(t * Math.PI / 2), 0.7), z = Math.sin(t * Math.PI / 2), y = c.y - Math.cos(a) * ry * e; pos.push(c.x + Math.sin(a) * rx * e, y, rim + z * top + tiltZ(y) + 0.6 * (1 - Math.cos(a)) * (1 - t)); uv.push(i / W, 1 - t); }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const q = j * (W + 1) + i; ix.push(q, q + 1, q + W + 1, q + 1, q + W + 2, q + W + 1); }
  // Peak: a curved plate with a top and an underside
  const base = pos.length / 3, A = 24, D = 8;
  for (const under of [0, 1]) for (let j = 0; j <= D; j++) for (let i = 0; i <= A; i++) { const s = i / A * 2 - 1, a = s * 1.12, t = j / D, out = 8 * t * Math.sqrt(Math.max(0, 1 - s * s * 0.98)), y = c.y - Math.cos(a) * (ry - 0.1) - out; pos.push(c.x + Math.sin(a) * (rx - 0.1) * (1 + 0.04 * t), y, rim + tiltZ(c.y - ry) + 0.35 - t * 0.9 - s * s * 1.5 * t - 0.6 * s * s * (1 - t) * 0 - under * 0.35 * (1 - 0.6 * t)); uv.push(0.02 + (i / A) * 0.12, 0.1 + t * 0.6); }
  for (const under of [0, 1]) for (let j = 0; j < D; j++) for (let i = 0; i < A; i++) { const q = base + under * (A + 1) * (D + 1) + j * (A + 1) + i, l = [q, q + A + 1, q + 1, q + 1, q + A + 1, q + A + 2]; ix.push(...(under ? l.reverse() : l)); }
  for (let i = 0; i < A; i++) { const q = base + D * (A + 1) + i, w = q + (A + 1) * (D + 1); ix.push(q, w, q + 1, q + 1, w, w + 1); }
  const cap = new THREE.BufferGeometry(); cap.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cap.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); cap.setIndex(ix); cap.computeVertexNormals();
  const e = ears.getCenter(new THREE.Vector3()), bone = mesh.skeleton.bones.find((b) => b.name === 'Bip01_Head'), M = bone.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
  console.log('ear', ears.min.toArray(), ears.max.toArray(), 'cap', c.toArray(), rx, ry);
  const add = (g, name, rough) => { bone.add(new THREE.Mesh(g.applyMatrix4(M), new THREE.MeshStandardMaterial({ name, roughness: rough, metalness: 0, side: THREE.DoubleSide }))); };
  add(cap, 'pat_cap', 0.95);
  for (const s of [-1, 1]) { add(new THREE.SphereGeometry(0.75, 14, 10).translate(s * 7.75, -1.5, e.z + 0.1), 'pat_bud', 0.25); add(new THREE.CapsuleGeometry(0.33, 2.1, 4, 10).rotateX(Math.PI / 2).translate(s * 8.05, -1.95, e.z - 1.3), 'pat_bud', 0.25); }
}

const clips = {}, speeds = {};
for (const [name, f] of Object.entries(CLIPS)) {
  const c = load(f + '.max.fbx').animations[0]; c.name = name;
  c.tracks = c.tracks.filter((t) => t.name === 'Bip01.position' || (/^Bip01.*\.quaternion$/.test(t.name) && !/Eye|Lip|lip|Caninus|Mouth|Cheek|Nose|Jaw|Tongue|Masseter/.test(t.name)));
  const r = c.tracks.find((t) => t.name === 'Bip01.position'), v = r.values; speeds[name] = Math.abs(v.at(-1) - v[2]) / 100 / c.duration; for (let i = 0; i < v.length; i += 3) v[i] = v[i + 2] = 0; clips[name] = c;
}
console.log('speeds m/s', speeds);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
// ONLY=ouou rebuilds one person
for (const [who, file, m] of [['olivier', 'Male_Adult_08.fbx', 'm014'], ['ouou', 'Male_Adult_01.fbx', 'm002'], ['pat', 'Male_Adult_08.fbx', 'm014'], ['player', 'Male_Adult_01.fbx', 'm002']].filter(([w]) => !process.env.ONLY || process.env.ONLY === w)) {
  const g = load(file); g.animations = []; g.children.filter((o) => o.isLight).forEach((o) => g.remove(o)); g.updateMatrixWorld(true); let mesh; g.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
  if (who === 'ouou') fatten(mesh); smile(mesh, { olivier: 0.8, ouou: 1.15, pat: 1.25, player: 1.15 }[who]);
  const look = {}; {
    for (const p of ['head', 'body']) look[p] = { color: tga(`${m}_${p}_color.tga`), normal: tga(`${m}_${p}_normal.tga`), spec: tga(`${m}_${p}_specular.tga`) };
    const raw = (o) => ({ color: o.color.d, normal: o.normal.d, spec: o.spec.d });
    if (who === 'player') { // paint every kit; the first one goes into the model, the others are files of their own
      const keep = {}; for (const p of ['head', 'body']) keep[p] = Object.fromEntries(Object.entries(raw(look[p])).map(([k, d]) => [k, Buffer.from(d)]));
      for (const [n, [kit, hair]] of Object.entries(TEAM).reverse()) {
        for (const p of ['head', 'body']) for (const [k, d] of Object.entries(raw(look[p]))) keep[p][k].copy(d);
        await S.kitHead(raw(look.head), hair); await S.kitBody(raw(look.body), kit);
        if (n !== 'adrien') for (const p of n === 'lucas' || n === 'stephan' ? ['body'] : ['head', 'body']) await sharp(look[p].color.d, { raw: { width: 2048, height: 2048, channels: 3 } }).resize(LITE ? 512 : 1024).webp({ quality: 86 }).toFile(`${OUT}${n}_${p}.webp`);
      }
    }
    const [beard, scalp] = LOOKS[who] ? await LOOKS[who][0](raw(look.head)) : []; if (LOOKS[who]) await LOOKS[who][1](raw(look.body));
    // The beard and the jacket sleeves get a little thickness
    const g = mesh.geometry, P = g.attributes.position, U = g.attributes.uv, Q = g.attributes.normal, sum = new Map(), key = (i) => [P.getX(i), P.getY(i), P.getZ(i)].map((v) => v.toFixed(3)).join();
    const part = new Uint8Array(P.count); for (const q of g.groups) part.fill(q.materialIndex, q.start, q.start + q.count);
    if (scalp) smooth(mesh, part, scalp);
    /** How far the clothes stand off the body here, in cm. u and w are texture coordinates from the top left. */
    const bulk = (u, w) => { if (who === 'player') return 0; const arm = u < 0.31 || u > 0.69; if (who === 'olivier') return w > 0.7 && w < 0.835 && (u < 0.25 || u > 0.75) ? 1 : 0; if (who === 'ouou') return w > 0.6 && w < 0.83 && arm ? 1 : 0; if (arm) return w > 0.43 && w < 0.835 ? 1.7 : 0; return w > 0.84 ? 0.4 : Math.abs(u - 0.5) < 0.05 && w > 0.45 ? 0.8 : 2.1; };
    for (let i = 0; i < P.count; i++) { const k = key(i), v = sum.get(k) || new THREE.Vector4(0, 0, 0, 0); v.x += Q.getX(i); v.y += Q.getY(i); v.z += Q.getZ(i); const u = U.getX(i), w = 1 - U.getY(i); v.w = Math.max(v.w, partName(mesh, part[i]) === 'head' ? (beard ? beard[(Math.min(2047, Math.max(0, w * 2048 | 0))) * 2048 + Math.min(2047, Math.max(0, u * 2048 | 0))] / 255 * 0.55 : 0) : partName(mesh, part[i]) === 'body' ? bulk(u, w) : 0); sum.set(k, v); }
    const moved = []; for (let i = 0; i < P.count; i++) { const v = sum.get(key(i)), L = Math.hypot(v.x, v.y, v.z) || 1; moved.push([v.x / L * v.w, v.y / L * v.w, v.z / L * v.w]); }
    moved.forEach((v, i) => P.setXYZ(i, P.getX(i) + v[0], P.getY(i) + v[1], P.getZ(i) + v[2]));
    if (who === 'pat') hat(mesh, part);
  }
  mesh.material = [].concat(mesh.material).map((x) => new THREE.MeshStandardMaterial({ name: x.name, roughness: 1, metalness: 0 }));
  { const U = mesh.geometry.attributes.uv; for (let i = 0; i < U.count; i++) U.setY(i, 1 - U.getY(i)); } // glTF counts V from the top
  // One group per material
  { const G = mesh.geometry, by = [[], [], []]; for (const q of G.groups) if (q.materialIndex !== 2) for (let i = q.start; i < q.start + q.count; i++) by[q.materialIndex].push(i); G.setIndex(by.flat()); G.clearGroups(); let s = 0; by.forEach((l, i) => { if (l.length) G.addGroup(s, l.length, i); s += l.length; }); }
  g.scale.setScalar(0.01); g.userData = {};
  const wrap = new THREE.Group(); wrap.name = who; wrap.add(g); wrap.userData.clipSpeeds = Object.fromEntries(USE[who].filter((k) => speeds[k] > 0.3).map((k) => [k, speeds[k]]));
  const scene = new THREE.Scene(); scene.userData = wrap.userData; scene.add(wrap);
  const glb = await new GLTFExporter().parseAsync(scene, { binary: true, animations: USE[who].map((k) => clips[k]), onlyVisible: false });
  const d = await io.readBinary(new Uint8Array(glb));
  for (const mt of d.getRoot().listMaterials()) {
    if (mt.getName() === 'pat_bud') { mt.setBaseColorFactor([0.9, 0.9, 0.9, 1]); continue; }
    if (mt.getName() === 'pat_cap') { mt.setBaseColorTexture(d.createTexture('capcolor').setImage(await S.capTexture()).setMimeType('image/png')); continue; }
    const part = mt.getName().split('_')[1], mine = look?.[part], T = async (n, t) => d.createTexture(part + n).setImage(await png(t)).setMimeType('image/png');
    mt.setBaseColorTexture(await T('color', mine ? mine.color : tga(`${m}_${part}_color.tga`)));
    if (part === 'opacity') { mt.setAlphaMode('MASK').setAlphaCutoff(0.4).setDoubleSided(true).setRoughnessFactor(0.75); continue; }
    mt.setNormalTexture(await T('normal', mine ? mine.normal : tga(`${m}_${part}_normal.tga`)));
    const s = mine ? mine.spec : tga(`${m}_${part}_specular.tga`), k = part === 'head' ? 0.75 : 0.6; for (let i = 0; i < s.d.length; i += 3) { const l = (s.d[i] + s.d[i + 1] + s.d[i + 2]) / 765; s.d[i] = 0; s.d[i + 1] = 255 * Math.max(0.38, 0.92 - l * k); s.d[i + 2] = 0; }
    mt.setMetallicRoughnessTexture(await T('rough', s)).setRoughnessFactor(1).setMetallicFactor(0);
  }
  await d.transform(weld(), resample(), dedup(), prune({ keepLeaves: true }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: who === 'player' ? (LITE ? [512, 512] : [1024, 1024]) : LITE ? [1024, 1024] : [2048, 2048], quality: 86 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(`${OUT}${who}.glb`, d); console.log(who, (fs.statSync(`${OUT}${who}.glb`).size / 1e6).toFixed(2), 'MB', d.getRoot().listAnimations().map((a) => a.getName()).join());
}
