// OuOu's clothes: taking them off his body, and the pieces that fly through the air.
import * as THREE from 'three';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/** Lets the body material show what is underneath, piece by piece. Returns the uniform: [left boot, right boot, robe, unused, unused, shorts], 1 = off. */
function undressable(root, under) {
  const off = { value: [0, 0, 0, 0, 0, 0] };
  root.traverse((o) => {
    if (!o.isMesh || !/body/.test(o.material.name) || !under) return;
    const m = o.material = o.material.clone();
    m.onBeforeCompile = (s) => {
      s.uniforms.uUnder = { value: under }; s.uniforms.uOff = off;
      s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform sampler2D uUnder; uniform float uOff[6];
        // x: 0 skin, 1 boots, 2 robe, 3 shorts; places in the body texture
        int garment(vec2 p) {
          float a = min(p.x, 1. - p.x);
          if (a < 0.31 && p.y < 0.252) return 3;
          if (a < 0.31 && p.y > 0.355 && p.y < (a < 0.093 ? mix(0.482, 0.436, a / 0.093) : a < 0.185 ? 0.436 : mix(0.436, 0.47, clamp((a - 0.185) / 0.074, 0., 1.)))) return 1;
          if (p.y > 0.7 && a < 0.43 && (a > 0.328 ? p.y > 0.86 + (a - 0.328) * 0.2 && p.y > 0.922 : a > mix(0.298, 0.209, clamp((p.y - 0.7) / 0.17, 0., 1.)))) return 1;
          if (a > 0.316 || (p.y > 0.428 && p.y < 0.84)) return 2;
          return 0;
        }
        void main() {
        float bared = 0.;`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 p = fract(vMapUv); int g = garment(p); bool right = p.x > 0.5;
          if (g == 1) { if ((right ? uOff[1] : uOff[0]) > 0.5) { bared = 1.; diffuseColor.rgb = texture2D(uUnder, vMapUv).rgb; } }
          else if (g == 2 && uOff[2] > 0.5) { bared = min(p.x, 1. - p.x) < 0.316 ? 1. : 0.; diffuseColor.rgb = texture2D(uUnder, vMapUv).rgb; }
          else if (g == 3 && uOff[5] > 0.5) diffuseColor.rgb = texture2D(uUnder, vMapUv).rgb; }`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (bared > 0.5) normal = nonPerturbedNormal;');
    };
    m.customProgramCacheKey = () => 'undressable';
  });
  return off;
}

const cloth = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide });
/** A flat garment cut from an outline, crumpled a little. */
function cut(points, color, depth = 0.035) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  let g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, steps: 1 }).translate(0, 0, -depth / 2);
  g = new TessellateModifier(0.06, 6).modify(g.index ? g.toNonIndexed() : g); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-3); const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setZ(i, P.getZ(i) + Math.sin(x * 11 + y * 5) * 0.045 + Math.sin(y * 17 - x * 6) * 0.025 + Math.sin(x * 31 + y * 9) * 0.008 - (x * x) * 0.5); }
  g.computeVertexNormals(); return new THREE.Mesh(g, cloth(color));
}
const satin = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, sheen: 0.6, sheenRoughness: 0.35, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#fff'), 0.4), side: THREE.DoubleSide });
const leather = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.4 });
const RED = '#a01020', GOLD = '#d69e34', IVORY = '#e6e0d2';
/** A boxing glove along +y from the wrist at the origin; the thumb is on +x and the palm faces +z. */
function glove() {
  const g = new THREE.Group(), fist = new THREE.SphereGeometry(1, 40, 28), P = fist.attributes.position;
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const t = (y + 1) / 2, w = 0.8 + 0.32 * THREE.MathUtils.smoothstep(t, 0.1, 0.7);
    x *= w; z *= w * (z > 0 ? 0.92 : 1.08); if (z > 0) z -= 0.16 * Math.exp(-((t - 0.42) ** 2) / 0.02) * (1 - x * x * 0.6); // the crease of the curled fingers
    P.setXYZ(i, x * 0.074, 0.125 + y * 0.108, z * 0.072);
  }
  fist.computeVertexNormals(); g.add(new THREE.Mesh(fist, leather(RED)));
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.029, 0.062, 8, 18).rotateZ(-0.18).translate(0.069, 0.112, 0.03), leather('#8d0d1b')); g.add(thumb);
  g.add(new THREE.Mesh(new THREE.LatheGeometry([[0.05, -0.075], [0.056, -0.07], [0.054, -0.03], [0.05, 0.015], [0.058, 0.05]].map(([r, y]) => new THREE.Vector2(r, y)), 30), Object.assign(leather(IVORY), { side: THREE.DoubleSide })));
  g.add(new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.006, 8, 30).rotateX(Math.PI / 2).translate(0, -0.071, 0), leather(GOLD)));
  for (let i = 0; i < 4; i++) g.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.0035, 0.03, 3, 6).rotateZ(Math.PI / 2 + (i % 2 ? 0.3 : -0.3)).translate(0, -0.052 + i * 0.019, 0.055), cloth('#f4f1ea')));
  return g;
}
const mirror = (half) => [...half, ...half.slice().reverse().map(([x, y]) => [-x, y])];
const BUILD = {
  glove() { const g = glove(), o = new THREE.Group(); g.position.y = -0.06; g.scale.setScalar(1.2); o.add(g); return o; },
  boot() {
    const g = new THREE.Group(), pos = [], ix = [], rings = 14, seg = 16;
    for (let i = 0; i <= rings; i++) { const t = i / rings, z = -0.15 + t * 0.3, w = 0.052 * Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.08 + t * 0.9)), 0.4) * (0.85 + 0.2 * t), h = 0.05 + 0.07 * (1 - THREE.MathUtils.smoothstep(t, 0.3, 0.75)); for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI; pos.push(Math.cos(a) * w, 0.012 + Math.pow(Math.sin(a), 0.7) * h * (i === rings || i === 0 ? 0.35 : 1), z); } }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const q = i * (seg + 1) + j; ix.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1); }
    const up = new THREE.BufferGeometry(); up.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); up.setIndex(ix); up.computeVertexNormals(); g.add(new THREE.Mesh(up, leather(RED)));
    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.2, 4, 14).rotateX(Math.PI / 2).scale(1, 0.3, 1), cloth('#dcdad2')); g.add(sole);
    // The soft shaft has flopped over a little
    const shaft = new THREE.LatheGeometry([[0.05, 0], [0.047, 0.05], [0.051, 0.11], [0.056, 0.17], [0.058, 0.2]].map(([r, y]) => new THREE.Vector2(r, y)), 26, 0, Math.PI * 2), P = shaft.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setX(i, P.getX(i) + y * y * 1.6 + Math.sin(y * 60) * 0.004); } shaft.computeVertexNormals();
    g.add(new THREE.Mesh(shaft.translate(0, 0.06, -0.085), Object.assign(leather('#8d0d1b'), { side: THREE.DoubleSide })), new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.007, 8, 26).rotateX(Math.PI / 2).translate(0.064, 0.26, -0.085), leather(GOLD)));
    for (let i = 0; i < 4; i++) g.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.05, 3, 6).rotateZ(Math.PI / 2 + (i % 2 ? 0.25 : -0.25)).translate(0, 0.122 - i * 0.013, 0.0 + i * 0.024), cloth('#efeee8')));
    g.scale.setScalar(1.15); return g;
  },
  robe() {
    const g = new THREE.Group(), m = cut(mirror([[0.05, 0.2], [0.14, 0.33], [0.3, 0.27], [0.58, -0.12], [0.44, -0.22], [0.29, 0.02], [0.34, -0.62], [0.02, -0.62]]), RED); m.material = satin(RED); g.add(m);
    for (const s of [-1, 1]) g.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.78, 4, 8).scale(1, 1, 0.4).rotateZ(s * 0.06).translate(s * 0.05, -0.2, 0.06), satin(GOLD)));
    return g;
  },
  shorts: () => cut(mirror([[0, 0.24], [0.27, 0.24], [0.34, -0.27], [0.04, -0.28], [0, -0.03]]), '#d69e34', 0.06),
};
/** A garment that hangs over a head like a towel; the origin is the middle of the head. */
function drape(color, length) {
  const prof = [[0.001, 0.2], [0.07, 0.185], [0.115, 0.14], [0.135, 0.07], [0.145, -0.02], [0.165, -0.12], [0.215, -0.2], [0.27, -0.26], [0.29, -0.34], [0.295, -0.44]].filter(([, y]) => y > -length).map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(28), 72), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(x, z), k = Math.max(0, 0.12 - y); const f = 1 + k * (0.35 * Math.sin(a * 6 + y * 4) + 0.2 * Math.sin(a * 11 - y * 7)); P.setXYZ(i, x * f, y - k * 0.16 * Math.sin(a * 3 + 1), z * f * 0.86); }
  g.computeVertexNormals(); return new THREE.Mesh(g, cloth(color));
}
const WORN = { robe() {
  const g = drape(RED, 0.42); g.geometry.scale(1.14, 1.04, 1.22); g.material = satin(RED);
  // Empty sleeves stick out at the sides, and the gold lapel hangs over his face
  for (const s of [-1, 1]) { const t = new THREE.CapsuleGeometry(0.06, 0.42, 6, 14, 10), P = t.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setX(i, P.getX(i) + Math.sin(y * 16) * 0.018); P.setZ(i, P.getZ(i) * (1 + 0.25 * Math.sin(y * 34))); } t.computeVertexNormals(); g.add(new THREE.Mesh(t.rotateZ(s * 0.75).translate(s * 0.31, -0.13, 0), satin('#8d0d1b'))); }
  for (const s of [-1, 1]) g.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.2, 4, 8).scale(1, 1, 0.4).rotateX(-0.2).translate(s * 0.045, -0.03, 0.163), satin(GOLD)));
  return g;
}, shorts: () => drape('#d69e34', 0.27) };
/** on: the shape it takes on Olivier's head */
export function garment(kind, on) { const g = (on && WORN[kind] || BUILD[kind])(); g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g; }

/** Whiffs that rise from a place: green for a smell, tan for dust. */
export class Stink {
  constructor(scene, n = 14, rgb = [180, 200, 50], size = 1) {
    this.size = size;
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); for (const [k, a] of [[0, 0.8], [0.5, 0.33], [1, 0]]) g.addColorStop(k, `rgba(${rgb.map((v) => v * (1 - k * 0.3) | 0)},${a})`); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    this.list = Array.from({ length: n }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 })); s.userData.age = 9; s.visible = false; scene.add(s); return s; }); this.next = 0; this.wait = 0;
  }
  puff(x, y, z) { const s = this.list[this.next++ % this.list.length]; s.position.set(x + (Math.random() - 0.5) * 0.4, y, z + (Math.random() - 0.5) * 0.4); s.userData.age = 0; s.visible = true; }
  /** at: a position to smell from, or null */
  update(dt, at) {
    if (at && (this.wait -= dt) <= 0) { this.wait = 0.11; this.puff(at.x, at.y, at.z); }
    for (const s of this.list) { const a = s.userData.age += dt; if (a > 1.3) { s.visible = false; continue; } s.position.y += dt * 0.55; s.position.x += Math.sin(a * 6 + s.id) * dt * 0.25; s.scale.setScalar((0.22 + a * 0.4) * this.size); s.material.opacity = 0.75 * Math.sin(Math.min(1, a / 1.3) * Math.PI); }
  }
}

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), M = new THREE.Matrix4();
/** OuOu's boxing outfit: robe, gloves, boots and shorts. set(n) takes the first n pieces off. */
export class Boxer {
  constructor(root, under) {
    this.root = root; this.off = undressable(root, under); this.bone = (n) => root.getObjectByName('Bip01_' + n);
    root.updateMatrixWorld(true);
    this.gloves = ['L', 'R'].map((S) => {
      const hand = this.bone(S + '_Hand'), at = (n) => this.bone(S + '_' + n).getWorldPosition(new THREE.Vector3()), w = at('Hand');
      const y = at('Finger2').sub(w).normalize(), x = at('Finger0').sub(w); x.addScaledVector(y, -x.dot(y)).normalize(); const z = new THREE.Vector3().crossVectors(x, y);
      // Mirror the left one, so both palms face the body
      const g = glove(); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); g.quaternion.setFromRotationMatrix(M.makeBasis(x, y, z)); g.position.copy(w).addScaledVector(y, -0.01); g.scale.set(1.12, 1.12, S === 'L' ? 1.12 : -1.12);
      if (S === 'R') g.traverse((o) => { if (o.isMesh) o.material.side = THREE.DoubleSide; });
      root.add(g); root.worldToLocal(g.position); g.quaternion.premultiply(root.getWorldQuaternion(new THREE.Quaternion()).invert()); g.updateMatrixWorld(true); hand.attach(g); return g;
    });
    // The skirt of the robe: open at the front, pushed out by his legs
    const N = this.N = 48, R = this.R = 9, g = new THREE.BufferGeometry(), ix = [];
    for (let r = 0; r < R; r++) for (let i = 0; i < N; i++) { const q = r * (N + 1) + i; ix.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); }
    const col = []; for (let r = 0; r <= R; r++) for (let i = 0; i <= N; i++) { const edge = r === R || i < 2 || i > N - 2, c = new THREE.Color(edge ? GOLD : RED); col.push(c.r, c.g, c.b); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((R + 1) * (N + 1) * 3), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix);
    const m = satin('#ffffff'); m.vertexColors = true; m.sheenColor.set('#c05060'); this.skirt = new THREE.Mesh(g, m); this.skirt.castShadow = this.skirt.receiveShadow = true; this.skirt.frustumCulled = false; root.add(this.skirt);
    // The belt hides where the skirt joins, with a knot and two loose ends in front
    this.belt = new THREE.Group(); const b = satin(GOLD), S = this.size; this.belt.add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.06, 48, 1, true).scale(S.rx + 0.012, 1, S.rz + 0.012), b), new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10).scale(1.3, 1, 0.8).translate(0.02, 0, S.rz + 0.02), b));
    for (const s of [-1, 1]) this.belt.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.008, 1, 6, 1).rotateZ(s * 0.16).translate(0.02 + s * 0.035, -0.12, S.rz + 0.028), b));
    this.belt.traverse((o) => { o.castShadow = o.receiveShadow = true; }); root.add(this.belt);
    this.lag = 0;
  }
  set(n) { this.n = n; const v = this.off.value; v[0] = n > 3 ? 1 : 0; v[1] = n > 4 ? 1 : 0; v[2] = n > 2 ? 1 : 0; v[5] = n > 5 ? 1 : 0; this.gloves[0].visible = n < 1; this.gloves[1].visible = n < 2; this.skirt.visible = this.belt.visible = n < 3; }
  /** After the body has moved. flow: speed in m/s, which makes the skirt fly back. */
  update(t, flow = 0, seated = false) {
    this.skirt.visible = this.belt.visible = this.n < 3 && !seated; if (!this.skirt.visible) return;
    const { root, N, R } = this, P = this.skirt.geometry.attributes.position; root.updateMatrixWorld(true); this.lag += (flow - this.lag) * 0.1;
    const loc = (n, v) => root.worldToLocal(this.bone(n).getWorldPosition(v)), hip = loc('Pelvis', new THREE.Vector3()), up = loc('Spine2', new THREE.Vector3()).sub(hip).normalize(), legs = ['L', 'R'].map((S) => [loc(S + '_Thigh', new THREE.Vector3()), loc(S + '_Calf', new THREE.Vector3())]);
    const S = this.size; 
    // Upright, his spine already leans by S.lean; the belt tips with the rest
    const tip = Math.atan2(up.z, up.y) - S.lean, ct = Math.cos(tip), st = Math.sin(tip), wx = Math.atan2(up.x, up.y);
    // Running pulls his back forward: the waist gets a little narrower
    const thin = Math.min(0.04, this.lag * 0.01); this.belt.scale.z = 1 - thin / S.rz;
    this.belt.rotation.set(tip, 0, -wx); this.belt.position.set(hip.x + wx * S.top, hip.y + S.top * ct - S.z * st, hip.z + S.z * ct + S.top * st);
    for (let r = 0; r <= R; r++) {
      const k = r / R, y = hip.y + S.top - k * S.length;
      for (let i = 0; i <= N; i++) {
        const a = S.gap * (1 + k * 1.1) + (i / N) * (Math.PI * 2 - 2 * S.gap * (1 + k * 1.1)), sx = Math.sin(a), cz = Math.cos(a), fold = 1 + k * 0.07 * Math.sin(a * 9 + 0.6) + k * 0.04 * Math.sin(a * 17);
        let x = hip.x + wx * S.top * (1 - k) + sx * (S.rx + k * 0.05) * fold, z = S.z + cz * (S.rz - thin * (1 - k) + k * 0.05) * fold; const hang = (1 - k) * (1 - k), drop = -z * st * hang + (ct - 1) * S.top; z = hip.z + z * (1 + (ct - 1) * hang) + S.top * st * (1 - k); z -= k * k * Math.min(0.2, this.lag * 0.035); x += k * 0.012 * Math.sin(t * 9 + a * 3) * Math.min(1, this.lag);
        for (const [h, c] of legs) { // stay outside each thigh
          const u = THREE.MathUtils.clamp((h.y - y) / Math.max(0.05, h.y - c.y), 0, 1), lx = h.x + (c.x - h.x) * u, lz = h.z + (c.z - h.z) * u, dx = x - lx, dz = z - lz, d = Math.hypot(dx, dz) || 1e-3, need = S.thigh * (1 - 0.2 * u);
          if (d < need) { x += dx / d * (need - d); z += dz / d * (need - d); }
        }
        P.setXYZ(r * (N + 1) + i, x, y + drop + k * k * Math.min(0.1, this.lag * 0.018) * (cz < 0 ? -cz : 0), z);
      }
    }
    P.needsUpdate = true; this.skirt.geometry.computeVertexNormals();
  }
  size = { top: 0.06, length: 0.42, gap: 0.12, rx: 0.27, rz: 0.256, z: 0.036, thigh: 0.135, lean: 0 };
}
