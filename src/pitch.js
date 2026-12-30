// Draws the football match: the players, their kicks, dives and falls, the ball and the camera. The rules are in match.js.
import * as THREE from 'three';
import { Character } from './characters.js';
import { point } from './racing.js';
import { buildStadium } from './stadium.js';
import { GOAL } from './match.js';

/** The classic ball: 12 black pentagons and 20 white hexagons. */
function football() {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), d = g.createImageData(W, H), f = (1 + Math.sqrt(5)) / 2, V = [], F = [], n3 = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); };
  for (const a of [-1, 1]) for (const b of [-f, f]) V.push([0, a, b], [a, b, 0], [b, 0, a]); for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) { const e = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 2.01; if (e(V[i], V[j]) && e(V[j], V[k]) && e(V[i], V[k])) F.push(n3([0, 1, 2].map((q) => V[i][q] + V[j][q] + V[k][q]))); }
  const all = [...V.map((v) => [...n3(v), 1 / 2.327, 1]), ...F.map((v) => [...v, 1 / 2.267, 0])];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = x / W * Math.PI * 2, b = y / H * Math.PI, X = Math.sin(b) * Math.cos(a), Y = Math.cos(b), Z = Math.sin(b) * Math.sin(a); let p = -9, s = -9, k = 0; for (const q of all) { const v = (X * q[0] + Y * q[1] + Z * q[2]) / q[3] / 2.3; if (v > p) { s = p; p = v; k = q[4]; } else if (v > s) s = v; } const seam = Math.min(1, (p - s) / 0.016), v = (k ? 26 : 238) * (0.45 + 0.55 * seam), i = (y * W + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.SphereGeometry(0.115, 40, 28), new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.42, clearcoat: 0.35 })); m.castShadow = true; return m;
}
/** Short hair that stands up: little tufts on top of the head, fixed to the head bone. */
function spikes(root, color, n) {
  root.updateMatrixWorld(true); root.traverse((m) => {
    if (!m.isSkinnedMesh || !/head/i.test(m.material.name)) return; const g = m.geometry, k = m.skeleton.bones.findIndex((b) => b.name === 'Bip01_Head'); if (k < 0) return;
    const to = m.skeleton.boneInverses[k].clone().multiply(m.bindMatrix), P = g.attributes.position, U = g.attributes.uv, ix = g.index, edge = [[0, 0.098], [0.074, 0.125], [0.113, 0.19], [0.162, 0.285], [0.2, 0.33], [0.33, 0.42], [0.5, 0.41]], line = (d) => { const i = Math.max(1, edge.findIndex(([x]) => x >= d)), [a, b] = [edge[i - 1], edge[i]]; return a[1] + (b[1] - a[1]) * (d - a[0]) / (b[0] - a[0]); };
    const tri = [], V = [0, 1, 2].map(() => new THREE.Vector3()); let sum = 0; for (let i = 0; i < ix.count; i += 3) { const q = [0, 1, 2].map((e) => ix.getX(i + e)); if (!q.every((v) => U.getY(v) < line(Math.abs(U.getX(v) - 0.5)) && U.getY(v) >= 0)) continue; q.forEach((v, e) => V[e].fromBufferAttribute(P, v).applyMatrix4(to)); const no = V[1].clone().sub(V[0]).cross(V[2].clone().sub(V[0])), a = no.length(); if (a < 1e-9) continue; sum += a; tri.push([V.map((v) => v.clone()), no.normalize(), sum]); }
    if (!tri.length) return; const unit = m.skeleton.bones[k].getWorldScale(new THREE.Vector3()).x, up = new THREE.Vector3(0, 1, 0).applyQuaternion(m.skeleton.bones[k].getWorldQuaternion(new THREE.Quaternion()).invert()), mesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.0055, 0.021, 4).translate(0, 0.006, 0).scale(1 / unit, 1 / unit, 1 / unit), new THREE.MeshStandardMaterial({ color, roughness: 0.6 }), n), o = new THREE.Object3D(), Y = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) { const r = Math.random() * sum, [v, no] = tri.find((t) => t[2] >= r); let a = Math.random(), b = Math.random(); if (a + b > 1) { a = 1 - a; b = 1 - b; } o.position.copy(v[0]).multiplyScalar(1 - a - b).addScaledVector(v[1], a).addScaledVector(v[2], b); o.quaternion.setFromUnitVectors(Y, no.clone().addScaledVector(up, 0.5).add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.7)).normalize()); o.scale.setScalar(0.7 + Math.random() * 0.6); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }
    mesh.castShadow = true; mesh.frustumCulled = false; m.skeleton.bones[k].add(mesh);
  });
}
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, UP = new THREE.Quaternion();
const RUN = { still: 'idle', walk: ['walk', 1.4], jog: ['jog', 3.3], sprint: ['sprint', 5.6] }, RUN_U = { still: 'nervous', walk: ['walk', 1.4], jog: ['tired', 2.6], sprint: ['funny', 4] }, LIMP = { still: 'idle', walk: ['tired', 1.7], jog: ['tired', 2.6], sprint: ['tired', 3] };

export class PitchView {
  constructor(scene, assets, quality, cast) {
    const phone = quality === 'phone', G = this.group = new THREE.Group(); G.visible = false; scene.add(G); this.scene = scene; this.cast = cast; this.place = buildStadium(G, assets, quality);
    const L = { shirt: '#c22', legs: '#eee', girth: 0.22 }; this.crew = {}; this.kits = assets.kits;
    for (const n of ['adrien', 'jerome', 'lucas']) { const p = this.crew[n] = new Character(assets.characters.player, L); const kit = assets.kits?.[n]; if (kit) p.root.traverse((m) => { if (m.isMesh && m.material.map) { const part = /head/i.test(m.material.name) ? 'head' : /body/i.test(m.material.name) ? 'body' : ''; if (part) { m.material = m.material.clone(); m.material.map = kit[part]; } } }); G.add(p.root); }
    spikes(this.crew.adrien.root, '#17130f', phone ? 350 : 1100);
    this.crew.jerome.root.scale.setScalar(1.03); this.crew.adrien.root.scale.setScalar(0.98);
    this.ball = football(); G.add(this.ball); this.spin = 0;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.25, 48), new THREE.MeshBasicMaterial({ color: '#ffd23d', transparent: true, side: THREE.DoubleSide, depthTest: false, fog: false })); this.ring.renderOrder = 9; G.add(this.ring);
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 4).rotateX(Math.PI), new THREE.MeshStandardMaterial({ color: '#ffc02e', emissive: '#a86400', roughness: 0.4 })); G.add(this.arrow);
    // Goalkeeper's gloves for Olivier
    this.gloves = ['L', 'R'].map((S) => { const h = this.bone(cast.olivier, S + '_Hand'), f = this.bone(cast.olivier, S + '_Finger2'); if (!h || !f) return null; cast.olivier.root.updateMatrixWorld(true); const g = new THREE.Group(), a = h.getWorldPosition(new THREE.Vector3()), b = f.getWorldPosition(new THREE.Vector3()), y = b.clone().sub(a).normalize(), th = this.bone(cast.olivier, S + '_Finger0').getWorldPosition(new THREE.Vector3()).sub(a), x = th.addScaledVector(y, -th.dot(y)).normalize(), z = new THREE.Vector3().crossVectors(x, y);
      const palm = new THREE.MeshStandardMaterial({ color: '#d8f03a', roughness: 0.75 }), cuff = new THREE.MeshStandardMaterial({ color: '#17191c', roughness: 0.7 }), put = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); };
      put(new THREE.CapsuleGeometry(0.052, 0.05, 8, 20).scale(1.05, 1, 0.6).translate(0, 0.055, 0), palm); for (let i = 0; i < 4; i++) put(new THREE.CapsuleGeometry(0.0155, 0.065, 6, 12).rotateZ((1.5 - i) * -0.07).translate((1.5 - i) * 0.027, 0.15 - Math.abs(i - 1.3) * 0.007, 0), palm); put(new THREE.CapsuleGeometry(0.018, 0.045, 6, 12).rotateZ(-0.65).translate(0.068, 0.062, 0), palm); put(new THREE.CylinderGeometry(0.047, 0.045, 0.07, 20).scale(1, 1, 0.82).translate(0, -0.015, 0), cuff);
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); g.position.copy(a); g.updateMatrixWorld(true); scene.attach(g); h.attach(g); g.visible = false; return g; }).filter(Boolean);
    this.eye = new THREE.Vector3(); this.look = new THREE.Vector3(0, 1.2, 13); this.roll = 0; this.fresh = true;
  }
  bone(c, n) { return c.root.getObjectByName('Bip01_' + n); }
  /** Football clothes for Olivier and OuOu while the match is on. */
  dress(on) {
    this.own ||= ['olivier', 'ouou'].flatMap((n) => { const l = []; this.cast[n].root.traverse((m) => { if (m.isMesh && /body/.test(m.material.name) && m.material.map && this.kits?.[n]) l.push([m.material, m.material.map, this.kits[n].body]); }); return l; });
    for (const [m, own, kit] of this.own) { m.map = on ? kit : own; m.normalScale?.setScalar(on && kit === this.kits.olivier.body ? 0.2 : 1); } // his jacket's fleece does not show through the shirt
  }
  show(on) { this.group.visible = on; this.dress(on); for (const g of this.gloves) g.visible = on; const { olivier: o, ouou: u } = this.cast; if (on) this.fresh = true; else for (const c of [o, u]) { c.tilt.rotation.set(0, 0, 0); c.tilt.position.set(0, 0, 0); c.root.position.y = 0; } }
  /** Turns one limb: upper and lower part, directions in the space of q, k from 0 to 1. */
  limb(c, names, a, b, q, k = 1) { const [u, l, e] = names.map((n) => this.bone(c, n)); if (!u || k <= 0) return; for (const [p, n, d] of [[u, l, a], [l, e, b]]) { const was = p.quaternion.clone(); point(p, n, ...d, q); p.quaternion.copy(was.slerp(p.quaternion.clone(), k)); } }
  /** The right leg swings back and through the ball. s: seconds since the kick. */
  kick(c, s) {
    if (s < -0.3 || s > 0.55) return; const a = s < -0.1 ? -0.85 * smooth((s + 0.3) / 0.2) : s < 0.12 ? -0.85 + 2.05 * smooth((s + 0.1) / 0.22) : 1.2 * (1 - smooth((s - 0.12) / 0.43)), bend = s < -0.1 ? 1.1 * smooth((s + 0.3) / 0.2) : 1.1 * (1 - smooth((s + 0.1) / 0.14)), k = smooth((s + 0.3) / 0.1) * (1 - smooth((s - 0.4) / 0.15)), q = c.root.getWorldQuaternion(new THREE.Quaternion());
    this.limb(c, ['R_Thigh', 'R_Calf', 'R_Foot'], [0, -Math.cos(a), Math.sin(a)], [0, -Math.cos(a - bend), Math.sin(a - bend)], q, k); this.limb(c, ['L_UpperArm', 'L_Forearm', 'L_Hand'], [0.8, -0.3, 0.6], [0.7, 0, 0.7], q, k);
  }
  put(c, p, y = 0) { c.root.position.set(p.x, y, p.z); c.root.rotation.set(0, p.rot, 0); }

  update(dt, now, m, camera, fov) {
    const { olivier, ouou, suzie } = this.cast, { adrien, jerome, lucas } = this.crew, o = m.olivier, u = m.ouou, b = m.ball, V = new THREE.Vector3(), ease = (r, k) => 1 - Math.exp(-r * dt * (k || 1)), won = m.phase === 'won', lost = m.phase === 'lost';
    // The attackers
    this.put(adrien, m.adrien); if (lost || m.phase === 'goal') adrien.play('cheer'); else adrien.gait(m.adrien.speed, RUN); adrien.update(dt, now); if (m.phase === 'pass') this.kick(adrien, m.t);
    this.put(ouou, u); if (lost || (m.phase === 'goal' && m.t > 0.5)) ouou.play('laugh'); else ouou.gait(u.speed, RUN_U); ouou.update(dt, now); if (m.phase === 'windup') this.kick(ouou, m.t - (m.quick ? 0.85 : 1.15)); else if (u.state === 'kick') this.kick(ouou, u.t);
    if (m.phase === 'windup' && m.t < 0.75) { const q = ouou.root.getWorldQuaternion(UP); for (const [S, s] of [['L', 1], ['R', -1]]) this.limb(ouou, [S + '_UpperArm', S + '_Forearm', S + '_Hand'], [s * 0.7, 0.7, 0.1], [s * 0.35, 0.95, 0.1], q, smooth(m.t / 0.15) * (1 - smooth((m.t - 0.55) / 0.2))); } // "It's mine!"
    // Jerome slides, misses and sits down hard
    const j = m.jerome; this.put(jerome, j); if (won) jerome.play('cheer'); else jerome.gait(j.speed, RUN); const flat = j.state === 'fallen' ? smooth(j.t / 0.3) * (1 - smooth((j.t - 1.2) / 0.6)) : j.state === 'lunge' ? 0.35 * smooth(j.t / 0.3) : 0; jerome.tilt.rotation.x = -1.42 * flat; jerome.tilt.position.y = 0.13 * flat; jerome.update(dt, now);
    if (flat > 0.02) { const q = jerome.tilt.getWorldQuaternion(new THREE.Quaternion()); this.limb(jerome, ['R_Thigh', 'R_Calf', 'R_Foot'], [-0.15, -0.7, 0.75], [-0.1, -0.95, 0.2], q, flat); this.limb(jerome, ['L_Thigh', 'L_Calf', 'L_Foot'], [0.3, -0.9, 0.3], [0.1, -0.8, -0.5], q, flat); }
    // Lucas holds his knee and rolls about
    const l = m.lucas, hurt = l.state === 'hurt' ? smooth(l.t / 0.35) : l.state === 'limp' ? 1 - smooth(l.t / 0.8) : 0; this.put(lucas, l); lucas.gait(l.speed, l.state === 'limp' ? LIMP : RUN); lucas.tilt.rotation.set(-1.45 * hurt, 0, Math.sin(now * 3.1) * 0.38 * hurt, 'ZXY'); lucas.tilt.position.y = 0.15 * hurt; lucas.update(dt, now);
    if (hurt > 0.02) { const q = lucas.tilt.getWorldQuaternion(new THREE.Quaternion()), w = Math.sin(now * 7) * 0.08; this.limb(lucas, ['R_Thigh', 'R_Calf', 'R_Foot'], [-0.12, -0.15 + w, 1], [0, -0.95, -0.35], q, hurt); this.limb(lucas, ['L_Thigh', 'L_Calf', 'L_Foot'], [0.2, -0.85, 0.5 - w], [0.1, -0.85, -0.5], q, hurt); for (const [S, s] of [['L', 1], ['R', -1]]) this.limb(lucas, [S + '_UpperArm', S + '_Forearm', S + '_Hand'], [s * 0.35, -0.8, 0.25], [-s * 0.4 - 0.15, -0.45, 0.75], q, hurt); }

    // Olivier
    const diving = o.state !== 'up', side = diving ? o.dir : 0, prone = o.state === 'dive' ? smooth(o.t / 0.26) : o.state === 'down' ? 1 - smooth((o.t - 0.4) / 0.35) : 0, turned = Math.max(-1, Math.min(1, o.vx / 3.4)) * 0.75 * (diving ? 0 : 1); this.side = side || this.side || 0;
    this.put(olivier, { ...o, rot: o.rot + turned }, o.y + (side ? 0.16 * prone + (this.lift = o.state === 'dive' && m.phase === 'shot' && (m.target.x - o.x) * side > 0 ? Math.max(this.lift || 0, Math.max(0, m.target.y - 0.7) * prone) : (this.lift || 0) * Math.exp(-9 * dt)) : 0)); olivier.root.position.x -= side * 0.5 * prone; olivier.tilt.rotation.set(side ? 0 : 0.12, 0, -side * 1.42 * prone); if (won && !diving) olivier.play('cheer'); else olivier.gait(diving ? 0 : o.speed, RUN); olivier.update(dt, now);
    const world = new THREE.Quaternion(), body = olivier.root.getWorldQuaternion(new THREE.Quaternion()), has = b.owner === 'olivier', ready = !won && !lost;
    if (has && !diving) for (const [S, s] of [['L', 1], ['R', -1]]) this.limb(olivier, [S + '_UpperArm', S + '_Forearm', S + '_Hand'], won ? [s * 0.3, 0.9, 0.3] : [s * 0.3, -0.75, 0.6], won ? [-s * 0.12, 1, 0.1] : [-s * 0.32, 0.12, 0.95], body);
    else if (diving) { V.set(b.x, b.y, b.z); const near = m.phase === 'shot' && b.z < 9; for (const [S, s] of [['L', 1], ['R', -1]]) { const h = this.bone(olivier, S + '_UpperArm'); if (!h) continue; h.getWorldPosition(this.eye); const d = near && prone > 0.3 && (!side || (m.target.x - o.x) * side > 0) ? [m.target.x + s * 0.07 - this.eye.x, m.target.y - this.eye.y, 0.15] : side ? [side, 0.12 + (s === side ? 0 : 0.1), 0.1] : [s * 0.2, 1, 0.2]; this.limb(olivier, [S + '_UpperArm', S + '_Forearm', S + '_Hand'], d, d, world, Math.max(0.3, prone, o.dir ? 0 : 1)); } }
    else if (ready && m.toss > 0) { /* the throw swings his arm */ } else if (ready) for (const [S, s] of [['L', 1], ['R', -1]]) this.limb(olivier, [S + '_UpperArm', S + '_Forearm', S + '_Hand'], [s * 0.5, -0.8, 0.3], [s * 0.4, -0.02 + Math.sin(now * 3 + s) * 0.05, 0.9], body, 0.9);
    for (const c of [olivier, ouou]) c.root.updateMatrixWorld(true);

    // The ball, in his hands when he has it
    const B = this.ball; if (has) { const hands = ['L', 'R'].map((S) => this.bone(olivier, S + '_Hand')?.getWorldPosition(new THREE.Vector3())); if (hands[0]) { V.copy(hands[0]).add(hands[1]).multiplyScalar(0.5); if (diving) V.x += side * 0.1; else V.add(new THREE.Vector3(0, won ? 0.12 : 0.05, won ? 0 : 0.1).applyQuaternion(body)); V.y = Math.max(0.115, V.y); B.position.lerp(V, ease(30)); } } else B.position.set(b.x, b.y, b.z);
    const dx = b.x - (this.bx ?? b.x), dz = b.z - (this.bz ?? b.z); this.bx = b.x; this.bz = b.z; if (!has && Math.hypot(dx, dz) < 2) B.quaternion.premultiply(world.setFromAxisAngle(V.set(dz, 0, -dx).normalize(), Math.min(0.5, Math.hypot(dx, dz) / 0.115))).normalize();

    // Where the shot will arrive, once it is in the air
    const R = this.ring, aim = m.phase === 'shot' && m.t > 0.1; R.visible = aim; if (aim) { R.position.set(m.target.x, m.target.y, 0.7); const k = 1 - m.t / m.path.T; R.scale.setScalar(0.9 + 2.2 * Math.max(0, k)); R.material.opacity = 0.35 + 0.55 * (1 - k); }
    const pick = m.phase === 'hold', to = m.pick < 0 ? m.jerome : m.lucas; this.arrow.visible = pick; if (pick) { this.arrow.position.set(to.x, 2.35 + Math.sin(now * 6) * 0.1, to.z); this.arrow.rotation.y = now * 2; }

    // Suzie watches from beside the post
    if (suzie) { const s = { x: -5.4, z: 0.4 }; suzie.root.position.set(s.x, 0, s.z); const rot = 0.35; suzie.root.rotation.set(0, rot, 0); const a = Math.atan2(b.x - s.x, b.z - s.z) - rot; suzie.update(dt, now, { rot, speed: 0, sit: !won }, Math.max(-1.1, Math.min(1.1, a)), 0); }
    if (this.netted !== m.goals) { if (m.goals > (this.netted || 0)) this.place.net.push(m.target.x, m.target.y); this.netted = m.goals; }

    // Camera behind the goal, a little to one side so Olivier does not hide the ball; after the match it goes round him
    const tall = camera.aspect < 1, C = this.eye;
    if (won || lost) { this.roll += dt * 0.35; const a = -0.7 + this.roll; C.set(o.x + Math.sin(a) * 4.2, 1.9, o.z + 0.4 + Math.cos(a) * 4.2); this.look.lerp(V.set(o.x, 1.15, o.z), ease(4)); }
    else { this.roll = 0; C.set(o.x * 0.5 + 0.8, tall ? 2.5 : 2.15, tall ? -7 : -4.3); V.set(o.x * 0.35 + b.x * 0.12, tall ? 1.6 : 1.45, 14); this.look.lerp(V, this.fresh ? 1 : ease(5)); }
    camera.position.lerp(C, this.fresh ? 1 : ease(won || lost ? 2.2 : 7)); this.fresh = false; camera.lookAt(this.look); const f = tall ? fov : won || lost ? 48 : THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(0.8 / camera.aspect)), 45, 60); if (Math.abs(camera.fov - f) > 0.05) { camera.fov = f; camera.updateProjectionMatrix(); } // the whole goal just fits
    this.place.update(dt, camera.position);
  }
}
