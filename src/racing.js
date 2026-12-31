// Draws the car chase: the road and its scenery, the two cars, and the people in them. The rules are in race.js.
import * as THREE from 'three';
import { noise } from './layout.js';
import { Track, ROAD, LAND } from './track.js';
import { fieldTexture, ground, grass, Props } from './world.js';
import { Car } from './car.js';
import { Character } from './characters.js';
import { Stink } from './clothes.js';
import { Stunts } from './stunts.js';

/** Old tarmac: pale stones in dark binder, with cracks and mended patches. */
function tarmac() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), wrap = (f, x, y) => { for (const ox of [0, -S]) for (const oy of [0, -S]) f(x + ox, y + oy); };
  g.fillStyle = '#5d5b57'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 26; i++) { const r = 60 + Math.random() * 150, v = Math.random() < 0.5 ? 30 : 120; wrap((x, y) => { const q = g.createRadialGradient(x + r, y + r, 0, x + r, y + r, r); q.addColorStop(0, `rgba(${v},${v},${v - 4},0.16)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(x, y, 2 * r, 2 * r); }, Math.random() * S, Math.random() * S); }
  for (let i = 0; i < 42000; i++) { const v = 45 + Math.random() * 115 | 0; g.fillStyle = `rgba(${v},${v - 2},${v - 8},0.55)`; const q = 1 + Math.random() * 2.6; g.fillRect(Math.random() * S, Math.random() * S, q, q); }
  g.strokeStyle = 'rgba(28,27,26,0.6)'; for (let i = 0; i < 9; i++) { let x = Math.random() * S, y = Math.random() * S, a = Math.random() * 7; g.lineWidth = 1 + Math.random() * 1.6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 26; k++) { a += (Math.random() - 0.5) * 1.1; x += Math.cos(a) * 12; y += Math.sin(a) * 12; g.lineTo(x, y); } g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** A strip that follows the road. outline: [d, height above the road] from left to right. */
function strip(track, outline, s0, s1, every, uv, free) {
  const pos = [], tex = [], ix = [], n = Math.max(2, Math.round((s1 - s0) / every)), m = outline.length; let run = [0]; for (let j = 1; j < m; j++) run.push(run[j - 1] + Math.hypot(outline[j][0] - outline[j - 1][0], outline[j][1] - outline[j - 1][1]));
  for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, mid = track.at(s); for (let j = 0; j < m; j++) { const [d, h] = outline[j], w = free ? free(s, d, h) : 0, p = track.at(s, d + w), y = free ? track.height(p.x, p.z) : mid.y; pos.push(p.x, y + h, p.z); tex.push(run[j] * uv, s * uv); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** Turns a bone so the next joint lies in a wanted direction (in the space of frame). */
const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), P = new THREE.Quaternion();
export function point(bone, next, x, y, z, frame) {
  if (!bone || !next) return; bone.updateWorldMatrix(true, false); next.updateWorldMatrix(true, false);
  A.setFromMatrixPosition(next.matrixWorld).sub(B.setFromMatrixPosition(bone.matrixWorld)).normalize(); B.set(x, y, z).normalize().applyQuaternion(frame);
  Q.setFromUnitVectors(A, B); bone.parent.getWorldQuaternion(P); bone.quaternion.premultiply(P.clone().invert().multiply(Q).multiply(P));
}
export function helmet(color, band) {
  const g = new THREE.Group(), shell = new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 }), visor = new THREE.MeshPhysicalMaterial({ color: '#0b0d10', roughness: 0.08, metalness: 0.6, clearcoat: 1 });
  const add = (q, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(q, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); };
  add(new THREE.SphereGeometry(0.158, 40, 28).scale(0.94, 1.04, 1.1), shell); add(new THREE.CylinderGeometry(0.125, 0.115, 0.13, 32).scale(1, 1, 1.12), shell, 0, -0.12, 0.005);
  add(new THREE.SphereGeometry(0.1605, 40, 16, Math.PI * 0.5 - 1.15, 2.3, 1.22, 0.62).scale(0.955, 1.05, 1.115), visor); add(new THREE.CylinderGeometry(0.1605, 0.1605, 0.035, 40, 1, true).scale(0.945, 1, 1.105), new THREE.MeshStandardMaterial({ color: band, roughness: 0.4 }), 0, 0.068, 0);
  return g;
}

export class RaceView {
  constructor(scene, assets, quality, cast) {
    const t0 = performance.now(), track = this.track = new Track(), G = this.group = new THREE.Group(), phone = quality === 'phone', H = (x, z) => track.height(x, z);
    G.visible = false; scene.add(G); this.scene = scene; this.cast = cast;
    const field = fieldTexture(LAND, (x, z) => { const d = track.near(x, z, 8).dist, e = noise(x * 0.8, z * 0.8) * 1.3, earth = 1 - Math.max(0, Math.min(1, (d - 5.4 - e) / 1.3)); return [H(x, z), earth, (1 - earth) * (0.35 + 0.8 * noise(x * 0.13 + 40, z * 0.13))]; });
    G.add(ground(assets, field, LAND, H, phone ? 170 : 260, 'vec3(.72,.86,.5)'));
    this.lawn = grass(field, { high: 420000, low: 150000, phone: 32000 }[quality], phone ? 36 : 64, phone ? 1.6 : 1.1, LAND, LAND / 2); this.lawn.mesh.material.roughness = 1; this.lawn.mesh.material.envMapIntensity = 0.45; G.add(this.lawn.mesh);
    // Road, markings, posts and dry-stone walls
    const L = track.length, stone = assets.textures, shade = (m) => { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ float x = abs(vMapUv.x*4. - 5.) ; float lane = smoothstep(.55,.1,abs(abs(x-2.4)-.8)); diffuseColor.rgb *= (1.-.2*lane) * mix(1., .72, smoothstep(4.2,5.,x)); }'); }; return m; };
    const add = (g, m, cast = false) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = cast; G.add(o); return o; };
    const out = [[-5, -0.09], [-4.86, 0], [-2.4, 0.035], [0, 0.05], [2.4, 0.035], [4.86, 0], [5, -0.09]];
    add(strip(track, out, 0, L, 2, 0.25), shade(new THREE.MeshStandardMaterial({ map: tarmac(), roughness: 0.88, side: THREE.DoubleSide })));
    const white = new THREE.MeshStandardMaterial({ color: '#d5d1c4', roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide, transparent: true, opacity: 0.8 });
    for (const d of [-4.55, 4.45]) add(strip(track, [[d, 0.022], [d + 0.1, 0.022]], 0, L, 2, 1), white);
    const dash = []; for (let s = 0; s < L - 3; s += 9) { const g = strip(track, [[-0.06, 0.056], [0.06, 0.056]], s, s + 3, 1.5, 1).toNonIndexed(); dash.push(...g.attributes.position.array); } const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dash, 3)); dg.computeVertexNormals(); add(dg, white);
    const wall = new THREE.MeshStandardMaterial(stone.wall_diff ? { map: stone.wall_diff, normalMap: stone.wall_nor, roughnessMap: stone.wall_arm, side: THREE.DoubleSide } : { color: '#8f8778', side: THREE.DoubleSide });
    for (const [s, len, d] of [[40, 130, -9.4], [230, 90, 9.4], [380, 150, -9.4], [600, 110, 9.4], [760, 120, -9.4], [930, 140, 9.4]]) add(strip(track, [[d - 0.27, -0.4], [d - 0.25, 0.75], [d, 0.86], [d + 0.25, 0.75], [d + 0.27, -0.4]], s, Math.min(L, s + len), 1, 0.42, (q, e) => (noise(q * 0.9, e * 3) - 0.5) * 0.12), wall, true);
    const n = Math.floor(L / 20), o = new THREE.Object3D();
    for (const [h, y, color] of [[0.95, 0.42, '#e8e6de'], [0.14, 0.72, '#b3281e']]) { const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(y > 0.6 ? 0.066 : 0.06, y > 0.6 ? 0.066 : 0.065, h, 12), new THREE.MeshStandardMaterial({ color, roughness: 0.6 }), n * 2); m.castShadow = y < 0.6; m.receiveShadow = true; m.frustumCulled = false; for (let i = 0; i < n * 2; i++) { const p = track.at((i >> 1) * 20, i % 2 ? 8.2 : -8.2); o.position.set(p.x, H(p.x, p.z) + y, p.z); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } G.add(m); }
    const by = {}; track.scenery().forEach((it, i) => { if (assets.models[it.type] && !(phone && i % 2)) (by[it.type] ||= []).push(it); });
    this.props = Object.entries(by).map(([k, l]) => new Props(k, assets.models[k], l, G, H)); this.bias = { high: 1, low: 1.5, phone: 1.7 }[quality];
    // Cars and drivers
    this.mine = new Car(assets.rally, { base: '#0b3a8f', light: '#ece9df', accent: '#e8a317', number: '7', name: 'OLIVIER', second: 'SUZIE' }, phone); this.theirs = new Car(assets.rally, { base: '#b01212', light: '#ece9df', accent: '#17171a', number: '13', name: 'STEPHANE', second: 'OUOU' }, phone); G.add(this.mine.root, this.theirs.root);
    this.stephane = new Character(assets.characters.olivier, { shirt: '#ece7da', legs: '#ece7da', girth: 0.2 }); this.theirs.body.add(this.stephane.root);
    this.stephane.root.traverse((m) => { if (m.isMesh && /body/.test(m.material.name)) { m.material = m.material.clone(); m.material.map = null; m.material.color.set('#e4dfd0'); m.material.roughnessMap = null; m.material.roughness = 0.85; } });
    this.helmet = helmet('#e7b416', '#a3130f'); this.theirs.body.add(this.helmet);
    this.dust = new Stink(G, phone ? 14 : 34, [176, 154, 120], 4.5); this.cam = { yaw: null, back: 6.4 }; this.eye = new THREE.Vector3(); this.look = new THREE.Vector3();
    this.stunts = new Stunts(track, (x, z) => this.level(x, z), assets.models.croissant.lods[0], G); this.stunts.attach(this.theirs.body);
    this.buildMs = performance.now() - t0;
  }
  /** Seats someone: legs under the bonnet, hands on the wheel or in the air. */
  sit(who, car, x, pose, dt, now) {
    if (who.root.parent !== car.body) { car.body.add(who.root); who.tilt.rotation.x = 0; }
    who.play(who.actions.nervous && pose === 'wave' ? 'idle' : 'idle'); who.root.rotation.set(0, 0, 0); who.update(dt, now);
    const b = (n) => who.root.getObjectByName('Bip01_' + n), hip = b('Pelvis'), f = car.body.getWorldQuaternion(new THREE.Quaternion()); if (!hip) { who.root.position.set(x, -0.45, -0.45); return; }
    who.root.updateWorldMatrix(true, true); A.setFromMatrixPosition(hip.matrixWorld); car.body.worldToLocal(A); who.root.position.x += x - A.x; who.root.position.y += (pose === 'wave' ? 0.29 : 0.34) - A.y; who.root.position.z += (pose === 'wave' ? -0.44 : -0.55) - A.z;
    for (const [S, k] of [['L', 1], ['R', -1]]) {
      point(b(S + '_Thigh'), b(S + '_Calf'), k * 0.12, 0.12, 1, f); point(b(S + '_Calf'), b(S + '_Foot'), 0, -0.32, 1, f);
      if (pose === 'drive') { point(b(S + '_UpperArm'), b(S + '_Forearm'), k * 0.22, -0.75, 0.6, f); const h = b(S + '_Hand'), e = b(S + '_Forearm'), a = car.turnable.rotation.z; car.wheel.updateWorldMatrix(true, false); if (h) { h.updateWorldMatrix(true, false); B.set(Math.cos(a) * 0.17 * k, Math.sin(a) * 0.17 * k + 0.03, -0.03); car.wheel.localToWorld(B); const to = B.clone(); e.updateWorldMatrix(true, false); to.sub(A.setFromMatrixPosition(e.matrixWorld)).normalize().applyQuaternion(f.clone().invert()); point(e, h, to.x, to.y, to.z, f); } }
      else { const up = k > 0 ? -1 : 1, w = Math.sin(now * 9) * 0.35; if (up > 0 || pose === 'wave' && car.high > 0.4) { point(b(S + '_UpperArm'), b(S + '_Forearm'), k * 0.75, 0.75, -0.1, f); point(b(S + '_Forearm'), b(S + '_Hand'), k * 0.1 + w, 1, 0, f); } else { point(b(S + '_UpperArm'), b(S + '_Forearm'), k * 0.45, -0.8, 0.35, f); point(b(S + '_Forearm'), b(S + '_Hand'), -k * 0.2, 0.05, 1, f); } }
    }
  }
  stand(who, p, dt, now, gait) {
    if (who.root.parent !== this.scene) this.scene.add(who.root);
    who.root.position.set(p.x, this.level(p.x, p.z), p.z); who.root.rotation.set(0, p.rot, 0); gait(); who.update(dt, now);
  }
  /** Height underfoot, on the road or beside it. */
  level(x, z) { const r = this.track.near(x, z), d = Math.abs(r.d); return d < 4.9 && r.dist < 6 ? r.y + 0.05 * (1 - (d / 4.86) ** 2) : this.track.height(x, z); }
  land(car) { const p = car.root.position; for (let i = 0; i < 6; i++) this.dust.puff(p.x + (Math.random() - 0.5) * 2, p.y + 0.2, p.z + (Math.random() - 0.5) * 2); }
  show(on) { this.group.visible = on; if (!on) { const { olivier, ouou, suzie } = this.cast; for (const w of [olivier, ouou, suzie]) { this.scene.add(w.root); w.root.rotation.set(0, 0, 0); } } this.cam.yaw = null; }

  update(dt, now, race, eye) {
    const { olivier, ouou, suzie } = this.cast, party = race.phase === 'won', T = this.track;
    for (const [car, c] of [[this.mine, race.me], [this.theirs, race.them]]) {
      const p = T.at(c.s, c.d), ahead = T.at(c.s + 1.3, c.d + 1.3 * Math.sin(c.psi)), behind = T.at(c.s - 1.3, c.d - 1.3 * Math.sin(c.psi)), y1 = this.level(ahead.x, ahead.z), y0 = this.level(behind.x, behind.z), side = T.at(c.s, c.d + 0.8), other = T.at(c.s, c.d - 0.8), bank = Math.atan((this.level(other.x, other.z) - this.level(side.x, side.z)) / 1.6);
      p.y = (y0 + y1) / 2 + c.h; car.high = c.h; car.pose(dt, now, c, p, Math.atan((y1 - y0) / 2.6) * (c.fly ? 0.3 : 1) + c.tilt, bank);
      if (c.roll) { const up = A.set(0, 0.7, 0).applyQuaternion(car.root.quaternion).clone(); car.root.rotateZ(c.roll); car.root.position.add(up).sub(A.set(0, 0.7, 0).applyQuaternion(car.root.quaternion)); } // turns about its middle
      if (c.v > 5 && !c.fly && (Math.abs(c.d) > ROAD - 0.7 || race.phase === 'spin' && c === race.them)) this.dust.puff(behind.x, p.y + 0.3, behind.z);
      car.root.updateWorldMatrix(true, true);
    }
    this.dust.update(dt, null);
    this.stunts.update(dt, now, race, this.mine.body.localToWorld(B.set(0.8, 1.2, 0.2)).clone(), this.theirs.body);
    this.sit(this.stephane, this.theirs, 0.35, 'drive', dt, now);
    const head = this.stephane.root.getObjectByName('Bip01_Head'); if (head) { head.updateWorldMatrix(true, false); this.helmet.position.copy(this.theirs.body.worldToLocal(A.setFromMatrixPosition(head.matrixWorld))); this.helmet.position.y += 0.085; this.helmet.position.z += 0.02; this.helmet.rotation.y = race.phase === 'drive' && Math.abs(race.gap) < 7 ? (race.me.d < race.them.d ? 0.7 : -0.7) : 0; }
    const o = race.olivier, u = race.ouou;
    if (u.seat === 'car') this.sit(ouou, this.theirs, -0.35, 'wave', dt, now);
    else this.stand(ouou, u, dt, now, () => (party ? ouou.play('laugh') : ouou.gait(u.speed, { still: 'nervous', walk: ['walk', 1.4], jog: ['tired', 2.6], sprint: ['funny', 4] })));
    if (o.seat === 'car') { this.sit(olivier, this.mine, 0.35, 'drive', dt, now); }
    else { const dive = o.state === 'lunge' ? 0.75 : o.state === 'recover' ? 0.35 : 0; olivier.tilt.rotation.x += (dive - olivier.tilt.rotation.x) * (1 - Math.exp(-14 * dt)); this.stand(olivier, o, dt, now, () => (party ? olivier.play('cheer') : olivier.gait(race.phase === 'foot' ? o.real : 0, { still: 'idle', walk: ['walk', 1.4], jog: ['jog', 3.3], sprint: ['sprint', 5.6] }))); }
    // Suzie rides in the passenger seat with her head out of the window
    if (suzie.root.parent !== this.mine.body) this.mine.body.add(suzie.root);
    suzie.root.position.set(-0.53, 0.26, -0.3); suzie.root.rotation.set(0, -0.95, 0); const h = race.them, m = race.me, look = Math.atan2(m.d - h.d, Math.max(-6, h.s - m.s)); suzie.update(dt, now, { rot: 0, speed: 0, sit: true }, race.phase === 'board' ? 0 : THREE.MathUtils.clamp(look, -0.5, 0.5), 0);
    this.lawn.eye.copy(eye); this.lawn.feet[0].set(o.x, 0, o.z); this.lawn.feet[1].set(u.x, 0, u.z); for (const p of this.props) p.update(eye.x, eye.z, this.bias);
  }
  /** The camera of the drive. Returns false on foot, when the player looks around freely. */
  film(dt, race, camera, fov) {
    const T = this.track, c = race.me; let aim = fov, k = 1;
    if (race.phase === 'board') {
      const h = race.them, p = T.at(38.8, 3.9), q = T.at(h.s - 0.5, h.d); this.eye.set(p.x, this.level(p.x, p.z) + 1.35, p.z); this.look.set(q.x, q.y + 0.85, q.z); if (race.ouou.seat === 'run') this.look.lerp(A.set(race.ouou.x, q.y + 1.0, race.ouou.z), 0.35); k = this.cam.yaw === null ? 1 : 0.2; this.cam.yaw = 0; this.cam.chase = false;
    } else if (['drive', 'spin', 'lost'].includes(race.phase)) {
      const p = T.at(c.s, c.d), want = p.rot - c.psi * 0.55; if (!this.cam.chase) { this.cam.chase = true; this.cam.yaw = want; k = 1; } else { this.cam.yaw += Math.atan2(Math.sin(want - this.cam.yaw), Math.cos(want - this.cam.yaw)) * (1 - Math.exp(-7 * dt)); k = 1; }
      const y = this.cam.yaw, d = 5.7 + c.v * 0.025, x = p.x - Math.sin(y) * d, z = p.z - Math.cos(y) * d; this.cam.y = this.cam.y === undefined || Math.abs(this.cam.y - p.y) > 6 ? p.y : this.cam.y + (p.y - this.cam.y) * (1 - Math.exp(-9 * dt));
      this.cam.h = (this.cam.h || 0) + (c.h - (this.cam.h || 0)) * (1 - Math.exp(-6 * dt)); this.eye.set(x, Math.max(this.level(x, z) + 0.8, this.cam.y + 2.15 + this.cam.h * 0.55), z); this.look.set(p.x + Math.sin(y) * 7, p.y + 0.75 + this.cam.h * 0.7, p.z + Math.cos(y) * 7); if (this.mine.shake > 0.02) this.eye.y += (Math.random() - 0.5) * 0.12 * this.mine.shake;
      aim = fov + Math.min(22, c.v * 0.36) + (c.boost ? 5 : 0);
    } else return false;
    camera.position.lerp(this.eye, k); camera.lookAt(this.look); if (Math.abs(camera.fov - aim) > 0.05) { camera.fov += (aim - camera.fov) * (1 - Math.exp(-4 * dt)); camera.updateProjectionMatrix(); }
    return true;
  }
}
