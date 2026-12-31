// Draws mission 4, the walk around the ground: everybody at their own pace, the places to find, and the camera. The rules are in walk.js.
import * as THREE from 'three';
import { SPOTS, level } from './walk.js';

const RUN = { still: 'idle', walk: ['walk', 1.4], jog: ['jog', 3.3], sprint: ['sprint', 5.6] }, SETS = { ouou: { still: 'nervous', walk: ['walk', 1.4], jog: ['tired', 2.6], sprint: ['funny', 4] }, pat: { still: 'idle', walk: ['tired', 1.7], jog: ['jog', 3.3], sprint: ['sprint', 5.6] } };
const JOY = { ouou: 'laugh', olivier: 'cheer' };

export class StrollView {
  /** ground: the PitchView, which owns the stadium, the ball and the footballers */
  constructor(ground, cast) {
    this.ground = ground; this.folk = { ...ground.crew, ...cast }; delete this.folk.jerome; this.eye = new THREE.Vector3(); this.far = 3.8; this.b = {};
    const G = this.group = new THREE.Group(); G.visible = false; ground.group.add(G);
    const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, 'rgba(255,205,90,0)'); q.addColorStop(1, 'rgba(255,205,90,0.75)'); g.fillStyle = q; g.fillRect(0, 0, 4, 128); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const beam = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }), ring = new THREE.MeshBasicMaterial({ color: '#ffd061', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.marks = SPOTS.map((s) => { const m = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 14, 20, 1, true).translate(0, 7, 0), beam), b = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.88, 48).rotateX(-Math.PI / 2).translate(0, 0.06, 0), ring); m.add(a, b); m.position.set(s.x, level(s.x, s.z) + 0.02, s.z); G.add(m); return m; });
  }
  show(on) {
    for (const c of Object.values(this.folk)) c.root.visible = true;
    this.group.visible = on; const v = this.ground; v.crew.jerome.root.visible = !on; this.fresh = true; v.bx = v.bz = undefined;
    for (const n of ['ring', 'edge', 'arrow']) v[n].visible = false;
    for (const c of Object.values(this.folk)) if (c.tilt) { c.tilt.rotation.set(0, 0, 0); c.tilt.position.set(0, 0, 0); }
  }
  update(dt, now, w, camera, yaw, pitch, fov) {
    const me = w.me, v = this.ground, posing = w.photo > 0;
    for (const [id, p] of Object.entries(w.folk)) {
      const c = this.folk[id]; c.root.position.set(p.x, level(p.x, p.z), p.z); c.root.rotation.set(0, p.rot, 0);
      if (id === 'suzie') { const a = p === me ? 0 : Math.atan2(me.x - p.x, me.z - p.z) - p.rot; c.update(dt, now, { rot: p.rot, speed: p.speed, sit: posing || (p.speed < 0.2 && w.still > 1.2) }, posing ? 0 : Math.atan2(Math.sin(a), Math.cos(a)), posing || p !== me ? 0.12 : 0); continue; }
      if (posing) c.play(id === 'ouou' ? 'laugh' : 'cheer', 0.25); else if (p.joy > 0 && p.speed < 0.4) c.play(JOY[id] || 'cheer', 0.25); else c.gait(p.speed, SETS[id] || RUN);
      c.update(dt, now); if (p.kick !== undefined) { v.kick(c, p.kick); p.kick += dt; if (p.kick > 0.6) p.kick = undefined; }
    }
    const b = w.ball, B = v.ball, dx = b.x - (this.b.x ?? b.x), dz = b.z - (this.b.z ?? b.z), l = Math.hypot(dx, dz); this.b = { x: b.x, z: b.z }; B.position.set(b.x, b.y + level(b.x, b.z), b.z);
    if (l > 1e-5 && l < 2) B.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(dz, 0, -dx).normalize(), Math.min(0.5, l / 0.115))).normalize();
    this.marks.forEach((m, i) => { m.visible = !w.seen.has(i) && !posing; m.children[1].scale.setScalar(1 + Math.sin(now * 3 + i) * 0.12); m.children[0].material.opacity = 0.5 + Math.sin(now * 2) * 0.12; });
    // The camera walks behind; for the picture it steps back and shows everybody
    const dog = w.who === 'suzie', tall = camera.aspect < 1, fx = -Math.sin(yaw), fz = -Math.cos(yaw), side = posing || dog ? 0 : 0.45, tilt = posing ? 0.1 : pitch, hx = me.x - fz * side, hz = me.z + fx * side, hy = level(me.x, me.z) + (posing ? 1.15 : dog ? 0.95 : 1.6), want = posing ? (tall ? 6.4 : 5) : dog ? 2.9 : 3.8, d = w.clear(me.x, me.z, -fx, -fz, want);
    this.far = this.fresh ? d : this.far + (d - this.far) * (1 - Math.exp(-(d < this.far ? 18 : 4) * dt)); this.eye.set(hx - fx * this.far * Math.cos(tilt), Math.max(level(hx, hz) + 0.35, hy + Math.sin(tilt) * this.far), hz - fz * this.far * Math.cos(tilt));
    camera.position.lerp(this.eye, this.fresh || camera.position.distanceTo(this.eye) > 6 ? 1 : 1 - Math.exp(-20 * dt)); this.fresh = false;
    camera.lookAt(camera.position.x + fx * Math.cos(tilt), camera.position.y - Math.sin(tilt), camera.position.z + fz * Math.cos(tilt)); const F = fov + (!posing && me.speed > 5 ? 5 : 0); if (Math.abs(camera.fov - F) > 0.05) { camera.fov += (F - camera.fov) * (1 - Math.exp(-5 * dt)); camera.updateProjectionMatrix(); }
    for (const [id, p] of Object.entries(w.folk)) this.folk[id].root.visible = p === me || Math.hypot(p.x - camera.position.x, p.z - camera.position.z) > (id === 'suzie' ? 0.9 : 1.5); // nobody right in front of the lens
    v.place.update(dt, camera.position);
  }
}
