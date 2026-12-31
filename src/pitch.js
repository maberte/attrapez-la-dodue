// Draws the football match: the players, their kicks, dives and falls, the ball and the camera. The rules are in match.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Character } from './characters.js';
import { point, helmet } from './racing.js';
import { buildStadium } from './stadium.js';
import { AREA, SIDE } from './match.js';

/** The classic ball: 12 black pentagons and 20 white hexagons. */
function football() {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), d = g.createImageData(W, H), f = (1 + Math.sqrt(5)) / 2, V = [], F = [], n3 = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); };
  for (const a of [-1, 1]) for (const b of [-f, f]) V.push([0, a, b], [a, b, 0], [b, 0, a]); for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) { const e = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 2.01; if (e(V[i], V[j]) && e(V[j], V[k]) && e(V[i], V[k])) F.push(n3([0, 1, 2].map((q) => V[i][q] + V[j][q] + V[k][q]))); }
  const all = [...V.map((v) => [...n3(v), 1 / 2.327, 1]), ...F.map((v) => [...v, 1 / 2.267, 0])];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = x / W * Math.PI * 2, b = y / H * Math.PI, X = Math.sin(b) * Math.cos(a), Y = Math.cos(b), Z = Math.sin(b) * Math.sin(a); let p = -9, s = -9, k = 0; for (const q of all) { const v = (X * q[0] + Y * q[1] + Z * q[2]) / q[3] / 2.3; if (v > p) { s = p; p = v; k = q[4]; } else if (v > s) s = v; } const seam = Math.min(1, (p - s) / 0.016), v = (k ? 26 : 238) * (0.45 + 0.55 * seam), i = (y * W + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.SphereGeometry(0.115, 40, 28), new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.42, clearcoat: 0.35 })); m.castShadow = true; return m;
}
/** Turns the stock polo shirt and long shorts into a football kit: shorts end above the knee, the folded collar becomes a flat neckband. Heights below are the stock figure's, in centimetres. */
function footballCut(mesh, drop = 0.62) { // drop: how far the collar comes down, 0 to 1
  const g = mesh.geometry.clone(), B = mesh.skeleton.bones, at = (n) => new THREE.Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[B.findIndex((b) => b.name === 'Bip01_' + n)].clone().invert());
  const to = mesh.bindMatrix, back = to.clone().invert(), hip = [at('L_Thigh'), at('R_Thigh')], knee = [at('L_Calf'), at('R_Calf')], neck = at('Neck'), cm = hip[0].distanceTo(knee[0]) / 39.9, up = neck.clone().sub(hip[0].clone().add(hip[1]).multiplyScalar(0.5)).normalize(), fwd = at('L_Toe0').sub(at('L_Foot')); fwd.addScaledVector(up, -fwd.dot(up)).normalize();
  const old = g.attributes.position, U = g.attributes.uv, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, P = new Float32Array(old.count * 3), W = new Float32Array(old.count * 4), v = new THREE.Vector3(), r = new THREE.Vector3(), ramp = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const BASE = [[-9, 145.5], [-5, 148.5], [-2.4, 150.6], [1, 152.4], [4, 153], [7, 153.2]], under = (y) => { let i = 1; while (i < BASE.length - 1 && y > BASE[i][0]) i++; const [a, b] = [BASE[i - 1], BASE[i]]; return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))); };
  for (let i = 0; i < old.count; i++) {
    v.fromBufferAttribute(old, i).applyMatrix4(to); const x = U.getX(i) * 1024, y = U.getY(i) * 1024, w = [0, 1, 2, 3].map((k) => SW.getComponent(i, k));
    if ((x < 285 || x > 739) && y < 445) { // shorts above 255 on the texture, bare leg below
      const s = v.distanceToSquared(knee[0]) < v.distanceToSquared(knee[1]) ? 0 : 1, h = 49.7 + v.clone().sub(knee[s]).dot(up) / cm; let n = h;
      if (y < 255) { if (h < 72) n = 72 - (72 - h) * 0.51; } else if (h > 44) n = 44 + (h - 44) * 1.95;
      v.addScaledVector(up, (n - h) * cm);
      if (y >= 255 && h > 44) { const t = (n - 49.7) / 39.9, c = knee[s].clone().lerp(hip[s], t); r.copy(v).sub(c); r.addScaledVector(up, -r.dot(up)); v.addScaledVector(r, 0.14 * ramp((n - 46) / 16)); }
      if (n < 72 && n > 43) { const q = B.map((b) => b.name), S = 'LR'[s], T = q.indexOf(`Bip01_${S}_Thigh`), C = q.indexOf(`Bip01_${S}_Calf`), ids = [0, 1, 2, 3].map((k) => SI.getComponent(i, k)); let sum = 0; ids.forEach((b, k) => { if (b === T || b === C) { sum += w[k]; w[k] = 0; } }); const f = ramp((n - 43) / 14), free = w.map((q, k) => [q, k]).filter((q) => q[0] < 1e-4).map((q) => q[1]); if (free.length > 1) { SI.setComponent(i, free[0], T); SI.setComponent(i, free[1], C); w[free[0]] = sum * f; w[free[1]] = sum * (1 - f); } else ids.forEach((b, k) => { w[k] = SW.getComponent(i, k); }); }
    } else if ((x > 458 && x < 567 && y > 434 && y < 527) || (x > 365 && x < 668 && y > 876 && y < 900)) { // collar
      r.copy(v).sub(neck); const h = 152.1 + r.dot(up) / cm, lift = h - under(-1.2 - r.dot(fwd) / cm); if (lift > 0) v.addScaledVector(up, -drop * lift * cm);
    }
    v.applyMatrix4(back).toArray(P, i * 3); W.set(w, i * 4);
  }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); return g;
}
const part = (root, re) => { let m; root.traverse((o) => { if (o.isSkinnedMesh && re.test(o.material.name)) m ||= o; }); return m; };
/** Puts the head, cap and earbuds of one person on the body of another. Both figures share the same bones. */
function borrowHead(root, from) {
  const bones = {}; let old; root.traverse((o) => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh && /head/i.test(o.material.name)) old = o; }); if (!old) return;
  from.traverse((o) => {
    if (o.isSkinnedMesh && /head/i.test(o.material.name) && o.skeleton.bones.every((b) => bones[b.name])) { const m = new THREE.SkinnedMesh(o.geometry, o.material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; old.parent.add(m); m.bind(new THREE.Skeleton(o.skeleton.bones.map((b) => bones[b.name]), o.skeleton.boneInverses), o.bindMatrix); old.visible = false; }
    else if (o.isMesh && !o.isSkinnedMesh && o.parent.name === 'Bip01_Head') { const m = o.clone(); m.castShadow = true; bones.Bip01_Head.add(m); }
  });
}
/** Short hair that stands up: little tufts on top of the head, fixed to the head bone. */
function spikes(root, color, n) {
  root.updateMatrixWorld(true); root.traverse((m) => {
    if (!m.isSkinnedMesh || !/head/i.test(m.material.name)) return; const g = m.geometry = m.geometry.clone(), k = m.skeleton.bones.findIndex((b) => b.name === 'Bip01_Head'); if (k < 0) return;
    const to = m.skeleton.boneInverses[k].clone().multiply(m.bindMatrix), U = g.attributes.uv, ix = g.index, edge = [[0, 0.098], [0.074, 0.125], [0.113, 0.19], [0.162, 0.285], [0.2, 0.33], [0.33, 0.42], [0.5, 0.41]], line = (d) => { const i = Math.max(1, edge.findIndex(([x]) => x >= d)), [a, b] = [edge[i - 1], edge[i]]; return a[1] + (b[1] - a[1]) * (d - a[0]) / (b[0] - a[0]); };
    // The figure underneath has long hair: draw its volume in towards the skull
    const size = m.skeleton.bones[k].getWorldScale(new THREE.Vector3()).x, back = to.clone().invert(), old = g.attributes.position, P = new THREE.BufferAttribute(new Float32Array(old.count * 3), 3), mid = new THREE.Vector3(), v = new THREE.Vector3(), list = [];
    for (let i = 0; i < old.count; i++) { v.fromBufferAttribute(old, i); P.setXYZ(i, v.x, v.y, v.z); const d = line(Math.abs(U.getX(i) - 0.5)) - U.getY(i); if (d > 0 && U.getY(i) >= 0) { v.applyMatrix4(to); mid.add(v); list.push([i, v.clone(), d]); } }
    mid.divideScalar(list.length || 1); for (const [i, p, d] of list) { v.copy(mid).sub(p).setLength(0.017 / size * smooth(d / 0.07)).add(p).applyMatrix4(back); P.setXYZ(i, v.x, v.y, v.z); } g.setAttribute('position', P);
    const tri = [], V = [0, 1, 2].map(() => new THREE.Vector3()); let sum = 0; for (let i = 0; i < ix.count; i += 3) { const q = [0, 1, 2].map((e) => ix.getX(i + e)); if (!q.every((v) => U.getY(v) < line(Math.abs(U.getX(v) - 0.5)) && U.getY(v) >= 0)) continue; q.forEach((v, e) => V[e].fromBufferAttribute(P, v).applyMatrix4(to)); const no = V[1].clone().sub(V[0]).cross(V[2].clone().sub(V[0])), a = no.length(); if (a < 1e-9) continue; sum += a; tri.push([V.map((v) => v.clone()), no.normalize(), sum]); }
    if (!tri.length) return; const unit = m.skeleton.bones[k].getWorldScale(new THREE.Vector3()).x, up = new THREE.Vector3(0, 1, 0).applyQuaternion(m.skeleton.bones[k].getWorldQuaternion(new THREE.Quaternion()).invert()), mesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.0034, 0.013, 4).translate(0, 0.004, 0).scale(1 / unit, 1 / unit, 1 / unit), new THREE.MeshStandardMaterial({ color, roughness: 0.95, envMapIntensity: 0.4 }), n), o = new THREE.Object3D(), Y = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) { const r = Math.random() * sum, [v, no] = tri.find((t) => t[2] >= r); let a = Math.random(), b = Math.random(); if (a + b > 1) { a = 1 - a; b = 1 - b; } o.position.copy(v[0]).multiplyScalar(1 - a - b).addScaledVector(v[1], a).addScaledVector(v[2], b); o.quaternion.setFromUnitVectors(Y, no.clone().addScaledVector(up, no.dot(up) > 0.45 ? 0.6 : -1.6).add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.7)).normalize()); o.scale.setScalar((no.dot(up) > 0.45 ? 0.8 : 0.45) + Math.random() * 0.5); // stands up on top, lies flat on the sides
      o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }
    mesh.castShadow = true; mesh.frustumCulled = false; m.skeleton.bones[k].add(mesh);
  });
}
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, UP = new THREE.Quaternion();
const RUN = { still: 'idle', walk: ['walk', 1.4], jog: ['jog', 3.3], sprint: ['sprint', 5.6] }, RUN_U = { still: 'nervous', walk: ['walk', 1.4], jog: ['tired', 2.6], sprint: ['funny', 4] }, LIMP = { still: 'idle', walk: ['tired', 1.7], jog: ['tired', 2.6], sprint: ['tired', 3] };

export class PitchView {
  constructor(scene, assets, quality, cast) {
    const phone = quality === 'phone', G = this.group = new THREE.Group(); G.visible = false; scene.add(G); this.scene = scene; this.cast = cast; this.place = buildStadium(G, assets, quality);
    const L = { shirt: '#c22', legs: '#eee', girth: 0.22 }; this.crew = {}; this.kits = assets.kits;
    for (const n of ['adrien', 'jerome', 'lucas', 'stephan', 'mathieu']) { const p = this.crew[n] = new Character(assets.characters.player, n === 'mathieu' ? { ...L, arms: 0.02 } : L); const kit = assets.kits?.[n]; if (kit) p.root.traverse((m) => { if (m.isMesh && m.material.map) { const part = /head/i.test(m.material.name) ? 'head' : /body/i.test(m.material.name) ? 'body' : ''; if (part && kit[part]) { m.material = m.material.clone(); m.material.map = kit[part]; } } }); G.add(p.root); }
    const stock = assets.characters.player && part(assets.characters.player.scene, /body/i); this.suits = [];
    if (stock) {
      const cut = footballCut(stock), high = footballCut(stock, 0.2), bare = cut.clone(), U = cut.attributes.uv, hand = (i) => U.getY(i) > 0.868 && (U.getX(i) < 0.225 || U.getX(i) > 0.775);
      bare.setIndex(Array.from(cut.index.array).filter((_, i, l) => { const t = i - i % 3; return ![0, 1, 2].every((e) => hand(l[t + e])); })); // the keeper's hands are inside the gloves
      for (const n of ['adrien', 'jerome', 'lucas', 'stephan', 'mathieu']) part(this.crew[n].root, /body/i).geometry = n === 'lucas' ? high : n === 'mathieu' ? bare : cut; // Pat's and Olivier's necks are shorter
      const o = part(cast.olivier.root, /body/i), u = part(cast.ouou.root, /body/i), bones = {}; cast.olivier.root.traverse((b) => { if (b.isBone) bones[b.name] = b; });
      if (o && this.kits?.olivier && stock.skeleton.bones.every((b) => bones[b.name])) { // Olivier's own body is a suit: he borrows the footballers' one
        const mat = stock.material.clone(); mat.map = this.kits.olivier.body;
        const m = new THREE.SkinnedMesh(high, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.visible = false; o.parent.add(m); m.bind(new THREE.Skeleton(stock.skeleton.bones.map((b) => bones[b.name]), stock.skeleton.boneInverses), stock.bindMatrix); this.suits.push((on) => { o.visible = !on; m.visible = on; });
      }
      if (u && this.kits?.ouou) { const M = u.material, own = [u.geometry, M.map, M.normalMap, M.roughnessMap, M.metalnessMap], kit = [footballCut(u), this.kits.ouou.body, stock.material.normalMap, stock.material.roughnessMap, stock.material.metalnessMap]; this.suits.push((on) => { [u.geometry, M.map, M.normalMap, M.roughnessMap, M.metalnessMap] = on ? kit : own; }); }
    }
    if (assets.characters.player && assets.characters.pat) borrowHead(this.crew.lucas.root, assets.characters.pat.scene); // Lucas is Pat from the first mission
    spikes(this.crew.adrien.root, '#0c0a09', phone ? 700 : 2600); spikes(this.crew.mathieu.root, '#33231a', phone ? 700 : 2600);
    this.crew.jerome.root.scale.setScalar(1.03); this.crew.adrien.root.scale.set(1.07, 0.98, 1.07);
    this.ball = football(); G.add(this.ball); this.spin = 0;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.25, 48), new THREE.MeshBasicMaterial({ color: '#ffd23d', transparent: true, side: THREE.DoubleSide, depthTest: false, fog: false })); this.ring.renderOrder = 9; G.add(this.ring);
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 4).rotateX(Math.PI), new THREE.MeshStandardMaterial({ color: '#ffc02e', emissive: '#a86400', roughness: 0.4 })); G.add(this.arrow);
    // Where the ball has to come out: the edge of the penalty area lights up
    { const { x, z } = AREA, w = 0.22, bar = (W, D, X, Z) => new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2).translate(X, 0.025, Z); this.edge = new THREE.Mesh(mergeGeometries([bar(2 * x, w, 0, z), bar(w, z, -x, z / 2), bar(w, z, x, z / 2)]), new THREE.MeshBasicMaterial({ color: '#ffd23d', transparent: true, depthWrite: false, fog: false })); this.edge.visible = false; G.add(this.edge); }
    // Stephan keeps his rally helmet on
    { const head = this.bone(this.crew.stephan, 'Head'), h = this.helmet = helmet('#e7b416', '#a3130f'); if (head) { this.crew.stephan.root.updateMatrixWorld(true); h.position.setFromMatrixPosition(head.matrixWorld); h.position.y += 0.085; h.position.z += 0.02; G.updateMatrixWorld(true); h.updateMatrixWorld(true); head.attach(h); } }
    // Goalkeeper's gloves for Mathieu
    this.gloves = ['L', 'R'].map((S) => { const h = this.bone(this.crew.mathieu, S + '_Hand'), f = this.bone(this.crew.mathieu, S + '_Finger2'); if (!h || !f) return null; this.crew.mathieu.root.updateMatrixWorld(true); const g = new THREE.Group(), a = h.getWorldPosition(new THREE.Vector3()), b = f.getWorldPosition(new THREE.Vector3()), y = b.clone().sub(a).normalize(), th = this.bone(this.crew.mathieu, S + '_Finger0').getWorldPosition(new THREE.Vector3()).sub(a), x = th.addScaledVector(y, -th.dot(y)).normalize(), z = new THREE.Vector3().crossVectors(x, y);
      const palm = new THREE.MeshStandardMaterial({ color: '#d8f03a', roughness: 0.75 }), cuff = new THREE.MeshStandardMaterial({ color: '#17191c', roughness: 0.7 }), put = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); };
      put(new THREE.CapsuleGeometry(0.052, 0.05, 8, 20).scale(1.05, 1, 0.6).translate(0, 0.055, 0), palm); for (let i = 0; i < 4; i++) put(new THREE.CapsuleGeometry(0.0155, 0.065, 6, 12).rotateZ((1.5 - i) * -0.07).translate((1.5 - i) * 0.027, 0.15 - Math.abs(i - 1.3) * 0.007, 0), palm); put(new THREE.CapsuleGeometry(0.018, 0.045, 6, 12).rotateZ(-0.65).translate(0.068, 0.062, 0), palm); put(new THREE.CylinderGeometry(0.047, 0.045, 0.07, 20).scale(1, 1, 0.82).translate(0, -0.015, 0), cuff);
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); g.position.copy(a); g.updateMatrixWorld(true); scene.attach(g); h.attach(g); return g; }).filter(Boolean);
    this.eye = new THREE.Vector3(); this.look = new THREE.Vector3(0, 1.2, 13); this.roll = 0; this.fresh = true;
  }
  bone(c, n) { return c.root.getObjectByName('Bip01_' + n); }
  /** Football clothes for Olivier and OuOu while the match is on. */
  dress(on) { for (const f of this.suits) f(on); }
  show(on) { this.group.visible = on; this.dress(on); const { olivier: o, ouou: u } = this.cast; if (on) this.fresh = true; else for (const c of [o, u]) { c.tilt.rotation.set(0, 0, 0); c.tilt.position.set(0, 0, 0); c.root.position.y = 0; } }
  /** Turns one limb: upper and lower part, directions in the space of q, k from 0 to 1. */
  limb(c, names, a, b, q, k = 1) { const [u, l, e] = names.map((n) => this.bone(c, n)); if (!u || k <= 0) return; for (const [p, n, d] of [[u, l, a], [l, e, b]]) { const was = p.quaternion.clone(); point(p, n, ...d, q); p.quaternion.copy(was.slerp(p.quaternion.clone(), k)); } }
  /** The right leg swings back and through the ball. s: seconds since the kick. */
  kick(c, s) {
    if (s < -0.3 || s > 0.55) return; const a = s < -0.1 ? -0.85 * smooth((s + 0.3) / 0.2) : s < 0.12 ? -0.85 + 2.05 * smooth((s + 0.1) / 0.22) : 1.2 * (1 - smooth((s - 0.12) / 0.43)), bend = s < -0.1 ? 1.1 * smooth((s + 0.3) / 0.2) : 1.1 * (1 - smooth((s + 0.1) / 0.14)), k = smooth((s + 0.3) / 0.1) * (1 - smooth((s - 0.4) / 0.15)), q = c.root.getWorldQuaternion(new THREE.Quaternion());
    this.limb(c, ['R_Thigh', 'R_Calf', 'R_Foot'], [0, -Math.cos(a), Math.sin(a)], [0, -Math.cos(a - bend), Math.sin(a - bend)], q, k); this.limb(c, ['L_UpperArm', 'L_Forearm', 'L_Hand'], [0.8, -0.3, 0.6], [0.7, 0, 0.7], q, k);
  }
  put(c, p, y = 0) { c.root.position.set(p.x, y, p.z); c.root.rotation.set(0, p.rot, 0); }

  update(dt, now, m, camera, fov) {
    const { olivier, ouou, suzie } = this.cast, { adrien, jerome, lucas, stephan, mathieu } = this.crew, o = m.mathieu, u = m.ouou, b = m.ball, V = new THREE.Vector3(), ease = (r, k) => 1 - Math.exp(-r * dt * (k || 1)), won = m.phase === 'won', lost = m.phase === 'lost', shot = m.phase === 'shot' && m.target, party = m.phase === 'goal' || won || lost ? (m.shooter && ['olivier', 'jerome'].includes(m.shooter) ? 'pink' : 'blue') : '';
    if (m.cut) { m.cut = false; this.fresh = true; }
    // The six players: running, sliding, sitting on the grass
    for (const [c, p, team, set] of [[adrien, m.adrien, 'blue', RUN], [stephan, m.stephan, 'blue', RUN], [ouou, u, 'blue', RUN_U], [jerome, m.jerome, 'pink', RUN], [olivier, m.olivier, 'pink', RUN]]) {
      this.put(c, p); if (party === team && p.state !== 'fallen') c.play(c === ouou ? 'laugh' : 'cheer'); else c.gait(p.speed, set);
      const flat = p.state === 'fallen' ? smooth(p.t / 0.25 + (p.long < 0.5 ? 0.8 : 0)) * (1 - smooth((p.t - p.long) / 0.35)) : p.state === 'slide' ? smooth(p.t / 0.15) * 0.85 : p.state === 'lunge' ? 0.35 * smooth(p.t / 0.3) : 0; c.tilt.rotation.x = -1.42 * flat; c.tilt.position.y = 0.13 * flat; c.update(dt, now);
      if (flat > 0.02) { const q = c.tilt.getWorldQuaternion(new THREE.Quaternion()); this.limb(c, ['R_Thigh', 'R_Calf', 'R_Foot'], [-0.15, -0.7, 0.75], [-0.1, -0.95, 0.2], q, flat); this.limb(c, ['L_Thigh', 'L_Calf', 'L_Foot'], [0.3, -0.9, 0.3], [0.1, -0.8, -0.5], q, flat); }
      if (p.state === 'aim') this.kick(c, p.t - 0.24); else if (p.state === 'windup') this.kick(c, p.t - 1.15); else if (p.state === 'kick') this.kick(c, p.t);
    }
    if (u.state === 'windup' && u.t < 0.75) { const q = ouou.root.getWorldQuaternion(UP); for (const [S, s] of [['L', 1], ['R', -1]]) this.limb(ouou, [S + '_UpperArm', S + '_Forearm', S + '_Hand'], [s * 0.7, 0.7, 0.1], [s * 0.35, 0.95, 0.1], q, smooth(u.t / 0.15) * (1 - smooth((u.t - 0.55) / 0.2))); } // "It's mine!"
    // Lucas holds his knee and rolls about
    const l = m.lucas, hurt = l.state === 'hurt' ? smooth(l.t / 0.35) : l.state === 'limp' ? 1 - smooth(l.t / 0.8) : 0; this.put(lucas, l); lucas.gait(l.speed, l.state === 'limp' ? LIMP : RUN); lucas.tilt.rotation.set(-1.45 * hurt, 0, Math.sin(now * 3.1) * 0.38 * hurt, 'ZXY'); lucas.tilt.position.y = 0.15 * hurt; lucas.update(dt, now);
    if (hurt > 0.02) { const q = lucas.tilt.getWorldQuaternion(new THREE.Quaternion()), w = Math.sin(now * 7) * 0.08; this.limb(lucas, ['R_Thigh', 'R_Calf', 'R_Foot'], [-0.12, -0.15 + w, 1], [0, -0.95, -0.35], q, hurt); this.limb(lucas, ['L_Thigh', 'L_Calf', 'L_Foot'], [0.2, -0.85, 0.5 - w], [0.1, -0.85, -0.5], q, hurt); for (const [S, s] of [['L', 1], ['R', -1]]) this.limb(lucas, [S + '_UpperArm', S + '_Forearm', S + '_Hand'], [s * 0.35, -0.8, 0.25], [-s * 0.4 - 0.15, -0.45, 0.75], q, hurt); }

    // Mathieu, in goal
    const diving = o.state !== 'up', side = diving ? o.dir : 0, prone = o.state === 'dive' ? smooth(o.t / 0.26) : o.state === 'down' ? 1 - smooth((o.t - 0.4) / 0.35) : 0, turned = Math.max(-1, Math.min(1, o.vx / 3.4)) * 0.75 * (diving ? 0 : 1), saving = m.plan?.saved && (shot || m.phase === 'caught'); this.side = side || this.side || 0;
    this.put(mathieu, { ...o, rot: o.rot + turned }, o.y + (side ? 0.16 * prone + (this.lift = o.state === 'dive' && shot && saving ? Math.max(this.lift || 0, Math.max(0, m.target.y - 0.7) * prone) : (this.lift || 0) * Math.exp(-9 * dt)) : 0)); mathieu.root.position.x -= side * 0.5 * prone; mathieu.tilt.rotation.set(side ? 0 : 0.12, 0, -side * 1.42 * prone); mathieu.gait(diving ? 0 : o.speed, RUN); mathieu.update(dt, now);
    const world = new THREE.Quaternion(), body = mathieu.root.getWorldQuaternion(new THREE.Quaternion()), has = b.owner === 'mathieu';
    if (has && !diving) for (const [S, s] of [['L', 1], ['R', -1]]) this.limb(mathieu, [S + '_UpperArm', S + '_Forearm', S + '_Hand'], [s * 0.3, -0.75, 0.6], [-s * 0.32, 0.12, 0.95], body);
    else if (diving) for (const [S, s] of [['L', 1], ['R', -1]]) { const h = this.bone(mathieu, S + '_UpperArm'); if (!h) continue; h.getWorldPosition(this.eye); const d = shot && saving && prone > 0.3 ? [m.target.x + s * 0.07 - this.eye.x, m.target.y - this.eye.y, 0.15] : side ? [side, 0.12 + (s === side ? 0 : 0.1), 0.1] : [s * 0.2, 1, 0.2]; this.limb(mathieu, [S + '_UpperArm', S + '_Forearm', S + '_Hand'], d, d, world, Math.max(0.3, prone, o.dir ? 0 : 1)); }
    else if (!(m.toss > 0)) for (const [S, s] of [['L', 1], ['R', -1]]) this.limb(mathieu, [S + '_UpperArm', S + '_Forearm', S + '_Hand'], [s * 0.5, -0.8, 0.3], [s * 0.4, -0.02 + Math.sin(now * 3 + s) * 0.05, 0.9], body, 0.9);
    for (const c of [mathieu, olivier, ouou]) c.root.updateMatrixWorld(true);

    // The ball, in Mathieu's hands after a save
    const B = this.ball; if (has) { const hands = ['L', 'R'].map((S) => this.bone(mathieu, S + '_Hand')?.getWorldPosition(new THREE.Vector3())); if (hands[0]) { V.copy(hands[0]).add(hands[1]).multiplyScalar(0.5); if (diving) V.x += side * 0.1; else V.add(new THREE.Vector3(0, 0.05, 0.1).applyQuaternion(body)); V.y = Math.max(0.115, V.y); B.position.lerp(V, B.position.distanceTo(V) > 3 ? 1 : ease(30)); } } else B.position.set(b.x, b.y, b.z);
    const dx = b.x - (this.bx ?? b.x), dz = b.z - (this.bz ?? b.z); this.bx = b.x; this.bz = b.z; if (!has && Math.hypot(dx, dz) < 2) B.quaternion.premultiply(world.setFromAxisAngle(V.set(dz, 0, -dx).normalize(), Math.min(0.5, Math.hypot(dx, dz) / 0.115))).normalize();

    // Signs on the grass: whose ball it is, when a tackle can work, and the edge of the penalty area when the ball has to come out
    const mine = b.owner === 'olivier', foe = b.owner && SIDE[b.owner] === 'blue', trick = m.adrien.trick > 0 && b.owner === 'adrien', R = this.ring; R.visible = m.phase === 'play' && (mine || foe); if (R.visible) { R.position.set(b.x, 0.03, b.z); R.rotation.x = -Math.PI / 2; R.scale.setScalar(2.1 + Math.sin(now * 8) * 0.15); R.material.color.set(mine ? (m.clear ? '#7dff6a' : '#ffd23d') : trick ? '#ff4a3d' : '#7dff6a'); R.material.opacity = 0.85; }
    this.edge.visible = m.phase === 'play' && mine && !m.clear; this.edge.material.opacity = 0.55 + Math.sin(now * 6) * 0.3;
    const p = m.olivier; this.arrow.visible = m.active; this.arrow.position.set(p.x, 2.25 + Math.sin(now * 5) * 0.06, p.z); this.arrow.rotation.y = now * 2;

    // Suzie watches from beside the post
    if (suzie) { const s = { x: -5.4, z: 0.4 }; suzie.root.position.set(s.x, 0, s.z); const rot = 0.35; suzie.root.rotation.set(0, rot, 0); const a = Math.atan2(b.x - s.x, b.z - s.z) - rot; suzie.update(dt, now, { rot, speed: 0, sit: !won }, Math.max(-1.1, Math.min(1.1, a)), 0); }
    const goals = m.pink + m.blue; if (this.netted !== goals) { if (goals > (this.netted || 0)) this.place.net.push(m.target.x, m.target.y); this.netted = goals; }

    // Camera behind Olivier, looking at the goal; after the match it goes round him
    const tall = camera.aspect < 1, C = this.eye;
    if (won || lost) { this.roll += dt * 0.35; const a = -0.7 + this.roll; C.set(p.x + Math.sin(a) * 4.2, 1.9, p.z + Math.cos(a) * 4.2); this.look.lerp(V.set(p.x, 1.1, p.z), ease(4)); }
    else { this.roll = 0; const back = Math.max(p.z, Math.min(b.z, p.z + 7)); C.set(p.x * 0.8 + b.x * 0.12, tall ? 6.4 : 4.6, back + (tall ? 11 : 8.2)); V.set(p.x * 0.62 + b.x * 0.2, 0.6, Math.min(p.z - 5, back - 6)); this.look.lerp(V, this.fresh ? 1 : ease(5)); }
    camera.position.lerp(C, this.fresh ? 1 : ease(won || lost ? 2.2 : 6)); this.fresh = false; camera.lookAt(this.look); const F = tall ? fov : won || lost ? 48 : 50; if (Math.abs(camera.fov - F) > 0.05) { camera.fov = F; camera.updateProjectionMatrix(); }
    this.place.update(dt, camera.position);
  }
}
