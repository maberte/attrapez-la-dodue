import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const FUR = 'float hf(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); } float nf(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(hf(i),hf(i+vec3(1,0,0)),f.x),mix(hf(i+vec3(0,1,0)),hf(i+vec3(1,1,0)),f.x),f.y),mix(mix(hf(i+vec3(0,0,1)),hf(i+vec3(1,0,1)),f.x),mix(hf(i+vec3(0,1,1)),hf(i+1.),f.x),f.y),f.z); }';
/** A black coat: layer upon layer of the skin, each a little further out and combed along the way the hair lies. shells 0: the skin itself. */
function coat(scale, shells) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.62, envMapIntensity: 1 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uS = { value: scale };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 color; ${shells ? 'attribute float aH;' : 'const float aH = 0.;'} uniform float uS; varying vec3 vP, vF, vL; varying float vH, vLen;`)
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
        vec3 lie = color.rgb*2.-1., N0 = normalize(objectNormal), F0 = normalize((bindMatrixInverse*(skinMatrix*(bindMatrix*vec4(lie,0.)))).xyz); F0 = normalize(F0 - N0*dot(F0,N0));
        vP = position*uS; vL = lie; vH = aH; vLen = color.a; vF = (modelViewMatrix*vec4(F0,0.)).xyz; float len = color.a*.02; transformed += (N0*(aH*.3) + F0*(aH*aH*1.1))*len;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP, vF, vL; varying float vH, vLen; ${FUR}`)
      .replace('#include <map_fragment>', `
        vec3 L = normalize(vL), q0 = vP - L*dot(vP,L)*.88; float px = length(vViewPosition)*.0011, near = 1.-smoothstep(.0012,.0045,px), mid = 1.-smoothstep(.0025,.0065,px); float locks = nf(q0*60.)*.3 + mix(.5, nf(q0*190.+7.), mid)*.4 + mix(.5, nf(q0*430.+3.), near)*.3, fine = mix(.5, nf(q0*800.), near);
        float cell = px < .002 ? .0013 : px < .005 ? .0021 : .0036, hair = 0.;
        ${shells ? `{ vec3 p = vP/cell + 2.4*vec3(nf(vP*260.), nf(vP*260.+31.), nf(vP*260.+67.)), c = floor(p), f = fract(p)-.5; float a = hf(c), b = hf(c+19.7), top = (.3+.7*b)*(.55+.75*locks); vec3 j = vec3(hf(c+3.1), hf(c+5.3), hf(c+7.7))-.5; if (vH > mix(.7, top, mid) || length(f-j*.45) > mix(1., mix(.72,.2,vH/top), mid) || vLen < .02) discard; hair = a; }` : ''}
        float deep = mix(.45, 1., ${shells ? 'vH' : 'smoothstep(.2,.02,vLen)'}); diffuseColor.rgb = mix(vec3(.0035,.0032,.0034), vec3(.0085,.0068,.0058), locks*deep)*(.85+.3*hair*near);`)
      .replace('#include <normal_fragment_maps>', `vec3 T = normalize(vF), Bt = normalize(cross(normal, T)); normal = normalize(normal + (Bt*(locks-.5)*.9 + Bt*(fine-.5)*.4 + T*(nf(q0*60.+3.)-.5)*.5)*smoothstep(.0,.2,vLen+.05));`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= mix(.08, .4, locks)*deep; material.specularF90 = .3*deep;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        { vec3 H = normalize(directLight.direction + geometryViewDir), T1 = normalize(T + normal*((locks-.5)*.7+.12)), T2 = normalize(T + normal*((fine-.5)*.8-.1)); float s1 = sqrt(max(0.,1.-pow(dot(T1,H),2.))), s2 = sqrt(max(0.,1.-pow(dot(T2,H),2.))), lit = smoothstep(-.1,.45,dot(normal,directLight.direction));
          reflectedLight.directSpecular += directLight.color*lit*deep*(vec3(.95,.97,1.)*pow(s1,110.)*.034*(.25+1.3*locks*locks) + vec3(1.,.88,.78)*pow(s2,24.)*.0022*(.5+locks)); }
        #endif
        { float rim = pow(1.-abs(dot(normal,geometryViewDir)),3.); reflectedLight.indirectSpecular += (irradiance + iblIrradiance)*RECIPROCAL_PI*deep*(.011+.034*locks*locks+.014*fine*locks)*(1.+1.8*rim)*vec3(.94,.97,1.04); }`);
  };
  m.customProgramCacheKey = () => 'coat' + shells; return m;
}

/** Suzie: her skeleton is moved by code, so her steps always match her speed. */
export class Dog {
  constructor(gltf, phone) {
    this.root = new THREE.Group(); this.b = {}; this.rest = {}; this.phase = 0; this.sit = 0; this.go = 0; this.run = 0; this.turn = 0; this.lift = 0; this.barkT = 9; this.last = null; this.flap = 0; this.flapV = 0;
    if (!gltf) return;
    const m = clone(gltf.scene), layers = phone ? 7 : 18; let skin; this.root.add(m);
    m.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (o.material.name === 'coat') skin = o; else if (o.material.name === 'eye') o.material.envMapIntensity = 1.4; } if (o.isBone) { this.b[o.name] = o; this.rest[o.name] = o.position.clone(); } });
    if (!skin) return; const g = skin.geometry; g.computeBoundingBox(); const size = 1.265 / (g.boundingBox.max.z - g.boundingBox.min.z); skin.material = coat(size, 0);
    const q = new THREE.InstancedBufferGeometry(); q.index = g.index; for (const [k, a] of Object.entries(g.attributes)) q.setAttribute(k, a); const H = new Float32Array(layers); for (let i = 0; i < layers; i++) H[i] = (i + 1) / layers; q.setAttribute('aH', new THREE.InstancedBufferAttribute(H, 1)); q.instanceCount = layers;
    const fur = new THREE.SkinnedMesh(q, coat(size, layers)); fur.bind(skin.skeleton, skin.bindMatrix); fur.position.copy(skin.position); fur.quaternion.copy(skin.quaternion); fur.scale.copy(skin.scale); fur.frustumCulled = false; fur.receiveShadow = true; skin.parent.add(fur);
    const at = new THREE.Vector3(); fur.onBeforeRender = (r, s, cam) => { at.setFromMatrixPosition(this.root.matrixWorld); const d = at.distanceTo(cam.position); q.instanceCount = d < 6 ? layers : d < 14 ? Math.ceil(layers / 2) : 2; };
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
        b['hu' + S].rotation.x = mix(-sw * A * 1.05 - lift * 0.25, -0.36, sit); b['hl' + S].rotation.x = mix(lift * (0.65 + 0.35 * run), 1.62, sit); b['hp' + S].rotation.x = mix(-lift * 0.6, -1.65, sit); if (b['ht' + S]) b['ht' + S].rotation.x = mix(lift * 0.7, 1.12, sit);
      }
    }
    // Head: steady while moving, turned to whatever she watches; the tail wags
    const g = Math.max(-1.1, Math.min(1.1, glance)); this.glance = (this.glance || 0) + (g - (this.glance || 0)) * ease(5); this.lift += (up - this.lift) * ease(5);
    b.neck.rotation.set(mix(0.1 * go + 0.3 * run - pitch * 0.6, 0.42, sit) - bark * 0.25, this.glance * 0.5, 0);
    b.head.rotation.set(mix(-0.05 - 0.2 * run, 0.28, sit) - this.lift - bark * 0.3, this.glance * 0.5, Math.sin(t * 0.7) > 0.86 && sit > 0.8 ? 0.2 : 0);
    const wag = Math.sin(t * (sit > 0.5 ? 9 : 13)) * mix(0.42, 0.2, run); b.tail1.rotation.set(mix(0.42 - 0.1 * run, 0.72, sit), wag, 0); b.tail2.rotation.set(mix(0.22, 0.05, sit), wag * 0.7, 0); b.tail3.rotation.set(0.12, wag * 0.6, 0);
    // The ears lag behind the movement of the head
    const pull = -go * (0.12 + 0.35 * run) * Math.max(0, Math.sin(w * (run > 0.5 ? 1 : 2))) - bark * 0.35; this.flapV += ((pull - this.flap) * 160 - this.flapV * 13) * Math.min(dt, 0.04); this.flap += this.flapV * Math.min(dt, 0.04); if (b.earL) { b.earL.rotation.set(this.glance * 0.05, 0, -this.flap * 0.8); b.earR.rotation.set(this.glance * -0.05, 0, this.flap * 0.8); }
  }
}
