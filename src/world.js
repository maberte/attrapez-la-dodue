// Turns the layout into things you can see: ground, grass, walls, trees and props.
import * as THREE from 'three';
import { HALF, heightAt, pathDistance, COTTAGE, noise } from './layout.js';

export const wind = { value: 0 };
const SIZE = 184; // metres covered by the ground
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** R = height, G = bare earth, B = grass length. read(x, z) gives those three. */
export function fieldTexture(size, read) {
  const n = 512, d = new Uint16Array(n * n * 4), half = THREE.DataUtils.toHalfFloat; // half floats can be smoothed on every phone
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const [h, earth, blades] = read(((i + 0.5) / n - 0.5) * size, ((j + 0.5) / n - 0.5) * size), k = (j * n + i) * 4;
      d[k] = half(h); d[k + 1] = half(earth); d[k + 2] = half(blades); d[k + 3] = half(1);
    }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
const parkField = (layout) => fieldTexture(SIZE, (x, z) => {
      const edge = noise(x * 0.9, z * 0.9) * 0.9;
      const path = 1 - clamp((pathDistance(x, z) - 0.7 - edge) / 0.9);
      const inside = Math.abs(x - COTTAGE.x) < COTTAGE.w / 2 && Math.abs(z - COTTAGE.z) < COTTAGE.d / 2 ? 0.85 : 0;
      const earth = Math.max(path, inside);
      let g = (1 - earth) * (0.45 + 0.75 * noise(x * 0.13 + 40, z * 0.13));
      for (const c of layout.circles) { const q = Math.hypot(c.x - x, c.z - z); if (q < c.r + 0.1) g = 0; }
      return [heightAt(x, z), earth, g];
});

export function ground(assets, field, size = SIZE, height = heightAt, parts = 300, tint = 'vec3(1.)') {
  const geo = new THREE.PlaneGeometry(size, size, parts, parts).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const T = assets.textures, m = new THREE.MeshStandardMaterial({ roughness: 1, color: '#ffffff' });
  const tex = !!(T.grass_diff && T.dirt_diff && T.leaves_diff);
  if (tex) { m.map = T.grass_diff; m.normalMap = T.grass_nor; m.normalScale.set(1, 1); }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uField: { value: field }, tDirt: { value: T.dirt_diff }, tDirtN: { value: T.dirt_nor }, tLeaf: { value: T.leaves_diff }, tLeafN: { value: T.leaves_nor } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform sampler2D uField, tDirt, tDirtN, tLeaf, tLeafN;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float nn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
      float gDirt, gLeaf;
      // Two scales mixed by noise, so the texture does not visibly repeat
      vec3 two(sampler2D t, vec2 p){ return mix(texture2D(t,p*.42).rgb, texture2D(t,mat2(.8,-.6,.6,.8)*p*.27).rgb, smoothstep(.35,.65,nn(p*.3))); }`)
      .replace('#include <map_fragment>', `
      vec2 fuv = vW.xz/${size.toFixed(1)}+.5;
      gDirt = smoothstep(.25,.75, texture2D(uField,fuv).g + (nn(vW.xz*3.)-.5)*.35);
      gLeaf = smoothstep(.62,.8, nn(vW.xz*.09+9.)) * .7;
      ${tex ? `vec3 cG = two(map, vW.xz)*vec3(.42,.57,.25), cD = two(tDirt, vW.xz), cL = two(tLeaf, vW.xz);
      diffuseColor.rgb = mix(mix(cG,cL,gLeaf),cD,gDirt);`
      : `diffuseColor.rgb = mix(mix(vec3(.12,.17,.045),vec3(.16,.13,.06),gLeaf),vec3(.27,.2,.13),gDirt)*(.7+.6*nn(vW.xz*7.));`}
      diffuseColor.rgb *= (.82+.36*nn(vW.xz*.05)) * ${tint};`);
    if (tex) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `
      vec2 nuv = vW.xz*.42;
      vec3 mapN = mix(mix(texture2D(normalMap,nuv).xyz,texture2D(tLeafN,nuv).xyz,gLeaf),texture2D(tDirtN,nuv).xyz,gDirt)*2.-1.;
      normal = normalize(normal + (viewMatrix*vec4(mapN.x,0.,-mapN.y,0.)).xyz*.9);`);
  };
  m.customProgramCacheKey = () => 'ground' + size; // the size is written into the shader
  const mesh = new THREE.Mesh(geo, m);
  mesh.receiveShadow = true;
  return mesh;
}

/** Blades live in a square that wraps around the camera, so the lawn is endless at a fixed cost. */
export function grass(field, count, S, wide, size = SIZE, half = HALF) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -0.75, 0.45, 0, 0.75, 0.45, 0, 0, 1, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(5).fill([0, 1, 0]).flat(), 3));
  g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const a = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { a[i * 4] = Math.random() * S; a[i * 4 + 1] = Math.random() * S; a[i * 4 + 2] = Math.random(); a[i * 4 + 3] = Math.random(); }
  g.setAttribute('aB', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = count;
  const eye = { value: new THREE.Vector3() }, feet = { value: [new THREE.Vector3(), new THREE.Vector3()] };
  const m = new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide, envMapIntensity: 0.7 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uField: { value: field }, uEye: eye, uFeet: feet, uTime: wind });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aB; uniform sampler2D uField; uniform vec3 uEye; uniform vec3 uFeet[2]; uniform float uTime; varying vec2 vG;`)
      .replace('#include <begin_vertex>', `
      vec2 c = aB.xy + floor((uEye.xz - aB.xy)/${S.toFixed(1)} + .5)*${S.toFixed(1)};
      vec4 f = texture2D(uField, c/${size.toFixed(1)}+.5);
      float far = 1. - smoothstep(${(S * 0.3).toFixed(1)}, ${(S * 0.5).toFixed(1)}, distance(c, uEye.xz));
      float h = f.b * (.2 + .3*aB.w*aB.w) * far;
      if (max(abs(c.x),abs(c.y)) > ${(half - 0.4).toFixed(1)} || f.b < .08) h = 0.;
      float ang = aB.z*6.2832, t = position.y;
      vec2 side = vec2(cos(ang), sin(ang)), lean = vec2(-side.y, side.x);
      float gust = sin(uTime*1.3 + c.x*.25 + c.y*.18)*.5+.5;
      vec2 bend = lean*(.35+.5*aB.w) + vec2(.55,.25)*(gust*.55 + .12*sin(uTime*5.+aB.z*40.));
      for (int i=0;i<2;i++){ vec2 q = c-uFeet[i].xz; float k = 1.-smoothstep(.15,.6,length(q)); bend += normalize(q+1e-4)*k*2.2; h *= 1.-k*.55; }
      vec3 transformed = vec3(c.x + side.x*position.x*${(0.0075 * wide).toFixed(4)}*(.9+aB.w) + bend.x*h*t*t, f.r + h*t - .01, c.y + side.y*position.x*${(0.0075 * wide).toFixed(4)}*(.9+aB.w) + bend.y*h*t*t);
      if (h < .01) transformed = vec3(0.,-50.,0.);
      vG = vec2(t, fract(aB.w*7.+aB.z*3.));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;')
      .replace('#include <map_fragment>', `
      vec3 lo = vec3(.035,.055,.012), hi = mix(vec3(.17,.24,.05), vec3(.34,.31,.12), smoothstep(.55,1.,vG.y));
      diffuseColor.rgb = mix(lo, hi, vG.x);`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);');
  };
  m.customProgramCacheKey = () => `grass${size} ${S} ${wide}`;
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.receiveShadow = true;
  return { mesh, eye: eye.value, feet: feet.value };
}

/** All copies of one model, drawn with BatchedMesh; far copies switch to a lighter version. */
export class Props {
  constructor(name, model, list, scene, height = heightAt) {
    this.list = list; this.parts = [];
    this.leafy = /tree|shrub/.test(name);
    const ground = /fern|weed|dandelion|periwinkle/.test(name);
    this.range = /tree/.test(name) ? [16, 38] : [14, 26];
    const mats = new Map();
    model.lods.forEach((l, i) => l.forEach((p) => { if (!mats.has(p.material.name)) mats.set(p.material.name, { material: p.material, geos: [] }); mats.get(p.material.name).geos[i] = p.geometry; }));
    const o = new THREE.Object3D();
    for (const { material, geos } of mats.values()) {
      const real = geos.filter(Boolean);
      const b = new THREE.BatchedMesh(list.length, real.reduce((a, g) => a + g.attributes.position.count, 0), real.reduce((a, g) => a + g.index.count, 0), material);
      if (material.alphaTest) material.side = THREE.DoubleSide;
      if (this.leafy || ground) sway(material);
      const ids = model.lods.map((_, i) => (geos[i] ? b.addGeometry(geos[i]) : -1));
      const inst = list.map((it) => {
        const id = b.addInstance(ids.find((q) => q >= 0));
        o.position.set(it.x, height(it.x, it.z) - (name === 'boulder' ? 0.32 * it.scale : /tree|rock/.test(name) ? 0.08 : 0.01), it.z);
        o.rotation.set(0, it.rot, 0); o.scale.setScalar(it.scale); o.updateMatrix();
        b.setMatrixAt(id, o.matrix); return id;
      });
      b.castShadow = !/rocks/.test(name) && !ground; b.receiveShadow = true; b.sortObjects = false;
      scene.add(b); this.parts.push({ b, ids, inst });
    }
    this.lod = list.map(() => -1); this.n = model.lods.length;
  }
  update(x, z, bias) {
    if (this.n < 2) return;
    this.list.forEach((it, i) => {
      const d = Math.hypot(it.x - x, it.z - z) * bias;
      const l = Math.min(this.n - 1, d < this.range[0] ? 0 : d < this.range[1] ? 1 : 2);
      if (l === this.lod[i]) return;
      this.lod[i] = l;
      for (const p of this.parts) { const g = p.ids[l]; p.b.setVisibleAt(p.inst[i], g >= 0); if (g >= 0) p.b.setGeometryIdAt(p.inst[i], g); }
    });
  }
}

function sway(m) {
  if (m.userData.sway) return; m.userData.sway = true;
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = wind;
    // Leaves let light through: soften their shading and brighten them a little
    if (m.alphaTest) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix*vec4(0.,.9,0.,0.)).xyz);').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = pow(diffuseColor.rgb, vec3(.9))*vec3(1.55,1.6,1.2);');
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float ph = batchingMatrix[3].x*.7 + batchingMatrix[3].z*.4; float k = min(position.y*.012, .06);
        transformed.x += k*(sin(uTime*1.1+ph)+.35*sin(uTime*3.7+position.y*2.+position.x*3.));
        transformed.z += k*.6*sin(uTime*1.4+ph+position.x*2.); }`);
  };
}

/** Rubble-topped walls for the cottage, the low garden walls and the edge of the park. */
function walls(layout, assets) {
  const T = assets.textures, group = new THREE.Group();
  const mk = (n, color) => (T[n + '_diff'] ? new THREE.MeshStandardMaterial({ map: T[n + '_diff'], normalMap: T[n + '_nor'], roughnessMap: T[n + '_arm'], roughness: 1 }) : mat(color));
  const mat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  const stone = mk('wall', '#8f8778');
  const add = (x, z, len, thick, h, rot, material, rough) => {
    const n = Math.max(2, Math.round(len / 0.22)), g = new THREE.BoxGeometry(len, h, thick, n, Math.max(1, Math.round(h / 0.45)), 1);
    const p = g.attributes.position, uv = g.attributes.uv, nm = g.attributes.normal;
    const cs = Math.cos(rot), sn = Math.sin(rot);
    for (let i = 0; i < p.count; i++) {
      let lx = p.getX(i), y = p.getY(i) + h / 2, lz = p.getZ(i);
      const wx = x + lx * cs + lz * sn, wz = z - lx * sn + lz * cs, top = y / h;
      uv.setXY(i, (Math.abs(nm.getX(i)) > 0.5 ? lz : lx) * 0.42 + x * 0.1, (Math.abs(nm.getY(i)) > 0.5 ? lz : y) * 0.42);
      if (y > 0) y -= rough * top * (0.6 * noise(wx * 1.3 + 5, wz * 1.3) + 0.4 * noise(wx * 4.1, wz * 4.1));
      const bulge = (noise(wx * 1.7 + y * 2.1, wz * 1.7 - y) - 0.5) * 0.09;
      lz += Math.sign(lz) * bulge;
      p.setXYZ(i, lx, y + heightAt(wx, wz) - (y <= 0 ? 0.4 : 0), lz);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material); m.position.set(x, 0, z); m.rotation.y = rot; m.castShadow = m.receiveShadow = true; group.add(m);
  };
  for (const b of layout.boxes) if (b.kind !== 'prop') add(b.x, b.z, b.hw * 2, b.hd * 2, b.h, b.rot, stone, b.kind === 'wall' ? 0.9 : 0.28);
  for (let s = 0; s < 4; s++)
    for (let i = 0; i < 6; i++) {
      const t = -HALF + (i + 0.5) * (HALF / 3), w = HALF / 3 + 0.2;
      const [x, z, r] = [[t, HALF, 0], [t, -HALF, 0], [HALF, t, Math.PI / 2], [-HALF, t, Math.PI / 2]][s];
      add(x, z, w, 0.6, 1.7, r, stone, 0.25);
    }
  return group;
}

export function buildWorld(scene, layout, assets, quality) {
  const field = parkField(layout);
  scene.add(ground(assets, field), walls(layout, assets));
  const lawn = grass(field, { high: 600000, low: 180000, phone: 42000 }[quality], quality === 'phone' ? 34 : 60, quality === 'phone' ? 1.5 : 1);
  scene.add(lawn.mesh);
  const by = {};
  const small = /fern|weed|dandelion|periwinkle/;
  layout.items.forEach((it, i) => { if (assets.models[it.type] && !(quality === 'phone' && i % 3 && (small.test(it.type) || (i % 3 === 1 && Math.max(Math.abs(it.x), Math.abs(it.z)) > HALF)))) (by[it.type] ||= []).push(it); });
  const props = Object.entries(by).map(([n, l]) => new Props(n, assets.models[n], l, scene));
  return {
    lawn,
    update(eye, a, b) {
      lawn.eye.copy(eye); lawn.feet[0].set(a.x, 0, a.z); lawn.feet[1].set(b.x, 0, b.z);
      for (const p of props) p.update(eye.x, eye.z, { high: 1, low: 1.5, phone: 1.6 }[quality]);
    },
  };
}
