// Turns the raw scans into light, compressed models with several levels of detail.
import fs from 'node:fs'; import sharp from 'sharp';
import { Document, NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, textureCompress, prune, dedup } from '@gltf-transform/functions';
import { MeshoptSimplifier as MS, MeshoptEncoder } from 'meshoptimizer';
import { rng } from '../src/layout.js';
await MS.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const LITE = !!process.env.LITE; // the version for phones: smaller textures, no close-up level for trees
const OUT = LITE ? 'public/assets-lite' : 'public/assets'; for (const d of ['models', 'textures']) fs.mkdirSync(`${OUT}/${d}`, { recursive: true });

function read(prim, node) {
  const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), U = prim.getAttribute('TEXCOORD_0'), t = node.getWorldTranslation(), s = node.getWorldScale(), n = P.getCount();
  const p = new Float32Array(n * 3), a = [0, 0, 0];
  for (let i = 0; i < n; i++) { P.getElement(i, a); for (let k = 0; k < 3; k++) p[i * 3 + k] = a[k] * s[k] + t[k]; }
  return { p, n: Float32Array.from(N.getArray()), u: Float32Array.from(U.getArray()), i: prim.getIndices() ? Uint32Array.from(prim.getIndices().getArray()) : Uint32Array.from({ length: n }, (_, k) => k) };
}
function compact(m) {
  const map = new Int32Array(m.p.length / 3).fill(-1), i = new Uint32Array(m.i.length); let c = 0; const p = [], n = [], u = [];
  m.i.forEach((v, k) => { if (map[v] < 0) { map[v] = c++; p.push(m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]); n.push(m.n[v * 3], m.n[v * 3 + 1], m.n[v * 3 + 2]); u.push(m.u[v * 2], m.u[v * 2 + 1]); } i[k] = map[v]; });
  return { p: new Float32Array(p), n: new Float32Array(n), u: new Float32Array(u), i };
}
function simplify(m, tris, err = 0.08) {
  if (m.i.length / 3 <= tris) return m;
  let [i] = MS.simplifyWithAttributes(m.i, m.p, 3, m.u, 2, [0.5, 0.5], null, tris * 3, err, ['Prune']);
  if (i.length / 3 > tris * 1.6) [i] = MS.simplifySloppy(m.i, m.p, 3, null, tris * 3, 0.5);
  return compact({ ...m, i });
}
/** Splits into connected pieces (one leaf, one twig), welding vertices that share a position. */
function pieces(m) {
  const n = m.p.length / 3, par = new Uint32Array(n).map((_, i) => i), find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  const seen = new Map(); for (let v = 0; v < n; v++) { const k = `${m.p[v * 3]},${m.p[v * 3 + 1]},${m.p[v * 3 + 2]}`; const o = seen.get(k); if (o === undefined) seen.set(k, v); else par[find(v)] = find(o); }
  for (let k = 0; k < m.i.length; k += 3) { const a = find(m.i[k]); par[find(m.i[k + 1])] = a; par[find(m.i[k + 2])] = find(a); }
  const g = new Map(); for (let k = 0; k < m.i.length; k += 3) { const r = find(m.i[k]); let l = g.get(r); if (!l) g.set(r, l = []); l.push(m.i[k], m.i[k + 1], m.i[k + 2]); }
  return [...g.values()];
}
/** Keeps some leaves and enlarges them, so the crown stays as full with far fewer triangles. */
function thin(m, tris, boost = 1, maxGrow = 3.2) {
  if (boost === 1 && m.i.length / 3 <= tris) return m;
  const R = rng(5), all = (m.pieces ||= pieces(m)); const order = (m.order ||= all.map((x) => [R(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]));
  const keep = []; let c = 0; for (const x of order) { if (c >= tris * 3) break; keep.push(x); c += x.length; }
  const grow = Math.min(maxGrow, Math.sqrt(all.length / keep.length) * boost), p = m.p.slice();
  for (const x of keep) { const vs = [...new Set(x)], ce = [0, 0, 0]; for (const v of vs) for (let k = 0; k < 3; k++) ce[k] += m.p[v * 3 + k] / vs.length; for (const v of vs) for (let k = 0; k < 3; k++) p[v * 3 + k] = ce[k] + (m.p[v * 3 + k] - ce[k]) * grow; }
  return compact({ ...m, p, i: Uint32Array.from(keep.flat()) });
}
/** Replaces each modelled leaf by a flat card through its four outermost texture corners. */
function cards(m) {
  const out = []; const all = pieces(m);
  for (const x of all) {
    if (x.length <= 6) { out.push(...x); continue; }
    const vs = [...new Set(x)], ext = (f) => vs.reduce((a, b) => (f(b) > f(a) ? b : a)), U = (v) => m.u[v * 2], V = (v) => m.u[v * 2 + 1];
    const a = ext((v) => -U(v) - V(v)), b = ext((v) => U(v) - V(v)), c = ext((v) => U(v) + V(v)), d = ext((v) => V(v) - U(v));
    for (const t of [[a, b, c], [a, c, d]]) if (new Set(t).size === 3) out.push(...t);
  }
  console.log('  leaves', all.length, 'tris each', (m.i.length / 3 / all.length).toFixed(1), '-> cards', out.length / 3);
  return compact({ ...m, i: Uint32Array.from(out) });
}
/** Keeps the largest branches only. */
function thick(m, tris) { const all = (m.pieces ||= pieces(m).map((x) => { let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const v of x) for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], m.p[v * 3 + k]); b[k] = Math.max(b[k], m.p[v * 3 + k]); } x.size = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); return x; }).sort((a, b) => b.size - a.size)); const keep = []; let c = 0; for (const x of all) { if (c > tris * 3 * 4) break; keep.push(x); c += x.length; } return simplify(compact({ ...m, i: Uint32Array.from(keep.flat()) }), tris, 0.2); }

/** The scans ship without leaf outlines, so work them out and store them as transparency. */
async function cutout(src, image, rough) {
  const { data: c, info } = await sharp(image).removeAlpha().raw().toBuffer({ resolveWithObject: true }), { width: w, height: h } = info, n = w * h; let a = Buffer.alloc(n);
  if (src === 'shrub_02') { // drawn by hand: eight long leaves and the bark strip
    const L = [[107, 158, 137, 410, 88, 154], [178, 50, 178, 208, 168, 190], [192, 205, 190, 390, 178, 197], [284, 155, 287, 410, 260, 312], [385, 30, 370, 215, 355, 391], [440, 45, 437, 185, 423, 449], [350, 185, 390, 405, 343, 394], [415, 188, 462, 410, 410, 472]];
    const p = L.map(([x0, y0, x1, y1, l, r]) => { const y = y0 + (y1 - y0) * 0.55, u = (y1 - y0) * 0.28; return `<path d="M${x0} ${y0}C${l} ${y0 + u} ${l} ${y} ${l} ${y}S${x1 - 8} ${y1 - u * 0.5} ${x1} ${y1}C${x1 + 4} ${y1 - u * 0.5} ${r} ${y + u * 0.3} ${r} ${y}S${x0 + 8} ${y0 + u * 0.7} ${x0} ${y0}"/>`; }).join('');
    a = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 500 500"><g fill="#fff">${p}<rect width="74" height="500"/></g></svg>`)).flatten({ background: '#000' }).toColourspace('b-w').raw().toBuffer();
  } else if (/fern|shrub_03/.test(src)) {
    const r = await sharp(rough).removeAlpha().resize(w, h).raw().toBuffer();
    for (let i = 0; i < n; i++) a[i] = src === 'fern_02' ? Math.max(0, Math.min(255, (222 - r[i * 3 + 1]) * 9)) : r[i * 3] > 150 ? 255 : 0;
  } else for (let i = 0; i < n; i++) a[i] = Math.max(0, Math.min(255, (Math.max(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]) - 16) * 11));
  // Spread leaf colour past the outline, so edges do not turn dark in the distance
  const pre = Buffer.alloc(n * 3), out = Buffer.alloc(n * 4); for (let i = 0; i < n * 3; i++) pre[i] = c[i] * a[(i / 3) | 0] / 255;
  const bc = await sharp(pre, { raw: { width: w, height: h, channels: 3 } }).blur(5).raw().toBuffer(), ba = await sharp(a, { raw: { width: w, height: h, channels: 1 } }).blur(5).toColourspace('b-w').raw().toBuffer();
  for (let i = 0; i < n; i++) { const k = a[i] / 255; for (let q = 0; q < 3; q++) { const e = ba[i] > 2 ? Math.min(255, bc[i * 3 + q] * 255 / ba[i]) : [70, 85, 40][q]; out[i * 4 + q] = c[i * 3 + q] * k + e * (1 - k); } out[i * 4 + 3] = a[i]; }
  return sharp(out, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

const index = { models: {}, textures: {} };
async function make(name, src, { nodes, crown, lods, scale = 1, center = false, tex = LITE ? 512 : 1024 }) {
  if (LITE) { // phones: a much smaller triangle budget
    const boost = lods[0].boost;
    if (/^tree/.test(name)) lods = [{ trunk: 1500, branch: 2500, leaf: 16000, boost }, { trunk: 350, branch: 350, leaf: 4500, boost: boost * 1.1 }];
    else if (/^shrub/.test(name)) lods = [{ leaf: 2600, boost }, { leaf: 900, boost }];
    else lods = lods.map((l) => Math.min(l, 2500)).slice(0, 1);
  }
  const s = await io.read(`raw-assets/models/${src}/${src}.gltf`), parts = new Map();
  for (const nd of s.getRoot().listNodes()) { const me = nd.getMesh(); if (!me || (nodes && !nodes.some((q) => nd.getName().replace(/_LOD0$/, '') === q))) continue;
    for (const pr of me.listPrimitives()) { const k = pr.getMaterial(); if (crown && /trunk$|^island_tree_02$/.test(k.getName())) continue; if (!parts.has(k)) parts.set(k, []); parts.get(k).push(read(pr, nd)); } }
  const S = [].concat(scale, scale, scale).slice(0, 3);
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const l of parts.values()) for (const m of l) for (let i = 0; i < m.p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], m.p[i]); hi[i % 3] = Math.max(hi[i % 3], m.p[i]); }
  const off = center ? [(lo[0] + hi[0]) / 2, crown ? lo[1] + 0.12 : Math.max(lo[1], -0.03), (lo[2] + hi[2]) / 2] : [0, 0, 0];
  const d = new Document(), buf = d.createBuffer(), sc = d.createScene(), info = [];
  const mats = new Map(), tx = (t, srgb) => t && d.createTexture(t.getName() + srgb).setImage(t.getImage()).setMimeType(t.getMimeType());
  for (const m of parts.keys()) mats.set(m, d.createMaterial(name + '_' + m.getName()).setBaseColorTexture(tx(m.getBaseColorTexture(), 'c')).setNormalTexture(tx(m.getNormalTexture(), 'n')).setMetallicRoughnessTexture(tx(m.getMetallicRoughnessTexture(), 'r')).setMetallicFactor(0).setRoughnessFactor(1).setAlphaMode(m.getAlphaMode() === 'OPAQUE' ? 'OPAQUE' : 'MASK').setAlphaCutoff(0.35).setDoubleSided(m.getAlphaMode() !== 'OPAQUE'));
  for (const [m, t] of mats) if (m.getAlphaMode() !== 'OPAQUE') t.getBaseColorTexture().setImage(await cutout(src, m.getBaseColorTexture().getImage(), m.getMetallicRoughnessTexture()?.getImage())).setMimeType('image/png');
  lods.forEach((L, li) => {
    const mesh = d.createMesh(); let total = 0;
    for (const [m, list] of parts) {
      let g = list.length === 1 ? list[0] : (() => { let o = 0; const r = { p: [], n: [], u: [], i: [] }; for (const x of list) { for (const v of x.p) r.p.push(v); for (const v of x.n) r.n.push(v); for (const v of x.u) r.u.push(v); for (const v of x.i) r.i.push(v + o); o += x.p.length / 3; } return { p: new Float32Array(r.p), n: new Float32Array(r.n), u: new Float32Array(r.u), i: new Uint32Array(r.i) }; })();
      if (list.length > 1) parts.set(m, [g]);
      const leaf = m.getAlphaMode() !== 'OPAQUE', br = /branches/.test(m.getName());
      const want = typeof L === 'number' ? L : leaf ? L.leaf : br ? L.branch : L.trunk; if (!want) continue;
      if (leaf && L.leaf && li === (L.first ?? 0)) { g = cards(g); parts.set(m, [g]); }
      g = leaf && !L.leaf ? g : leaf ? thin(g, want, L.boost || 1) : br ? thick(g, want) : simplify(g, want);
      const p = g.p.map((v, i) => (v - off[i % 3]) * S[i % 3]); total += g.i.length / 3;
      const ac = (t, a) => d.createAccessor().setType(t).setArray(a).setBuffer(buf);
      mesh.addPrimitive(d.createPrimitive().setAttribute('POSITION', ac('VEC3', p)).setAttribute('NORMAL', ac('VEC3', g.n)).setAttribute('TEXCOORD_0', ac('VEC2', g.u)).setIndices(ac('SCALAR', g.i)).setMaterial(mats.get(m)));
    }
    sc.addChild(d.createNode('lod' + li).setMesh(mesh)); info.push(total);
  });
  await d.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [tex, tex], quality: 82 }), prune(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  await io.write(`${OUT}/models/${name}.glb`, d); index.models[name] = `models/${name}.glb`;
  console.log(name, 'tris', info.join('/'), 'size', hi.map((v, k) => ((v - lo[k]) * S[k]).toFixed(2)).join('x'), (fs.statSync(`${OUT}/models/${name}.glb`).size / 1e6).toFixed(2) + ' MB');
}
const JOBS = {
  treeA: ['island_tree_02', { scale: 2.5, lods: [{ trunk: 9000, branch: 26000, leaf: 130000, boost: 1.35 }, { trunk: 2500, branch: 5000, leaf: 60000, boost: 1.35 }, { trunk: 500, branch: 900, leaf: 24000, boost: 1.35 }] }],
  treeB: ['tree_small_02', { scale: 1.9, lods: [{ trunk: 9000, branch: 20000, leaf: 130000, boost: 1.12 }, { trunk: 2500, branch: 4000, leaf: 60000, boost: 1.12 }, { trunk: 500, branch: 700, leaf: 24000, boost: 1.12 }] }],
  shrubA: ['tree_small_02', { crown: true, center: true, scale: 0.42, lods: [{ branch: 1500, leaf: 9000, boost: 1.15 }, { leaf: 3500, boost: 1.15 }] }],
  shrubB: ['island_tree_02', { crown: true, center: true, scale: 0.42, lods: [{ branch: 1500, leaf: 9000, boost: 1.3 }, { leaf: 3500, boost: 1.3 }] }],
  shrubC: ['tree_small_02', { crown: true, center: true, scale: [0.52, 0.36, 0.4], lods: [{ branch: 1500, leaf: 9000, boost: 1.15 }, { leaf: 3500, boost: 1.15 }] }],
  boulder: ['boulder_01', { center: true, scale: 1.45, lods: [14000, 3000, 800] }],
  picnic: ['wooden_picnic_table', { lods: [10300] }], bench: ['painted_wooden_bench', { scale: 1.35, lods: [700] }],
  barrel: ['wine_barrel_01', { scale: 1.1, lods: [10900] }], crate: ['wooden_crate_01', { scale: 1.1, lods: [6600] }], gnome: ['garden_gnome', { lods: [9000] }],
  stump: ['tree_stump_01', { center: true, scale: 0.75, lods: [9000] }], log: ['dead_tree_trunk', { center: true, scale: 1.25, lods: [12000] }],
  rocksA: ['rock_moss_set_02', { nodes: ['rock_moss_set_02_rock12'], center: true, scale: 0.75, lods: [5000, 1000] }],
  rocksB: ['rock_moss_set_02', { nodes: ['rock_moss_set_02_rock09'], center: true, scale: 0.7, lods: [5000, 1000] }],
  croissant: ['croissant', { lods: [1990] }],
  fernA: ['fern_02', { nodes: ['fern_02_b'], center: true, scale: 1.2, lods: [2384] }], fernB: ['fern_02', { nodes: ['fern_02_c'], center: true, scale: 1.2, lods: [2248] }],
  weed: ['shrub_03', { center: false, nodes: ['shrub_03_a'], scale: 1.3, lods: [2385] }],
  dandelion: ['dandelion_01', { nodes: ['dandelion_01_c'], center: true, scale: 1.8, lods: [3200] }],
  periwinkle: ['periwinkle_plant', { nodes: ['periwinkle_plant_04'], center: true, scale: 1.5, lods: [4200] }],
};
const only = process.argv.slice(2);
for (const [k, [src, o]] of Object.entries(JOBS)) if (!only.length || only.includes(k)) await make(k, src, o); else index.models[k] = `models/${k}.glb`;
for (const [k, id] of Object.entries({ grass: 'leafy_grass', leaves: 'forest_leaves_03', dirt: 'park_dirt', wall: 'old_stone_wall' }))
  for (const [m, f] of [['diff', 'Diffuse'], ['nor', 'nor_gl'], ['arm', 'arm']]) { if (m === 'arm' && !/wall|plaster/.test(k)) continue; const o = `textures/${k}_${m}.webp`; if (!only.length || !fs.existsSync(`${OUT}/${o}`)) await sharp(`raw-assets/textures/${id}/${f}.jpg`).resize(LITE ? 1024 : 2048).webp({ quality: 80 }).toFile(`${OUT}/${o}`); index.textures[`${k}_${m}`] = o; }
fs.copyFileSync('raw-assets/hdri/meadow_2.hdr', `${OUT}/sky.hdr`); index.hdr = 'sky.hdr';
index.characters = { olivier: 'models/olivier.glb', ouou: 'models/ouou.glb' };
fs.writeFileSync(`${OUT}/index.json`, JSON.stringify(index, null, 1));
