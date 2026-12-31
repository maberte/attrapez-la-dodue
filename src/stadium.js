// The football ground of mission 3, modelled after Mathieu's stadium: two artificial pitches side by side, a paved path
// with dugouts between them, a low building and a green-roofed sports hall on the right, tennis courts and a white dome
// behind the far goal, a car park and red-tiled houses behind Olivier's goal. The match pitch is x -33..33, z 0..100;
// seen from Olivier's goal, right is -x.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './layout.js';
import { GOAL } from './match.js';
import { GATE } from './walk.js';
import { beyond } from './beyond.js';
import { fence, foliage, leafy, parked, roofing, soil } from './ground.js';

export const PITCH = { half: 33, long: 100 };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const texture = (c, color = true) => { const t = new THREE.CanvasTexture(c); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };

/** Short plastic fibres and black rubber grains, brightness only; mid grey leaves the colour as it is. */
function fibres(R) {
  const S = 1024, [c, g] = canvas(S, S); g.fillStyle = '#6e6e6e'; g.fillRect(0, 0, S, S); g.lineCap = 'round';
  for (let i = 0; i < 52000; i++) { const x = R() * S, y = R() * S, a = R() * 6.3, l = 5 + R() * 13, v = 50 + R() * R() * 200 | 0; g.strokeStyle = `rgba(${v},${v},${v},0.55)`; g.lineWidth = 1 + R() * 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  g.fillStyle = 'rgba(16,16,16,0.6)'; for (let i = 0; i < 9000; i++) g.fillRect(R() * S, R() * S, 1.5, 1.5);
  const t = texture(c, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
/** One pitch with its paint. w, d: size of the turf in metres; hw, L: the lines; rugby adds the yellow ones. */
function turf(w, d, hw, L, edge, px, detail, R, rugby) {
  const [c, g] = canvas(Math.min(4096, w * px), Math.min(4096, d * px)); g.scale(c.width / w, c.height / d); g.fillStyle = '#2d6415'; g.fillRect(0, 0, w, d);
  for (let i = 0; i < 260; i++) { const y = R() * d, x = R() * w, r = 3 + R() * 10, q = g.createRadialGradient(x, y, 0, x, y, r), k = R() < 0.5 ? '24,52,14' : '104,140,48'; q.addColorStop(0, `rgba(${k},0.16)`); q.addColorStop(1, `rgba(${k},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); } // brushed and worn
  for (let x = 0; x < w; x += 3.7) { g.fillStyle = `rgba(${R() < 0.5 ? '20,48,12' : '130,165,70'},${0.03 + R() * 0.05})`; g.fillRect(x, 0, 3.7, d); }
  for (let i = 0; i < 5200; i++) { const x = R() * w, y = R() * d, a = (R() < 0.75 ? 1.571 : R() < 0.5 ? 0.6 : 2.5) + (R() - 0.5) * 0.12, l = 1 + R() * 9; g.strokeStyle = `rgba(${R() < 0.5 ? '16,40,10' : '150,178,80'},${0.04 + R() * 0.1})`; g.lineWidth = 0.05 + R() * R() * 0.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } // the marks of the brushing machine
  g.translate(w / 2, edge); g.lineWidth = 0.12; g.strokeStyle = '#eceee9'; const line = (...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.stroke(); }, ring = (x, y, r, a, b) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
  if (rugby) { g.strokeStyle = '#d9b545'; g.strokeRect(-hw + 1, 1.5, 2 * hw - 2, L - 3); for (const y of [5, L * 0.3, L / 2 + 0.3, L * 0.7, L - 5]) line(-hw + 1, y, hw - 1, y); for (const y of [15, L * 0.3, L * 0.39, L / 2, L * 0.61, L * 0.7, L - 15]) for (const x of [-hw + 5, -hw + 15, hw - 15, hw - 5]) { line(x - 2, y, x + 2, y); line(x, y - 1.8, x, y + 1.8); } g.strokeStyle = '#eceee9'; }
  if (!rugby) { g.strokeStyle = 'rgba(30,62,120,0.75)'; g.lineWidth = 0.09; for (const y of [2.5, 52.5]) { g.strokeRect(-hw + 2.5, y, 2 * hw - 5, 45); line(0, y, 0, y + 45); for (const s of [-1, 1]) { line(s * (hw - 2.5), y + 9.5, s * (hw - 15.5), y + 9.5, s * (hw - 15.5), y + 35.5, s * (hw - 2.5), y + 35.5); } } g.strokeStyle = '#eceee9'; g.lineWidth = 0.12; }
  g.strokeRect(-hw, 0, 2 * hw, L); line(-hw, L / 2, hw, L / 2); ring(0, L / 2, 9.15, 0, 7); const a = Math.acos(5.5 / 9.15);
  for (const [y, s] of [[0, 1], [L, -1]]) { line(-20.16, y, -20.16, y + s * 16.5, 20.16, y + s * 16.5, 20.16, y); line(-9.16, y, -9.16, y + s * 5.5, 9.16, y + s * 5.5, 9.16, y); ring(0, y + s * 11, 9.15, s * Math.PI / 2 - a, s * Math.PI / 2 + a); g.fillStyle = '#eceee9'; g.beginPath(); g.arc(0, y + s * 11, 0.14, 0, 7); g.fill(); for (const x of [-hw, hw]) ring(x, y, 1, x < 0 ? (s > 0 ? 0 : -Math.PI / 2) : (s > 0 ? Math.PI / 2 : Math.PI), x < 0 ? (s > 0 ? Math.PI / 2 : 0) : (s > 0 ? Math.PI : Math.PI * 1.5)); }
  const map = texture(c); map.flipY = false; const m = new THREE.MeshStandardMaterial({ map, roughness: 1, envMapIntensity: 0.3 });
  m.onBeforeCompile = (s) => {
    s.uniforms.tF = { value: detail }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = (modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; uniform sampler2D tF;\nfloat fib(vec2 p){ return texture2D(tF, p*.62).r*.65 + texture2D(tF, p.yx*.27+.3).r*.35; }')
      .replace('#include <map_fragment>', '#include <map_fragment>\n{ float f = fib(vP)*2.25; float q = smoothstep(8.,60.,length(vViewPosition)); diffuseColor.rgb *= mix(f*f*.62+f*.2, .8, q*.7); diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.86,.94,.9), vec3(1.16,1.06,.8), clamp(f-.35,0.,1.)), 1.-q); }')
      .replace('#include <normal_fragment_maps>', '{ float e=.004, h=fib(vP); vec2 q=vec2(fib(vP+vec2(e,0.))-h, fib(vP+vec2(0.,e))-h)*2.2*(1.-smoothstep(4.,24.,length(vViewPosition))); normal = normalize(normal - (viewMatrix*vec4(q.x,0.,q.y,0.)).xyz); }');
  };
  m.customProgramCacheKey = () => 'turf'; const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m); { const u = o.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - u.getY(i)); } o.receiveShadow = true; return o;
}

/** Many simple shapes with a colour each, joined into one mesh. */
class Parts {
  constructor() { this.list = []; }
  add(g, color, x = 0, y = 0, z = 0, ry = 0) { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); if (ry) q.rotateY(ry); q.translate(x, y, z); const c = new THREE.Color(color), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.list.push(q); return this; }
  box(w, h, d, color, x, y, z, ry) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, ry); }
  pole(r, h, color, x, z, y = 0, top = r) { return this.add(new THREE.CylinderGeometry(top, r, h, 12), color, x, y + h / 2, z); }
  /** A hall with a pitched roof; the ridge runs along d. */
  hall(w, d, h, rise, wall, roof, x, z, ry = 0, front = wall, top = this) {
    const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h + rise], [-w / 2, h]].map((p) => new THREE.Vector2(...p))); this.add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), wall, x, 0, z, ry);
    if (front !== wall) { const f = new THREE.Shape([[-w / 2, h * 0.55], [w / 2, h * 0.55], [w / 2, h], [0, h + rise], [-w / 2, h]].map((p) => new THREE.Vector2(...p))); this.add(new THREE.ExtrudeGeometry(f, { depth: d + 0.12, bevelEnabled: false }).translate(0, 0, -d / 2 - 0.06), front, x, 0, z, ry); }
    const L = Math.hypot(w / 2, rise) + 0.6, a = Math.atan2(rise, w / 2); for (const k of [-1, 1]) top.add(new THREE.BoxGeometry(L, 0.22, d + 1.2).translate(-k * -L / 2, 0, 0).rotateZ(-k * a).translate(0, h + rise + 0.1, 0), roof, x, 0, z, ry); return this;
  }
  mesh(kind) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.82, envMapIntensity: 0.7 }); if (kind) { const o = new THREE.Mesh(mergeGeometries(this.list), roofing(m, kind)); o.castShadow = o.receiveShadow = true; return o; }
    m.onBeforeCompile = (s) => { // rain streaks and dust, so nothing is a flat colour
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = (modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;\nfloat hh(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float nv(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+1.),f.x),f.y); }')
        .replace('#include <color_fragment>', '#include <color_fragment>\n{ float w = nv(vec2((vP.x+vP.z)*1.9, vP.y*.25))*.5 + nv(vP.xz*.35+vP.y*.6)*.5; diffuseColor.rgb *= .8 + .36*w; }');
    };
    const o = new THREE.Mesh(mergeGeometries(this.list), m); o.castShadow = o.receiveShadow = true; return o;
  }
}

/** The net as strings; push() makes it bulge where the ball hits. */
export class Net {
  constructor(opacity) {
    const { half: W, high: H, deep: D } = GOAL, top = 0.9, back = (y) => top + (D - top) * (1 - y / H), pos = [], s = 0.12, seg = (a, b, n) => { for (let i = 0; i < n; i++) for (const k of [i / n, (i + 1) / n]) pos.push(...a.map((v, q) => v + (b[q] - v) * k)); }, nx = Math.round(2 * W / s), ny = Math.round(H / s);
    for (let i = 0; i <= nx; i++) { const x = -W + 2 * W * i / nx; seg([x, 0, -D], [x, H, -top], ny); seg([x, H, -top], [x, H, 0], 6); }
    for (let j = 0; j <= ny; j++) { const y = H * j / ny; seg([-W, y, -back(y)], [W, y, -back(y)], nx); for (const x of [-W, W]) seg([x, y, -back(y)], [x, y, 0], 10); } for (let j = 1; j < 8; j++) seg([-W, H, -top * j / 8], [W, H, -top * j / 8], nx);
    for (const x of [-W, W]) for (let z = s; z < D; z += s) seg([x, 0, -z], [x, z < top ? H : H * (1 - (z - top) / (D - top)), -z], ny);
    const g = new THREE.BufferGeometry(); this.home = new Float32Array(pos); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); this.lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#f2f4f2', transparent: true, opacity, depthWrite: false })); this.lines.frustumCulled = false; this.k = 0;
  }
  push(x, y) { this.at = [x, y]; this.k = 1; this.t = 0; }
  update(dt) {
    if (!this.k) return; this.t += dt; this.k = Math.exp(-this.t * 2.2); if (this.k < 0.02) this.k = 0; const P = this.lines.geometry.attributes.position, h = this.home, a = this.k * 0.55 * Math.cos(this.t * 9);
    for (let i = 0; i < P.count; i++) { const x = h[i * 3], y = h[i * 3 + 1], z = h[i * 3 + 2], d = (x - this.at[0]) ** 2 + (y - this.at[1]) ** 2; P.setZ(i, z + (z < -0.3 ? -a * Math.exp(-d / 0.9) : 0)); } P.needsUpdate = true;
  }
}
const frame = (W, H, D, r) => mergeGeometries([[r, H + r, -W, 'y'], [r, H + r, W, 'y'], [r, 2 * W, 0, 'x']].map(([q, l, x, a]) => (a === 'y' ? new THREE.CylinderGeometry(q, q, l, 20).translate(x, l / 2, 0) : new THREE.CylinderGeometry(q, q, l, 20).rotateZ(Math.PI / 2).translate(0, H + r, 0))).concat([-W, W].map((x) => new THREE.CylinderGeometry(0.025, 0.025, Math.hypot(H, D - 0.9), 8).rotateX(Math.atan2(D - 0.9, H)).translate(x, H / 2, -(D + 0.9) / 2)), [new THREE.CylinderGeometry(0.03, 0.03, 2 * W, 8).rotateZ(Math.PI / 2).translate(0, 0.03, -D)]));

function court(outer, inner, box) {
  const [c, g] = canvas(384, 768); g.fillStyle = outer; g.fillRect(0, 0, 384, 768); g.scale(384 / 18, 768 / 36); g.translate(9, 18); g.fillStyle = inner; g.fillRect(-5.5, -11.9, 11, 23.8); if (box) { g.fillStyle = box; g.fillRect(-5.5, -11.9, 5.5, 11.9); g.fillRect(0, 0, 5.5, 11.9); }
  g.strokeStyle = '#e9e9e4'; g.lineWidth = 0.13; g.strokeRect(-5.5, -11.9, 11, 23.8); g.strokeRect(-4.1, -11.9, 8.2, 23.8); g.strokeRect(-4.1, -6.4, 8.2, 12.8); g.beginPath(); g.moveTo(0, -6.4); g.lineTo(0, 6.4); g.moveTo(-6, 0); g.lineTo(6, 0); g.stroke(); return new THREE.MeshStandardMaterial({ map: texture(c), roughness: 0.9 });
}

export function buildStadium(G, assets, quality) {
  const R = rng(77), phone = quality === 'phone', lay = (w, d, mat, x, z, y) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat); o.position.set(x, y, z); o.receiveShadow = true; G.add(o); return o; };
  const tar = (() => { const [c, g] = canvas(512, 512); g.fillStyle = '#8b8a88'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 26000; i++) { const v = 90 + R() * 110 | 0; g.fillStyle = `rgba(${v},${v},${v},0.5)`; g.fillRect(R() * 512, R() * 512, 1.6, 1.6); } const t = texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  const pale = tar;
  const earth = (color, rep, map = pale) => { const t = map?.clone(); if (t) { t.repeat.set(...rep); t.needsUpdate = true; } return new THREE.MeshStandardMaterial({ map: t || null, color: new THREE.Color(color).multiplyScalar(1), roughness: 0.95, envMapIntensity: 0.5 }); };
  // Ground: grass that dries out in patches, a pale earth path, tarmac and cobbles
  const T = assets.textures || {}, meadow = soil(T, 'grass', 'dirt', { tint: '#c8d08c', tintB: '#d8c4a0', size: 3.2, mix: 0.36 }), verge = soil(T, 'grass', 'dirt', { tint: '#d2d890', tintB: '#efd8b6', size: 2.6, mix: 0.4 }), clay = soil(T, 'dirt', 'grass', { tint: '#fff0dc', tintB: '#cfc89a', size: 2.8, mix: 0.24, flat: 0.55 });
  const cobble = (() => { const [c, g] = canvas(512, 512); g.fillStyle = '#6b6258'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = 0.75 + R() * 0.4, w = 27 + R() * 3; g.fillStyle = `rgb(${168 * v | 0},${152 * v | 0},${136 * v | 0})`; g.beginPath(); g.roundRect(x * 32 + (y % 2) * 16 + 2, y * 32 + 2, w, 28, 7); g.fill(); if (y % 2 && x === 15) { g.beginPath(); g.roundRect(-14, y * 32 + 2, w, 28, 7); g.fill(); } } const t = texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  lay(1000, 1000, meadow, 0, 60, -0.14); lay(170, 9, clay, 40, 109.5, -0.08); lay(6, 130, clay, 124, 45, -0.09); lay(9, 170, earth('#cbbba6', [16, 300], cobble), -52, 30, -0.09);
  lay(8, 124, earth('#9c9a98', [3, 40], tar), 41, 48, -0.04); lay(7, 124, earth('#8d8c8c', [2, 40], tar), -40.5, 48, -0.04);
  lay(104, 5, verge, 0, -8.6, -0.06); lay(100, 8, clay, 0, -15, -0.065); lay(104, 52, earth('#b3a89c', [34, 17], tar), 2, -45.2, -0.08); lay(7, 52, earth('#e6d8c8', [14, 104], cobble), -8, -45.2, -0.055); lay(300, 9, earth('#6f6f72', [100, 3], tar), 0, -77, -0.07);
  const detail = fibres(R); const main = turf(74, 112, PITCH.half, PITCH.long, 6, phone ? 18 : 36, detail, R); main.position.set(0, 0, 50); G.add(main); const left = turf(76, 122, 31, PITCH.long, 8, phone ? 8 : 16, detail, R, true); left.position.set(83, 0, 53); G.add(left);
  // Goals
  const steel = new THREE.MeshStandardMaterial({ color: '#f1f1ee', roughness: 0.35 }), big = frame(GOAL.half, GOAL.high, GOAL.deep, 0.06), net = new Net(phone ? 0.28 : 0.22);
  for (const [x, z, a, n] of [[0, 0, 0, net], [0, 100, Math.PI, null], [83, 0, 0, null], [83, 100, Math.PI, null]]) { const o = new THREE.Mesh(big, steel); o.position.set(x, 0, z); o.rotation.y = a; o.castShadow = true; o.add((n || new Net(0.2)).lines); G.add(o); }
  const small = frame(2.5, 2, 1.4, 0.05); for (const [x, z, a] of [[35.5, 25, 1], [35.5, 75, 1], [-35.5, 22, -1], [-35.5, 74, -1], [47.5, 30, -1], [47.5, 76, -1]]) { const o = new THREE.Mesh(small, steel); o.position.set(x, 0, z); o.rotation.y = -a * Math.PI / 2; o.castShadow = true; G.add(o); }

  const P = new Parts(), TILE = new Parts(), SEAM = new Parts(), WHITE = '#dcdcd8', ROOF = '#a9cdb0', GREY = '#8c8d90';
  // Floodlights
  for (const [x, z, a] of [[41, 18, 0], [41, 82, 0], [-41.5, 26, 0], [-41.5, 80, 0], [123, 20, 0], [123, 82, 0]]) { P.pole(0.22, 17, '#a9adb0', x, z, 0, 0.11); P.box(0.18, 0.18, 3.4, GREY, x, 16.6, z); for (const k of [-1.3, -0.45, 0.45, 1.3]) for (const s of [-1, 1]) P.box(0.3, 0.55, 0.6, '#e9ecef', x + s * 0.28, 16.7, z + k); }
  // Dugouts with a bench, on the path between the pitches
  for (const z of [43, 57]) { // white shells with a rounded back and a long window
    P.add(new THREE.CylinderGeometry(1.5, 1.5, 7, 20, 1, true, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.6, 1), '#f1f4f6', 38.1, 1.2, z);
    P.box(0.07, 1.2, 7, '#f1f4f6', 39.58, 0, z).box(0.03, 0.5, 5.6, '#7fb4d8', 39.53, 0.6, z).box(0.5, 0.08, 6.6, '#2b5fa8', 39.1, 0.45, z); for (const k of [-3.5, 3.5]) P.box(1.5, 1.7, 0.07, '#f1f4f6', 38.85, 0, z + k); for (let k = -3; k <= 3; k += 1.5) P.box(0.4, 0.45, 0.06, GREY, 39.1, 0, z + k);
  }
  P.box(1.6, 2.1, 2.4, WHITE, 39, 0, 50);
  for (const z of [30, 35, 66, 71]) P.box(0.6, 0.45, 1.6, '#b9b7b2', 40.5, 0, z);
  // Green wire fence all round the match pitch, higher behind the goals
  fence(G, -36.9, -5.9, 36.9, -5.9, 3, phone); fence(G, -36.9, 105.9, 36.9, 105.9, 3, phone); fence(G, -36.9, -5.9, -36.9, GATE[0], 1.25, phone); fence(G, -36.9, GATE[1], -36.9, 105.9, 1.25, phone); fence(G, 36.9, -5.9, 36.9, 42, 1.25, phone); fence(G, 36.9, 58, 36.9, 105.9, 1.25, phone);
  for (let i = 0; i < 14; i++) P.box(2.5, 1.9 + R() * 0.1, 0.08, ['#5b5048', '#665a50', '#4f4640'][i % 3], 17 - i * 2.6, 0, 106.3);
  // The low building beside the pitch: brick, white rim, solar panels at its far end
  P.box(14, 3.7, 42, '#8a4a38', -60, 0, 72).box(15, 0.6, 43, '#d3d8df', -60, 3.7, 72).box(13.2, 0.1, 41, '#6f7074', -60, 4.28, 72); for (let z = 56; z < 90; z += 5) P.box(5, 0.5, 2.2, '#9a9b9c', -57.6, 4.3, z).box(3, 0.4, 2, '#8a8b8d', -63, 4.3, z + 2); for (let i = 0; i < 5; i++) P.add(new THREE.BoxGeometry(2.4, 0.08, 3).rotateX(-0.4), '#223a78', -65 + i * 2.6, 5, 91);
  for (let z = 55; z < 91; z += 4) P.box(0.1, 1.2, 2.2, '#2a333d', -52.95, 1.5, z);
  P.box(4, 2.6, 6, '#a5d3d0', -70, 0, 95);
  // The sports hall with its green roof
  P.hall(46, 58, 8, 4.5, '#7d5a4c', ROOF, -94, -22, 0, '#866253', SEAM).box(8, 4, 50, '#8a5f4e', -67, 0, -20).box(8.6, 0.35, 50.6, '#6c6d71', -67, 4, -20); for (let z = -40; z < 0; z += 6) P.box(1.6, 0.5, 2, '#c9c9c4', -67, 4.3, z); for (let z = -46; z < 2; z += 7) for (const k of [-1, 1]) for (const q of [6, 14]) P.add(new THREE.BoxGeometry(3.4, 0.08, 1.7).rotateZ(-k * 0.193), '#8a5a3c', -94 + k * q, 12.78 - q * 0.1957, z);
  // Behind the far goal: hall with a wooden gable, the dome, club house, white industrial buildings
  P.hall(36, 44, 7, 5, '#d9d7cd', ROOF, 84, 158, 0, '#8d8373', SEAM);
  const dome = (r, l, x, z) => { P.add(new THREE.CylinderGeometry(r, r, l, 40, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 0.8, 1), '#eceff1', x, 0, z).add(new THREE.CylinderGeometry(r + 0.06, r + 0.06, 1.8, 40, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 0.8, 1), '#2ec4c0', x, 0, z - l / 2 + 0.9).add(new THREE.CircleGeometry(r, 40, 0, Math.PI).rotateY(Math.PI).scale(1, 0.8, 1), '#35b9b2', x, 0, z - l / 2); }; dome(10, 38, 6, 145);
  P.box(17, 3.4, 14, '#8a5a48', -36, 0, 141).box(19, 0.5, 16, '#6d6a80', -36, 3.4, 141);
  for (const [x, w, h] of [[70, 60, 9], [5, 62, 10], [-62, 58, 9]]) { P.box(w, h, 34, '#e2e4e6', x, 0, 214); for (let k = -w / 2 + 4; k < w / 2 - 2; k += 6) P.box(4, 1.4, 0.1, '#33557f', x + k, h - 3, 196.9).box(4, 1.4, 0.1, '#33557f', x + k, h - 6.4, 196.9); }
  // Behind the goal the player attacks: red-tiled houses across the road, with windows and shutters
  const house = (x, z, ry, w, d, h, wall, roof, shut) => { P.hall(w, d, h, 1.9, wall, roof, x, z, ry, wall, TILE); const c = Math.cos(ry), s = Math.sin(ry), put = (a, b, y, W, H, D, col) => P.add(new THREE.BoxGeometry(W, H, D), col, x + a * c + b * s, y, z - a * s + b * c, ry); for (const f of [-1, 1]) for (let y = 1.5; y < h - 0.6; y += 2.7) { for (let a = -w / 2 + 1.6; a < w / 2 - 1; a += 2.7) { put(a, f * (d / 2 + 0.03), y, 1.05, 1.25, 0.06, '#1f272c'); put(a, f * (d / 2 + 0.05), y, 0.05, 1.25, 0.06, '#e8e6e0'); for (const k of [-0.82, 0.82]) put(a + k, f * (d / 2 + 0.05), y, 0.5, 1.3, 0.06, shut); put(a, f * (d / 2 + 0.06), y - 0.7, 1.3, 0.08, 0.14, '#cfc9bd'); } for (let b = -d / 2 + 1.8; b < d / 2 - 1; b += 3) { put(f * (w / 2 + 0.03), b, y, 0.06, 1.25, 1.05, '#1f272c'); for (const k of [-0.82, 0.82]) put(f * (w / 2 + 0.05), b + k, y, 0.06, 1.3, 0.5, shut); } } put(w * 0.22, d * 0.1, h + 2.1, 0.6, 1.5, 0.8, '#b98a6c'); };
  const WALL = ['#e3d5bf', '#ece4d6', '#d9bd9e', '#e0c4ae', '#efe8dc'], CLAY = ['#b0563a', '#a14a30', '#b8653f'], SHUT = ['#6f8a94', '#7a4a34', '#e6e2d8', '#5d7358'];
  for (let i = 0; i < 17; i++) house(-124 + i * 15.5 + R() * 4, -93 - R() * 12, R() < 0.5 ? Math.PI / 2 : 0, 9 + R() * 4, 9 + R() * 3, 5.4 + (R() < 0.3 ? 0 : 0.6), WALL[i % 5], CLAY[i % 3], SHUT[i % 4]); for (const [x, z, r] of [[78, -16, 0.2], [92, -30, 1.4], [84, -46, 0.1], [104, -8, 0.3], [100, -58, 1.2], [112, -34, 0]]) house(x, z, r, 10, 9, 5.8, WALL[Math.floor(R() * 5)], CLAY[Math.floor(R() * 3)], SHUT[Math.floor(R() * 4)]);
  P.box(190, 1.2, 0.25, '#cfc4b2', 0, 0, -72);
  // The clubhouse with its white awnings, tents and tables, beside the car park
  P.box(5, 3, 5, '#b8623c', 60, 0, -30).box(5.4, 0.25, 5.4, '#d8d2c6', 60, 3, -30).box(13, 2.9, 5, '#c9b79f', 52, 0, -20).box(4, 2.9, 5, '#b8623c', 44, 0, -20).box(2.2, 1.4, 0.1, '#20282c', 49, 1, -17.4).box(2.2, 1.4, 0.1, '#20282c', 53, 1, -17.4).box(1, 2.1, 0.1, '#ece8e0', 56.4, 0, -17.4);
  for (let k = 0; k < 6; k++) P.add(new THREE.BoxGeometry(2.25, 0.06, 8.4).rotateX(0.13), k % 2 ? '#f1f0ec' : '#e6e6e2', 44.4 + k * 2.35, 3.25, -18.6);
  for (const [x, z] of [[43, -13.2], [48.6, -12.6]]) { P.add(new THREE.ConeGeometry(2.25, 1, 4).rotateY(Math.PI / 4), '#f3f3ef', x, 2.8, z); for (const a of [-1.5, 1.5]) for (const b of [-1.5, 1.5]) P.pole(0.03, 2.35, '#d5d8da', x + a, z + b); P.box(1.8, 0.05, 0.75, '#f0efea', x, 0.72, z).box(1.8, 0.04, 0.3, '#a9754a', x, 0.44, z + 0.75).box(1.8, 0.04, 0.3, '#a9754a', x, 0.44, z - 0.75); }
  // Rows of parked cars, planted strips between them
  const cars = [], pick = () => { const q = R(); return q < 0.42 ? 'hatch' : q < 0.68 ? 'suv' : q < 0.92 ? 'estate' : 'van'; };
  for (const [z, way, full] of [[-24.6, 1, 0.45], [-33.6, 0, 0.88], [-39.8, 1, 0.92], [-49.2, 0, 0.9], [-55.4, 1, 0.9], [-65, 0, 0.92]]) for (let x = -46; x < 40; x += 2.62) { if (x > -13 && x < -3) continue; if (R() < full && (!phone || z > -50)) cars.push({ x: x + (R() - 0.5) * 0.25, z: z + (R() - 0.5) * 0.4, rot: (way ? Math.PI : 0) + (R() < 0.25 ? Math.PI : 0) + (R() - 0.5) * 0.05, kind: pick() }); P.box(0.09, 0.012, 4.8, '#d9d5cc', x + 1.31, -0.07, z); }
  parked(cars, G, R); for (const z of [-36.7, -52.3]) for (const [x, w] of [[-29.5, 33], [18.5, 43]]) { lay(w, 1.9, verge, x, z, 0.02); P.box(w, 0.16, 0.12, '#bdb5a8', x, -0.08, z - 1).box(w, 0.16, 0.12, '#bdb5a8', x, -0.08, z + 1); }
  for (const x of [-34, 24]) for (const z of [-20.4, -44.6]) { P.pole(0.06, 5, '#3b4146', x, z).box(0.5, 0.1, 0.24, '#3b4146', x + 0.2, 5, z); }
  // Beyond the buildings a gravel area
  lay(62, 44, earth('#f0dcc0', [20, 14], tar), -156, 104, -0.07);
  // Tennis
  const red = court('#4f8078', '#a83a4c'), blue = court('#3f8fc0', '#b04a56', '#4fa070'); for (const [x, z, m] of [[50, 138, red], [32, 138, red], [-14, 140, blue], [-82, 124, red], [-100, 124, red]]) { const o = lay(18, 36, m, x, z, -0.05); o.name = 'court'; }
  lay(28, 48, new THREE.MeshStandardMaterial({ color: '#41794a', roughness: 0.95 }), -88, 76, -0.05);
  const wire = (() => { const [c, g] = canvas(64, 64); g.strokeStyle = '#2f5b48'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke(); const t = texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  for (const [x, z, w] of [[41, 119.8, 36], [-14, 121.8, 18], [-91, 105.8, 36]]) { const t = wire.clone(); t.repeat.set(w * 5, 15); const o = new THREE.Mesh(new THREE.PlaneGeometry(w, 3), new THREE.MeshStandardMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false })); o.position.set(x, 1.5, z); G.add(o); }

  // Trees: [x, z, height]
  const by = { treeA: [], treeB: [], shrubA: [], shrubB: [], shrubC: [] }, big2 = (x, z, h) => by[R() < 0.5 ? 'treeA' : 'treeB'].push([x, z, h]), bush = (x, z, h) => by[['shrubA', 'shrubB', 'shrubC'][Math.floor(R() * 3)]].push([x, z, h]);
  for (let x = 22; x > -48; x -= phone ? 7.5 : 5.4) big2(x + R() * 2, 116 + R() * 2, 7 + R() * 2.5); for (let x = 26; x < 118; x += phone ? 6 : 3.4) (R() < 0.22 ? big2(x, 118 + R() * 2, 6 + R() * 3) : bush(x, 116 + R() * 3, 2.4 + R() * 1.6));
  by.low = []; by.gold = []; by.plum = []; by.farA = []; by.dense = []; by.cedar = [[-57, 13, 14.5]];
  for (const z of [-1, 4, 9, 15, 33, 38, 43, 48, 57, 66, 74, 84, 92, 97]) by.low.push([-45.5 + R(), z, 3.6 + R() * 1.2]);
  for (const [x, z, h] of [[-62, 46, 10], [-68, 44, 9], [-76, 48, 11], [-54, 104, 9], [-72, 112, 13], [-66, 118, 14], [-60, 125, 12], [-108, 60, 10], [-112, 74, 11]]) big2(x, z, h);
  for (let z = 52; z < 102; z += phone ? 5 : 2.4) bush(-71.5, z, 3.6); for (let z = 66; z < 124; z += phone ? 6 : 3) bush(-122, z, 3.2);
  // The planted strips of the car park, and the flowering bushes at its edge
  for (const z of [-36.7, -52.3]) for (let x = -44; x < 39; x += 1) { if (x > -14 && x < -2) continue; const q = R(); if (q < 0.13) by.low.push([x, z, 3.7 + R() * 1.3]); else if (q < (phone ? 0.3 : 0.52)) bush(x, z, 0.8 + R() * 0.7); }
  for (let x = -40; x < 38; x += phone ? 5 : 2.2) { const q = R(); if (q < 0.18) by.gold.push([x, -19.6 + R() * 0.8, 1 + R() * 0.5]); else if (q < 0.5) bush(x, -19.8 + R(), 0.8 + R() * 0.8); else if (q > 0.93) by.low.push([x, -20, 3.8 + R()]); }
  // Dark conifers behind the clubhouse, on the right
  for (let i = 0; i < (phone ? 10 : 26); i++) by.cedar.push([45 + R() * 26, -27 - R() * 34, 9 + R() * 6]); for (let i = 0; i < (phone ? 5 : 12); i++) big2(60 + R() * 12, -6 - R() * 18, 7 + R() * 4); for (const [x, z] of [[39.5, -11.5], [40.6, -16.5]]) by.gold.push([x, z, 2.6]);
  for (let x = -84; x < 120; x += phone ? 11 : 6) (R() < 0.3 ? by.cedar.push([x, -72 - R() * 3, 9 + R() * 5]) : big2(x, -70.5 - R() * 3, 6 + R() * 4)); for (let i = 0; i < (phone ? 16 : 46); i++) big2(-150 + R() * 300, -84 - R() * 60, 7 + R() * 6);
  for (let i = 0; i < (phone ? 16 : 40); i++) big2(-150 + i * (phone ? 18 : 7.4), 176 + R() * 16, 9 + R() * 6); for (let i = 0; i < (phone ? 8 : 18); i++) big2(-128 - R() * 30, -20 + R() * 180, 9 + R() * 6);
  const ring = beyond(G, { R, phone, T, soil, P, TILE, SEAM, house, by, WALL, CLAY, SHUT }); G.add(P.mesh(), TILE.mesh('tile'), SEAM.mesh('seam'));
  const all = Object.entries(by).flatMap(([k, l]) => l.map((t) => [k, ...t]));
  const kind = (k) => (k === 'cedar' ? 'cedar' : k === 'low' || k === 'dense' ? k : k === 'farA' ? 'far' : /tree|plum/.test(k) ? 'round' : 'bush'), leaves = foliage(assets.renderer, assets.models, ['shrubA', 'shrubB'], phone ? 256 : 512, phone ? 9 : 1);
  leafy(all.map(([k, x, z, h]) => ({ kind: kind(k), tone: k, x, z, h })), G, R, phone, leaves); for (const c of cars) all.push(['car', c.x, c.z, 5.2]);
  // Soft shade under the trees that are too far for real shadows
  { const [c, g] = canvas(128, 128), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(12,16,20,0.6)'); q.addColorStop(0.5, 'rgba(12,16,20,0.4)'); q.addColorStop(1, 'rgba(12,16,20,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -20, polygonOffsetUnits: -20 }), all.length), o = new THREE.Object3D(); all.forEach(([, x, z, h], i) => { o.position.set(x, -0.02, z); o.scale.set(h * 0.85, 1, h * 0.85); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; G.add(m); }
  // A summer sky with a few clouds
  const sky = new THREE.Mesh(new THREE.SphereGeometry(350, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { gain: { value: phone ? 1.05 : 1.45 } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform float gain; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
    float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
    void main(){ vec3 v = normalize(d); float y = max(v.y,0.); vec3 c = mix(vec3(.66,.8,.95), vec3(.1,.3,.72), pow(y,.5)); vec2 p = v.xz/(y+.12)*1.1; float q = fbm(p+fbm(p*1.7)*.5), k = smoothstep(.52,.78,q)*smoothstep(.02,.2,v.y); c = mix(c, mix(vec3(.78,.82,.88), vec3(1.1,1.08,1.04), smoothstep(.5,.75,fbm(p+vec2(.12,.08))-q+.62)), k*.85); gl_FragColor = vec4(c*gain,1.); #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`.replace('1.); #include', '1.);\n#include') })); sky.renderOrder = -5; sky.frustumCulled = false; G.add(sky);
  // What stops somebody walking about: trunks, crowns that come down to the ground, bushes and cars
  const solid = { ring: all.filter(([k]) => k !== 'car').map(([k, x, z, h]) => [x, z, kind(k) === 'round' ? 0.35 : kind(k) === 'low' || kind(k) === 'dense' ? 0.8 : kind(k) === 'cedar' ? h * 0.26 : h * 0.62, kind(k) !== 'bush' || h > 1.8]), box: cars.map((c) => [c.x - 0.95, c.z - 2.25, c.x + 0.95, c.z + 2.25, 1.45, 1]) };
  return { net, solid, update(dt, cam) { net.update(dt); sky.position.set(cam.x, 0, cam.z); ring.position.set(cam.x, 0, cam.z); } };
}
