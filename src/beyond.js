// What lies past the second pitch, as in Mathieu's pictures: a dry bank, a ploughed field, a white track with tiled houses
// and gardens on its left, a yard with caravans on its right, hedges, more fields with heaps of earth, greenhouses,
// white blocks of flats, and wooded hills all along the horizon. x grows away from the pitches; seen from them, left is -z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const TRACK = [[124, -17], [139, -6], [156, 5], [172, 14], [186, 21], [206, 22], [226, 14], [262, 6], [330, 0]];
/** Distance from a point to the white track. */
const toTrack = (x, z) => { let d = 1e9; for (let i = 0; i + 1 < TRACK.length; i++) { const [a, b] = TRACK[i], [c, e] = TRACK[i + 1], k = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (e - b)) / ((c - a) ** 2 + (e - b) ** 2))); d = Math.min(d, Math.hypot(x - a - (c - a) * k, z - b - (e - b) * k)); } return d; };

/** Walls with a window every three metres, one mesh for all of them. */
class Facades {
  constructor() { this.list = []; }
  add(w, h, d, color, x, z, ry = 0, y = 0) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), U = g.attributes.uv, N = g.attributes.normal, nw = Math.max(1, Math.round(w / 3)), nd = Math.max(1, Math.round(d / 3)), nh = Math.max(1, Math.round(h / 2.8)), c = new THREE.Color(color), a = new Float32Array(U.count * 3);
    for (let i = 0; i < U.count; i++) { if (Math.abs(N.getY(i)) > 0.5) U.setXY(i, 0.02, 0.02); else U.setXY(i, U.getX(i) * (Math.abs(N.getX(i)) > 0.5 ? nd : nw), U.getY(i) * nh); a.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.rotateY(ry).translate(x, y + h / 2 - 0.1, z); this.list.push(g);
  }
  mesh(phone) {
    const [c, g] = canvas(256, 256); g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(90,80,66,${Math.random() * 0.05})`; g.fillRect(Math.random() * 256, Math.random() * 200, 2 + Math.random() * 5, 30 + Math.random() * 60); }
    g.fillStyle = '#cfcac0'; g.fillRect(74, 194, 108, 9); g.fillStyle = '#f8f7f3'; g.fillRect(78, 66, 100, 128); const q = g.createLinearGradient(0, 72, 0, 190); q.addColorStop(0, '#1c2429'); q.addColorStop(0.6, '#3a4a55'); q.addColorStop(1, '#27323a'); g.fillStyle = q; g.fillRect(84, 72, 40, 116); g.fillRect(132, 72, 40, 116); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(84, 72, 88, 10);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; const o = new THREE.Mesh(mergeGeometries(this.list), new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.85, envMapIntensity: 0.9, emissive: '#fff6ea', emissiveMap: t, emissiveIntensity: phone ? 0.16 : 0.24 })); o.castShadow = o.receiveShadow = true; return o;
  }
}

/** Far wooded hills with roofs among the trees, painted once and wrapped round the horizon; highest past the second pitch. */
function hills(R, phone) {
  const W = phone ? 4096 : 8192, H = 512, [c, g] = canvas(W, H), S = W / 8192, TOP = 150, r = 330, up = 58, down = 34, at = (m) => H * (up - m) / (up + down); // m: metres above the ground at that distance
  const wave = (u, k) => Math.sin(u * 6.283 * k + k * 1.7), crest = (u, l) => { let d = Math.abs(u - 0.25); d = Math.min(d, 1 - d); const big = Math.exp(-((d / 0.17) ** 2)); return (l ? 9 + 13 * big : 15 + 24 * big) * (1 + 0.13 * wave(u, 5 + l) + 0.09 * wave(u, 11 + l * 2) + 0.05 * wave(u, 23)); };
  for (const l of [0, 1]) { // the far ridge first, then a nearer and greener one
    const base = l ? [84, 104, 74] : [122, 143, 150], n = (l ? 46000 : 60000) * (phone ? 0.45 : 1); g.fillStyle = `rgb(${base})`; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 4) g.lineTo(x, at(crest(x / W, l))); g.lineTo(W, H); g.fill();
    for (let i = 0; i < n; i++) { const k = i / n, u = R(), h = crest(u, l) * (1 - k * 1.05), v = (R() - 0.5) * 34 + (R() < 0.12 ? 26 : 0), s = (l ? 2 + 3.4 * k + R() * 2.4 : 2.2 + 2.4 * k + R() * 2) * (phone ? 0.8 : 1), haze = l ? 0.36 - 0.1 * k : 0.62 - 0.12 * k; const m = [70 + v + R() * 14, 92 + v, 50 + v * 0.5].map((q, j) => q + ([150, 172, 190][j] - q) * haze); g.fillStyle = `rgb(${m.map((q) => q | 0)})`; g.beginPath(); g.ellipse(u * W, at(h), s * 1.25, s, 0, 0, 7); g.fill();
      if (R() < (l ? 0.03 : 0.012)) { const w = (5 + R() * 9) * S, q = (3 + R() * 2.5), y = at(h); g.fillStyle = R() < 0.75 ? '#dcd8ce' : '#cbbfae'; g.fillRect(u * W, y - q, w, q); g.fillStyle = ['#b98672', '#c29480', '#ab7a68'][i % 3]; g.fillRect(u * W - 1, y - q - 2, w + 2, 2.4); } }
    if (l) { const q = g.createLinearGradient(0, at(15), 0, at(0)); q.addColorStop(0, 'rgba(158,176,186,0)'); q.addColorStop(1, 'rgba(158,176,186,0.75)'); g.fillStyle = q; g.fillRect(0, at(15), W, at(0) - at(15)); g.fillStyle = 'rgb(158,176,186)'; g.fillRect(0, at(0), W, H); }
    if (l) for (let i = 0; i < 60; i++) { const u = 0.25 + (R() - 0.5) * 0.36, w = (22 + R() * 46) * S, q = 9 + R() * 17, y = at(crest(u, 1) * (0.25 + R() * 0.55)); g.fillStyle = ['#dfe1e0', '#d3d6d8', '#e6e2d8'][i % 3]; g.fillRect(u * W, y - q, w, q); g.fillStyle = 'rgba(96,112,126,0.55)'; for (let a = 3; a < q - 1; a += 4) g.fillRect(u * W + 1, y - q + a, w - 2, 1.3); } // blocks of flats of the town
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, up + down, 96, 1, true).translate(0, (up - down) / 2, 0), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, alphaTest: 0.5, depthWrite: false, fog: false, color: new THREE.Color(phone ? 1.05 : 1.3, phone ? 1.05 : 1.3, phone ? 1.05 : 1.3) })); m.renderOrder = -4; m.frustumCulled = false; return m;
}

/** Adds everything; `by` receives the trees ([x, z, height] in lists named after their kind). Returns the hills, which follow the camera. */
export function beyond(G, { R, phone, T, soil, P, TILE, SEAM, house, by, WALL, CLAY, SHUT }) {
  let layer = 0; const patch = (points, mat, y) => { const s = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z))), o = new THREE.Mesh(new THREE.ShapeGeometry(s, 8).rotateX(-Math.PI / 2), mat); mat.polygonOffset = true; mat.polygonOffsetFactor = mat.polygonOffsetUnits = -(++layer); o.position.y = y; o.receiveShadow = true; G.add(o); return o; };
  const ribbon = (line, w) => { const L = [], Q = []; line.forEach(([x, z], i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * w / 2, nz = (b[0] - a[0]) / l * w / 2; L.push([x + nx, z + nz]); Q.unshift([x - nx, z - nz]); }); return [...L, ...Q]; };
  const ploughed = (o) => soil(T, 'dirt', 'dirt', { size: 4.2, mix: 0.45, ...o }), straw = (o) => soil(T, 'grass', 'dirt', { tint: '#f0dc9c', tintB: '#f2dcb4', size: 3.4, mix: 0.42, flat: 0.35, ...o });
  // Bank, fields and track
  patch([[121.2, -9], [126.8, -9], [127, 30], [126.6, 70], [127.2, 106], [121.2, 106]], soil(T, 'dirt', 'dirt', { tint: '#ffd2b4', tintB: '#f2c6a8', size: 2.7, mix: 0.4, flat: 0.35 }), -0.085);
  patch([[126.5, -8], [137, -4], [135, 30], [134, 97], [150, 128], [126.5, 128]], straw({ tintB: '#f4dfc2', mix: 0.5 }), -0.1);
  patch([[136, -1], [156, 11], [172, 20], [186, 27], [187, 60], [184, 93], [134, 96], [134, 40]], ploughed({ tint: '#8f8076', tintB: '#77706a', plough: 1 }), -0.1);
  patch([[157.5, 12], [161, 14], [162, 94], [158.5, 94]], straw({ tint: '#d8cbb0', size: 3.5 }), -0.09);
  patch([[188, 26], [212, 28], [214, 92], [187, 94]], straw({ size: 3.6 }), -0.1); patch([[212, 26], [262, 12], [268, 108], [214, 98]], ploughed({ tint: '#8c8274', tintB: '#7d8260', plough: 1, size: 4.4 }), -0.1); patch([[262, 12], [330, 6], [330, 112], [268, 108]], straw({ size: 3.8 }), -0.1);
  patch([[136, 98], [186, 96], [214, 100], [214, 140], [150, 138]], soil(T, 'dirt', 'dirt', { tint: '#e2dcd2', tintB: '#cfc6b8', size: 3.1, mix: 0.5, flat: 0.8 }), -0.1);
  patch(ribbon(TRACK, 4.6), soil(T, 'dirt', 'grass', { tint: '#fff3e0', tintB: '#d8c9a4', size: 2.9, mix: 0.16, flat: 0.75 }), -0.08);
  // Heaps of earth between the fields
  { const l = []; for (const [x, z, r, h] of [[216, 44, 5, 2.2], [217, 53, 6.5, 2.8], [215, 61, 4, 1.7], [218, 68, 5, 1.9], [216, 78, 4, 1.4]]) { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = 1 + 0.16 * Math.sin(a * 5 + x) * Math.cos(c * 4 + z) + 0.08 * Math.sin(b * 9 + a * 7); p.setXYZ(i, a * k * r, Math.max(-0.2, b * k * h), c * k * r); } l.push(g.translate(x, -0.1, z)); } const g = mergeGeometries(l); g.computeVertexNormals(); const o = new THREE.Mesh(g, ploughed({ tint: '#e6cdb0', tintB: '#cdb294', size: 2.7 })); o.castShadow = o.receiveShadow = true; G.add(o); }
  const side = (x) => { let i = 0; while (i < TRACK.length - 2 && x > TRACK[i + 1][0]) i++; const [a, b] = TRACK[i], [c, d] = TRACK[i + 1]; return b + (d - b) * (x - a) / (c - a); }; // where the track is; the gardens are on its left
  const F = new Facades(), homes = [], villa = (x, z, near) => { const ry = [0, Math.PI / 2, 0.25, 1.3][Math.floor(R() * 4)], w = 9 + R() * 4, d = 8 + R() * 3, h = R() < 0.55 ? 5.6 : 3, wall = WALL[Math.floor(R() * 5)], roof = CLAY[Math.floor(R() * 3)]; homes.push([x, z]); if (near) return house(x, z, ry, w, d, 5.8, wall, roof, SHUT[Math.floor(R() * 4)]); P.hall(w, d, h, 1.8, wall, roof, x, z, ry, wall, TILE); F.add(w + 0.08, h, d + 0.08, wall, x, z, ry); };
  // The houses on the left of the track, in their gardens
  for (const [x, z] of [[128, -36], [141, -25], [158, -15], [150, -44]]) villa(x, z, !phone);
  for (let x = 132; x < 320; x += phone ? 27 : 18) for (let z = -100; z < 4; z += phone ? 25 : 19) { const a = x + R() * 7, b = z + R() * 6; if (b > -62 && a < 165) continue; if (toTrack(a, b) > 12 && b < 0) villa(a, b); }
  const free = (x, z, d = 7.6) => toTrack(x, z) > 4.5 && homes.every(([a, b]) => Math.hypot(a - x, b - z) > d), big = (x, z, h) => (x > 196 || phone ? by.farA : by[R() < 0.5 ? 'treeA' : 'treeB']).push([x, z, h]), bush = (x, z, h) => (x > 200 ? by.farA : by[['shrubA', 'shrubB', 'shrubC'][Math.floor(R() * 3)]]).push([x, z, h]);
  for (let i = 0; i < (phone ? 80 : 330); i++) { const x = 122 + R() * R() * 205 + R() * 40, z = -108 + R() * 122; if (!free(x, z) || z > side(x) - 5) continue; const q = R(), h = 5 + R() * 6; if (q < 0.1) by.plum.push([x, z, h * 0.8]); else if (q < 0.24) by.cedar.push([x, z, h + 3]); else big(x, z, h); }
  for (let i = 1; i < TRACK.length - 2; i++) for (let k = 0; k < 1; k += phone ? 0.34 : 0.17) { const [a, b] = TRACK[i], [c, d] = TRACK[i + 1], x = a + (c - a) * k, z = b + (d - b) * k - 6 - R() * 2; if (free(x, z, 7)) R() < 0.4 ? big(x, z, 5 + R() * 4) : bush(x, z, 1.8 + R() * 1.6); } // hedge along the track
  for (let x = 46; x < 122; x += phone ? 7 : 3.6) { const z = -11 - R() * 1.6; if (Math.abs(x - 78) < 8 || (x < 58)) continue; R() < 0.4 ? big(x, z, 5 + R() * 3.5) : bush(x, z, 1.8 + R() * 1.4); } // trees at the short side of the second pitch
  for (const [x, z, h] of [[131, 3, 5.2], [132, 21, 4.6], [130.5, -4, 6.4]]) by.cedar.push([x, z, h]);
  // Hedges and clumps between the fields
  for (const [x, z, h] of [[188, 32, 8], [190, 37, 7], [189, 47, 8.5], [188, 52, 9], [189, 57, 8], [188, 67, 6.5], [190, 71, 7], [188, 76, 6.5], [189, 88, 9], [191, 93, 8.5], [203, 40, 8], [206, 46, 11.5], [207, 52, 8], [205, 58, 7.5], [207, 64, 8.5], [206, 70, 7], [208, 76, 7.5], [206, 90, 8], [264, 100, 6]]) { by[x > 200 || phone ? 'farA' : R() < 0.5 ? 'dense' : 'low'].push([x, z, h]); if (!phone) by[x > 200 ? 'farA' : 'low'].push([x + 1 + R() * 2, z + 2 + R() * 2, h * (0.5 + R() * 0.25)]); }
  for (let z = 14; z < 100; z += phone ? 8 : 4.2) by.farA.push([264 + R() * 6, z, 6 + R() * 5]);
  // The yard on the right: caravans, sheds, a white wall and its hedge
  P.box(0.25, 1.1, 26, '#e9e7e1', 138, 0, 112); for (let z = 96; z < 136; z += phone ? 5 : 2.8) if (z < 101 || z > 121) (R() < 0.35 ? by.low.push([135.5 + R(), z, 4 + R() * 2]) : bush(135 + R(), z, 2.2 + R() * 1.4)); for (let x = 140; x < 214; x += phone ? 7 : 4) (R() < 0.5 ? big(x, 96.5 + R() * 2, 5 + R() * 3) : bush(x, 96.5 + R(), 2.4 + R() * 1.4));
  const van = (x, z, ry) => { const put = (w, h, d, col, a, y, b) => { const c = Math.cos(ry), s = Math.sin(ry); P.add(new THREE.BoxGeometry(w, h, d), col, x + a * c + b * s, y, z - a * s + b * c, ry); }; put(2.2, 1.75, 5.6, '#eff0ee', 0, 1.35, 0); put(2, 0.22, 5.1, '#e4e6e6', 0, 2.32, 0); put(2.24, 0.16, 5.62, '#8fa3b4', 0, 1.02, 0); for (const b of [-1.7, 0.1, 1.8]) put(2.26, 0.6, 1.05, '#222b31', 0, 1.65, b); put(1.4, 0.6, 5.64, '#222b31', 0, 1.7, 0); put(1.9, 0.6, 0.65, '#16181a', 0, 0.25, -0.2); put(0.1, 0.1, 1.3, '#55595c', 0, 0.45, 3.3); };
  for (const [x, z, a] of [[146, 104, 0.4], [153, 111, 1.4], [145, 119, 1.7], [160, 103, 0.1], [166, 113, 1.2], [156, 123, 0.3], [174, 106, 1.5], [178, 120, 0.8]]) van(x, z, a); for (const [x, z] of [[163, 122], [184, 110], [196, 124]]) villa(x, z); for (let i = 0; i < (phone ? 8 : 24); i++) { const x = 142 + R() * 72, z = 126 + R() * 14; if (free(x, z)) big(x, z, 5 + R() * 5); }
  by.plum.push([128.5, 112, 8.5], [131, 118, 7.5]); by.gold.push([129.5, 105, 5.5]);
  // Workshops and trees further right
  for (const [x, z, w, d, h] of [[166, 168, 34, 18, 8], [206, 160, 26, 20, 7], [150, 200, 40, 20, 9], [196, 196, 30, 22, 8]]) { F.add(w, h, d, '#eceeee', x, z); P.box(w + 0.5, 0.5, d + 0.5, '#a9b2b8', x, h - 0.1, z); homes.push([x, z]); }
  for (let i = 0; i < (phone ? 22 : 70); i++) { const x = 128 + R() * 100, z = 142 + R() * 74; if (free(x, z, 19)) by[R() < 0.4 && !phone ? 'treeA' : 'farA'].push([x, z, 5 + R() * 6]); } for (let z = 128; z < 176; z += phone ? 7 : 4) by.farA.push([129 + R() * 4, z, 4 + R() * 4]);
  // Greenhouses: long white tunnels side by side
  for (let i = 0; i < 9; i++) P.add(new THREE.CylinderGeometry(3.9, 3.9, 74, 14, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).scale(1, 0.85, 1), i % 2 ? '#e3e8ea' : '#d6dde0', 262, -0.1, 120 + i * 7.9);
  // White blocks of flats behind the last field, the long low shop and its tree line
  for (const [x, z, w, d, h, c] of [[292, -18, 14, 34, 17, '#f0efeb'], [306, 14, 12, 24, 23, '#eceae4'], [286, 28, 13, 22, 14, '#f3f2ee'], [309, 40, 12, 26, 20, '#e8ebec'], [288, 54, 12, 16, 17, '#c9837a'], [298, 74, 16, 30, 11, '#f2f2f0'], [318, -48, 12, 40, 20, '#eeebe4'], [316, 66, 12, 20, 26, '#f1f0ec']]) { F.add(w, h, d, c, x, z); P.box(w + 0.6, 0.5, d + 0.6, '#c4c5c5', x, h - 0.1, z).box(4, 2, 4, '#d8d8d5', x, h + 0.3, z); }
  P.box(24, 7.5, 84, '#d9dcdd', 316, 0, 136).box(24.6, 1, 84.6, '#aeb6ba', 316, 7.5, 136); for (let z = 100; z < 176; z += 9) P.box(0.2, 3, 6, '#54626c', 303.9, 0.4, z);
  for (let z = -30; z < 180; z += phone ? 11 : 6) by.farA.push([276 + R() * 8, z, 5 + R() * 5]);
  G.add(F.mesh(phone)); const ring = hills(R, phone); G.add(ring); return ring;
}
