// Draws the fun of the race: ramps, pyramids of bakery boxes, floating croissants, and the one Olivier throws. Rules are in fun.js.
import * as THREE from 'three';
import { RAMP, RAMPS, STACKS, SNACKS } from './fun.js';

const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const grain = (g, w, h, n, tone) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${tone},${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 8 + Math.random() * 70); } };
function deck() { // planks across the ramp, scuffed by tyres, with painted arrows
  return canvas(512, 768, (g, w, h) => {
    for (let y = 0; y < 14; y++) { const v = 118 + Math.random() * 46; g.fillStyle = `rgb(${v},${v * 0.78},${v * 0.54})`; g.fillRect(0, y * h / 14, w, h / 14); g.fillStyle = 'rgba(25,16,8,.75)'; g.fillRect(0, y * h / 14, w, 3); for (const x of [26, w - 34]) { g.fillStyle = '#4a4744'; g.fillRect(x, (y + 0.45) * h / 14, 7, 7); } }
    g.save(); g.rotate(Math.PI / 2); g.translate(0, -w); grain(g, h, w, 2600, '40,24,10'); g.restore();
    g.fillStyle = 'rgba(244,178,40,.88)'; for (let i = 0; i < 3; i++) { const y = h * (0.86 - i * 0.3), a = 80; g.beginPath(); g.moveTo(w / 2, y - a); g.lineTo(w / 2 + 120, y + 10); g.lineTo(w / 2 + 120, y + 62); g.lineTo(w / 2, y - 26); g.lineTo(w / 2 - 120, y + 62); g.lineTo(w / 2 - 120, y + 10); g.fill(); }
    for (const x of [w * 0.24, w * 0.76]) { const q = g.createLinearGradient(x - 45, 0, x + 45, 0); q.addColorStop(0, 'rgba(20,18,16,0)'); q.addColorStop(0.5, 'rgba(20,18,16,.5)'); q.addColorStop(1, 'rgba(20,18,16,0)'); g.fillStyle = q; g.fillRect(x - 45, 0, 90, h); }
  });
}
const stripes = () => canvas(512, 128, (g, w, h) => { g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, w, h); g.fillStyle = '#b3231b'; for (let x = -h; x < w + h; x += 128) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 64, h); g.lineTo(x + 64 + h, 0); g.lineTo(x + h, 0); g.fill(); } grain(g, w, h, 500, '30,20,10'); });
const card = () => canvas(256, 256, (g, w, h) => {
  g.fillStyle = '#b98a55'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 4) { g.fillStyle = `rgba(80,50,20,${0.03 + Math.random() * 0.05})`; g.fillRect(x, 0, 2, h); }
  g.fillStyle = 'rgba(222,196,150,.75)'; g.fillRect(0, h * 0.44, w, 30); g.strokeStyle = 'rgba(70,42,16,.5)'; g.lineWidth = 5; g.strokeRect(2, 2, w - 4, h - 4);
  g.fillStyle = '#5a2c12'; g.textAlign = 'center'; g.font = '700 31px Georgia,serif'; g.fillText('BOULANGERIE', w / 2, 60, w - 30); g.font = '700 26px Georgia,serif'; g.fillText('LA DODUE', w / 2, 92); g.font = '64px serif'; g.fillText('🥐', w / 2, 212);
});
const jam = () => canvas(256, 256, (g) => { for (let i = 0; i < 26; i++) { const a = Math.random() * 7, r = i < 8 ? Math.random() * 34 : 40 + Math.random() * 74, q = i < 8 ? 34 + Math.random() * 26 : 4 + Math.random() * 15; g.fillStyle = `rgba(${130 + Math.random() * 50 | 0},${8 + Math.random() * 18 | 0},22,.94)`; g.beginPath(); g.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, q, q * 0.8, a, 0, 7); g.fill(); } });

const M = new THREE.Object3D(), A = new THREE.Vector3();
const BOX = 0.62, PILE = [[4, 0], [3, 1], [2, 2], [1, 3]].flatMap(([n, y]) => Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * 0.68, y]));
const LOAVES = 7;

export class Stunts {
  /** level: height of the ground at (x, z). croissant: [{geometry, material}] */
  constructor(track, level, croissant, group) {
    this.track = track; this.level = level; const add = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; group.add(o); return o; };
    // Ramps follow the road under them
    const top = new THREE.MeshStandardMaterial({ map: deck(), roughness: 0.85, side: THREE.DoubleSide }), side = new THREE.MeshStandardMaterial({ map: stripes(), roughness: 0.6, side: THREE.DoubleSide }), pole = new THREE.MeshStandardMaterial({ color: '#d9d5ca', roughness: 0.5 }), flag = new THREE.MeshStandardMaterial({ color: '#f07818', roughness: 0.7, side: THREE.DoubleSide }), N = 8;
    this.flags = [];
    for (const r of RAMPS) {
      const pos = [], uv = [], ix = [], wall = [], wuv = [], wix = [];
      for (let i = 0; i <= N; i++) {
        const k = i / N, h = k * RAMP.high + 0.03;
        for (const e of [-1, 1]) { const p = track.at(r.s + k * RAMP.long, r.d + e * RAMP.half), y = level(p.x, p.z); pos.push(p.x, y + h, p.z); uv.push((e + 1) / 2, k); wall.push(p.x, y + h, p.z, p.x, y - 0.1, p.z); wuv.push(k * 2.4, h * 0.6, k * 2.4, 0); }
        if (i < N) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); for (const e of [0, 2]) { const b = i * 4 + e; wix.push(b, b + 1, b + 4, b + 1, b + 5, b + 4); } }
      }
      const b = N * 4, q = wall.length / 3; for (let k = 0; k < 4; k++) { wall.push(...wall.slice((b + k) * 3, (b + k) * 3 + 3)); wuv.push(k < 2 ? 0 : 1.7, k % 2 ? 0 : 0.56); } wix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); // the high end
      const make = (p, u, q, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(q); g.computeVertexNormals(); add(g, m); }; make(pos, uv, ix, top); make(wall, wuv, wix, side);
      for (const e of [-1, 1]) { const p = track.at(r.s + RAMP.long - 0.1, r.d + e * (RAMP.half + 0.06)), y = level(p.x, p.z); add(new THREE.CylinderGeometry(0.03, 0.03, 2.7, 10), pole).position.set(p.x, y + 1.35, p.z); const f = add(new THREE.PlaneGeometry(0.75, 0.42, 8, 1).translate(0.38, 0, 0), flag); f.position.set(p.x, y + 2.46, p.z); f.rotation.y = p.rot + Math.PI / 2; this.flags.push(f); }
    }
    // Pyramids of boxes, with bread inside
    const many = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; group.add(o); return o; };
    this.boxes = many(new THREE.BoxGeometry(BOX, BOX, BOX), new THREE.MeshStandardMaterial({ map: card(), roughness: 0.9 }), STACKS.length * PILE.length);
    this.bread = many(new THREE.CapsuleGeometry(0.05, 0.5, 4, 10), new THREE.MeshStandardMaterial({ color: '#c98a45', roughness: 0.75 }), STACKS.length * LOAVES);
    this.piles = STACKS.map((q) => { const p = track.at(q.s, q.d); return { ...q, x: p.x, z: p.z, rot: p.rot, y: level(p.x, p.z), t: 0, burst: false, bits: [] }; });
    // Croissants
    this.snack = croissant.map((p) => many(p.geometry, p.material, SNACKS.length)); this.spots = SNACKS.map((q) => { const p = track.at(q.s, q.d); return { x: p.x, y: level(p.x, p.z) + q.h, z: p.z }; });
    const one = () => { const g = new THREE.Group(); for (const p of croissant) { const m = new THREE.Mesh(p.geometry, p.material); m.castShadow = true; g.add(m); } return g; };
    this.flying = one(); this.flying.scale.setScalar(4); this.flying.visible = false; group.add(this.flying);
    // A croissant full of jam on their front and rear windows
    const smear = new THREE.MeshPhysicalMaterial({ map: jam(), transparent: true, roughness: 0.2, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 });
    this.splats = [[0.05, 1.12, 0.5, 0.7], [0, 1.17, -1.83, -0.75]].map(([x, y, z, tilt]) => { const g = new THREE.Group(), s = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), smear), c = one(); s.rotation.x = -Math.PI / 2; c.scale.setScalar(3.6); c.position.set(0.05, 0.05, 0); g.add(s, c); g.position.set(x, y, z); g.rotation.x = tilt; g.visible = false; return g; });
    this.reset();
  }
  attach(body) { for (const s of this.splats) body.add(s); }
  reset() { for (const p of this.piles) { p.burst = false; this.stack(p); } this.boxes.instanceMatrix.needsUpdate = this.bread.instanceMatrix.needsUpdate = true; }
  stack(p) {
    const i0 = this.piles.indexOf(p); p.bits = [];
    PILE.forEach(([x, y], k) => { M.position.set(p.x - Math.cos(p.rot) * x, p.y + (y + 0.5) * BOX, p.z + Math.sin(p.rot) * x); M.rotation.set(0, p.rot + Math.PI + Math.sin(k * 7 + i0) * 0.13, 0); M.scale.setScalar(1); M.updateMatrix(); this.boxes.setMatrixAt(i0 * PILE.length + k, M.matrix); p.bits.push({ mesh: this.boxes, i: i0 * PILE.length + k, r: BOX / 2, pos: M.position.clone(), rot: M.rotation.clone() }); });
    M.scale.setScalar(0); M.updateMatrix(); for (let k = 0; k < LOAVES; k++) { this.bread.setMatrixAt(i0 * LOAVES + k, M.matrix); p.bits.push({ mesh: this.bread, i: i0 * LOAVES + k, r: 0.05, pos: new THREE.Vector3(p.x, p.y + 0.6 + k * 0.2, p.z), rot: new THREE.Euler(k, k * 2, 0) }); }
  }
  burst(i, v) {
    const p = this.piles[i]; p.burst = true; p.t = 0; const fx = Math.sin(p.rot), fz = Math.cos(p.rot), rnd = (a) => (Math.random() - 0.5) * a;
    for (const b of p.bits) { const k = 0.35 + Math.random() * 0.65, s = rnd(11); b.v = new THREE.Vector3(fx * v * k + fz * s, 3 + Math.random() * 6.5, fz * v * k - fx * s); b.w = [rnd(14), rnd(14), rnd(14)]; }
  }
  /** One frame. from: where the throw starts; body: their car. */
  update(dt, now, race, from, body) {
    for (const f of this.flags) { const q = f.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, Math.sin(now * 9 - q.getX(i) * 7 + f.id) * 0.09 * q.getX(i)); q.needsUpdate = true; }
    let moved = false;
    this.piles.forEach((p, i) => {
      if (!p.burst) return; moved = true; p.t += dt;
      if (!race.stacks[i]) { p.burst = false; return this.stack(p); }
      if (p.t > 4) return;
      for (const b of p.bits) {
        b.v.y -= 12 * dt; b.pos.addScaledVector(b.v, dt); b.rot.x += b.w[0] * dt; b.rot.y += b.w[1] * dt; b.rot.z += b.w[2] * dt;
        if (b.v.y < 0 && b.pos.y < p.y + 1.5) { const g = this.level(b.pos.x, b.pos.z) + b.r; if (b.pos.y < g) { b.pos.y = g; b.v.y = b.v.y < -2 ? -b.v.y * 0.35 : 0; b.v.x *= 0.7; b.v.z *= 0.7; for (let k = 0; k < 3; k++) b.w[k] *= 0.6; } }
        M.position.copy(b.pos); M.rotation.copy(b.rot); M.scale.setScalar(1); M.updateMatrix(); b.mesh.setMatrixAt(b.i, M.matrix);
      }
    });
    if (moved) this.boxes.instanceMatrix.needsUpdate = this.bread.instanceMatrix.needsUpdate = true;
    this.spots.forEach((p, i) => { M.position.set(p.x, p.y + Math.sin(now * 2.4 + i) * 0.07, p.z); M.rotation.set(0.5, now * 1.8 + i, 0); M.scale.setScalar(race.eaten[i] ? 0 : 5); M.updateMatrix(); for (const s of this.snack) s.setMatrixAt(i, M.matrix); }); for (const s of this.snack) s.instanceMatrix.needsUpdate = true;
    const f = race.flight; this.flying.visible = !!f;
    if (f) { const k = Math.min(1, f.t / f.T); A.set(0, 1.25, -1.2); if (!f.hit) A.set(3, 0, 9); body.localToWorld(A); this.flying.position.copy(from).lerp(A, k); this.flying.position.y += Math.sin(k * Math.PI) * 1.7; this.flying.rotation.set(now * 13, now * 9, 0); }
    for (const s of this.splats) s.visible = race.them.blind > 0;
  }
}
