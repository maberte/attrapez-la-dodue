import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

/** One person on screen. Clips: idle look nervous crouch walk jog sprint funny tired laugh cheer */
export class Character {
  constructor(gltf, look) {
    this.root = new THREE.Group();
    this.tilt = new THREE.Group(); this.root.add(this.tilt);
    this.now = null; this.info = {}; this.look = look;
    if (gltf) {
      const m = clone(gltf.scene); this.tilt.add(m);
      m.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
      this.mixer = new THREE.AnimationMixer(m);
      this.actions = Object.fromEntries(gltf.animations.map((c) => [c.name, this.mixer.clipAction(c)]));
      m.traverse((o) => { if (o.userData.clipSpeeds) this.info = o.userData.clipSpeeds; });
      this.arms = look.arms ? ['L', 'R'].map((s) => m.getObjectByName(`Bip01_${s}_UpperArm`)) : [];
      if (look.height) m.scale.multiplyScalar(look.height);
    } else {
      const M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 });
      const add = (g, c, y, sx = 1, sz = 1) => { const q = new THREE.Mesh(g, M(c)); q.position.y = y; q.scale.set(sx, 1, sz); q.castShadow = true; this.tilt.add(q); return q; };
      add(new THREE.CapsuleGeometry(0.16, 0.6, 6, 14), look.legs, 0.48, 1.3);
      this.body = add(new THREE.CapsuleGeometry(look.girth, 0.4, 8, 18), look.shirt, 1.12);
      add(new THREE.SphereGeometry(0.13, 18, 14), '#c99474', 1.66);
      this.actions = {};
    }
  }
  play(name, fade = 0.2, speed = 1) {
    const a = this.actions[name];
    if (!a) { this.name = name; return; }
    a.timeScale = speed;
    if (this.now === a) return;
    a.reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (this.now) this.now.fadeOut(fade);
    this.now = a; this.name = name;
  }
  /** Picks the gait for a ground speed and matches the feet to it. */
  gait(v, set) {
    if (v < 0.25) return this.play(set.still, 0.25);
    const [name, base] = v < 2.4 ? set.walk : v < 4.6 ? set.jog : set.sprint;
    this.play(name, 0.18, THREE.MathUtils.clamp(v / (this.info[name] || base), 0.5, 2));
  }
  /** Holds the upper arms away from a round body. */
  spread() {
    if (!this.arms.length) return;
    this.root.updateWorldMatrix(true, true);
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(new THREE.Quaternion()));
    this.arms.forEach((b, i) => {
      const p = b.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
      b.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(f.clone().applyQuaternion(p), (i ? -1 : 1) * this.look.arms));
    });
  }
  /** Swings the right arm overhead, as in a throw. */
  toss() { this.swing = 0.5; }
  update(dt, t) {
    if (this.mixer) {
      this.mixer.update(dt); this.spread();
      if (this.swing > 0 && this.arms[1]) {
        this.swing -= dt; this.root.updateWorldMatrix(true, true);
        const b = this.arms[1], side = new THREE.Vector3(1, 0, 0).applyQuaternion(this.root.getWorldQuaternion(new THREE.Quaternion())).applyQuaternion(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
        b.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(side, -2.6 * Math.sin(Math.max(0, this.swing) / 0.5 * Math.PI)));
      }
    }
    else {
      const low = this.name === 'crouch' ? 0.62 : 1;
      this.tilt.scale.y += (low - this.tilt.scale.y) * 0.15;
      this.tilt.position.y = /walk|jog|sprint|funny|tired/.test(this.name || '') ? Math.abs(Math.sin(t * 11)) * 0.07 : 0;
    }
  }
}
