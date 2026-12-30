// Prepares the rally car (CC0, tevy.dev) for the web: full detail for computers, the lighter one for phones.
// Paint, mud, glass and tyre tread are made in src/car.js, so the packed texture goes.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, prune, meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import fs from 'node:fs';

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
for (const [lod, dir] of [[0, 'assets'], [1, 'assets-lite']]) {
  const doc = await io.read(`raw-assets/models/rally-car/lod${lod}.glb`), root = doc.getRoot();
  for (const m of root.listMaterials()) m.setNormalTexture(null);
  for (const t of root.listTextures()) t.dispose();
  for (const e of root.listExtensionsUsed()) if (/basisu|transmission|emissive|clearcoat/.test(e.extensionName)) e.dispose();
  await doc.transform(dequantize(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const out = `public/${dir}/models/rally.glb`; await io.write(out, doc);
  console.log(out, (fs.statSync(out).size / 1e6).toFixed(2), 'MB');
  if (!lod) { const u = [9, -9, 9, -9]; for (const n of root.listNodes()) if (/wheel_FL_mesh/.test(n.getName())) for (const p of n.getMesh().listPrimitives()) { const a = p.getAttribute('TEXCOORD_0'); if (a && p.getMaterial().getName() === 'tire') for (let i = 0; i < a.getCount(); i++) { const e = a.getElement(i, []); u[0] = Math.min(u[0], e[0]); u[1] = Math.max(u[1], e[0]); u[2] = Math.min(u[2], e[1]); u[3] = Math.max(u[3], e[1]); } } console.log('tyre uv', u.join()); }
}
