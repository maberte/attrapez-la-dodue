import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

/** Fine short hairs, as a normal map drawn once. */
function furTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 5200; i++) { const x = Math.random() * S, y = Math.random() * S, l = 8 + Math.random() * 18, v = Math.random() < 0.5 ? -1 : 1; g.strokeStyle = `rgba(${128 + v * 10},${128 + v * 75},215,0.5)`; g.lineWidth = 0.7 + Math.random() * 0.8; for (const ox of [0, -S]) { g.beginPath(); g.moveTo(x + ox, y); g.lineTo(x + ox + l, y + (Math.random() - 0.5) * 4); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

/** Suzie: her skeleton is moved by code, so her steps always match her speed. */
export class Dog {
  constructor(gltf) {
    this.root = new THREE.Group(); this.b = {}; this.rest = {}; this.phase = 0; this.sit = 0; this.go = 0; this.run = 0; this.turn = 0; this.lift = 0; this.barkT = 9; this.last = null;
    if (!gltf) return;
    const m = clone(gltf.scene); this.root.add(m); const fur = furTexture();
    m.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (o.material.name === 'coat') { o.material.normalMap = fur; o.material.normalScale.setScalar(1.1); } } if (o.isBone) { this.b[o.name] = o; this.rest[o.name] = o.position.clone(); } });
  }
  bark() { this.barkT = 0; }
  /** s: {rot, speed, sit}; glance: angle to what she looks at, relative to her body */
  update(dt, t, s, glance = 0, up = 0) {
    const b = this.b; if (!b.body) return;
    const ease = (k) => 1 - Math.exp(-k * dt), v = s.speed;
    this.sit += ((s.sit ? 1 : 0) - this.sit) * ease(5); this.go += (Math.min(1, v / 0.9) - this.go) * ease(9); this.run += (THREE.MathUtils.smoothstep(v, 3.4, 5) - this.run) * ease(6);
    const dr = this.last === null ? 0 : Math.atan2(Math.sin(s.rot - this.last), Math.cos(s.rot - this.last)) / Math.max(dt, 1e-3); this.last = s.rot; this.turn += (Math.max(-1, Math.min(1, dr * 0.12)) - this.turn) * ease(6);
    this.phase += dt * v / (0.62 + 0.24 * Math.min(v, 7)); this.barkT += dt;
    const { sit, go, run } = this, w = this.phase * Math.PI * 2, trot = THREE.MathUtils.smoothstep(v, 1.2, 1.9), A = go * (0.34 + 0.2 * trot + 0.22 * run), mix = THREE.MathUtils.lerp;
    // Phase of each foot: walk (four beats), trot (diagonal pairs), gallop (front pair, then back pair)
    const ph = { hL: [0, 0, 0], fL: [0.25, 0.5, 0.45], hR: [0.5, 0.5, 0.1], fR: [0.75, 0, 0.57] };
    const breathe = Math.sin(t * (go > 0.5 ? 14 : 9)) * 0.006, bark = this.barkT < 0.5 ? Math.sin(Math.min(1, this.barkT / 0.18) * Math.PI) : 0;
    const bob = (Math.sin(w * 2) * 0.012 * trot * (1 - run) + Math.sin(w + 0.6) * 0.045 * run) * go;
    b.body.position.y = mix(this.rest.body.y + bob - 0.012 * go, 0.165, sit); b.body.position.z = mix(this.rest.body.z, this.rest.body.z - 0.02, sit);
    const pitch = mix(Math.sin(w + 2.1) * 0.13 * run * go, -0.76, sit); b.body.rotation.set(pitch, this.turn * -0.12, Math.sin(w) * 0.03 * go * (1 - run));
    const flex = Math.sin(w + 0.4) * 0.16 * run * go; b.chest.rotation.set(flex + breathe, this.turn * 0.25, 0); b.chest.scale.set(1 + breathe, 1, 1);
    for (const [leg, p] of Object.entries(ph)) {
      const front = leg[0] === 'f', S = leg[1], q = p[0] === p[1] && !run ? p[0] : mix(mix(p[0], p[1], trot), p[2], run), a = w + q * Math.PI * 2, sw = Math.sin(a), lift = Math.max(0, Math.cos(a)) * go;
      if (front) {
        b['fu' + S].rotation.x = mix(-sw * A - lift * 0.18 - flex, 0.80, sit); b['fl' + S].rotation.x = mix(lift * (0.75 + 0.5 * run), 0, sit); b['fp' + S].rotation.x = mix(lift * 1.0, -0.04, sit);
      } else {
        b['hu' + S].rotation.x = mix(-sw * A * 1.05 - lift * 0.25, -0.36, sit); b['hl' + S].rotation.x = mix(lift * (0.65 + 0.35 * run), 1.62, sit); b['hp' + S].rotation.x = mix(-lift * 0.6, -1.65, sit);
      }
    }
    // Head: steady while moving, turned to whatever she watches; the tail wags
    const g = Math.max(-1.1, Math.min(1.1, glance)); this.glance = (this.glance || 0) + (g - (this.glance || 0)) * ease(5); this.lift += (up - this.lift) * ease(5);
    b.neck.rotation.set(mix(0.1 * go + 0.3 * run - pitch * 0.6, 0.42, sit) - bark * 0.25, this.glance * 0.5, 0);
    b.head.rotation.set(mix(-0.05 - 0.2 * run, 0.28, sit) - this.lift - bark * 0.3, this.glance * 0.5, Math.sin(t * 0.7) > 0.86 && sit > 0.8 ? 0.2 : 0);
    const wag = Math.sin(t * (sit > 0.5 ? 9 : 13)) * mix(0.42, 0.2, run); b.tail1.rotation.set(mix(0.42 - 0.1 * run, 0.72, sit), wag, 0); b.tail2.rotation.set(mix(0.22, 0.05, sit), wag * 0.7, 0); b.tail3.rotation.set(0.12, wag * 0.6, 0);
  }
}
