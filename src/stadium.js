// The football ground of mission 3, modelled after Mathieu's stadium: two artificial pitches side by side, a paved path
// with dugouts between them, a low building and a green-roofed sports hall on the right, tennis courts and a white dome
// behind the far goal, a car park and red-tiled houses behind Olivier's goal. The match pitch is x -33..33, z 0..100;
// seen from Olivier's goal, right is -x.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './layout.js';
import { GOAL } from './match.js';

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
  const [c, g] = canvas(Math.min(4096, w * px), Math.min(4096, d * px)); g.scale(c.width / w, c.height / d); g.fillStyle = '#1d5636'; g.fillRect(0, 0, w, d);
  for (let i = 0; i < 260; i++) { const y = R() * d, x = R() * w, r = 3 + R() * 10, q = g.createRadialGradient(x, y, 0, x, y, r), k = R() < 0.5 ? '18,58,38' : '84,148,98'; q.addColorStop(0, `rgba(${k},0.16)`); q.addColorStop(1, `rgba(${k},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); } // brushed and worn
  for (let x = 0; x < w; x += 3.7) { g.fillStyle = `rgba(${R() < 0.5 ? '12,44,28' : '110,170,120'},${0.03 + R() * 0.05})`; g.fillRect(x, 0, 3.7, d); }
  g.translate(w / 2, edge); g.lineWidth = 0.12; g.strokeStyle = '#eceee9'; const line = (...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.stroke(); }, ring = (x, y, r, a, b) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
  if (rugby) { g.strokeStyle = '#d9b545'; g.strokeRect(-hw + 1, 1.5, 2 * hw - 2, L - 3); for (const y of [5, L * 0.3, L / 2 + 0.3, L * 0.7, L - 5]) line(-hw + 1, y, hw - 1, y); for (const y of [15, L * 0.3, L * 0.39, L / 2, L * 0.61, L * 0.7, L - 15]) for (const x of [-hw + 5, -hw + 15, hw - 15, hw - 5]) { line(x - 2, y, x + 2, y); line(x, y - 1.8, x, y + 1.8); } g.strokeStyle = '#eceee9'; }
  g.strokeRect(-hw, 0, 2 * hw, L); line(-hw, L / 2, hw, L / 2); ring(0, L / 2, 9.15, 0, 7); const a = Math.acos(5.5 / 9.15);
  for (const [y, s] of [[0, 1], [L, -1]]) { line(-20.16, y, -20.16, y + s * 16.5, 20.16, y + s * 16.5, 20.16, y); line(-9.16, y, -9.16, y + s * 5.5, 9.16, y + s * 5.5, 9.16, y); ring(0, y + s * 11, 9.15, s * Math.PI / 2 - a, s * Math.PI / 2 + a); g.fillStyle = '#eceee9'; g.beginPath(); g.arc(0, y + s * 11, 0.14, 0, 7); g.fill(); for (const x of [-hw, hw]) ring(x, y, 1, x < 0 ? (s > 0 ? 0 : -Math.PI / 2) : (s > 0 ? Math.PI / 2 : Math.PI), x < 0 ? (s > 0 ? Math.PI / 2 : 0) : (s > 0 ? Math.PI : Math.PI * 1.5)); }
  const map = texture(c); map.flipY = false; const m = new THREE.MeshStandardMaterial({ map, roughness: 1, envMapIntensity: 0.3 });
  m.onBeforeCompile = (s) => {
    s.uniforms.tF = { value: detail }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = (modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; uniform sampler2D tF;\nfloat fib(vec2 p){ return texture2D(tF, p*.62).r*.65 + texture2D(tF, p.yx*.27+.3).r*.35; }')
      .replace('#include <map_fragment>', '#include <map_fragment>\n{ float f = fib(vP)*2.25; diffuseColor.rgb *= mix(f*f*.62+f*.2, .8, smoothstep(6.,50.,length(vViewPosition))*.7); }')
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
  hall(w, d, h, rise, wall, roof, x, z, ry = 0, front = wall) {
    const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h + rise], [-w / 2, h]].map((p) => new THREE.Vector2(...p))); this.add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), wall, x, 0, z, ry);
    if (front !== wall) { const f = new THREE.Shape([[-w / 2, h * 0.55], [w / 2, h * 0.55], [w / 2, h], [0, h + rise], [-w / 2, h]].map((p) => new THREE.Vector2(...p))); this.add(new THREE.ExtrudeGeometry(f, { depth: d + 0.12, bevelEnabled: false }).translate(0, 0, -d / 2 - 0.06), front, x, 0, z, ry); }
    const L = Math.hypot(w / 2, rise) + 0.6, a = Math.atan2(rise, w / 2); for (const k of [-1, 1]) this.add(new THREE.BoxGeometry(L, 0.22, d + 1.2).translate(-k * -L / 2, 0, 0).rotateZ(-k * a).translate(0, h + rise + 0.1, 0), roof, x, 0, z, ry); return this;
  }
  mesh() {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.82, envMapIntensity: 0.7 });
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

/** Dense garden trees: a trunk and a crown of leafy cards that follow a few round shapes, lit as if the crown were solid. */
function leafy(list, G, R, phone) {
  const S = 256, [c, g] = canvas(S, S); for (let i = 0; i < 230; i++) { const a = R() * 6.3, d = Math.pow(R(), 0.62) * 116, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, v = 120 + R() * 130 | 0; g.fillStyle = `rgb(${v * 0.95 | 0},${v},${v * 0.8 | 0})`; g.beginPath(); g.ellipse(x, y, 9 + R() * 6, 3.4 + R() * 2.4, R() * 6.3, 0, 7); g.fill(); }
  { const d = g.getImageData(0, 0, S, S); for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3] < 8) { d.data[i] = 150; d.data[i + 1] = 160; d.data[i + 2] = 125; } g.putImageData(d, 0, 0); }
  const leaf = new THREE.MeshStandardMaterial({ map: texture(c), alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true, roughness: 0.9, envMapIntensity: 0.5 }), bark = new THREE.MeshStandardMaterial({ color: '#5a4a3c', roughness: 0.95 });
  leaf.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); }; // both sides of a leaf take the light of the crown
  // Crowns are 1 m high from the ground to the top: [x, y, z, radius, height]
  const KIND = { round: [[0, 0.66, 0, 0.3, 0.27], [0.2, 0.55, 0.08, 0.2, 0.18], [-0.19, 0.58, 0.1, 0.21, 0.19], [0.02, 0.52, -0.21, 0.2, 0.17], [0.08, 0.84, -0.04, 0.18, 0.15]], cedar: [[0, 0.2, 0, 0.27, 0.12], [0, 0.36, 0, 0.24, 0.14], [0, 0.53, 0, 0.19, 0.15], [0, 0.7, 0, 0.13, 0.15], [0, 0.86, 0, 0.07, 0.13]], bush: [[0, 0.45, 0, 0.55, 0.5], [0.4, 0.4, 0.1, 0.4, 0.42], [-0.38, 0.38, -0.1, 0.42, 0.42]] };
  const TONE = { round: ['#5b7a34', '#4d6f33', '#6e7c35', '#7d7a35', '#47692f'], cedar: ['#36563c', '#3f5f46', '#2f4d33'], bush: ['#4c6e31', '#3f6130', '#5d7a38', '#5a3a4c'] };
  for (const [kind, balls] of Object.entries(KIND)) for (let v = 0; v < (phone ? 1 : 3); v++) {
    const mine = list.filter((t, i) => t.kind === kind && (phone || i % 3 === v)); if (!mine.length) continue; const P = [], N = [], U = [], C = [], ix = [], total = balls.reduce((s, b) => s + b[3] * b[4], 0), n = kind === 'bush' ? (phone ? 70 : 220) : (phone ? 150 : 640), size = kind === 'bush' ? 0.4 : phone ? 0.21 : 0.135;
    for (const [bx, by, bz, r, h] of balls) for (let i = 0, m = Math.round(n * r * h / total); i < m; i++) {
      const y = 1 - 2 * (i + 0.5) / m, a = i * 2.39996 + v * 2 + R(), q = Math.sqrt(1 - y * y), d = [Math.cos(a) * q, y, Math.sin(a) * q], k = 0.8 + R() * 0.3, p = [bx + d[0] * r * k, Math.max(0.05, by + d[1] * h * k), bz + d[2] * r * k], t = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).addScaledVector(new THREE.Vector3(...d), 1.1).normalize(), u = new THREE.Vector3(0, 1, 0).cross(t).normalize(), w = t.clone().cross(u), s = size * (0.75 + R() * 0.5), o = P.length / 3, shade = (0.42 + 0.58 * Math.min(1, Math.max(0, (p[1] - (kind === 'bush' ? 0 : 0.3)) * 1.7))) * (0.8 + R() * 0.3), nn = new THREE.Vector3(p[0], (p[1] - 0.5) * 0.9 + 0.25, p[2]).normalize().lerp(new THREE.Vector3(...d), 0.5).normalize();
      for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(p[0] + (u.x * e + w.x * f) * s / 2, p[1] + (u.y * e + w.y * f) * s / 2, p[2] + (u.z * e + w.z * f) * s / 2); N.push(nn.x, nn.y, nn.z); U.push((e + 1) / 2, (f + 1) / 2); C.push(shade, shade, shade); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setIndex(ix);
    const core = mergeGeometries(balls.map(([x, y, z, r, h]) => new THREE.IcosahedronGeometry(1, 2).scale(r * 0.8, h * 0.8, r * 0.8).translate(x, y, z))), crown = new THREE.InstancedMesh(geo, leaf, mine.length), heart = new THREE.InstancedMesh(core, new THREE.MeshStandardMaterial({ color: '#1d2a14', roughness: 1, envMapIntensity: 0.3 }), mine.length), trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.032, 0.55, 9).translate(0, 0.27, 0), bark, mine.length), o = new THREE.Object3D();
    mine.forEach((t, i) => { const w = t.h * (0.9 + R() * 0.25); o.position.set(t.x, -0.1, t.z); o.rotation.y = R() * 6.3; o.scale.set(w, t.h, w); o.updateMatrix(); for (const m of [crown, heart, trunk]) m.setMatrixAt(i, o.matrix); crown.setColorAt(i, new THREE.Color(TONE[kind][Math.floor(R() * TONE[kind].length)]).multiplyScalar(1.35 + R() * 0.35)); });
    for (const m of [crown, heart, trunk]) { m.castShadow = m !== heart; m.receiveShadow = m === trunk; m.frustumCulled = false; if (m !== trunk || kind !== 'bush') G.add(m); }
  }
}

export function buildStadium(G, assets, quality) {
  const R = rng(77), phone = quality === 'phone', lay = (w, d, mat, x, z, y) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat); o.position.set(x, y, z); o.receiveShadow = true; G.add(o); return o; };
  const tar = (() => { const [c, g] = canvas(512, 512); g.fillStyle = '#8b8a88'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 26000; i++) { const v = 90 + R() * 110 | 0; g.fillStyle = `rgba(${v},${v},${v},0.5)`; g.fillRect(R() * 512, R() * 512, 1.6, 1.6); } const t = texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  const pale = tar;
  const earth = (color, rep, map = pale) => { const t = map?.clone(); if (t) { t.repeat.set(...rep); t.needsUpdate = true; } return new THREE.MeshStandardMaterial({ map: t || null, color: new THREE.Color(color).multiplyScalar(1), roughness: 0.95, envMapIntensity: 0.5 }); };
  // Ground: dry grass and earth, clay paths, paving
  lay(700, 700, earth('#ddc79c', [170, 170]), 0, 60, -0.14); lay(170, 9, earth('#eebd9a', [80, 4]), 40, 109.5, -0.08); lay(6, 130, earth('#eebd9a', [3, 60]), 124, 45, -0.09); lay(10, 170, earth('#ecc9a8', [5, 80]), -50, 30, -0.09);
  lay(8, 118, earth('#d6d3cf', [3, 40], tar), 41, 50, -0.04); lay(6, 118, earth('#bdbcbc', [2, 40], tar), -40, 50, -0.04); lay(120, 46, earth('#e4dccd', [40, 15], tar), 0, -35, -0.08); lay(300, 9, earth('#8f8f92', [100, 3], tar), 0, -72, -0.07);
  const detail = fibres(R); const main = turf(74, 112, PITCH.half, PITCH.long, 6, phone ? 18 : 36, detail, R); main.position.set(0, 0, 50); G.add(main); const left = turf(76, 122, 31, PITCH.long, 8, phone ? 8 : 16, detail, R, true); left.position.set(83, 0, 53); G.add(left);
  // Goals
  const steel = new THREE.MeshStandardMaterial({ color: '#f1f1ee', roughness: 0.35 }), big = frame(GOAL.half, GOAL.high, GOAL.deep, 0.06), net = new Net(phone ? 0.28 : 0.22);
  for (const [x, z, a, n] of [[0, 0, 0, net], [0, 100, Math.PI, null], [83, 0, 0, null], [83, 100, Math.PI, null]]) { const o = new THREE.Mesh(big, steel); o.position.set(x, 0, z); o.rotation.y = a; o.castShadow = true; o.add((n || new Net(0.2)).lines); G.add(o); }
  const small = frame(2.5, 2, 1.4, 0.05); for (const [x, z, a] of [[35.5, 25, 1], [35.5, 75, 1], [-35.5, 22, -1], [-35.5, 74, -1], [47.5, 30, -1], [47.5, 76, -1]]) { const o = new THREE.Mesh(small, steel); o.position.set(x, 0, z); o.rotation.y = -a * Math.PI / 2; o.castShadow = true; G.add(o); }

  const P = new Parts(), WHITE = '#dcdcd8', ROOF = '#a9cdb0', GREY = '#8c8d90';
  // Floodlights
  for (const [x, z, a] of [[41, 18, 0], [41, 82, 0], [-41.5, 26, 0], [-41.5, 80, 0], [123, 20, 0], [123, 82, 0]]) { P.pole(0.22, 17, '#a9adb0', x, z, 0, 0.11); P.box(0.18, 0.18, 3.4, GREY, x, 16.6, z); for (const k of [-1.3, -0.45, 0.45, 1.3]) for (const s of [-1, 1]) P.box(0.3, 0.55, 0.6, '#e9ecef', x + s * 0.28, 16.7, z + k); }
  // Dugouts with a bench, on the path between the pitches
  for (const z of [43, 57]) { // white shells with a rounded back and a long window
    P.add(new THREE.CylinderGeometry(1.5, 1.5, 7, 20, 1, true, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.6, 1), '#f1f4f6', 38.1, 1.2, z);
    P.box(0.07, 1.2, 7, '#f1f4f6', 39.58, 0, z).box(0.03, 0.5, 5.6, '#7fb4d8', 39.53, 0.6, z).box(0.5, 0.08, 6.6, '#2b5fa8', 39.1, 0.45, z); for (const k of [-3.5, 3.5]) P.box(1.5, 1.7, 0.07, '#f1f4f6', 38.85, 0, z + k); for (let k = -3; k <= 3; k += 1.5) P.box(0.4, 0.45, 0.06, GREY, 39.1, 0, z + k);
  }
  P.box(1.6, 2.1, 2.4, WHITE, 39, 0, 50);
  for (const z of [30, 35, 66, 71]) P.box(0.6, 0.45, 1.6, '#b9b7b2', 40.5, 0, z);
  // Handrail along the match pitch, and the dark panels behind the far goal
  for (const x of [-36.8, 36.8]) { for (let z = -4; z <= 104; z += 3) if (x < 0 || z < 38 || z > 62) P.pole(0.03, 1.05, '#d9dcdc', x, z); for (const [a, b] of x < 0 ? [[-4, 104]] : [[-4, 38], [62, 104]]) P.box(0.05, 0.05, b - a, '#d9dcdc', x, 1.03, (a + b) / 2); }
  for (let i = 0; i < 14; i++) P.box(2.5, 1.9 + R() * 0.1, 0.08, ['#5b5048', '#665a50', '#4f4640'][i % 3], 17 - i * 2.6, 0, 106.3);
  // The low building beside the pitch: brick, white rim, solar panels at its far end
  P.box(14, 3.7, 42, '#8a4a38', -60, 0, 72).box(15, 0.6, 43, '#d3d8df', -60, 3.7, 72).box(13.2, 0.1, 41, '#6f7074', -60, 4.28, 72); for (let z = 56; z < 90; z += 5) P.box(5, 0.5, 2.2, '#9a9b9c', -57.6, 4.3, z).box(3, 0.4, 2, '#8a8b8d', -63, 4.3, z + 2); for (let i = 0; i < 5; i++) P.add(new THREE.BoxGeometry(2.4, 0.08, 3).rotateX(-0.4), '#223a78', -65 + i * 2.6, 5, 91);
  for (let z = 55; z < 91; z += 4) P.box(0.1, 1.2, 2.2, '#2a333d', -52.95, 1.5, z);
  P.box(4, 2.6, 6, '#a5d3d0', -70, 0, 95);
  // The sports hall with its green roof
  P.hall(46, 58, 8, 4.5, '#7e3f35', ROOF, -92, 10, 0, '#8b4a3e').box(8, 4, 50, '#8d4639', -65, 0, 12).box(8.6, 0.35, 50.6, '#6c6d71', -65, 4, 12); for (let z = -8; z < 32; z += 6) P.box(1.6, 0.5, 2, '#c9c9c4', -65, 4.3, z);
  // Behind the far goal: hall with a wooden gable, the dome, club house, white industrial buildings
  P.hall(36, 44, 7, 5, '#d9d7cd', ROOF, 84, 158, 0, '#8d8373');
  const dome = (r, l, x, z) => { P.add(new THREE.CylinderGeometry(r, r, l, 40, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 0.8, 1), '#eceff1', x, 0, z).add(new THREE.CylinderGeometry(r + 0.06, r + 0.06, 1.8, 40, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 0.8, 1), '#2ec4c0', x, 0, z - l / 2 + 0.9).add(new THREE.CircleGeometry(r, 40, 0, Math.PI).rotateY(Math.PI).scale(1, 0.8, 1), '#35b9b2', x, 0, z - l / 2); }; dome(10, 38, 6, 145);
  P.box(17, 3.4, 14, '#8a5a48', -36, 0, 141).box(19, 0.5, 16, '#6d6a80', -36, 3.4, 141);
  for (const [x, w, h] of [[70, 60, 9], [5, 62, 10], [-62, 58, 9]]) { P.box(w, h, 34, '#e2e4e6', x, 0, 214); for (let k = -w / 2 + 4; k < w / 2 - 2; k += 6) P.box(4, 1.4, 0.1, '#33557f', x + k, h - 3, 196.9).box(4, 1.4, 0.1, '#33557f', x + k, h - 6.4, 196.9); }
  // Behind Olivier: red-tiled houses across the road
  for (let i = 0; i < 16; i++) { const w = 9 + R() * 4; P.hall(w, 10 + R() * 5, 4.5 + R() * 2.2, 2.2, ['#e8dfd0', '#efe9df', '#dcc3a8', '#e6cdbb'][i % 4], ['#b5533a', '#a8492f', '#c06a4a'][i % 3], -120 + i * 16 + R() * 5, -92 - R() * 16, R() < 0.5 ? Math.PI / 2 : 0); }
  for (let i = 0; i < 13; i++) if (i % 4 !== 3) { const x = -34 + i * 5.4, z = i % 2 ? -52 : -40, c = ['#b9bec4', '#23272e', '#8d1f22', '#e6e6e2', '#2d4b77'][i % 5]; P.box(1.75, 0.62, 4.1, c, x, 0.3, z).box(1.5, 0.52, 2.1, '#1d2227', x, 0.9, z - 0.2).box(1.46, 0.05, 1.7, c, x, 1.41, z - 0.2); for (const a of [-0.8, 0.8]) for (const b of [-1.3, 1.3]) P.add(new THREE.CylinderGeometry(0.31, 0.31, 0.2, 16).rotateZ(Math.PI / 2), '#141414', x + a, 0.31, z + b); }
  for (let x = -40; x < 42; x += 2.7) for (const z of [-40, -52]) P.box(0.1, 0.02, 5, '#e6e4de', x, -0.07, z);
  P.box(170, 1.1, 0.25, '#cfc8ba', 0, 0, -66);
  // Dry bank behind Olivier's goal, and beyond the buildings a gravel area and a ploughed field
  P.add(new THREE.CylinderGeometry(1.6, 1.6, 76, 16, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.42, 1), '#b79f78', 0, -0.12, -8);
  lay(62, 44, earth('#f0dcc0', [20, 14], tar), -156, 104, -0.07); { const [c, g] = canvas(256, 256); g.fillStyle = '#6f5f4c'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 16) { g.fillStyle = 'rgba(40,32,24,0.5)'; g.fillRect(0, y, 256, 7); } for (let k = 0; k < 5000; k++) { g.fillStyle = R() < 0.5 ? 'rgba(150,130,100,0.35)' : 'rgba(40,32,24,0.35)'; g.fillRect(R() * 256, R() * 256, 3, 2); } const t = texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(22, 22); lay(90, 90, new THREE.MeshStandardMaterial({ map: t, roughness: 1, envMapIntensity: 0.3 }), -172, 30, -0.07); }
  const solid = P.mesh(); G.add(solid);
  // Tennis
  const red = court('#4f8078', '#a83a4c'), blue = court('#3f8fc0', '#b04a56', '#4fa070'); for (const [x, z, m] of [[50, 138, red], [32, 138, red], [-14, 140, blue], [-82, 124, red], [-100, 124, red]]) { const o = lay(18, 36, m, x, z, -0.05); o.name = 'court'; }
  lay(28, 48, new THREE.MeshStandardMaterial({ color: '#41794a', roughness: 0.95 }), -88, 76, -0.05);
  const wire = (() => { const [c, g] = canvas(64, 64); g.strokeStyle = '#2f5b48'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke(); const t = texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  for (const [x, z, w] of [[41, 119.8, 36], [-14, 121.8, 18], [-91, 105.8, 36]]) { const t = wire.clone(); t.repeat.set(w * 5, 15); const o = new THREE.Mesh(new THREE.PlaneGeometry(w, 3), new THREE.MeshStandardMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false })); o.position.set(x, 1.5, z); G.add(o); }

  // Trees: [x, z, height]
  const by = { treeA: [], treeB: [], shrubA: [], shrubB: [], shrubC: [] }, big2 = (x, z, h) => by[R() < 0.5 ? 'treeA' : 'treeB'].push([x, z, h]), bush = (x, z, h) => by[['shrubA', 'shrubB', 'shrubC'][Math.floor(R() * 3)]].push([x, z, h]);
  for (let x = 22; x > -48; x -= phone ? 7.5 : 5.4) big2(x + R() * 2, 116 + R() * 2, 7 + R() * 2.5); for (let x = 26; x < 118; x += phone ? 6 : 3.4) (R() < 0.22 ? big2(x, 118 + R() * 2, 6 + R() * 3) : bush(x, 116 + R() * 3, 2.4 + R() * 1.6));
  for (const z of [4, 9, 15, 33, 38, 43, 48, 57, 66, 74, 84, 92, 97]) big2(-45.5 + R(), z, 4 + R() * 1.6);
  for (const [x, z, h] of [[-62, 46, 10], [-68, 44, 9], [-76, 48, 11], [-54, 104, 9], [-72, 112, 13], [-66, 118, 14], [-60, 125, 12], [-108, 60, 10], [-112, 74, 11]]) big2(x, z, h);
  for (let z = 52; z < 102; z += phone ? 5 : 2.4) bush(-71.5, z, 3.6); for (let z = 66; z < 124; z += phone ? 6 : 3) bush(-122, z, 3.2); by.cedar = [[-53, 40, 14.5]];
  for (const x of [30, 14, -4]) for (const z of [-20, -27, -34, -42, -50]) R() < 0.7 ? big2(x + R() * 2, z, 4.5 + R() * 2) : bush(x, z, 1.8); for (let x = -80; x < 110; x += phone ? 12 : 6.5) big2(x, -61 + R() * 4, 9 + R() * 5); for (let i = 0; i < (phone ? 14 : 34); i++) big2(-140 + R() * 280, -84 - R() * 46, 7 + R() * 6);
  for (let i = 0; i < (phone ? 16 : 40); i++) big2(-150 + i * (phone ? 18 : 7.4), 176 + R() * 16, 9 + R() * 6); for (let i = 0; i < (phone ? 8 : 18); i++) { big2(-128 - R() * 30, -20 + R() * 180, 9 + R() * 6); big2(140 + R() * 30, -20 + R() * 180, 9 + R() * 6); }
  const all = Object.entries(by).flatMap(([k, l]) => l.map((t) => [k, ...t]));
  leafy(all.filter(([k]) => /tree/.test(k)).map(([k, x, z, h]) => ({ kind: h > 11.5 && k === 'treeA' ? 'cedar' : 'round', x, z, h })).concat(by.cedar.map(([x, z, h]) => ({ kind: 'cedar', x, z, h })), all.filter(([k]) => /shrub/.test(k)).map(([, x, z, h]) => ({ kind: 'bush', x, z, h }))), G, R, phone);
  // Soft shade under the trees that are too far for real shadows
  { const [c, g] = canvas(128, 128), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(12,16,20,0.6)'); q.addColorStop(0.5, 'rgba(12,16,20,0.42)'); q.addColorStop(1, 'rgba(12,16,20,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), all.length), o = new THREE.Object3D(); all.forEach(([, x, z, h], i) => { o.position.set(x, -0.02, z); o.scale.set(h * 0.85, 1, h * 0.85); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; G.add(m); }
  // A summer sky with a few clouds
  const sky = new THREE.Mesh(new THREE.SphereGeometry(390, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { gain: { value: phone ? 1 : 1.15 } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform float gain; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
    float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
    void main(){ vec3 v = normalize(d); float y = max(v.y,0.); vec3 c = mix(vec3(.62,.74,.86), vec3(.13,.32,.68), pow(y,.45)); vec2 p = v.xz/(y+.12)*1.1; float q = fbm(p+fbm(p*1.7)*.5), k = smoothstep(.52,.78,q)*smoothstep(.02,.2,v.y); c = mix(c, mix(vec3(.78,.82,.88), vec3(1.1,1.08,1.04), smoothstep(.5,.75,fbm(p+vec2(.12,.08))-q+.62)), k*.85); gl_FragColor = vec4(c*gain,1.); #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`.replace('1.); #include', '1.);\n#include') })); sky.renderOrder = -5; sky.frustumCulled = false; G.add(sky);
  return { net, update(dt, cam) { net.update(dt); sky.position.set(cam.x, 0, cam.z); } };
}
