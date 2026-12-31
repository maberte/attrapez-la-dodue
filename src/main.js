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
import { Boxer, garment, Stink } from './clothes.js';
import { Race, SHOVES } from './race.js';
import { RaceView } from './racing.js';
import { Match, WIN, SIDE } from './match.js';
import { PitchView } from './pitch.js';
import { Walk, PEOPLE, SPOTS, level } from './walk.js';
import { StrollView } from './stroll.js';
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
/** True while the player is in control, in the park or in the race. */
const live = () => !paused && (strolling ? walk.active : inMatch ? match.active : racing ? race.active : game?.phase === 'play');
/** The croissant and voice buttons do their own thing in the car: throw one at Stephane's window, and sound the horn. */
const bait = () => { if (inMatch || strolling) { once.bait = true; return; } if (racing || game.pocket) once.bait = true; else toast(t().none); }, call = () => { if (strolling) return voice(); if (inMatch) return; if (racing) once.horn = true; else shout(); };
let held = false; // the big touch button is down
const keys = new Set(), once = { lunge: false, bait: false, seek: false, horn: false };
let yaw = 0, pitch = 0.16, ready = false;
const MOVES = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }; // physical keys: also ZQSD on AZERTY
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (live()) {
    if (e.code in MOVES || e.code === 'Space') e.preventDefault();
    if (!e.repeat && e.code === 'Space') once.lunge = true;
    if (!e.repeat && e.code === 'KeyF') bait();
    if (!e.repeat && e.code === 'KeyE') call();
    if (!racing && !e.repeat && e.code === 'KeyR') once.seek = true;
    if (e.code === 'Escape' || e.code === 'KeyP') pause();
  }
  keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); if (live()) pause(); });
$('view').addEventListener('mousedown', () => { if (!live()) return; if (document.pointerLockElement) once.lunge = true; else lock(); });
addEventListener('mousemove', (e) => {
  if (!document.pointerLockElement) return;
  yaw -= Math.max(-150, Math.min(150, e.movementX)) * 0.0024;
  pitch = Math.max(-0.35, Math.min(1.1, pitch + e.movementY * 0.002));
});
let hadLock = false;
document.addEventListener('pointerlockchange', () => {
  const on = !!document.pointerLockElement;
  if (hadLock && !on && live()) pause();
  hadLock = on;
});
const lock = () => { if (touch) return; try { $('view').requestPointerLock()?.catch?.(() => {}); } catch { /* not available */ } };

// Touch: left thumb is a stick that appears where it lands, right thumb looks around
const stick = { id: null, x0: 0, y0: 0, x: 0, y: 0 }, glance = { id: null, x: 0, y: 0 };
if (touch) {
  document.body.classList.add('touch'); $('touch').hidden = false;
  const v = $('view'), R0 = 56;
  v.addEventListener('pointerdown', (e) => {
    if (!live()) return;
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
  const playing = live;
  $('tDive').addEventListener('pointerdown', (e) => { if (playing()) { once.lunge = true; held = true; try { e.target.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } } });
  for (const k of ['pointerup', 'pointercancel']) $('tDive').addEventListener(k, () => { held = false; });
  $('tBait').addEventListener('pointerdown', () => { if (playing()) bait(); });
  $('tShout').addEventListener('pointerdown', () => { if (playing()) call(); });
  $('tSeek').addEventListener('pointerdown', () => { if (playing()) once.seek = true; });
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
  const help = touch ? L.touchKeys : L.keys; // the last line is about the car: a pause shows only what this mission needs
  $('keys').innerHTML = (screen === 'pause' && strolling ? (touch ? L.walkTouch : L.walkKeys) : screen === 'pause' && inMatch ? (touch ? L.matchTouch : L.matchKeys) : screen !== 'pause' ? help : racing ? help.slice(-1) : help.slice(0, -1)).map(([k, v]) => `<kbd>${k}</kbd><span>${v}</span>`).join('');
  $('tDive').textContent = L.dive; $('tShout').setAttribute('aria-label', L.shout); $('tSeek').setAttribute('aria-label', L.seek); $('shout').textContent = L.shout; $('lang').textContent = L.lang; $('quality').textContent = L.quality[quality === LEVELS[1] ? 'high' : 'low']; $('sound').textContent = L.sound[sound.on ? 1 : 0];
  const h = $('card').querySelector('h1'); $('keys').hidden = !(screen === 'title' || screen === 'pause'); $('keys').style.display = $('keys').hidden ? 'none' : '';
  if (screen === 'title') {
    h.textContent = 'Attrapez la dodue'; $('lead').textContent = L.lead;
    L.missions.forEach(([name, what], i) => { const b = $('m' + (i + 1)), s = Number(store.get(BEST[i], 0)); b.disabled = !ready; b.firstElementChild.textContent = name; b.lastElementChild.textContent = ready ? what + (s ? L.best(mmss(s)) : '') : `${L.load} ${Math.round(progress * 100)} %`; });
  }
  if (screen === 'pause') { h.textContent = L.pause; $('lead').textContent = ''; go.textContent = L.resume; }
  if (screen === 'park') { h.textContent = L.park[0]; go.textContent = L.toRace; $('lead').textContent = L.park[1](mmss(game.elapsed)) + L.best(mmss(Number(store.get(BEST[0], 0)))); }
  if (screen === 'won') { h.textContent = L.won[0]; go.textContent = L.toMatch; $('lead').textContent = L.won[1](mmss(race.elapsed)) + L.best(mmss(Number(store.get(BEST[1], 0)))); }
  if (screen === 'matchWon') { h.textContent = L.matchWon[0]; go.textContent = L.toWalk; $('lead').textContent = L.matchWon[1](mmss(match.elapsed), match.pink, match.blue) + L.best(mmss(Number(store.get(BEST[2], 0)))); }
  if (screen === 'matchLost') { [h.textContent, $('lead').textContent] = L.matchLost; go.textContent = L.rematch; }
  if (screen === 'escaped') { h.textContent = L.escaped[0]; $('lead').textContent = L.escaped[1]; go.textContent = L.retry; }
  if (screen === 'lost') { h.textContent = L.lost[0]; $('lead').textContent = L.lost[1]; go.textContent = L.again; }
  if (screen === 'who') { h.textContent = L.whoTitle; $('lead').textContent = L.whoLead; $('who').replaceChildren(...PEOPLE.map((p) => { const b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('span'); b.id = 'who-' + p; [n.textContent, s.textContent] = L.who[p]; b.append(n, s); b.onclick = () => { play(); startWalk(p); }; return b; })); }
  $('who').hidden = screen !== 'who'; $('swap').hidden = screen !== 'pause' || !strolling; $('swap').textContent = L.swap;
  go.disabled = !ready; go.hidden = screen === 'title' || screen === 'who'; $('menu').hidden = screen === 'title'; $('missions').hidden = screen !== 'title'; $('menu').textContent = L.menu;
}
const show = (s) => { screen = s; $('panel').hidden = false; paint(); $(s === 'title' ? 'm1' : s === 'who' ? 'who-' + (strolling ? walk.who : 'olivier') : 'go').focus(); };
const BEST = ['bestPark', 'bestRoad', 'bestMatch'];
function record(i, s) { const b = Number(store.get(BEST[i], 0)); if (!b || s < b) store.set(BEST[i], s); }
function pause() { paused = true; document.exitPointerLock?.(); show('pause'); }
$('go').onclick = () => {
  if (screen === 'matchWon') return show('who');
  play();
  if (screen === 'pause') { paused = false; return; }
  if (screen === 'lost') startPark(); else if (screen === 'won' || screen === 'matchLost') startMatch(); else startRace();
};
function play() { sound.init(); $('panel').hidden = true; $('hud').hidden = false; document.activeElement?.blur(); lock(); }
$('m1').onclick = () => { play(); startPark(); };
$('m2').onclick = () => { play(); startRace(); };
$('m3').onclick = () => { play(); startMatch(); };
$('m4').onclick = $('swap').onclick = () => show('who');
$('menu').onclick = () => { setWalk(false); setMatch(false); setRacing(false); $('say').classList.remove('on'); match.events.length = 0; after = 0; paused = false; keys.clear(); game.reset(); game.events.length = race.events.length = 0; $('hud').hidden = true; show('title'); };
/** Mission 1: OuOu hides in the park. */
function startPark() {
  setWalk(false); setMatch(false);
  setRacing(false); after = sayT = ear = 0; $('fade').classList.remove('go');
  if (game.phase !== 'ready') game.reset();
  paused = false; yelling = 0; yaw = 0; pitch = 0.16; keys.clear(); game.start();
}
$('lang').onclick = () => { lang = lang === 'fr' ? 'en' : 'fr'; store.set('lang', lang); paint(); };
$('sound').onclick = () => { sound.set(!sound.on); store.set('sound', sound.on ? '1' : '0'); paint(); };
$('quality').onclick = () => { store.set('quality', quality === LEVELS[1] ? LEVELS[0] : LEVELS[1]); location.reload(); };

// ---------- Game ----------
let race, raceView, racing = false, park, match, pitchView, inMatch = false, walk, strollView, strolling = false;
let game, world, olivier, ouou, pat, suzie, assets, outfit, stink;
const wear = new Map(), spot = new THREE.Vector3();
/** Draws the clothes OuOu has thrown, and takes them off him. */
function syncClothes(dt) {
  const o = game.olivier; outfit.set(game.thrown);
  for (const f of game.flung) {
    let m = wear.get(f.id); const on = f.state === 'on'; if (m && m.on !== on) { scene.remove(m); m = null; }
    if (!m) { m = garment(f.item, on); m.on = on; m.rotation.order = 'YXZ'; wear.set(f.id, m); scene.add(m); }
    if (f.state === 'air') {
      const k = f.t / f.T, y0 = heightAt(f.fx, f.fz) + 1.7, y1 = heightAt(f.x, f.z) + 1.55;
      m.position.set(f.fx + (f.x - f.fx) * k, y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * 0.9, f.fz + (f.z - f.fz) * k); m.rotation.set(f.t * 9, f.t * 5, f.t * 3);
    } else if (f.state === 'on') {
      // Hangs on his head until he shakes it off
      const h = olivier.root.getObjectByName('Bip01_Head'); if (h) h.getWorldPosition(spot); else spot.set(o.x, heightAt(o.x, o.z) + 1.6, o.z);
      const wide = f.item === 'robe' || f.item === 'shorts'; m.position.set(spot.x, spot.y + (wide ? 0.1 : 0.2), spot.z); m.rotation.set(f.item === 'glove' ? 0.5 : 0, o.rot + (wide ? 0 : 0.5), Math.sin(o.stink * 14) * (wide ? 0.06 : 0.12));
    } else { m.position.set(f.x, heightAt(f.x, f.z) + (f.item === 'boot' ? 0.03 : f.item === 'glove' ? 0.09 : 0.07), f.z); m.rotation.set(f.item === 'boot' ? 0 : -Math.PI / 2, f.id * 1.9, 0); }
  }
  for (const [id, m] of wear) if (!game.flung.some((f) => f.id === id)) { scene.remove(m); wear.delete(id); }
  const fly = game.flung.find((f) => f.state === 'air');
  stink.update(dt, o.stink > 0 ? spot : fly ? wear.get(fly.id).position : null);
}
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

let after = 0, ear = 0, yelling = 0;
/** Olivier shouts "OuOu… OuOu!" when the player asks; one shout has to end before the next. */
function shout() { if (yelling > 0) return; yelling = 2.7; sound.yell(game.olivier); }
let sayT = 0; // Pat's speech bubble
const woof = (n) => { sound.bark(game.suzie, n); suzie.bark(); };
const mouth = new THREE.Vector3();
function handle(e) {
  const L = t(), u = game.ouou;
  switch (e.type) {
    case 'start': toast(L.start, 3); break;
    case 'call': sound.rustle(u); ear = 1.8; break;
    case 'found': sound.yelp(u); setTimeout(() => sound.giggle(game.ouou), 500); setTimeout(() => woof(2), 900); toast(L.found); break;
    case 'patFound': sound.yelp(game.pat); setTimeout(() => woof(1), 600); toast(L.patFound, 2.2); break;
    case 'patCaught': sound.ouch(game.pat); toast(L.patCaught(e.gift), 2.4); sayT = 5.5; yelling = 0; break;
    case 'patGone': toast(L.patGone); break;
    case 'seek': woof(2); toast(L.seek, 2.2); break;
    case 'heel': toast(L.heel, 1.6); break;
    case 'here': case 'point': woof(1); break;
    case 'toss': ouou.toss(); sound.noise(u, 1100, 0.3, 0.3); if (e.last) toast(L.bare, 2.6); break;
    case 'stink': toast(L.stink[e.item], 2); sound.squelch(); sound.cough(); setTimeout(() => sound.giggle(game.ouou), 350); break;
    case 'dodge': toast(L.dodge, 1); break;
    case 'miss': toast(L.miss, 1); sound.noise(null, 300, 0.25, 0.4, 0, 'lowpass'); sound.giggle(u); break;
    case 'lunge': sound.noise(null, 900, 0.3, 0.2); break;
    case 'winded': toast(L.winded); break;
    case 'hid': toast(L.hid, 2.4); break;
    case 'lured': toast(L.lured); sound.giggle(u); break;
    case 'puff': toast(L.puff); sound.puff(u); break;
    case 'pickup': sound.pickup(); break;
    case 'throw': sound.noise(null, 1300, 0.2, 0.15); break;
    case 'caught': toast(L.caught(e.round), 2.6); sound.fanfare(false); sound.giggle(u); after = 3; break;
    case 'round': toast(L.round, 2.6); break;
    case 'won': record(0, game.elapsed); toast(L.caught(ROUNDS), 2.6); sound.fanfare(true); sound.giggle(u); after = 4; break;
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
  suzie.update(dt, now, { rot: s.rot, speed: game.phase === 'play' ? s.speed : 0, sit: s.sit || (game.phase !== 'play' && !party) }, Math.atan2(Math.sin(turnTo), Math.cos(turnTo)), watch === o ? 0.15 : 0);
  if (game.phase === 'play') {
    stepO += (o.real || 0) * dt; if (stepO > (o.speed > 4.5 ? 1.5 : 0.95)) { stepO = 0; if (!o.sneak) sound.step(null, false, false); }
    stepU += u.speed * dt; if (stepU > 1.15) { stepU = 0; sound.step(u, false, true); }
  }
}

const eye = new THREE.Vector3(), look = new THREE.Vector3(), cam = { d: 3.6 };
function aim(dt, now, o = game.olivier, level = heightAt, party = game.phase === 'caught' || game.phase === 'won') {
  if ((screen === 'title' || screen === 'who') && !$('panel').hidden) {
    const a = now * 0.05 + 2.4; camera.position.set(o.x + Math.sin(a) * 4.6, heightAt(o.x, o.z) + 1.9, o.z + Math.cos(a) * 4.6);
    look.set(o.x, heightAt(o.x, o.z) + 1.25, o.z); camera.lookAt(look); return;
  }
  if (party) yaw += dt * 0.5;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = -fz, rz = fx;
  const hx = o.x + rx * (party ? 0 : 0.5), hz = o.z + rz * (party ? 0 : 0.5), hy = level(o.x, o.z) + 1.6;
  let d = party ? 4 : 3.6;
  // Bring the camera in when a wall is behind Olivier
  if (!racing) for (let k = 0.6; k <= d; k += 0.2) { const px = hx - fx * k * Math.cos(pitch), pz = hz - fz * k * Math.cos(pitch); if (!game.nav.sees(o.x, o.z, px, pz, 1.6)) { d = Math.max(0.7, k - 0.35); break; } }
  cam.d += (d - cam.d) * (1 - Math.exp(-(d < cam.d ? 18 : 4) * dt));
  eye.set(hx - fx * cam.d * Math.cos(pitch), hy + Math.sin(pitch) * cam.d, hz - fz * cam.d * Math.cos(pitch));
  eye.y = Math.max(eye.y, level(eye.x, eye.z) + 0.35);
  camera.position.lerp(eye, camera.position.distanceTo(eye) > 6 ? 1 : 1 - Math.exp(-22 * dt));
  camera.lookAt(look.set(camera.position.x + fx * Math.cos(pitch), camera.position.y - Math.sin(pitch), camera.position.z + fz * Math.cos(pitch)));
  const f = baseFov + (o.speed > 5 ? 6 : 0); if (Math.abs(camera.fov - f) > 0.05) { camera.fov += (f - camera.fov) * (1 - Math.exp(-5 * dt)); camera.updateProjectionMatrix(); }
}

function hud(dt) {
  const o = game.olivier, u = game.ouou;
  $('clock').textContent = mmss(Math.ceil(game.time)); $('clock').classList.toggle('low', game.time < 30);
  $('catches').textContent = '●'.repeat(game.round) + '○'.repeat(ROUNDS - game.round); $('pocket').textContent = `🥐 × ${game.pocket}`;
  $('breath').firstElementChild.style.transform = `scaleX(${o.stamina})`; $('breath').classList.toggle('winded', o.winded); $('breath').style.opacity = o.stamina > 0.98 ? 0 : 1;
  if (performance.now() > toastEnd) $('toast').classList.remove('on');
  $('stink').style.opacity = Math.min(1, o.stink) * 0.9;
  $('tSeek').classList.toggle('on', game.suzie.search);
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
/** Changes between the park and the road. */
function setRacing(on) {
  if (racing && !on) { for (const k of ['me', 'them']) sound.engine(k, null); }
  racing = on; park.visible = !on; raceView.show(on); document.body.classList.toggle('race', on); $('tDive').textContent = on ? t().turbo : t().dive;
  for (const m of [...pastry.values(), ...wear.values()]) m.visible = !on;
}
/** Prepares the race graphics behind the menu, so the change of scene does not freeze. */
function warmRace() { const v = raceView.group.visible; raceView.group.visible = true; renderer.compileAsync(raceView.group, camera, scene).catch(() => {}); raceView.group.visible = v; pitchView.group.visible = true; renderer.compileAsync(pitchView.group, camera, scene).catch(() => {}); pitchView.group.visible = inMatch || strolling; }
/** Mission 2: the car chase. */
function startRace() {
  setWalk(false); setMatch(false);
  after = 0; yelling = sayT = ear = 0; for (const s of stink.list) s.visible = false; $('stink').style.opacity = 0; $('shout').classList.remove('on'); $('say').classList.remove('on'); $('ear').classList.remove('on');
  if (game.phase === 'ready') game.start(); game.events.length = 0; game.phase = 'won'; paused = false; held = false; keys.clear(); once.lunge = false; outfit.set(game.thrown);
  $('fade').classList.remove('go'); void $('fade').offsetWidth; $('fade').classList.add('go');
  once.bait = once.horn = false; $('pocket').textContent = ''; race.reset(); raceView.stunts.reset(); setRacing(true); race.start();
}
function handleRace(e) {
  const L = t(), at = raceView.theirs.root.position, us = raceView.mine.root.position;
  switch (e.type) {
    case 'board': toast(L.board, 3); sound.giggle(at); break;
    case 'in': sound.crash(at, 0.15); break;
    case 'go': toast(L.race, 3.2); sound.skid(at, 0.9); sound.bark(us, 2); suzie.bark(); break;
    case 'swerve': toast(L.swerve, 1); sound.skid(at, 0.4); break;
    case 'bump': sound.crash(at, e.force); raceView.mine.shake = raceView.theirs.shake = 0.3 + e.force; if (navigator.vibrate && touch) navigator.vibrate(30 + 60 * e.force); break;
    case 'angry': sayT = Math.max(1.8, sound.rage(at) - 0.9); break;
    case 'horn': sound.horn(); break;
    case 'jump': if (e.mine) { sound.whoosh(true); if (!tricked) toast(touch ? L.trickTouch : L.trick, 1.1); } else sound.yelp(at); break;
    case 'roll': tricked = true; toast(L.roll, 1.4); sound.whoosh(); sound.bark(us, 1); suzie.bark(); break;
    case 'land': { const w = e.mine ? raceView.mine : raceView.theirs, f = Math.min(1, e.fall / 9); w.shake = 0.5 + f * 0.6; raceView.land(w); sound.noise(w.root.position, 130, 0.35, 1.1 * f + 0.2, 0, 'lowpass'); sound.skid(w.root.position, 0.25); if (e.mine && touch && navigator.vibrate) navigator.vibrate(60); break; }
    case 'roof': toast(L.roof, 1.8); sound.crash(at, 1); sound.yelp(at); raceView.theirs.shake = 1.2; break;
    case 'boxes': raceView.stunts.burst(e.i, e.v); sound.tumble(e.mine ? us : at); if (e.mine) { toast(L.boxes, 1.2); raceView.mine.shake = 0.6; } break;
    case 'snack': sound.pickup(); break;
    case 'throw': sound.whoosh(true); break;
    case 'empty': toast(L.none, 1); break;
    case 'short': toast(L.short, 1.2); break;
    case 'splat': toast(L.splat, 2); sound.squelch(); sound.skid(at, 0.9); sound.giggle(us); break;
    case 'verge': toast(L.verge(e.left), 2); sound.skid(at, 0.7); sound.yelp(at); break;
    case 'forced': toast(L.forced, 2.6); sound.skid(at, 1.5); sound.crash(at, 0.8); sound.yelp(at); break;
    case 'out': toast(L.out, 2.4); sound.bark(us, 2); suzie.bark(); break;
    case 'foot': { yaw = race.olivier.rot + Math.PI; pitch = 0.16; $('tDive').textContent = L.dive; break; }
    case 'miss': toast(L.miss, 1); sound.giggle(race.ouou); break;
    case 'lunge': sound.noise(null, 900, 0.3, 0.2); break;
    case 'won': { record(1, race.elapsed); toast(L.got, 3); sound.fanfare(true); after = 4.5; break; }
    case 'lost': sound.lose(); document.exitPointerLock?.(); show('escaped'); break;
  }
}
/** Mission 3: the football match. */
function setMatch(on) {
  if (on === inMatch) return; if (on) setWalk(false); inMatch = on; if (on && racing) setRacing(false);
  document.body.classList.toggle('match', on); $('tDive').textContent = on ? t().slide : t().dive; $('tBait').textContent = on ? t().passIt : '🥐'; atGround(on);
}
/** Leaves the park for the football ground, in football clothes, and comes back. */
function atGround(on) {
  park.visible = pat.root.visible = !on; for (const m of [...pastry.values(), ...wear.values()]) m.visible = !on; // Pat has a second figure there, in football clothes
  if (on) { outfit.set(0); outfit.gloves.forEach((g) => { g.visible = false; }); outfit.skirt.visible = outfit.belt.visible = false; } else { outfit.set(game.thrown); camera.fov = baseFov; camera.updateProjectionMatrix(); } pitchView.show(on);
}
function startMatch() {
  after = yelling = sayT = ear = 0; for (const s of stink.list) s.visible = false; $('stink').style.opacity = 0; for (const k of ['shout', 'say', 'ear']) $(k).classList.remove('on');
  if (game.phase === 'ready') game.start(); game.events.length = race.events.length = 0; game.phase = 'won'; paused = false; keys.clear(); once.lunge = once.bait = once.horn = once.seek = false;
  $('fade').classList.remove('go'); void $('fade').offsetWidth; $('fade').classList.add('go'); $('clock').classList.remove('low'); setMatch(true); pitchView.fresh = true; match.reset(); match.start();
}
/** Mission 4: a walk around the ground with everybody. */
function setWalk(on) {
  if (on === strolling) return; if (on) { setMatch(false); setRacing(false); } strolling = on;
  document.body.classList.toggle('walk', on); document.body.classList.remove('posing'); $('tDive').textContent = on ? t().walkDo.kick : t().dive; $('tBait').textContent = on ? '⚽' : '🥐'; $('tSeek').textContent = on ? '📷' : '🐕'; $('tSeek').classList.remove('on'); $('tShout').setAttribute('aria-label', on ? 'Voix' : t().shout);
  if (!on) { walk.active = false; walk.events.length = 0; } atGround(on); strollView.show(on);
}
function startWalk(who) {
  if (strolling) { const other = who !== walk.who; walk.swap(who); if (other) { yaw = walk.me.rot + Math.PI; strollView.fresh = true; } paused = false; keys.clear(); return; } // changed character on the way
  after = yelling = sayT = ear = 0; for (const s of stink.list) s.visible = false; $('stink').style.opacity = 0; for (const k of ['shout', 'say', 'ear']) $(k).classList.remove('on');
  if (game.phase === 'ready') game.start(); game.events.length = race.events.length = 0; game.phase = 'won'; paused = false; keys.clear(); once.lunge = once.bait = once.horn = once.seek = false;
  $('fade').classList.remove('go'); void $('fade').offsetWidth; $('fade').classList.add('go'); setWalk(true); yaw = 0; pitch = 0.12; walk.start(who);
}
/** Everybody has a voice of their own; only Olivier calls OuOu. */
function voice() {
  if (yelling > 0) return; const p = walk.me; yelling = 1.6;
  switch (walk.who) { case 'olivier': yelling = 2.7; sound.yell(p); break; case 'ouou': speak(p, t().jai, 1.4); sound.jai(p); break; case 'suzie': woofAt(p); break; case 'stephane': sound.horn(); break; case 'mathieu': sound.clap(p); break; case 'adrien': sound.whistle(); break; default: speak(p, t().hurt, 2); sound.ouch(p); }
}
function handleWalk(e) {
  const L = t(), p = walk.folk[e.who], says = (s) => { speak(p, e.who === 'suzie' ? s : `${L.who[e.who][0]}${lang === 'fr' ? ' ' : ''}: ${s}`, 3.6); if (e.who === 'suzie') woofAt(p); else if (e.who === 'ouou') sound.giggle(p); };
  switch (e.type) {
    case 'start': toast(L.walkStart, 3.6); setTimeout(() => { if (strolling && !walk.seen.size) toast(L.walkHint, 3); }, 4200); break;
    case 'spot': toast(L.spots[e.id], 2.6); sound.pickup(); says(L.spotLines[e.id][e.who]); break;
    case 'chat': { const l = L.chat[e.who]; says(l[Math.floor(Math.random() * l.length)]); break; }
    case 'all': setTimeout(() => { if (strolling) { toast(L.walkAll, 4); sound.fanfare(true); } }, 2800); break;
    case 'kick': sound.boot(walk.ball, 1.3); break;
    case 'touch': sound.boot(walk.ball, 0.25); break;
    case 'goal': toast(L.walkGoal, 1.8); sound.whistle(); if (e.main) pitchView.place.net.push(e.x, e.y); break;
    case 'photo': yelling = sayT = 0; toast(L.cheese, 1.2); sound.noise(null, 3000, 0.08, 0.5); sound.noise(null, 1800, 0.08, 0.4, 0.12); $('flash').classList.remove('go'); void $('flash').offsetWidth; $('flash').classList.add('go'); setTimeout(() => sound.giggle(walk.folk.ouou), 500); break;
  }
}
function walkStep(dt, now) {
  const m = walk.me;
  if (!paused) {
    let mx = 0, mz = 0; for (const k of keys) if (MOVES[k]) { mx += MOVES[k][0]; mz += MOVES[k][1]; }
    const push = Math.hypot(stick.x, stick.y); if (push > 0.12) { mx = stick.x; mz = -stick.y; }
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), q = push > 0.12 ? 1 : Math.hypot(mx, mz) || 1, input = { x: (fx * mz - fz * mx) / q, z: (fz * mz + fx * mx) / q, sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || push > 0.93, act: once.lunge, ball: once.bait, photo: once.seek, face: yaw };
    once.lunge = once.bait = once.seek = once.horn = false;
    for (let left = dt; left > 1e-4; left -= 0.034) { walk.update(Math.min(left, 0.034), input); input.act = input.ball = input.photo = false; }
    stepO += m.speed * dt; if (stepO > (m.speed > 4.5 ? 1.5 : 0.95)) { stepO = 0; if (walk.who !== 'suzie') sound.step(null, level(m.x, m.z) < 0, walk.who === 'ouou'); }
    yelling -= dt; sayT -= dt;
  }
  for (const e of walk.events.splice(0)) handleWalk(e);
  strollView.update(paused ? 0 : dt, now, walk, camera, yaw, pitch, baseFov); document.body.classList.toggle('posing', walk.photo > 0);
  $('catches').textContent = `✨ ${walk.seen.size} / ${SPOTS.length}`; $('pocket').textContent = t().who[walk.who][0]; if (touch) { const say = t().walkDo[walk.can]; if ($('tDive').textContent !== say) $('tDive').textContent = say; }
  const over = (id, p, y) => { mouth.set(p.x, y, p.z).project(camera); const w = Math.max(90, $(id).offsetWidth / 2 + 10); $(id).style.transform = `translate(-50%,-100%) translate(${Math.max(w, Math.min(innerWidth - w, (mouth.x * 0.5 + 0.5) * innerWidth))}px,${Math.max(110, (0.5 - mouth.y * 0.5) * innerHeight)}px)`; return mouth.z < 1; };
  const talk = sayT > 0 && talker; if (talk) $('say').textContent = talkText; $('say').classList.toggle('on', !!talk && over('say', talker, talker.id === 'suzie' ? 0.9 : 1.95)); $('shout').classList.toggle('on', yelling > 0 && walk.who === 'olivier' && over('shout', m, 2.05));
  if (performance.now() > toastEnd) $('toast').classList.remove('on'); draw(dt, m);
}
let talker = null, talkText = '';
const speak = (who, text, sec) => { talker = who; talkText = text; sayT = sec; };
function handleMatch(e) {
  const L = t(), any = (l) => l[Math.floor(Math.random() * l.length)], { ouou: u, adrien: a, pat: l, jerome: j, olivier: o, mathieu: k } = match, by = match[e.by];
  switch (e.type) {
    case 'start': toast(touch ? L.matchStartTouch : L.matchStart, 4.5); sound.whistle(); break;
    case 'kickoff': toast(L.kickoff[e.side], 1.8); sound.whistle(); break;
    case 'slide': sound.whoosh(true); sound.rustle(o); break;
    case 'trick': sound.boot(a, 0.4); break;
    case 'beaten': toast(e.who === 'olivier' ? L.dribbled : L.beaten[e.kind], 1.3); sound.rustle(match[e.who]); break;
    case 'tackle': sound.boot(o, 0.8); if (touch) navigator.vibrate?.(30); toast(match.clear ? L.shootNow : L.mustOut, 1.8); break;
    case 'turnover': if (e.side === 'pink' && e.by !== 'pat' && !e.clear) toast(L.mustOut, 1.8); break;
    case 'out': if (e.side === 'pink') { toast(L.shootNow, 1.6); sound.pickup(); } break;
    case 'must': toast(L.mustOut, 1.8); break;
    case 'stolen': toast(L.stolen[e.by], 1.4); sound.boot(by, 0.6); break;
    case 'grab': toast(L.grab, 1.8); sound.boot(u, 0.4); break;
    case 'pass': sound.boot(by, 0.8); break;
    case 'jai': speak(u, L.jai, 1.3); sound.jai(u); break;
    case 'shot': sound.boot(by, 1.4); break;
    case 'dive': sound.whoosh(true); break;
    case 'blocked': toast(L.blocked, 1.3); sound.boot(by, 0.9); break;
    case 'saved': toast(any(L.saved), 1.5); sound.clap(k); break;
    case 'wide': toast(L.wide, 1.5); break;
    case 'goal': toast(L.goal[e.by] || L.goal.olivier, 2.2); sound.noise(null, 700, 0.4, 0.4); if (e.side === 'pink') { sound.pickup(); if (touch) navigator.vibrate?.(60); } else sound.giggle(u); woofAt({ x: -5.4, z: 0.4 }); if (match.active) sound.whistle(); break;
    case 'throw': pitchView.crew.mathieu.toss(); sound.noise(null, 1100, 0.25, 0.3); break;
    case 'jerome': toast(L.counter, 1.5); break;
    case 'wrong': toast(L.wrong, 1.8); break;
    case 'hurt': speak(l, L.hurt, 3); sound.ouch(l); toast(L.hurtToast, 2.2); break;
    case 'won': sayT = 0; record(2, match.elapsed); sound.whistle(3); sound.fanfare(true); after = 5; break;
    case 'lost': sayT = 0; sound.whistle(3); sound.lose(); after = 4; break;
  }
}
const woofAt = (p) => { sound.bark(p, 2); suzie.bark(); };
function matchStep(dt, now) {
  if (match.active && !paused) {
    let x = 0, y = 0; for (const k of keys) if (MOVES[k]) { x += MOVES[k][0]; y += MOVES[k][1]; } if (Math.hypot(stick.x, stick.y) > 0.12) { x = stick.x; y = -stick.y; } const input = { x, y, act: once.lunge, pass: once.bait }; once.lunge = once.bait = false;
    for (let left = dt; left > 1e-4; left -= 0.034) { match.update(Math.min(left, 0.034), input); input.act = input.pass = false; }
  } else if (!paused) match.rest(dt);
  for (const e of match.events.splice(0)) handleMatch(e);
  if (after > 0 && !paused) { after -= dt; if (after <= 0) { document.exitPointerLock?.(); show(match.phase === 'won' ? 'matchWon' : 'matchLost'); } }
  pitchView.update(paused ? 0 : dt, now, match, camera, baseFov);
  $('clock').textContent = mmss(match.elapsed); $('catches').textContent = '●'.repeat(match.pink) + '○'.repeat(WIN - match.pink); $('pocket').textContent = `OuOu ${match.blue} / ${WIN}`; if (touch) { const own = SIDE[match.ball.owner] === 'pink', say = own ? t().shoot : t().slide; if ($('tDive').textContent !== say) $('tDive').textContent = say; }
  if (!paused) sayT -= dt; const talk = sayT > 0 && talker; if (talk) { $('say').textContent = talkText; mouth.set(talker.x, talker.state === 'hurt' ? 1 : 2.05, talker.z).project(camera); $('say').style.transform = `translate(-50%,-100%) translate(${Math.max(110, Math.min(innerWidth - 110, (mouth.x * 0.5 + 0.5) * innerWidth))}px,${Math.max(90, (0.5 - mouth.y * 0.5) * innerHeight)}px)`; }
  $('say').classList.toggle('on', !!talk && mouth.z < 1); if (performance.now() > toastEnd) $('toast').classList.remove('on');
  draw(dt, { x: 0, z: 1 });
}
let tricked = false; // the hint about the trick goes away once it has been done
function raceStep(dt, now) {
  if (race.active && !paused) {
    let mx = 0, mz = 0; for (const k of keys) if (MOVES[k]) { mx += MOVES[k][0]; mz += MOVES[k][1]; }
    const push = Math.hypot(stick.x, stick.y), shift = keys.has('ShiftLeft') || keys.has('ShiftRight'); let input;
    if (race.phase === 'foot') {
      if (push > 0.12) { mx = stick.x; mz = -stick.y; }
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw), q = push > 0.12 ? push / Math.min(1, push * 1.25) : Math.hypot(mx, mz) || 1;
      input = { x: (fx * mz - fz * mx) / q, z: (fz * mz + fx * mx) / q, sprint: shift || push > 0.93, lunge: once.lunge };
    } else input = touch && !mx && !mz // on a phone the car accelerates by itself; pulling the stick down brakes
      ? { steer: Math.abs(stick.x) < 0.08 ? 0 : Math.sign(stick.x) * Math.pow(Math.abs(stick.x), 1.3), gas: stick.y < 0.6, brake: stick.y >= 0.6, turbo: held, skip: once.lunge, tap: once.lunge }
      : { steer: mx, gas: mz > 0, brake: mz < 0, turbo: keys.has('Space') || shift, skip: once.lunge, tap: once.lunge };
    input.throw = once.bait; input.horn = once.horn; if (race.phase === 'foot' && once.horn) sound.yell(null);
    once.lunge = once.bait = once.seek = once.horn = false;
    for (let left = dt; left > 1e-4; left -= 0.034) { race.update(Math.min(left, 0.034), input); input.lunge = input.skip = input.tap = input.throw = input.horn = false; }
  }
  for (const e of race.events.splice(0)) handleRace(e);
  if (!racing) return;
  if (after > 0 && !paused) { after -= dt; if (after <= 0) { document.exitPointerLock?.(); show('won'); } }
  if (!paused) {
    raceView.update(dt, now, race, camera.position); outfit.update(now, race.ouou.speed || 0, race.ouou.seat === 'car');
    const { me, them } = race, run = race.phase === 'drive' || race.phase === 'spin';
    if (race.phase === 'won' || race.phase === 'lost') { sound.engine('me', null); sound.engine('them', null); }
    else { sound.engine('them', them.v / 46, raceView.theirs.root.position, run ? 1 : 0.3); sound.engine('me', me.v / 48, raceView.mine.root.position, me.v > 4 ? 1 : 0.3); }
  } else for (const k of ['me', 'them']) sound.engine(k, null);
  const o = race.olivier;
  if (!raceView.film(dt, race, camera, baseFov)) aim(dt, now, o, (x, z) => raceView.level(x, z), race.phase === 'won');
  $('clock').textContent = mmss(Math.ceil(race.time)); $('clock').classList.toggle('low', race.phase === 'drive' && race.time < 30);
  $('catches').textContent = '●'.repeat(race.shoves) + '○'.repeat(Math.max(0, SHOVES - race.shoves)); $('pocket').textContent = race.phase === 'drive' ? `🥐 × ${race.snacks} · ${Math.round(race.me.v * 3.6)} km/h` : '';
  if (!paused) sayT -= dt; const talk = sayT > 0; // Stephane's words over his car
  if (talk) { const p = raceView.theirs.root.position; $('say').textContent = t().angry; mouth.set(p.x, p.y + 1.75, p.z).project(camera); if (mouth.z < 1) $('say').style.transform = `translate(-50%,-100%) translate(${Math.max(130, Math.min(innerWidth - 130, (mouth.x * 0.5 + 0.5) * innerWidth))}px,${Math.max(110, (0.5 - mouth.y * 0.5) * innerHeight)}px)`; }
  $('say').classList.toggle('on', talk && mouth.z < 1);
  $('breath').firstElementChild.style.transform = `scaleX(${race.me.turbo})`; $('breath').classList.toggle('winded', !!race.me.dry); $('breath').style.opacity = race.phase === 'drive' ? 1 : 0;
  if (performance.now() > toastEnd) $('toast').classList.remove('on');
}
function step(dt, now) {
  wind.value = now;
  if (strolling) return walkStep(dt, now);
  if (inMatch) return matchStep(dt, now);
  if (racing) { raceStep(dt, now); if (racing) return draw(dt, race.olivier.seat === 'car' ? raceView.mine.root.position : race.olivier); }
  if (game.phase === 'play' && !paused) {
    let mx = 0, mz = 0; for (const k of keys) if (MOVES[k]) { mx += MOVES[k][0]; mz += MOVES[k][1]; }
    const push = Math.hypot(stick.x, stick.y); if (push > 0.12) { mx = stick.x; mz = -stick.y; }
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), L = push > 0.12 ? push / Math.min(1, push * 1.25) : Math.hypot(mx, mz) || 1;
    const input = { x: (fx * mz - fz * mx) / L, z: (fz * mz + fx * mx) / L, sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || push > 0.93, sneak: keys.has('KeyC') || (push > 0.12 && push < 0.45), ...once };
    once.lunge = once.bait = once.seek = false;
    for (let left = dt; left > 1e-4; left -= 0.034) { game.update(Math.min(left, 0.034), input); input.lunge = input.bait = input.seek = false; }
  }
  for (const e of game.events.splice(0)) handle(e);
  if (after > 0) { after -= dt; if (after <= 0) { if (game.phase === 'won') { document.exitPointerLock?.(); show('park'); } else if (game.phase === 'caught') game.nextRound(); } }
  if (!paused) animate(dt, now);
  if (!paused) syncClothes(dt);
  outfit.update(now, game.ouou.speed || 0);
  aim(dt, now); hud(dt); syncPastry(now);
  world.update(camera.position, game.olivier, game.ouou);
  draw(dt, game.olivier);
}
/** Shadows, ears and picture, centred on o. */
function draw(dt, o) {
  const g = (R * 2) / sun.shadow.mapSize.x * 8;
  const cx = Math.round((o.x + (camera.position.x - o.x) * -1.5) / g) * g, cz = Math.round((o.z + (camera.position.z - o.z) * -1.5) / g) * g;
  sun.target.position.set(cx, 0, cz); sun.position.copy(sun.target.position).addScaledVector(sunDir, 80);
  camera.getWorldDirection(look); sound.listener(camera.position.x, camera.position.y, camera.position.z, look.x, look.z);
  if (composer) composer.render(dt); else renderer.render(scene, camera);
  // Lower the resolution on slower graphics cards
  slow += dt; if (++frames === 90) { stats.fps = 90 / slow; if (document.hasFocus() && live()) { if (stats.fps < 42 && scale > 0.65) { scale *= 0.85; resize(); } } frames = 0; slow = 0; }
}

paint(0);
loadAssets((p) => paint(p * 0.95), plain).then((a) => {
  assets = a; setSky(a.hdr);
  const layout = buildLayout(); game = new Game(layout); park = new THREE.Group(); scene.add(park); world = buildWorld(park, layout, a, quality);
  olivier = new Character(a.characters.olivier, { shirt: '#7fa6cf', legs: '#2c3648', girth: 0.2 });
  ouou = new Character(a.characters.ouou, { shirt: '#d9c7b8', legs: '#b09a68', girth: 0.32, arms: 0.14, height: 0.95 });
  pat = new Character(a.characters.pat, { shirt: '#6d6847', legs: '#2c3648', girth: 0.23 }); suzie = new Dog(a.characters.suzie, quality === 'phone');
  outfit = new Boxer(ouou.root, a.under); stink = new Stink(scene);
  scene.add(olivier.root, ouou.root, pat.root, suzie.root);
  raceView = new RaceView(scene, a, quality, { olivier, ouou, suzie }); race = new Race(raceView.track); a.renderer = renderer; pitchView = new PitchView(scene, a, quality, { olivier, ouou, suzie }); match = new Match(); walk = new Walk(pitchView.place.solid); strollView = new StrollView(pitchView, { olivier, ouou, suzie });
  if (import.meta.env.DEV) window.dodue = { walk, strollView, match, pitchView, race, raceView, game, camera, scene, renderer, olivier, ouou, pat, suzie, assets, step, stats, keys, stick, set view(v) { [yaw, pitch] = v; }, sun };
  ready = true; paint(); warmRace(); requestAnimationFrame((ms) => { last = ms; frame(ms); });
}).catch((e) => { console.error(e); $('go').textContent = 'Erreur : ' + e.message; });
