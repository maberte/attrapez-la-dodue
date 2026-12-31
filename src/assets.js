// Loads the prepared files in public/assets. Anything missing is replaced by a simple stand-in shape.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';


const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const mat = (color, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness });

/** Plain float attributes with the node transform applied, so any geometry can go in a BatchedMesh. */
function plain(geo, matrix) {
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const src = geo.attributes[name], n = geo.attributes.position.count, a = new Float32Array(n * size);
    if (src) for (let i = 0; i < n; i++) { a[i * size] = src.getX(i); a[i * size + 1] = src.getY(i); if (size > 2) a[i * size + 2] = src.getZ(i); }
    out.setAttribute(name, new THREE.BufferAttribute(a, size));
  }
  const n = out.attributes.position.count;
  out.setIndex(geo.index ? new THREE.BufferAttribute(Uint32Array.from(geo.index.array), 1) : new THREE.BufferAttribute(Uint32Array.from({ length: n }, (_, i) => i), 1));
  if (!geo.attributes.normal) out.computeVertexNormals();
  return out.applyMatrix4(matrix);
}

const at = (g, x, y, z) => g.translate(x, y, z);
const ico = (r, d = 2) => new THREE.IcosahedronGeometry(r, d);
const STAND_IN = {
  treeA: () => [[at(new THREE.CylinderGeometry(0.22, 0.38, 4, 9), 0, 2, 0), mat('#5b4633')], [at(ico(2.6), 0, 5.4, 0), mat('#4d6b2c')]],
  treeB: () => [[at(new THREE.CylinderGeometry(0.2, 0.36, 3.4, 9), 0, 1.7, 0), mat('#66513c')], [at(ico(2.2), 0, 4.6, 0), mat('#5e7a33')]],
  shrubA: () => [[at(ico(0.75), 0, 0.6, 0), mat('#55702f')]],
  shrubB: () => [[at(ico(0.7), 0, 0.6, 0), mat('#476329')]],
  shrubC: () => [[at(ico(0.65), 0, 0.55, 0), mat('#637d38')]],
  boulder: () => [[at(ico(1.05, 1), 0, 0.6, 0), mat('#8b857a')]],
  picnic: () => [[at(new THREE.BoxGeometry(1.8, 0.7, 1.5), 0, 0.35, 0), mat('#8a6a47')]],
  bench: () => [[at(new THREE.BoxGeometry(1.6, 0.5, 0.6), 0, 0.25, 0), mat('#7b5c3c')]],
  barrel: () => [[at(new THREE.CylinderGeometry(0.38, 0.38, 1, 16), 0, 0.5, 0), mat('#76512f')]],
  crate: () => [[at(new THREE.BoxGeometry(0.7, 0.6, 0.7), 0, 0.3, 0), mat('#94744c')]],
  gnome: () => [[at(new THREE.ConeGeometry(0.15, 0.5, 12), 0, 0.25, 0), mat('#b0412e')]],
  stump: () => [[at(new THREE.CylinderGeometry(0.42, 0.52, 0.45, 12), 0, 0.2, 0), mat('#6d5338')]],
  log: () => [[at(new THREE.CylinderGeometry(0.3, 0.3, 2.6, 10).rotateZ(Math.PI / 2), 0, 0.3, 0), mat('#6d5338')]],
  rocksA: () => [[at(ico(0.5, 1), 0, 0.15, 0), mat('#8d8a80')]],
  rocksB: () => [[at(ico(0.4, 1), 0, 0.15, 0), mat('#7c7a72')]],
  croissant: () => [[at(new THREE.TorusGeometry(0.07, 0.035, 8, 14, Math.PI * 1.2).rotateX(-Math.PI / 2), 0, 0.04, 0), mat('#c98a3c', 0.6)]],
};

export async function loadAssets(progress, lite) {
  const BASE = import.meta.env.BASE_URL + (lite ? 'assets-lite/' : 'assets/');
  let index = { models: {}, textures: {} };
  try {
    const r = await fetch(BASE + 'index.json', { cache: 'no-cache' }); // always ask for the current list. ?v=2 below gets past copies that browsers were told to keep for a day
    if (r.ok && (r.headers.get('content-type') || '').includes('json')) index = await r.json();
  } catch { /* stand-ins are used */ }
  const jobs = [], out = { models: {}, textures: {}, characters: {}, hdr: null, complete: !!index.characters };
  let done = 0;
  const job = (p) => jobs.push(p.then(() => progress(++done / jobs.length)));

  for (const name of new Set([...Object.keys(STAND_IN), ...Object.keys(index.models)])) {
    if (!index.models[name]) {
      out.models[name] = { lods: [STAND_IN[name]().map(([g, m], i) => ({ geometry: plain(g, new THREE.Matrix4()), material: Object.assign(m, { name: name + i }) }))] };
      continue;
    }
    job(gltf.loadAsync(BASE + index.models[name]).then((g) => {
      g.scene.updateMatrixWorld(true);
      const lods = [];
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        let p = o; while (p && !/^lod\d/.test(p.name)) p = p.parent;
        const l = p ? Number(p.name[3]) : 0;
        (lods[l] ||= []).push({ geometry: plain(o.geometry, o.matrixWorld), material: o.material });
      });
      out.models[name] = { lods: lods.filter(Boolean) };
    }));
  }
  const tl = new THREE.TextureLoader();
  for (const [name, file] of Object.entries(index.textures))
    job(tl.loadAsync(BASE + file).then((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = lite ? 2 : 8;
      if (/_diff$/.test(name)) t.colorSpace = THREE.SRGBColorSpace;
      out.textures[name] = t;
    }));
  for (const [name, file] of Object.entries(index.characters || {})) job(gltf.loadAsync(BASE + file + (name === 'player' || name === 'ouou' ? '?v=2' : '')).then((g) => { out.characters[name] = g; }));
  if (index.characters) job(tl.loadAsync(BASE + 'models/ouou_under.webp').then((t) => { t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = lite ? 2 : 8; out.under = t; }).catch(() => {}));
  if (index.characters?.player) for (const [who, part] of [['jerome', 'head'], ['jerome', 'body'], ['lucas', 'body'], ['mathieu', 'head'], ['mathieu', 'body'], ['stephan', 'body']]) job(tl.loadAsync(`${BASE}models/${who}_${part}.webp?v=2`).then((t) => { t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; ((out.kits ||= {})[who] ||= {})[part] = t; }));
  if (index.characters?.player) for (const who of ['ouou', 'olivier']) job(tl.loadAsync(`${BASE}models/${who}_kit.webp?v=2`).then((t) => { t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = lite ? 2 : 8; ((out.kits ||= {})[who] ||= {}).body = t; }));
  if (index.characters) job(gltf.loadAsync(BASE + 'models/rally.glb').then((g) => { out.rally = g.scene; }));
  if (index.hdr) job(new HDRLoader().loadAsync(BASE + index.hdr).then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; out.hdr = t; }));
  await Promise.all(jobs);
  progress(1);
  return out;
}
