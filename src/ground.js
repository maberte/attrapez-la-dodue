// Things around the football ground that have to look real from close by: scanned ground textures, foliage made from the
// scanned shrubs, parked cars, wire fences, and roofs with tiles or seams.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const NOISE = 'float hq(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float nq(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hq(i),hq(i+vec2(1.,0.)),f.x),mix(hq(i+vec2(0.,1.)),hq(i+1.),f.x),f.y); } float fq(vec2 p){ return nq(p)*.5+nq(p*2.1+3.)*.3+nq(p*4.3+9.)*.2; }';
/** Ground from one or two scanned textures, laid out in metres. b shows through in patches; size: metres per tile. */
export function soil(T, a, b, { tint = '#ffffff', tintB = '#ffffff', size = 3, mix = 0.5, flat = 0, plough = 0 }) {
  const A = T[a + '_diff'], B = T[b + '_diff'] || A; if (!A) return new THREE.MeshStandardMaterial({ color: tint, roughness: 0.95 });
  const m = new THREE.MeshStandardMaterial({ map: A, normalMap: T[a + '_nor'] || null, roughness: 0.96, envMapIntensity: 0.55 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tB: { value: B }, cA: { value: new THREE.Color(tint) }, cB: { value: new THREE.Color(tintB) }, uM: { value: mix }, uFlat: { value: flat } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvG = (modelMatrix*vec4(position,1.)).xz; vMapUv = vG/${size.toFixed(2)};\n#ifdef USE_NORMALMAP\nvNormalMapUv = vMapUv;\n#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vG; uniform sampler2D tB; uniform vec3 cA, cB; uniform float uM, uFlat; ${NOISE}`)
      .replace('#include <map_fragment>', `{ vec3 a = texture2D(map, vMapUv).rgb*.6 + texture2D(map, vMapUv.yx*.37+.2).rgb*.4, b = texture2D(tB, vMapUv*.8+.4).rgb; float g = fq(vG*.23)*.65 + fq(vG*1.7)*.35, k = smoothstep(uM-.09, uM+.09, g);
        a = mix(a, vec3(dot(a,vec3(.33))), uFlat); vec3 c = mix(b*cB, a*cA, k); ${plough ? 'float fl = length(vViewPosition), ro = sin(vG.x*7.4 + fq(vG*.3)*3.); c *= mix(.72+.42*smoothstep(-.7,.8,ro), .95, smoothstep(30.,110.,fl)) * (.82+.3*fq(vec2(vG.x*.9, vG.y*.035)));' : ''} diffuseColor.rgb *= c*(.78+.44*fq(vG*.09+4.)); }`);
  };
  m.customProgramCacheKey = () => 'soil' + size + plough; return m;
}

/** A picture of the scanned shrubs, side by side, taken once: real leaves for the crowns of all the trees. */
export function foliage(renderer, models, names, S, copies = 1) { // copies: the light scans have few leaves, so several are laid over each other
  if (!renderer) return null; const t = new THREE.WebGLRenderTarget(S * names.length, S, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 });
  const was = [renderer.getRenderTarget(), renderer.toneMapping, renderer.getClearAlpha(), renderer.autoClear], col = renderer.getClearColor(new THREE.Color()), sh = renderer.shadowMap.autoUpdate; renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(new THREE.Color(0.055, 0.085, 0.022), 0); renderer.setRenderTarget(t); renderer.clear(); renderer.autoClear = false;
  names.forEach((n, i) => {
    const deep = [], sc = new THREE.Scene(), box = new THREE.Box3(); for (const p of models[n].lods[0]) { const M = new THREE.MeshBasicMaterial({ map: p.material.map, color: p.material.color, alphaTest: 0.4, side: THREE.DoubleSide, fog: false }), q = new THREE.Mesh(p.geometry, M); deep.push(M); sc.add(q); box.expandByObject(q); for (let k = 1; k < copies; k++) { const o = q.clone(); o.rotation.y = k * 2.4; o.scale.setScalar(1 - (k % 3) * 0.12); o.position.y = (k % 3) * 0.05; sc.add(o); } }
    const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), r = Math.max(s.x, s.y, s.z) * 0.5, cam = new THREE.OrthographicCamera(-r, r, r, -r, 0.1, r * 8); cam.position.set(c.x, c.y + r * 1.2, c.z + r * 3); cam.lookAt(c); // leaves further in are darker, and only the front half of the bush is taken, so there are gaps between them
    for (const M of deep) M.onBeforeCompile = (h) => { h.uniforms.uD = { value: new THREE.Vector2(cam.position.distanceTo(c) - r * 0.75, r * 0.95) }; h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nvarying float vD; varying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvD = -mvPosition.z; vW = position;'); h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vD; varying vec3 vW; uniform vec2 uD;').replace('#include <map_fragment>', '#include <map_fragment>\n{ float k = clamp((vD-uD.x)/uD.y, 0., 1.); if (k > .97) discard; vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); diffuseColor.rgb *= mix(1.45, .22, k)*(.6+.6*abs(n.y)); }'); };
    t.viewport.set(i * S, 0, S, S); renderer.setRenderTarget(t); renderer.render(sc, cam);
  });
  renderer.setRenderTarget(was[0]); renderer.toneMapping = was[1]; renderer.setClearColor(col, was[2]); renderer.autoClear = was[3]; renderer.shadowMap.autoUpdate = sh; return t.texture;
}

/** Dense trees and bushes: crowns of cards with the scanned foliage on them, lit as if the crown were solid. list: {kind, x, z, h, tone} */
export function leafy(list, G, R, phone, map) {
  const leaf = new THREE.MeshStandardMaterial({ map, alphaTest: phone ? 0.35 : 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 0.78, envMapIntensity: 0.6 }), bark = new THREE.MeshStandardMaterial({ color: '#5a4a3c', roughness: 0.95 });
  const inner = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.4 }); // the middle of a crown: dappled dark leaves, never a smooth ball
  inner.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <project_vertex>', '#include <project_vertex>\nvQ = (modelMatrix*instanceMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vQ; ${NOISE}`).replace('#include <color_fragment>', 'float lq = fq(vec2(vQ.x+vQ.z*.7, vQ.y*1.3-vQ.z*.5)*9.), lw = fq(vec2(vQ.x-vQ.z, vQ.y)*2.1); diffuseColor.rgb = mix(vec3(.004,.008,.002), vec3(.075,.12,.03), smoothstep(.38,.72,lq))*(.45+.9*lw);');
  };
  leaf.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90 = .12;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb*vec3(.13,.16,.06);'); }; // no white gleam on the rim, and some light through the leaves
  // Crowns are 1 m high from the ground to the top: [x, y, z, radius, height]
  const KIND = {
    round: [[0, 0.64, 0, 0.3, 0.27], [0.2, 0.55, 0.08, 0.2, 0.18], [-0.19, 0.58, 0.1, 0.21, 0.19], [0.02, 0.5, -0.21, 0.2, 0.17], [0.08, 0.82, -0.04, 0.18, 0.15], [-0.12, 0.76, -0.08, 0.17, 0.14]],
    low: [[0, 0.62, 0, 0.42, 0.3], [0.28, 0.52, 0.1, 0.26, 0.2], [-0.28, 0.55, 0.05, 0.27, 0.22], [0.05, 0.5, -0.28, 0.26, 0.2]],
    cedar: [[0, 0.17, 0, 0.29, 0.13], [0.06, 0.33, 0.02, 0.25, 0.13], [-0.03, 0.49, 0, 0.21, 0.13], [0.02, 0.65, 0, 0.16, 0.13], [0, 0.79, 0, 0.1, 0.12], [0, 0.91, 0, 0.05, 0.1]],
    far: [[0, 0.5, 0, 0.36, 0.42], [0.2, 0.42, 0.1, 0.27, 0.3], [-0.2, 0.45, -0.08, 0.27, 0.32]],
    dense: [[0, 0.5, 0, 0.36, 0.44], [0.24, 0.4, 0.12, 0.28, 0.34], [-0.24, 0.42, 0.06, 0.28, 0.36], [0.04, 0.36, -0.25, 0.28, 0.32], [0.06, 0.74, -0.05, 0.24, 0.22]],
    bush: [[0, 0.45, 0, 0.55, 0.5], [0.4, 0.4, 0.1, 0.4, 0.42], [-0.38, 0.38, -0.1, 0.42, 0.42]],
  };
  const TONE = { round: ['#ffffff', '#e9f0cf', '#fff0b4', '#ffe08a', '#d9e8c8'], low: ['#f4f7dc', '#e2ecc4', '#fff2bd', '#cfe0b8'], cedar: ['#8fb0a0', '#a3bfae', '#86a58e'], bush: ['#f0f5d6', '#dbe8c0', '#fff3b8', '#c8dcae'], gold: ['#ffd35a', '#ffc94a'], plum: ['#8a4a58', '#7c4250'], far: ['#eef4d8', '#dfeac6', '#fff0b8', '#cfe0bc'], dense: ['#eef5dc', '#dbe8c4', '#fff2c0'] };
  for (const [kind, balls] of Object.entries(KIND)) for (let v = 0; v < (phone ? 1 : 3); v++) {
    const mine = list.filter((t, i) => t.kind === kind && (phone || i % 3 === v)); if (!mine.length) continue; const P = [], N = [], U = [], C = [], ix = [], total = balls.reduce((s, b) => s + b[3] * b[4], 0), n = kind === 'far' ? (phone ? 30 : 80) : kind === 'bush' ? (phone ? 34 : 110) : (phone ? 90 : 300), size = { bush: 0.62, low: 0.34, round: 0.27, cedar: 0.23, dense: 0.32, far: 0.42 }[kind] * (phone ? 1.45 : 1);
    for (const [bx, by, bz, r, h] of balls) for (let i = 0, m = Math.round(n * r * h / total); i < m; i++) {
      const y = 1 - 2 * (i + 0.5) / m, a = i * 2.39996 + v * 2 + R(), q = Math.sqrt(1 - y * y), d = [Math.cos(a) * q, y, Math.sin(a) * q], k = 0.74 + R() * 0.3, p = [bx + d[0] * r * k, Math.max(0.05, by + d[1] * h * k), bz + d[2] * r * k], t = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).addScaledVector(new THREE.Vector3(...d), 0.9).normalize(), u = new THREE.Vector3(0, 1, 0).cross(t).normalize(), w = t.clone().cross(u), turn = R() * 6.3, cu = u.clone().multiplyScalar(Math.cos(turn)).addScaledVector(w, Math.sin(turn)), cw = w.clone().multiplyScalar(Math.cos(turn)).addScaledVector(u, -Math.sin(turn)), s = size * (0.75 + R() * 0.5), o = P.length / 3, cell = R() < 0.5 ? 0 : 0.5;
      const shade = (0.4 + 0.6 * Math.min(1, Math.max(0, (p[1] - (kind === 'bush' || kind === 'cedar' ? 0 : 0.3)) * 1.7))) * (0.9 + R() * 0.2) * (k < 0.84 ? 0.62 : 1), nn = new THREE.Vector3(p[0], (p[1] - 0.5) * 0.9 + 0.25, p[2]).normalize().lerp(new THREE.Vector3(...d), 0.55).addScaledVector(t, 0.35).normalize();
      for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(p[0] + (cu.x * e + cw.x * f) * s / 2, p[1] + (cu.y * e + cw.y * f) * s / 2, p[2] + (cu.z * e + cw.z * f) * s / 2); N.push(nn.x, nn.y, nn.z); U.push(cell + (e + 1) / 4, (f + 1) / 2); C.push(shade, shade, shade); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setIndex(ix);
    const core0 = phone ? 0.62 : 0.72, core = mergeGeometries(balls.map(([x, y, z, r, h]) => new THREE.IcosahedronGeometry(1, kind === 'far' || phone ? 1 : 2).scale(r * core0, h * core0, r * core0).translate(x, y, z))), crown = new THREE.InstancedMesh(geo, leaf, mine.length), heart = new THREE.InstancedMesh(core, inner, mine.length), trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.016, 0.03, 0.55, 9).translate(0, 0.27, 0), bark, mine.length), o = new THREE.Object3D();
    mine.forEach((t, i) => { const w = t.h * (0.9 + R() * 0.25), tones = TONE[t.tone] || TONE[kind]; o.position.set(t.x, -0.1, t.z); o.rotation.y = R() * 6.3; o.scale.set(w, t.h, w); o.updateMatrix(); for (const m of [crown, heart, trunk]) m.setMatrixAt(i, o.matrix); crown.setColorAt(i, new THREE.Color(tones[Math.floor(R() * tones.length)]).multiplyScalar(1.7 + R() * 0.45)); });
    for (const m of [crown, heart, trunk]) { m.castShadow = m !== heart && kind !== 'far'; m.receiveShadow = m === trunk; m.frustumCulled = false; if (m !== trunk || kind !== 'bush') G.add(m); }
  }
}

/** Shapes of parked cars, seen from the side. nose to tail, in metres: [z, height of the body, height of the roof or 0, share of the width] */
const SHAPES = {
  hatch: { L: 4.05, W: 1.78, body: [[2.02, 0.5, 0.8], [1.95, 0.66, 0.88], [1.7, 0.78, 0.95], [1.2, 0.88, 0.99], [0.75, 0.94, 1], [-0.6, 0.98, 1], [-1.4, 1, 0.98], [-1.85, 0.98, 0.94], [-2.02, 0.6, 0.88]], top: [[0.95, 0.91], [0.12, 1.4], [-0.35, 1.47], [-1.1, 1.45], [-1.55, 1.36], [-1.9, 0.98]] },
  suv: { L: 4.4, W: 1.86, body: [[2.2, 0.55, 0.82], [2.13, 0.82, 0.9], [1.9, 0.95, 0.96], [1.3, 1.04, 1], [0.8, 1.08, 1], [-0.7, 1.12, 1], [-1.6, 1.14, 0.98], [-2.08, 1.1, 0.95], [-2.2, 0.65, 0.9]], top: [[0.98, 1.06], [0.25, 1.58], [-0.3, 1.66], [-1.3, 1.63], [-1.8, 1.54], [-2.12, 1.12]] },
  estate: { L: 4.6, W: 1.82, body: [[2.3, 0.48, 0.8], [2.22, 0.64, 0.88], [1.95, 0.75, 0.95], [1.4, 0.85, 1], [0.8, 0.92, 1], [-0.8, 0.96, 1], [-1.8, 0.97, 0.97], [-2.2, 0.95, 0.93], [-2.3, 0.6, 0.88]], top: [[1, 0.89], [0.15, 1.38], [-0.35, 1.44], [-1.5, 1.42], [-1.95, 1.33], [-2.24, 0.96]] },
  van: { L: 4.9, W: 1.92, body: [[2.45, 0.6, 0.84], [2.38, 0.9, 0.92], [2.15, 1.06, 0.97], [1.7, 1.18, 1], [1.3, 1.22, 1], [-0.7, 1.24, 1], [-1.9, 1.24, 1], [-2.38, 1.24, 0.98], [-2.45, 0.6, 0.95]], top: [[1.62, 1.17], [0.95, 1.8], [0.4, 1.94], [-1.4, 1.95], [-2.2, 1.92], [-2.42, 1.24]], blind: true },
};
function shell({ L, W, body, top, blind }) {
  const paint = [], glass = [], trim = [], loft = (rows, to) => { // rows of [x, y, z]; to(i, k) says which list a cell belongs to
    for (const s of [1, -1]) { const lists = new Map(); for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k + 1 < rows[0].length; k++) { const l = to(i, k), [a, b, c, d] = [rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]].map(([x, y, z]) => [x * s, y, z]); if (!lists.has(l)) lists.set(l, []); lists.get(l).push(...(s > 0 ? [a, d, b, b, d, c] : [a, b, d, b, c, d])); }
      for (const [l, v] of lists) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3)); l.push(g); } }
  };
  const spread = (list, n) => { const out = []; for (let i = 0; i + 1 < list.length; i++) for (let k = 0; k < n; k++) out.push(list[i].map((a, q) => a + (list[i + 1][q] - a) * k / n)); out.push(list.at(-1)); return out; };
  const w = W / 2, B = spread(body, 3); loft(B.map(([z, y, q]) => { const h = Math.max(y, 0.4); return [[w * q * 0.9, 0.2, z], [w * q * 0.985, 0.32, z], [w * q, 0.46, z], [w * q * 0.995, 0.46 + (h - 0.46) * 0.55, z], [w * q * 0.965, h - 0.05, z], [w * q * 0.9, h, z], [w * q * 0.5, h + 0.035, z], [0, h + 0.045, z]]; }), (i, k) => (k < 1 ? trim : paint));
  for (const [z, s] of [[body[0][0], 1], [body.at(-1)[0], -1]]) { const q = s > 0 ? body[0] : body.at(-1), o = new THREE.Shape(); o.moveTo(-w * q[2] * 0.98, 0.22); o.lineTo(w * q[2] * 0.98, 0.22); o.lineTo(w * q[2] * 0.9, Math.max(0.5, q[1]) + 0.02); o.lineTo(-w * q[2] * 0.9, Math.max(0.5, q[1]) + 0.02); const g = new THREE.ShapeGeometry(o); if (s < 0) g.rotateY(Math.PI); g.translate(0, 0, z); paint.push(g.toNonIndexed()); }
  // The cabin: glass between painted pillars, with a painted roof
  const T = spread(top, 4), n = T.length, belt = (z) => { let i = 1; while (i < body.length - 1 && z < body[i][0]) i++; const [a, b] = [body[i - 1], body[i]], k = (z - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, k)); }, zs = [0.02, 0.3, 0.55, 0.83].map((f) => Math.round(f * (n - 1)));
  loft(T.map(([z, y]) => { const b = belt(z) - 0.02, h = Math.max(y, b + 0.01), k = (h - b) / 0.5; return [[w * 0.93, b, z], [w * (0.93 - 0.07 * k), b + (h - b) * 0.55, z], [w * (0.93 - 0.15 * k), h - 0.04 * k, z], [w * (0.93 - 0.24 * k), h, z], [w * 0.4, h + 0.02 * k, z], [0, h + 0.025 * k, z]]; }), (i, k) => { const ends = i < 4 || i >= n - 5; if (k >= 2) return ends ? (k === 2 ? paint : glass) : paint; if (blind && i > n * 0.42) return paint; return zs.includes(i) ? paint : glass; });
  // Lamps, plates, grille, mirrors, wheels
  const at = (g, x, y, z) => g.toNonIndexed().translate(x, y, z), dark = [], red = [], white = [], rim = [], f = body[1][0] + 0.03, r = body.at(-1)[0] - 0.005, hf = body[1][1], hr = body.at(-2)[1];
  for (const s of [-1, 1]) { white.push(at(new THREE.SphereGeometry(0.17, 12, 8).scale(1.15, 0.5, 0.42), s * w * 0.7, hf - 0.06, f - 0.03)); red.push(at(new THREE.BoxGeometry(0.2, blind ? 0.5 : 0.24, 0.12), s * w * 0.78, hr - (blind ? 0.3 : 0.18), r + 0.05)); paint.push(at(new THREE.SphereGeometry(0.1, 10, 8).scale(1.1, 0.75, 0.6), s * (w + 0.1), belt(0.6) + 0.08, top[0][0] - 0.38)); }
  dark.push(at(new THREE.BoxGeometry(w * 1.1, 0.16, 0.06), 0, 0.42, body[0][0]), at(new THREE.BoxGeometry(w * 1.5, 0.14, 0.05), 0, 0.33, r)); white.push(at(new THREE.BoxGeometry(0.5, 0.11, 0.02), 0, 0.5, body[0][0] + 0.03), at(new THREE.BoxGeometry(0.5, 0.11, 0.02), 0, 0.66, r - 0.02));
  for (const s of [-1, 1]) for (const z of [L * 0.31, -L * 0.3]) { dark.push(at(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 22).rotateZ(Math.PI / 2), s * (w - 0.055), 0.36, z), at(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 22).rotateZ(Math.PI / 2), s * (w - 0.08), 0.32, z)); for (let k = 0; k < 5; k++) rim.push(at(new THREE.BoxGeometry(0.02, 0.2, 0.075).translate(0, 0.11, 0).rotateX(k * Math.PI * 0.4), s * (w + 0.022), 0.32, z)); rim.push(at(new THREE.TorusGeometry(0.205, 0.018, 6, 20).rotateY(Math.PI / 2), s * (w + 0.018), 0.32, z)); }
  const join = (l) => { const g = mergeGeometries(l.map((q) => { for (const k of Object.keys(q.attributes)) if (k !== 'position') q.deleteAttribute(k); return q.index ? q.toNonIndexed() : q; })); return smoothed(g); }, tint = (g, c) => { const q = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([q.r, q.g, q.b], i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  return { paint: join(paint), glass: join(glass), rest: mergeGeometries([tint(join([...trim, ...dark]), '#121314'), tint(join(red), '#8e0f12'), tint(join(white), '#8f979c'), tint(join(rim), '#a9adb0')]) };
}
/** Shared normals where the surface bends gently, hard edges elsewhere. */
function smoothed(g, limit = 0.6) {
  g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal, by = new Map(), out = new Float32Array(P.count * 3), key = (i) => `${Math.round(P.getX(i) * 500)},${Math.round(P.getY(i) * 500)},${Math.round(P.getZ(i) * 500)}`; for (let i = 0; i < P.count; i++) { const k = key(i); by.has(k) ? by.get(k).push(i) : by.set(k, [i]); }
  for (const l of by.values()) for (const i of l) { let x = 0, y = 0, z = 0; for (const j of l) if (N.getX(i) * N.getX(j) + N.getY(i) * N.getY(j) + N.getZ(i) * N.getZ(j) > limit) { x += N.getX(j); y += N.getY(j); z += N.getZ(j); } const L = Math.hypot(x, y, z) || 1; out.set([x / L, y / L, z / L], i * 3); } g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return g;
}
/** A car park full of cars. list: {x, z, rot, kind} */
export function parked(list, G, R) {
  const COAT = ['#e9ebec', '#e9ebec', '#dfe1e2', '#0e0f11', '#15171a', '#1b1d21', '#3c4146', '#5a6066', '#8b9196', '#a5abb0', '#16284e', '#1f4a8a', '#8f1518', '#c8431c'], glass = new THREE.MeshStandardMaterial({ color: '#0b1114', roughness: 0.06, metalness: 0.35, envMapIntensity: 1.5, side: THREE.DoubleSide }), rest = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, envMapIntensity: 0.8, side: THREE.DoubleSide }), coat = new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.25, envMapIntensity: 1.25, side: THREE.DoubleSide }), o = new THREE.Object3D();
  for (const [kind, shape] of Object.entries(SHAPES)) {
    const mine = list.filter((c) => c.kind === kind); if (!mine.length) continue; const s = shell(shape);
    for (const [g, m] of [[s.paint, coat], [s.glass, glass], [s.rest, rest]]) { const q = new THREE.InstancedMesh(g, m, mine.length); mine.forEach((c, i) => { o.position.set(c.x, -0.07, c.z); o.rotation.y = c.rot; o.updateMatrix(); q.setMatrixAt(i, o.matrix); if (m === coat) q.setColorAt(i, new THREE.Color(kind === 'van' ? '#e9ebec' : COAT[Math.floor(R() * COAT.length)])); }); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; q.name = 'cars'; G.add(q); }
  }
}

/** Green wire fence between two points, h metres high, with posts. */
export function fence(G, ax, az, bx, bz, h, phone) {
  const L = Math.hypot(bx - ax, bz - az), c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d'); g.clearRect(0, 0, 128, 128); g.fillStyle = '#1c3a2a'; for (let i = 0; i < 4; i++) g.fillRect(i * 32 + 14, 0, 4, 128); g.fillRect(0, 61, 128, 4); // 5 cm by 20 cm
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(L / 0.2, h / 0.2); t.anisotropy = phone ? 4 : 16; const o = new THREE.Mesh(new THREE.PlaneGeometry(L, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.6 })); o.position.set((ax + bx) / 2, h / 2, (az + bz) / 2); o.rotation.y = -Math.atan2(bz - az, bx - ax); G.add(o);
  const n = Math.round(L / 2.5), posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, h + 0.06, 0.04).translate(0, h / 2, 0), new THREE.MeshStandardMaterial({ color: '#1c3a2a', roughness: 0.5 }), n + 1), M = new THREE.Matrix4(); for (let i = 0; i <= n; i++) posts.setMatrixAt(i, M.makeTranslation(ax + (bx - ax) * i / n, 0, az + (bz - az) * i / n)); posts.castShadow = true; posts.frustumCulled = false; G.add(posts);
}

/** Roof surfaces: 'tile' for clay tiles, 'seam' for ribbed metal. The ribs run down the slope. */
export function roofing(m, kind) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = (modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; ${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 q = normalize(cross(dFdx(vP), dFdy(vP))); bool side = abs(q.x) > abs(q.z); float a = side ? vP.z : vP.x, b = side ? vP.x : vP.z, far = 1.-smoothstep(25., 110., length(vViewPosition)), w = fq(vP.xz*.5);
      ${kind === 'tile' ? 'float r = abs(sin(a*15.7)), l = fract(b*2.9); diffuseColor.rgb *= mix(.82, (.5+.55*r)*(.7+.3*smoothstep(0.,.25,l)), far)*(.7+.6*hq(floor(vec2(a*5., b*2.9)))*far+.3*(1.-far))*(.75+.5*w);' : 'float r = fract(a*2.2); diffuseColor.rgb *= (1.-.45*far*smoothstep(.1,.0,abs(r-.5)))*(.82+.36*w);'} }`);
  }; m.customProgramCacheKey = () => kind; return m;
}
