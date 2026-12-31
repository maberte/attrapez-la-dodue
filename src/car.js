// The rally cars: a CC0 model of a small hatchback, with paint, livery, mud, glass and lights made here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const W = 4.1, Y0 = 0.2, Y1 = 1.5, X1 = 0.95; // the box of the car the livery is drawn on, in metres
const PX = 500;
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
const texture = (c, color = true) => { const t = new THREE.CanvasTexture(c); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const write = (g, s, x, y, size, color, { font = 'Arial Black, Impact, sans-serif', align = 'center', slant = 0, spin = 0, max } = {}) => { g.save(); g.translate(x, y); g.rotate(spin); g.transform(1, 0, slant, 1, 0, 0); g.font = `900 ${size}px ${font}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, 0, 0, max); g.restore(); };
function plate(g, x, y, s, number, spin = 0) {
  g.save(); g.translate(x, y); g.rotate(spin); g.fillStyle = '#f3f1ea'; g.fillRect(-s * 0.5, -s * 0.42, s, s * 0.84); g.fillStyle = '#121212'; g.fillRect(-s * 0.5, -s * 0.42, s, s * 0.16);
  write(g, 'RALLYE DODUE', 0, -s * 0.335, s * 0.085, '#f3f1ea', { font: 'Arial, sans-serif' }); write(g, number, 0, s * 0.1, s * 0.62, '#121212'); g.restore();
}
/** Both sides, one above the other. Each is drawn as seen from outside, so the writing reads the right way. */
function sides({ base, light, accent, number, name, second }) {
  const w = W * PX, h = (Y1 - Y0) * PX;
  return canvas(w, h * 2, (g) => {
    for (const left of [true, false]) { // the left side of the car has its nose on the left of the picture
      g.save(); g.translate(0, left ? 0 : h); g.beginPath(); g.rect(0, 0, w, h); g.clip();
      const X = (z) => (left ? 0.5 - z / W : 0.5 + z / W) * w, Y = (y) => (Y1 - y) / (Y1 - Y0) * h, poly = (c, l) => { g.fillStyle = c; g.beginPath(); l.forEach(([z, y], i) => (i ? g.lineTo(X(z), Y(y)) : g.moveTo(X(z), Y(y)))); g.fill(); };
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      poly(light, [[2.05, 0.2], [2.05, 0.62], [0.4, 0.5], [-0.75, 0.62], [-1.5, 1.5], [-2.05, 1.5], [-2.05, 0.2]]); // a light sweep that climbs to the tail
      poly(accent, [[2.05, 0.62], [2.05, 0.675], [0.4, 0.545], [-0.71, 0.665], [-1.42, 1.5], [-1.5, 1.5], [-0.75, 0.62], [0.4, 0.5]]);
      poly(accent, [[-0.98, 0.64], [-1.06, 0.64], [-1.78, 1.5], [-1.7, 1.5]]);
      plate(g, X(0.24), Y(0.69), 0.43 * PX, number);
      write(g, name, X(-0.68), Y(0.845), 0.1 * PX, light, { slant: -0.2, max: (name.length > 7 ? 0.42 : 0.6) * PX }); write(g, second, X(-0.68), Y(0.755), 0.062 * PX, light, { slant: -0.2, max: 0.5 * PX });
      write(g, 'CROISSANT', X(1.2), Y(0.755), 0.075 * PX, light, { slant: -0.25, max: 0.52 * PX });
      write(g, 'LA DODUE', X(-1.62), Y(0.83), 0.085 * PX, base, { slant: -0.25, max: 0.5 * PX }); write(g, second, X(-1.86), Y(0.6), 0.07 * PX, accent, { slant: -0.25 }); write(g, 'BOULANGERIE', X(0.1), Y(0.4), 0.062 * PX, base, { slant: -0.2, max: 0.7 * PX });
      g.restore();
    }
  });
}
/** Roof, bonnet and boot, seen from above with the nose at the top. */
function above({ base, light, accent, number, name }) {
  const w = X1 * 2 * PX, h = W * PX;
  return canvas(w, h, (g) => {
    const Z = (z) => (0.5 - z / W) * h, c = w / 2; g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.fillStyle = accent; g.fillRect(0, Z(-1.34), w, 0.06 * PX);
    g.fillStyle = light; g.beginPath(); g.moveTo(c - 0.36 * PX, 0); g.lineTo(c + 0.36 * PX, 0); g.lineTo(c + 0.2 * PX, Z(0.6)); g.lineTo(c - 0.2 * PX, Z(0.6)); g.fill();
    g.fillStyle = accent; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(c + s * 0.36 * PX, 0); g.lineTo(c + s * 0.42 * PX, 0); g.lineTo(c + s * 0.24 * PX, Z(0.6)); g.lineTo(c + s * 0.2 * PX, Z(0.6)); g.fill(); }
    write(g, 'OUOU', c, Z(1.05), 0.14 * PX, base, { max: 0.44 * PX, spin: Math.PI });
    write(g, number, c, Z(-0.72), 0.5 * PX, light); write(g, name, c, Z(-1.14), 0.13 * PX, light);
  });
}

const NOISE = `
  float h3(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  #ifdef LITE
  float fbm(vec3 p){ return n3(p)*.62+n3(p*2.9)*.38; }
  #else
  float fbm(vec3 p){ return n3(p)*.5+n3(p*2.1)*.27+n3(p*4.3)*.15+n3(p*9.1)*.08; }
  #endif
  // How much mud sits at a place on the car: low down, and thrown up behind each wheel
  float mudAt(vec3 q){
    float fine = fbm(q*vec3(26.,19.,26.)), a = smoothstep(.60,.18, q.y + (fbm(q*4.)-.5)*.34 + (fine-.5)*.30)*.9;
    for(int i=0;i<2;i++){ float z = i==0 ? 1.205 : -1.295; vec2 d = vec2(z - q.z, q.y - .3); float fan = smoothstep(.95,.2,length(d*vec2(.8,1.25))) * smoothstep(-.1,.3,d.x); a = max(a, .92*smoothstep(.42,.80, fan*(.55+.5*fbm(q*vec3(4.,7.,4.)+3.)) + (fine-.5)*.75)); }
    float drop = smoothstep(.74,.86, n3(q*120.)) * smoothstep(1.0,.35,q.y) * smoothstep(.4,.6,fbm(q*3.)); // separate specks
    return clamp(max(a, drop*.75), 0., 1.);
  }`;
/** Adds mud, and a livery when there is one, to a material. wheel: mud by distance from the hub. */
let lite = false; // phones get a simpler mud
function dress(m, { livery, wheel, dirt = 1 } = {}) {
  if (lite) m.defines = { ...m.defines, LITE: '' };
  m.onBeforeCompile = (s) => {
    s.uniforms.uDirt = { value: dirt }; if (livery) { s.uniforms.uSide = { value: livery.side }; s.uniforms.uTop = { value: livery.top }; }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ; varying vec3 vQn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position; vQn = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vQ; varying vec3 vQn; uniform float uDirt; ${livery ? 'uniform sampler2D uSide, uTop;' : ''}${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${livery ? `{ vec3 a = abs(normalize(vQn)); vec2 u = vec2(.5 + (vQ.x > 0. ? -vQ.z : vQ.z)/${W.toFixed(2)}, (vQ.y-${Y0.toFixed(2)})/${(Y1 - Y0).toFixed(2)}); u.y = clamp(u.y,.004,.996)*.5 + (vQ.x > 0. ? .5 : 0.);
          vec3 sideC = texture2D(uSide, u).rgb, topC = texture2D(uTop, vec2(.5 - vQ.x/${(X1 * 2).toFixed(2)}, .5 + vQ.z/${W.toFixed(2)})).rgb; diffuseColor.rgb = a.x > max(a.y, a.z)*.95 ? sideC : a.z > a.y && vQ.z < 0. ? texture2D(uTop, vec2(.04,.45)).rgb : topC; } // the tail is one colour, to tell the cars apart from behind` : ''}
        float mud = ${wheel ? '(smoothstep(.45,.7, fbm(vQ*11.)) * .45 + smoothstep(.27,.31, length(vQ.yz)) * smoothstep(.35,.6,fbm(vQ*16.)) * .5)' : 'mudAt(vQ)'} * uDirt, film = (.03 + .12*fbm(vQ*2.3)) * uDirt * ${wheel ? '1.' : 'smoothstep(1.5,.4,vQ.y)'};
        vec3 mudC = mix(vec3(.19,.135,.085), vec3(.36,.28,.19), fbm(vQ*11.+7.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34,.29,.22), film); diffuseColor.rgb = mix(diffuseColor.rgb, mudC, mud);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, .7, film), .95, mud);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - mud;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#ifndef LITE\n{ float hM = mud*fbm(vQ*45.)*.0012; vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); normal = normalize(abs(det)*normal + sign(det)*(dFdx(hM)*r1 + dFdy(hM)*r2)); }\n#endif')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= (1. - mud) * (1. - film);\n#endif');
  };
  m.customProgramCacheKey = () => `car${livery ? 1 : 0}${wheel ? 1 : 0}`; return m;
}

const PAINTED = /^(paint|livery_blue|mud|mud_light)_body$/, OPEN = /^door_R_glass/; // the passenger's window is down
/** Sorts the model into a body, a steering wheel and a road wheel, one mesh for each material. */
let parts;
function sort(gltf) {
  gltf.updateMatrixWorld(true); const box = {}, M = new THREE.Matrix4(), pivots = {};
  gltf.traverse((o) => {
    if (!o.isMesh) return; let p = o, home = 'body', open = false; for (; p; p = p.parent) { if (OPEN.test(p.name)) open = true; if (/^wheel_[FR][LR]$/.test(p.name) || p.name === 'steering_wheel') { home = p.name; pivots[home] = p; break; } }
    if (open || /^wheel_/.test(home) && home !== 'wheel_FL') return;
    const n = o.material.name.replace(/\.\d+$/, ''), kind = home === 'body' && PAINTED.test(n) ? 'paint' : n.replace(/_body$/, '');
    M.copy(home === 'body' ? gltf.matrixWorld : p.matrixWorld).invert().multiply(o.matrixWorld);
    const g = new THREE.BufferGeometry(); for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = o.geometry.attributes[k], out = new Float32Array(o.geometry.attributes.position.count * size); if (a) for (let i = 0; i < a.count; i++) for (let j = 0; j < size; j++) out[i * size + j] = a.getComponent(i, j); g.setAttribute(k, new THREE.BufferAttribute(out, size)); }
    g.setIndex(Array.from(o.geometry.index.array)); g.applyMatrix4(M); ((box[home] ||= {})[kind] ||= []).push(g);
  });
  const out = { steer: gltf.getObjectByName('steering_wheel') }; for (const [h, kinds] of Object.entries(box)) out[h] = Object.fromEntries(Object.entries(kinds).map(([k, l]) => [k, mergeGeometries(l)])); return out;
}

export class Car {
  /** model: the loaded rally car; look: {base, light, accent, number, name, second} */
  constructor(model, look, simple = false) {
    lite = simple; parts ||= sort(model); this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    const S = (color, roughness, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more }), coat = (color, more = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.35, ...more });
    const tread = texture(canvas(128, 256, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 256); g.fillStyle = '#000'; for (const y of [92, 126, 160]) g.fillRect(0, y, 128, 7); for (const [x, y, w, h] of [[8, 62, 12, 34], [72, 62, 12, 34], [40, 98, 10, 32], [104, 98, 10, 32], [8, 130, 10, 32], [72, 130, 10, 32], [40, 164, 12, 34], [104, 164, 12, 34]]) g.fillRect(x, y, w, h); }), false); tread.wrapS = THREE.RepeatWrapping;
    const lamp = (color, glow) => S(color, 0.12, 0, { emissive: color, emissiveIntensity: glow });
    this.brake = lamp('#c01010', 0.5); const glass = new THREE.MeshPhysicalMaterial({ color: '#5d6a6a', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 1.6, side: THREE.DoubleSide });
    const mats = {
      paint: dress(coat('#ffffff'), { livery: { side: texture(sides(look)), top: texture(above(look)) } }), livery_blue: dress(coat(look.accent)), mud: dress(S('#4a3a28', 0.95)), mud_light: dress(S('#5a4834', 0.95)),
      trim_matte: dress(S('#141415', 0.75)), trim_gloss: dress(S('#0b0b0c', 0.2)), panel_gap: S('#050505', 0.9), interior: S('#17171a', 0.7), leather: S('#1d1d21', 0.8), screen: S('#020203', 0.1), cage: S('#c9cacb', 0.35, 0.6), flap: dress(S(look.accent, 0.7)),
      chrome: S('#e6e6e6', 0.08, 1), reflector: S('#dcdcde', 0.12, 1), light_front: lamp('#fff3d8', 2.4), lamp_red: dress(coat('#7a0808')), light_rear: this.brake, lamp_amber: coat('#b05a08'), mirror_glass: S('#d0d4d8', 0.03, 1), glass, backlight: glass,
      caliper: S('#b01818', 0.45, 0.2), tire: dress(S('#17171a', 0.88, 0, { bumpMap: tread, bumpScale: 9 }), { wheel: true }), rim_paint: dress(coat('#e4e4e2', { roughness: 0.45 }), { wheel: true, dirt: 0.8 }), rim_machined: dress(S('#cfcfcf', 0.3, 0.7), { wheel: true, dirt: 0.7 }), brake_disc: S('#8a8a8a', 0.45, 1),
    };
    const build = (kinds, to) => { for (const [k, g] of Object.entries(kinds)) { const q = new THREE.Mesh(g, mats[k] || mats.interior); q.name = k; q.castShadow = k !== 'glass' && k !== 'backlight'; q.receiveShadow = q.castShadow; if (!q.castShadow) q.renderOrder = 2; to.add(q); } };
    build(parts.body, this.body);
    this.wheel = new THREE.Group(); this.wheel.position.copy(parts.steer.position); this.wheel.quaternion.copy(parts.steer.quaternion); this.body.add(this.wheel); this.turnable = new THREE.Group(); this.wheel.add(this.turnable); build(parts.steering_wheel, this.turnable);
    // Aerial on the roof
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.004, 0.42, 6).translate(0, 0.21, 0), S('#111111', 0.5)); rod.position.set(0.3, 1.4, -0.95); rod.rotation.x = -0.35; this.body.add(rod); this.rod = rod;
    this.wheels = [];
    for (const [x, z] of [[-0.77, 1.205], [0.77, 1.205], [-0.77, -1.295], [0.77, -1.295]]) { const w = new THREE.Group(), spin = new THREE.Group(), flip = new THREE.Group(); w.position.set(x, 0.315, z); flip.rotation.y = x < 0 ? Math.PI : 0; w.add(spin); spin.add(flip); this.root.add(w); this.wheels.push({ w, spin, front: z > 0 }); build(parts.wheel_FL, flip); }
    // The dark under a car: soft patches below the body and where each tyre meets the road
    const soft = texture(canvas(128, 128, (g, w) => { const q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(0.45, 'rgba(0,0,0,0.75)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); }));
    const patch = (w, l, x, z, opacity) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft, transparent: true, opacity, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 })); q.position.set(x, 0.035, z); this.root.add(q); };
    patch(2.4, 4.9, 0, 0, 0.6); for (const { w } of this.wheels) patch(0.4, 0.75, w.position.x, w.position.z, 0.85);
    this.roll = 0; this.lean = 0; this.dip = 0; this.shake = 0;
  }
  /** Puts the car on the road. c: {v, psi, steer}; place: {x, y, z, rot}; slope: pitch of the road */
  pose(dt, now, c, place, slope, bank = 0) {
    const e = (k) => 1 - Math.exp(-k * dt), steer = c.steer ?? c.psi * 2, a = (c.v - (this.v ?? c.v)) / Math.max(dt, 1e-3); this.v = c.v;
    this.root.position.set(place.x, place.y, place.z); this.root.rotation.set(-slope, place.rot - c.psi, bank, 'YXZ');
    this.roll += c.v * dt / 0.315; for (const { w, spin, front } of this.wheels) { spin.rotation.x = this.roll; if (front) w.rotation.y += (-steer * 0.32 - w.rotation.y) * e(10); }
    this.turnable.rotation.y += (-steer * 1.3 - this.turnable.rotation.y) * e(10);
    this.lean += (THREE.MathUtils.clamp(-steer * c.v * 0.0026, -0.075, 0.075) - this.lean) * e(6); this.dip += (THREE.MathUtils.clamp(a * -0.0035, -0.04, 0.055) - this.dip) * e(6); this.shake *= Math.exp(-5 * dt);
    this.brake.emissiveIntensity += ((a < -6 || c.v < 1 ? 4 : 0.6) - this.brake.emissiveIntensity) * e(14);
    const rough = (c.off ? 0.02 : 0.003) * Math.min(1, c.v / 15);
    this.body.rotation.set(this.dip + Math.sin(now * 37) * rough, 0, this.lean + Math.sin(now * 29) * (rough + this.shake * 0.05)); this.body.position.y = Math.sin(now * 43) * rough * 0.5 + Math.sin(now * 90) * 0.0012;
    this.rod.rotation.x = -0.35 - c.v * 0.006 + Math.sin(now * 31) * 0.05 * Math.min(1, c.v / 10);
  }
}
