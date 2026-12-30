import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer, RenderPass, EffectPass, SMAAEffect, BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect, HueSaturationEffect, BrightnessContrastEffect } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { buildLayout, heightAt } from './layout.js';
import { Game, ROUNDS } from './game.js';
import { loadAssets } from './assets.js';
import { buildWorld, wind } from './world.js';
import { Character } from './characters.js';
import { Dog } from './dog.js';
import { sound } from './audio.js';
import { T } from './text.js';

const $ = (id) => document.getElementById(id);
const store = { get: (k, d) => { try { return localStorage.getItem('dodue.' + k) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('dodue.' + k, v); } catch { /* private mode */ } } };
let lang = store.get('lang', navigator.language.startsWith('fr') ? 'fr' : 'en');
const touch = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');
const LEVELS = touch ? ['phone', 'low'] : ['low', 'high']; // [fast, best] for this device
const quality = LEVELS.includes(store.get('quality', '')) ? store.get('quality', '') : touch ? 'phone' : 'high';
const plain = quality === 'phone'; // no after-effects: phones draw straight to the screen
sound.on = store.get('sound', '1') === '1';
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---------- Renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: plain, powerPreference: 'high-performance', stencil: false });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = plain ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
renderer.toneMappingExposure = plain ? 0.8 : 1;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);
const sun = new THREE.DirectionalLight('#fff0d8', 5);
sun.castShadow = true;
const R = quality === 'high' ? 30 : 24;
Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 160 });
sun.shadow.mapSize.setScalar({ high: 4096, low: 2048, phone: 1536 }[quality]);
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; sun.shadow.radius = 2.5;
scene.add(sun, sun.target);
const sunDir = new THREE.Vector3(0.55, 0.62, 0.35).normalize();

const composer = plain ? null : new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
if (composer) {
composer.addPass(new RenderPass(scene, camera));
const ao = new N8AOPostPass(scene, camera);
Object.assign(ao.configuration, { aoRadius: 1.1, distanceFalloff: 0.6, intensity: 2.6, halfRes: quality !== 'high', gammaCorrection: false });
ao.setQualityMode(quality === 'high' ? 'Medium' : 'Performance');
composer.addPass(ao);
composer.addPass(new EffectPass(camera,
  new BloomEffect({ intensity: 0.55, luminanceThreshold: 1.1, luminanceSmoothing: 0.4, mipmapBlur: true }),
  new ToneMappingEffect({ mode: ToneMappingMode.AGX }),
  new HueSaturationEffect({ saturation: 0.16 }), new BrightnessContrastEffect({ contrast: 0.12 }),
  new VignetteEffect({ darkness: 0.42, offset: 0.28 })));
composer.addPass(new EffectPass(camera, new SMAAEffect()));
}

let scale = Math.min(devicePixelRatio, { high: 1.5, low: 1, phone: 1.4 }[quality]);
let baseFov = 55;
function resize() {
  renderer.setPixelRatio(scale);
  if (composer) composer.setSize(innerWidth, innerHeight); else renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; baseFov = camera.aspect < 1 ? 68 : 55; camera.fov = baseFov; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

/** Finds the sun in the photographed sky, so shadows fall the right way. */
function sunFromSky(t) {
  const { data, width: w, height: h } = t.image, f = t.type === THREE.HalfFloatType ? THREE.DataUtils.fromHalfFloat : (v) => v;
  let best = -1, bx = 0, by = 0;
  for (let y = 0; y < h / 2; y += 2) for (let x = 0; x < w; x += 2) { const k = (y * w + x) * 4, l = f(data[k]) + f(data[k + 1]) + f(data[k + 2]); if (l > best) { best = l; bx = x; by = y; } }
  // three.js direction for an equirectangular pixel (row 0 is the top of the sky)
  const phi = ((bx + 0.5) / w - 0.5) * Math.PI * 2, el = Math.PI / 2 - ((by + 0.5) / h) * Math.PI;
  return new THREE.Vector3(Math.cos(el) * Math.cos(phi), Math.sin(el), Math.cos(el) * Math.sin(phi));
}

function setSky(hdr) {
  const pm = new THREE.PMREMGenerator(renderer);
  if (hdr) {
    sunDir.copy(sunFromSky(hdr)); if (sunDir.y < 0.3) { sunDir.y = 0.3; sunDir.normalize(); }
    scene.background = hdr; scene.environment = pm.fromEquirectangular(hdr).texture;
    scene.environmentIntensity = 0.75;
  } else {
    const sky = new Sky(); sky.scale.setScalar(380);
    Object.assign(sky.material.uniforms.turbidity, { value: 3 }); sky.material.uniforms.rayleigh.value = 1.2; sky.material.uniforms.mieCoefficient.value = 0.004; sky.material.uniforms.mieDirectionalG.value = 0.8;
    sky.material.uniforms.sunPosition.value.copy(sunDir);
    const s2 = new THREE.Scene(); s2.add(sky); scene.environment = pm.fromScene(s2, 0, 0.1, 1000).texture; scene.environmentIntensity = 0.35;
    scene.background = scene.environment; scene.backgroundIntensity = 0.35;
  }
  scene.fog = new THREE.FogExp2('#a9bccb', 0.003);
}

// ---------- Input ----------
const keys = new Set(), once = { lunge: false, bait: false };
let yaw = 0, pitch = 0.16, ready = false;
const MOVES = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }; // physical keys: also ZQSD on AZERTY
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (game?.phase === 'play' && !paused) {
    if (e.code in MOVES || e.code === 'Space') e.preventDefault();
    if (!e.repeat && e.code === 'Space') once.lunge = true;
    if (!e.repeat && e.code === 'KeyF') { if (game.pocket) once.bait = true; else toast(t().none); }
    if (e.code === 'Escape' || e.code === 'KeyP') pause();
  }
  keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); if (game?.phase === 'play' && !paused) pause(); });
$('view').addEventListener('mousedown', () => { if (game?.phase !== 'play' || paused) return; if (document.pointerLockElement) once.lunge = true; else lock(); });
addEventListener('mousemove', (e) => {
  if (!document.pointerLockElement) return;
  yaw -= Math.max(-150, Math.min(150, e.movementX)) * 0.0024;
  pitch = Math.max(-0.35, Math.min(1.1, pitch + e.movementY * 0.002));
});
let hadLock = false;
document.addEventListener('pointerlockchange', () => {
  const on = !!document.pointerLockElement;
  if (hadLock && !on && game?.phase === 'play' && !paused) pause();
  hadLock = on;
});
const lock = () => { if (touch) return; try { $('view').requestPointerLock()?.catch?.(() => {}); } catch { /* not available */ } };

// Touch: left thumb is a stick that appears where it lands, right thumb looks around
const stick = { id: null, x0: 0, y0: 0, x: 0, y: 0 }, glance = { id: null, x: 0, y: 0 };
if (touch) {
  document.body.classList.add('touch'); $('touch').hidden = false;
  const v = $('view'), R0 = 56;
  v.addEventListener('pointerdown', (e) => {
    if (game?.phase !== 'play' || paused) return;
    if (e.clientX < innerWidth * 0.45 && stick.id === null) { Object.assign(stick, { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 }); $('stick').style.cssText = `left:${e.clientX}px;top:${e.clientY}px;bottom:auto`; $('stick').firstElementChild.style.transform = ''; }
    else if (glance.id === null) Object.assign(glance, { id: e.pointerId, x: e.clientX, y: e.clientY });
    try { v.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  });
  v.addEventListener('pointermove', (e) => {
    if (e.pointerId === stick.id) {
      const dx = e.clientX - stick.x0, dy = e.clientY - stick.y0, L = Math.hypot(dx, dy) || 1, k = Math.min(1, L / R0) / L;
      stick.x = dx * k; stick.y = dy * k; $('stick').firstElementChild.style.transform = `translate(${stick.x * R0}px,${stick.y * R0}px)`;
    } else if (e.pointerId === glance.id) {
      yaw -= (e.clientX - glance.x) * 0.0062; pitch = Math.max(-0.35, Math.min(1.1, pitch + (e.clientY - glance.y) * 0.0045)); glance.x = e.clientX; glance.y = e.clientY;
    }
  });
  const up = (e) => { if (e.pointerId === stick.id) { Object.assign(stick, { id: null, x: 0, y: 0 }); $('stick').style.cssText = ''; $('stick').firstElementChild.style.transform = ''; } if (e.pointerId === glance.id) glance.id = null; };
  v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up);
  const playing = () => game?.phase === 'play' && !paused;
  $('tDive').addEventListener('pointerdown', () => { if (playing()) once.lunge = true; });
  $('tBait').addEventListener('pointerdown', () => { if (!playing()) return; if (game.pocket) once.bait = true; else toast(t().none); });
  $('tPause').onclick = () => { if (playing()) pause(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing()) pause(); });
  addEventListener('contextmenu', (e) => e.preventDefault());
}

// ---------- Interface ----------
const t = () => T[lang];
let paused = false, screen = 'title', toastEnd = 0;
function toast(s, sec = 1.8) { $('toast').textContent = s; $('toast').classList.add('on'); toastEnd = performance.now() + sec * 1000; }
function paint(progress = 1) {
  const L = t(), go = $('go');
  document.documentElement.lang = lang;
  $('keys').innerHTML = (touch ? L.touchKeys : L.keys).map(([k, v]) => `<kbd>${k}</kbd><span>${v}</span>`).join('');
  $('tDive').textContent = L.dive; $('shout').textContent = L.shout; $('lang').textContent = L.lang; $('quality').textContent = L.quality[quality === LEVELS[1] ? 'high' : 'low']; $('sound').textContent = L.sound[sound.on ? 1 : 0];
  const h = $('card').querySelector('h1'); $('keys').hidden = !(screen === 'title' || screen === 'pause'); $('keys').style.display = $('keys').hidden ? 'none' : '';
  if (screen === 'title') { h.textContent = 'Attrapez la dodue'; $('lead').textContent = L.lead; go.textContent = ready ? L.go : `${L.load} ${Math.round(progress * 100)} %`; }
  if (screen === 'pause') { h.textContent = L.pause; $('lead').textContent = ''; go.textContent = L.resume; }
  if (screen === 'won') {
    const best = Number(store.get('best', 0)); h.textContent = L.won[0]; go.textContent = L.again;
    $('lead').textContent = L.won[1](mmss(game.elapsed)) + (best ? L.best(mmss(best)) : '');
  }
  if (screen === 'lost') { h.textContent = L.lost[0]; $('lead').textContent = L.lost[1]; go.textContent = L.again; }
  go.disabled = !ready;
}
const show = (s) => { screen = s; $('panel').hidden = false; paint(); $('go').focus(); };
function pause() { paused = true; document.exitPointerLock?.(); show('pause'); }
$('go').onclick = () => {
  sound.init(); $('panel').hidden = true; $('hud').hidden = false; $('go').blur(); lock();
  if (screen === 'pause') { paused = false; return; }
  if (game.phase !== 'ready') game.reset();
  paused = false; yellIn = 0.22; yaw = 0; pitch = 0.16; keys.clear(); game.start();
};
$('lang').onclick = () => { lang = lang === 'fr' ? 'en' : 'fr'; store.set('lang', lang); paint(); };
$('sound').onclick = () => { sound.set(!sound.on); store.set('sound', sound.on ? '1' : '0'); paint(); };
$('quality').onclick = () => { store.set('quality', quality === LEVELS[1] ? LEVELS[0] : LEVELS[1]); location.reload(); };

// ---------- Game ----------
let game, world, olivier, ouou, pat, suzie, assets;
const pastry = new Map();
function croissantMesh() {
  const g = new THREE.Group();
  for (const p of assets.models.croissant.lods[0]) { const m = new THREE.Mesh(p.geometry, p.material); m.castShadow = true; g.add(m); }
  return g;
}
function syncPastry(now) {
  const live = new Set();
  for (const [list, bait] of [[game.croissants, 0], [game.baits, 1]])
    for (const c of list) {
      live.add(c.id);
      let m = pastry.get(c.id);
      if (!m) { m = croissantMesh(); pastry.set(c.id, m); scene.add(m); }
      let { x, z } = c, y = heightAt(x, z) + 0.22 + Math.sin(now * 2.2 + c.id) * 0.05;
      if (bait) { const k = Math.min(1, c.age / 0.7); x = c.fx + (x - c.fx) * k; z = c.fz + (z - c.fz) * k; y = heightAt(x, z) + 0.1 + (1 - k) * 1.2 + Math.sin(k * Math.PI) * 1.3; }
      m.position.set(x, y, z); m.rotation.y = now * 0.9 + c.id; m.scale.setScalar(2.4);
    }
  for (const [id, m] of pastry) if (!live.has(id)) { scene.remove(m); pastry.delete(id); }
}

let after = 0, ear = 0, yellIn = 1, yelling = 0; // Olivier's shouts: yellIn counts from 1 down to 0
/** Seconds between two shouts: about 4 when OuOu is within 5 m, rising to 14 at 45 m and beyond. */
export const yellGap = (d) => 4 + 10 * Math.max(0, Math.min(1, (d - 5) / 40));
let sayT = 0; // Pat's speech bubble
const woof = (n) => { sound.bark(game.suzie, n); suzie.bark(); };
const mouth = new THREE.Vector3();
function handle(e) {
  const L = t(), u = game.ouou;
  switch (e.type) {
    case 'start': toast(L.start, 3); break;
    case 'call': sound.call(u); ear = 1.8; break;
    case 'found': sound.yelp(u); setTimeout(() => sound.giggle(game.ouou), 500); setTimeout(() => woof(2), 900); toast(L.found); break;
    case 'patFound': sound.yelp(game.pat); setTimeout(() => woof(1), 600); toast(L.patFound, 2.2); break;
    case 'patCaught': sound.ouch(game.pat); toast(L.patCaught(e.gift), 2.4); sayT = 5.5; yelling = 0; break;
    case 'patGone': toast(L.patGone); break;
    case 'miss': toast(L.miss, 1); sound.noise(null, 300, 0.25, 0.4, 0, 'lowpass'); sound.giggle(u); break;
    case 'lunge': sound.noise(null, 900, 0.3, 0.2); break;
    case 'winded': toast(L.winded); break;
    case 'hid': toast(L.hid, 2.4); break;
    case 'lured': toast(L.lured); sound.call(u); break;
    case 'puff': toast(L.puff); sound.puff(u); break;
    case 'pickup': sound.pickup(); break;
    case 'throw': sound.noise(null, 1300, 0.2, 0.15); break;
    case 'caught': toast(L.caught(e.round), 2.6); sound.fanfare(false); sound.giggle(u); after = 3; break;
    case 'round': toast(L.round, 2.6); break;
    case 'won': { const b = Number(store.get('best', 0)); if (!b || game.elapsed < b) store.set('best', game.elapsed); toast(L.caught(ROUNDS), 2.6); sound.fanfare(true); after = 4.5; break; }
    case 'lost': sound.lose(); document.exitPointerLock?.(); show('lost'); break;
  }
}

const RUN_O = { still: 'idle', walk: ['walk', 1.4], jog: ['jog', 3.3], sprint: ['sprint', 5.6] };
const RUN_P = { still: 'idle', walk: ['tired', 1.7], jog: ['jog', 3.3], sprint: ['sprint', 5.6] };
const RUN_U = { still: 'nervous', walk: ['walk', 1.4], jog: ['tired', 2.6], sprint: ['funny', 4] };
let stepO = 0, stepU = 0;
function animate(dt, now) {
  const o = game.olivier, u = game.ouou;
  olivier.root.position.set(o.x, heightAt(o.x, o.z), o.z); olivier.root.rotation.y = o.rot;
  ouou.root.position.set(u.x, heightAt(u.x, u.z), u.z); ouou.root.rotation.y = u.rot;
  const party = game.phase === 'caught' || game.phase === 'won';
  if (party) { olivier.play('cheer'); ouou.play('laugh'); }
  else {
    olivier.gait(game.phase === 'play' ? o.real || 0 : 0, o.winded ? { ...RUN_O, still: 'tired' in olivier.actions ? 'idle' : 'idle' } : RUN_O);
    if (u.state === 'hidden') ouou.play('crouch', 0.3); else if (u.state === 'eat' || u.state === 'puff') ouou.play('nervous', 0.25); else ouou.gait(u.speed, RUN_U);
  }
  const dive = o.state === 'lunge' ? 0.75 : o.state === 'recover' ? 0.35 : o.sneak && o.real > 0.3 ? 0.18 : 0;
  olivier.tilt.rotation.x += (dive - olivier.tilt.rotation.x) * (1 - Math.exp(-14 * dt));
  olivier.update(dt, now); ouou.update(dt, now);
  const p = game.pat, s = game.suzie;
  pat.root.visible = p.state !== 'gone'; pat.root.position.set(p.x, heightAt(p.x, p.z), p.z); pat.root.rotation.y = p.rot;
  if (p.state === 'hidden') pat.play('crouch', 0.3); else if (p.state === 'leave') pat.play('tired', 0.3, Math.max(0.4, p.speed / (pat.info.tired || 3.3))); else pat.gait(p.speed, RUN_P);
  const hurt = p.state === 'hurt' ? 0.42 : p.state === 'leave' ? 0.14 : 0; pat.tilt.rotation.x += (hurt - pat.tilt.rotation.x) * (1 - Math.exp(-6 * dt));
  if (pat.root.visible) pat.update(dt, now);
  const slope = (heightAt(s.x + Math.sin(s.rot) * 0.4, s.z + Math.cos(s.rot) * 0.4) - heightAt(s.x - Math.sin(s.rot) * 0.4, s.z - Math.cos(s.rot) * 0.4)) / 0.8;
  suzie.root.position.set(s.x, heightAt(s.x, s.z), s.z); suzie.root.rotation.set(-Math.atan(slope), s.rot, 0, 'YXZ');
  const watch = u.seen && Math.hypot(u.x - s.x, u.z - s.z) < 14 ? u : p.seen && game.patFree ? p : s.sit ? o : null, turnTo = watch ? Math.atan2(watch.x - s.x, watch.z - s.z) - s.rot : 0;
  suzie.update(dt, now, { rot: s.rot, speed: game.phase === 'play' ? s.speed : 0, sit: s.sit || (game.phase !== 'play' && !party) }, Math.atan2(Math.sin(turnTo), Math.cos(turnTo)), watch === o ? 0.35 : 0);
  if (game.phase === 'play') {
    stepO += (o.real || 0) * dt; if (stepO > (o.speed > 4.5 ? 1.5 : 0.95)) { stepO = 0; if (!o.sneak) sound.step(null, false, false); }
    stepU += u.speed * dt; if (stepU > 1.15) { stepU = 0; sound.step(u, false, true); }
  }
}

const eye = new THREE.Vector3(), look = new THREE.Vector3(), cam = { d: 3.6 };
function aim(dt, now) {
  const o = game.olivier;
  if (screen === 'title' && !$('panel').hidden) {
    const a = now * 0.05 + 2.4; camera.position.set(o.x + Math.sin(a) * 4.6, heightAt(o.x, o.z) + 1.9, o.z + Math.cos(a) * 4.6);
    look.set(o.x, heightAt(o.x, o.z) + 1.25, o.z); camera.lookAt(look); return;
  }
  const party = game.phase === 'caught' || game.phase === 'won';
  if (party) yaw += dt * 0.5;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = -fz, rz = fx;
  const hx = o.x + rx * (party ? 0 : 0.5), hz = o.z + rz * (party ? 0 : 0.5), hy = heightAt(o.x, o.z) + 1.6;
  let d = party ? 4 : 3.6;
  // Bring the camera in when a wall is behind Olivier
  for (let k = 0.6; k <= d; k += 0.2) { const px = hx - fx * k * Math.cos(pitch), pz = hz - fz * k * Math.cos(pitch); if (!game.nav.sees(o.x, o.z, px, pz, 1.6)) { d = Math.max(0.7, k - 0.35); break; } }
  cam.d += (d - cam.d) * (1 - Math.exp(-(d < cam.d ? 18 : 4) * dt));
  eye.set(hx - fx * cam.d * Math.cos(pitch), hy + Math.sin(pitch) * cam.d, hz - fz * cam.d * Math.cos(pitch));
  eye.y = Math.max(eye.y, heightAt(eye.x, eye.z) + 0.35);
  camera.position.lerp(eye, camera.position.distanceTo(eye) > 6 ? 1 : 1 - Math.exp(-22 * dt));
  camera.lookAt(look.set(camera.position.x + fx * Math.cos(pitch), camera.position.y - Math.sin(pitch), camera.position.z + fz * Math.cos(pitch)));
  const f = baseFov + (game.olivier.speed > 5 ? 6 : 0); if (Math.abs(camera.fov - f) > 0.05) { camera.fov += (f - camera.fov) * (1 - Math.exp(-5 * dt)); camera.updateProjectionMatrix(); }
}

function hud(dt) {
  const o = game.olivier, u = game.ouou;
  $('clock').textContent = mmss(Math.ceil(game.time)); $('clock').classList.toggle('low', game.time < 30);
  $('catches').textContent = '●'.repeat(game.round) + '○'.repeat(ROUNDS - game.round); $('pocket').textContent = `🥐 × ${game.pocket}`;
  $('breath').firstElementChild.style.transform = `scaleX(${o.stamina})`; $('breath').classList.toggle('winded', o.winded); $('breath').style.opacity = o.stamina > 0.98 ? 0 : 1;
  if (performance.now() > toastEnd) $('toast').classList.remove('on');
  yelling -= dt; $('shout').classList.toggle('on', yelling > 0 && game.phase === 'play');
  if (yelling > 0) { mouth.set(o.x, heightAt(o.x, o.z) + 2.05, o.z).project(camera); $('shout').style.transform = `translate(-50%,-100%) translate(${(mouth.x * 0.5 + 0.5) * innerWidth}px,${(0.5 - mouth.y * 0.5) * innerHeight}px)`; }
  sayT -= dt; const p = game.pat, talk = sayT > 0 && (p.state === 'hurt' || p.state === 'leave') && game.phase !== 'ready';
  if (talk) { $('say').textContent = t().patLines[sayT > 3.6 ? 0 : 1]; mouth.set(p.x, heightAt(p.x, p.z) + 1.95, p.z).project(camera); $('say').style.transform = `translate(-50%,-100%) translate(${Math.max(130, Math.min(innerWidth - 130, (mouth.x * 0.5 + 0.5) * innerWidth))}px,${Math.max(110, (0.5 - mouth.y * 0.5) * innerHeight)}px)`; }
  $('say').classList.toggle('on', talk && mouth.z < 1);
  ear -= dt; $('ear').classList.toggle('on', ear > 0 && game.phase === 'play');
  if (ear > 0) { const a = Math.atan2(u.x - o.x, u.z - o.z) - (yaw + Math.PI); $('ear').style.transform = `rotate(${-a}rad)`; $('ear').style.setProperty('--back', a + 'rad'); }
}

let last = 0, slow = 0, frames = 0;
export const stats = { fps: 0 };
function frame(ms) {
  requestAnimationFrame(frame);
  step(Math.min(0.1, (ms - last) / 1000), ms / 1000); last = ms;
}
function step(dt, now) {
  wind.value = now;
  if (game.phase === 'play' && !paused) {
    let mx = 0, mz = 0; for (const k of keys) if (MOVES[k]) { mx += MOVES[k][0]; mz += MOVES[k][1]; }
    const push = Math.hypot(stick.x, stick.y); if (push > 0.12) { mx = stick.x; mz = -stick.y; }
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), L = push > 0.12 ? push / Math.min(1, push * 1.25) : Math.hypot(mx, mz) || 1;
    const input = { x: (fx * mz - fz * mx) / L, z: (fz * mz + fx * mx) / L, sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || push > 0.93, sneak: keys.has('KeyC') || (push > 0.12 && push < 0.45), ...once };
    once.lunge = once.bait = false;
    for (let left = dt; left > 1e-4; left -= 0.034) { game.update(Math.min(left, 0.034), input); input.lunge = input.bait = false; }
  }
  for (const e of game.events.splice(0)) handle(e);
  if (after > 0) { after -= dt; if (after <= 0) { if (game.phase === 'won') { document.exitPointerLock?.(); show('won'); } else if (game.phase === 'caught') game.nextRound(); } }
  if (game.phase === 'play' && !paused && (yellIn -= dt / yellGap(game.distance)) <= 0) { if (sayT > 0) yellIn = 0.2; else { yellIn = 0.85 + Math.random() * 0.3; yelling = 2.7; sound.yell(game.olivier); } }
  if (!paused) animate(dt, now);
  aim(dt, now); hud(dt); syncPastry(now);
  world.update(camera.position, game.olivier, game.ouou);
  const o = game.olivier, g = (R * 2) / sun.shadow.mapSize.x * 8;
  const cx = Math.round((o.x + (camera.position.x - o.x) * -1.5) / g) * g, cz = Math.round((o.z + (camera.position.z - o.z) * -1.5) / g) * g;
  sun.target.position.set(cx, 0, cz); sun.position.copy(sun.target.position).addScaledVector(sunDir, 80);
  sound.listener(camera.position.x, camera.position.y, camera.position.z, -Math.sin(yaw), -Math.cos(yaw));
  if (composer) composer.render(dt); else renderer.render(scene, camera);
  // Lower the resolution on slower graphics cards
  slow += dt; if (++frames === 90) { stats.fps = 90 / slow; if (document.hasFocus() && game.phase === 'play') { if (stats.fps < 42 && scale > 0.65) { scale *= 0.85; resize(); } } frames = 0; slow = 0; }
}

paint(0);
loadAssets((p) => paint(p * 0.95), plain).then((a) => {
  assets = a; setSky(a.hdr);
  const layout = buildLayout(); game = new Game(layout); world = buildWorld(scene, layout, a, quality);
  olivier = new Character(a.characters.olivier, { shirt: '#7fa6cf', legs: '#2c3648', girth: 0.2 });
  ouou = new Character(a.characters.ouou, { shirt: '#d9c7b8', legs: '#b09a68', girth: 0.36, arms: 0.2, height: 0.95 });
  pat = new Character(a.characters.pat, { shirt: '#6d6847', legs: '#2c3648', girth: 0.23 }); suzie = new Dog(a.characters.suzie);
  scene.add(olivier.root, ouou.root, pat.root, suzie.root);
  if (import.meta.env.DEV) window.dodue = { game, camera, scene, renderer, olivier, ouou, pat, suzie, assets, step, stats, keys, stick, set view(v) { [yaw, pitch] = v; }, sun };
  ready = true; paint(); requestAnimationFrame((ms) => { last = ms; frame(ms); });
}).catch((e) => { console.error(e); $('go').textContent = 'Erreur : ' + e.message; });
