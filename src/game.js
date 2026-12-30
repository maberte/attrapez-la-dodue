// The rules of the game. No rendering here: main.js reads this state and draws it.
import { Nav, rng } from './layout.js';

export const ROUNDS = 3;
const TIME = 180;          // seconds for all three catches
const BONUS = 30;          // extra seconds after a catch
const GIFT = 10;           // extra seconds for catching Pat
const BREATH = 30;         // seconds Olivier can sprint before he has to rest
const LEAD = 3.6;          // how far ahead of Olivier Suzie leads when she searches; she never goes past LEASH
const LEASH = 5;
/** What OuOu throws at Olivier, in this order. After that he only has his T-shirt and boxer shorts left. */
export const CLOTHES = ['glove', 'glove', 'robe', 'boot', 'boot', 'shorts'];
const STINK = 2.2;         // seconds a hit slows Olivier down
const SPEED = { sneak: 1.5, jog: 3.6, sprint: 6.1 };
const turn = (a, b, k) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; };

export class Game {
  constructor(layout, seed = Date.now()) {
    this.layout = layout;
    this.nav = new Nav(layout);
    this.spots = layout.hideSpots.filter((s) => this.nav.path(layout.start.x, layout.start.z, s.x, s.z));
    this.R = rng(seed);
    this.events = [];
    this.reset();
  }
  emit(type, data = {}) { this.events.push({ type, ...data }); }

  reset() {
    const s = this.layout.start;
    this.olivier = { x: s.x, z: s.z, rot: Math.PI, speed: 0, stamina: 1, winded: false, state: 'move', t: 0, lungeCd: 0, stink: 0 };
    this.ouou = { x: 0, z: 0, rot: 0, speed: 0, stamina: 1, state: 'hidden', t: 0, spot: null, path: null, pi: 0, seen: false };
    this.flung = [];       // clothes in the air ('air'), on Olivier ('on') or on the ground ('down')
    this.thrown = 0; this.tossIn = 0.3;
    this.croissants = [];
    this.baits = [];
    this.pocket = 1;
    this.eaten = 0;
    this.round = 0;
    this.time = TIME;
    this.elapsed = 0;
    this.phase = 'ready';
    this.callIn = 6;
    this.hide(true);
    this.placePat();
    this.suzie = { x: s.x - 1.1, z: s.z + 0.6, rot: Math.PI, speed: 0, sit: false, idle: 0, path: null, pi: 0, repath: 0, search: false, guide: null, track: 0, wait: 0 };
  }
  start() { this.phase = 'play'; this.emit('start'); }

  get distance() { return Math.hypot(this.olivier.x - this.ouou.x, this.olivier.z - this.ouou.z); }
  get spotted() { return this.phase === 'play' && this.ouou.seen; }

  /** Puts OuOu in a hiding place away from Olivier, with a trail of croissants towards it. */
  hide(first) {
    const o = this.olivier, u = this.ouou;
    const min = first ? 32 : 28, max = first ? 62 : 80;
    const options = this.spots
      .filter((s) => s !== u.spot)
      .map((s) => ({ s, p: this.nav.path(o.x, o.z, s.x, s.z) }))
      .filter((c) => c.p && c.p.length > min);
    const near = options.filter((c) => c.p.length < max);
    const pool = near.length ? near : options;
    const { s, p } = pool[Math.floor(this.R() * pool.length)];
    Object.assign(u, { x: s.x, z: s.z, spot: s, state: 'hidden', speed: 0, stamina: 1, path: null, t: 0, seen: false });
    this.croissants = [];
    // The trail starts near Olivier and stops short of the hiding place
    const step = 6 + this.round;
    let acc = step - 5;
    for (let i = 1; i < p.pts.length; i++) {
      acc += Math.hypot(p.pts[i].x - p.pts[i - 1].x, p.pts[i].z - p.pts[i - 1].z);
      const left = Math.hypot(p.pts[i].x - s.x, p.pts[i].z - s.z);
      if (acc >= step && left > 5) { acc = 0; this.drop(p.pts[i].x + (this.R() - 0.5) * 0.8, p.pts[i].z + (this.R() - 0.5) * 0.8); }
    }
  }
  /** Pat hides close to the first croissant trail, away from OuOu, so most players come across him. */
  placePat() {
    const o = this.olivier, u = this.ouou;
    const far = (s, q) => Math.hypot(s.x - q.x, s.z - q.z);
    const pool = this.spots.filter((s) => s !== u.spot && far(s, o) > 16 && far(s, u) > 12);
    const trail = (s) => Math.min(...this.croissants.map((c) => far(s, c)));
    const from = pool.map((s) => [trail(s), s]).sort((a, b) => a[0] - b[0]).slice(0, 3).map((c) => c[1]);
    const s = from[Math.floor(this.R() * from.length)];
    this.pat = { x: s.x, z: s.z, rot: 0, speed: 0, stamina: 1, state: 'hidden', t: 0, spot: s, path: null, pi: 0, seen: false };
  }
  drop(x, z) { this.croissants.push({ id: this.nextId = (this.nextId || 0) + 1, x, z, rot: this.R() * 6.28 }); }

  /** input: {x, z} world direction wanted (length 0..1), sprint, sneak, lunge, bait, seek (the last three once per press) */
  update(dt, input) {
    if (this.phase !== 'play') return;
    dt = Math.min(dt, 0.05);
    this.elapsed += dt;
    this.time -= dt;
    this.moveOlivier(dt, input);
    this.moveOuou(dt);
    this.moveClothes(dt);
    this.movePat(dt);
    if (input.seek) this.askSuzie();
    this.moveSuzie(dt);
    if (this.phase !== 'play') return;
    if (this.time <= 0) { this.time = 0; this.phase = 'lost'; this.emit('lost'); }
  }

  moveOlivier(dt, input) {
    const o = this.olivier;
    o.lungeCd -= dt;
    o.t += dt;
    let mag = Math.min(1, Math.hypot(input.x, input.z)), want = 0;
    const sprinting = input.sprint && mag > 0.1 && !o.winded && o.state === 'move';
    if (sprinting) { o.stamina -= dt / BREATH; if (o.stamina <= 0) { o.stamina = 0; o.winded = true; this.emit('winded'); } }
    else { o.stamina = Math.min(1, o.stamina + dt / (mag > 0.1 ? 9 : 5)); if (o.stamina > 0.35) o.winded = false; }

    if (o.state === 'move') {
      want = mag * (input.sneak ? SPEED.sneak : sprinting ? SPEED.sprint : SPEED.jog) * (o.winded ? 0.8 : 1) * (o.stink > 0 ? 0.5 : 1);
      if (mag > 0.05) o.rot = turn(o.rot, Math.atan2(input.x, input.z), 1 - Math.exp(-12 * dt));
      if (input.lunge && o.lungeCd <= 0) {
        o.state = 'lunge'; o.t = 0; this.emit('lunge');
        // A little aim help when OuOu is roughly in front
        for (const u of [this.pat, this.ouou]) {
          if (u === this.pat && !this.patFree) continue;
          const a = Math.atan2(u.x - o.x, u.z - o.z);
          if (Math.hypot(u.x - o.x, u.z - o.z) < 4 && Math.cos(a - o.rot) > 0.6) o.rot = a;
        }
      }
    }
    if (o.state === 'lunge') {
      want = 8.2;
      if (this.distance < 1.25) return this.caught();
      if (this.patFree && this.patDistance < 1.25) return this.caughtPat();
      if (o.t > 0.38) { o.state = 'recover'; o.t = 0; this.emit('miss'); }
    } else if (o.state === 'recover') {
      want = 0.6;
      if (o.t > 0.75) { o.state = 'move'; o.lungeCd = 0.35; }
    }
    o.speed += (want - o.speed) * (1 - Math.exp(-(o.state === 'lunge' ? 30 : 9) * dt));
    o.sneak = !!input.sneak;
    const bx = o.x, bz = o.z;
    const q = this.nav.resolve(o.x + Math.sin(o.rot) * o.speed * dt, o.z + Math.cos(o.rot) * o.speed * dt, 0.35);
    o.x = q.x; o.z = q.z;
    o.real = Math.hypot(o.x - bx, o.z - bz) / dt;
    if (this.distance < 0.85) return this.caught();
    if (this.patFree && this.patDistance < 0.85) return this.caughtPat();

    for (const c of [...this.croissants])
      if (Math.hypot(c.x - o.x, c.z - o.z) < 1) {
        this.croissants.splice(this.croissants.indexOf(c), 1);
        this.pocket++; this.eaten++;
        o.stamina = Math.min(1, o.stamina + 0.15);
        this.emit('pickup', { x: c.x, z: c.z });
      }
    if (input.bait && this.pocket > 0) {
      this.pocket--;
      const q2 = this.nav.resolve(o.x + Math.sin(o.rot) * 6, o.z + Math.cos(o.rot) * 6, 0.3);
      this.baits.push({ id: this.nextId = (this.nextId || 0) + 1, x: q2.x, z: q2.z, fx: o.x, fz: o.z, age: 0 });
      this.emit('throw');
    }
  }

  moveOuou(dt) {
    const u = this.ouou, o = this.olivier, d = this.distance;
    u.t += dt;
    const los = this.nav.sees(o.x, o.z, u.x, u.z, 1.0);
    u.seen = los && d < 26 && u.state !== 'hidden' || (los && d < 9);
    for (const b of this.baits) b.age += dt;
    this.baits = this.baits.filter((b) => b.age < 14);

    if (u.state === 'hidden') {
      u.speed = 0;
      this.callIn -= dt;
      if (this.callIn <= 0) { this.callIn = 8 + this.R() * 5; this.emit('call'); }
      const notice = o.sneak ? 2.6 : o.speed > 4.5 ? 8.5 : 6.5;
      if ((los && d < notice) || d < notice * 0.45) this.flee('startled');
      return;
    }
    if (u.state === 'startled') {
      u.speed = 0;
      u.rot = turn(u.rot, Math.atan2(o.x - u.x, o.z - u.z), 1 - Math.exp(-14 * dt));
      if (u.t > 0.55) { u.state = 'run'; u.t = 0; }
      return;
    }
    if (u.state === 'eat') {
      u.speed += (0 - u.speed) * (1 - Math.exp(-10 * dt));
      u.stamina = Math.min(1, u.stamina + dt * 0.05);
      if (u.t > 3) { this.baits = this.baits.filter((b) => b !== u.bait); u.bait = null; this.flee('run'); }
      return;
    }
    if (u.state === 'puff') {
      u.speed += (0 - u.speed) * (1 - Math.exp(-6 * dt));
      u.stamina = Math.min(1, u.stamina + dt * 0.3);
      if ((d < 5 && u.stamina > 0.15) || u.stamina > 0.75) this.flee('run');
      return;
    }

    // Running. He cannot resist a croissant thrown near him.
    if (!u.bait) {
      const b = this.baits.find((q) => q.age > 0.7 && !q.used && Math.hypot(q.x - u.x, q.z - u.z) < 9);
      if (b) { b.used = true; u.bait = b; const p = this.nav.path(u.x, u.z, b.x, b.z); u.path = p && p.pts; u.pi = 0; this.emit('lured'); }
    }
    const hard = this.round;
    const top = (4.9 + hard * 0.3), low = 2.9 + hard * 0.2;
    u.stamina = Math.max(0, u.stamina - dt / (6.5 + hard * 1.5));
    const v = low + (top - low) * Math.min(1, u.stamina * 2.5);
    if (u.stamina <= 0 && d > 9 && !u.bait) { u.state = 'puff'; u.t = 0; this.emit('puff'); return; }

    u.repath = (u.repath || 0) - dt;
    if (!u.bait && u.repath <= 0 && d < 7) { this.pickEscape(); u.repath = 1.1; }

    const tgt = u.path && u.path[u.pi];
    if (!tgt) {
      if (u.bait) { u.state = 'eat'; u.t = 0; this.emit('eat'); return; }
      const s = u.spot;
      if (s && Math.hypot(s.x - u.x, s.z - u.z) < 1.6 && (d > 12 || !los)) {
        const q = this.nav.resolve(s.x, s.z, 0.4);
        Object.assign(u, { x: q.x, z: q.z, state: 'hidden', t: 0, speed: 0 });
        this.callIn = 4; this.emit('hid');
      } else this.pickEscape();
      return;
    }
    const a = Math.atan2(tgt.x - u.x, tgt.z - u.z);
    u.rot = turn(u.rot, a, 1 - Math.exp(-9 * dt));
    u.speed += (v - u.speed) * (1 - Math.exp(-5 * dt));
    const bx = u.x, bz = u.z;
    const q = this.nav.resolve(u.x + Math.sin(a) * u.speed * dt, u.z + Math.cos(a) * u.speed * dt, 0.4);
    u.x = q.x; u.z = q.z;
    const moved = Math.hypot(u.x - bx, u.z - bz);
    u.stuck = moved < u.speed * dt * 0.25 ? (u.stuck || 0) + dt : 0;
    if (Math.hypot(tgt.x - u.x, tgt.z - u.z) < 0.7 || u.stuck > 0.4) { u.pi++; u.stuck = 0; }
    u.crumb = (u.crumb || 0) + moved;
    if (u.crumb > 9) { u.crumb = 0; if (!u.bait) this.drop(u.x, u.z); }
  }

  /** On the run, OuOu throws his clothes at Olivier one by one. A piece lands where Olivier is heading, so a swerve dodges it. */
  moveClothes(dt) {
    const o = this.olivier, u = this.ouou, d = this.distance;
    o.stink = Math.max(0, o.stink - dt);
    let air = false;
    for (const f of this.flung) {
      if (f.state === 'air') {
        f.t += dt; air = true;
        if (f.t >= f.T) {
          if (Math.hypot(o.x - f.x, o.z - f.z) < 0.95) { f.state = 'on'; o.stink = STINK; this.emit('stink', { item: f.item }); }
          else { f.state = 'down'; this.emit('dodge'); }
        }
      } else if (f.state === 'on' && o.stink <= 0) Object.assign(f, { state: 'down', x: o.x, z: o.z });
    }
    if (u.state !== 'run' || u.bait) return;
    this.tossIn -= dt;
    if (this.tossIn > 0 || air || o.stink > 0 || !u.seen || d < 2.5 || d > 12 || this.thrown >= CLOTHES.length) return;
    const T = 0.35 + d / 14, v = (o.real || 0) * 0.85 * T;
    const q = this.nav.resolve(o.x + Math.sin(o.rot) * v, o.z + Math.cos(o.rot) * v, 0.2);
    this.flung.push({ id: this.thrown, item: CLOTHES[this.thrown], fx: u.x, fz: u.z, x: q.x, z: q.z, t: 0, T, state: 'air' });
    this.thrown++; this.tossIn = 1.2 + this.R() * 1.3;
    this.emit('toss', { last: this.thrown === CLOTHES.length });
  }

  flee(state) {
    const u = this.ouou;
    if (state === 'startled') this.emit('found');
    u.state = state; u.t = 0;
    this.pickEscape();
  }
  pickEscape(u = this.ouou) {
    const o = this.olivier, away0 = Math.hypot(u.x - o.x, u.z - o.z) || 1;
    let best = null, bs = -1e9;
    for (const s of this.spots) {
      const dU = Math.hypot(s.x - u.x, s.z - u.z), dO = Math.hypot(s.x - o.x, s.z - o.z);
      if (dU < 12) continue;
      const toS = [(s.x - u.x) / dU, (s.z - u.z) / dU], L = away0;
      const away = toS[0] * (u.x - o.x) / L + toS[1] * (u.z - o.z) / L;
      const score = away * 16 + Math.min(dO, 40) * 0.35 - Math.abs(dU - 26) * 0.25 + (s === u.spot ? 5 : 0) + this.R() * 2;
      if (score > bs) { bs = score; best = s; }
    }
    if (!best) return;
    const p = this.nav.path(u.x, u.z, best.x, best.z, o);
    u.spot = best; u.path = p && p.pts; u.pi = p && p.pts.length > 1 ? 1 : 0;
  }

  get patDistance() { return Math.hypot(this.olivier.x - this.pat.x, this.olivier.z - this.pat.z); }
  /** Still in the game, so Olivier can catch him. */
  get patFree() { return ['hidden', 'startled', 'run'].includes(this.pat.state); }

  /** Pat hides and runs like OuOu, a little slower. Once caught he says he is injured, limps to the gate and is out. */
  movePat(dt) {
    const p = this.pat, o = this.olivier;
    if (p.state === 'gone') return;
    p.t += dt;
    const d = this.patDistance, los = this.nav.sees(o.x, o.z, p.x, p.z, 1.0);
    p.seen = los && d < (p.state === 'hidden' ? 9 : 26);
    if (p.state === 'hidden') { p.speed = 0; if ((los && d < (o.sneak ? 2.4 : 6)) || d < 2) { p.state = 'startled'; p.t = 0; this.pickEscape(p); this.emit('patFound'); } return; }
    if (p.state === 'startled') { p.rot = turn(p.rot, Math.atan2(o.x - p.x, o.z - p.z), 1 - Math.exp(-14 * dt)); if (p.t > 0.6) { p.state = 'run'; p.t = 0; } return; }
    if (p.state === 'hurt') {
      // Staggers aside, so he is not hidden behind Olivier
      const k = 1 - Math.exp(-7 * dt), q = this.nav.resolve(p.x + (p.tx - p.x) * k, p.z + (p.tz - p.z) * k, 0.4); if (p.t < 0.8) { p.x = q.x; p.z = q.z; }
      p.speed = 0; p.rot = turn(p.rot, Math.atan2(o.x - p.x, o.z - p.z), 1 - Math.exp(-8 * dt));
      if (p.t > 4.2) { const g = this.layout.start, w = this.nav.path(p.x, p.z, g.x, g.z); p.path = w && w.pts; p.pi = 0; p.state = 'leave'; p.t = 0; }
      return;
    }
    const leaving = p.state === 'leave';
    if (!leaving) {
      p.stamina = Math.max(0, p.stamina - dt / 8);
      p.repath = (p.repath || 0) - dt; if (p.repath <= 0 && d < 7) { this.pickEscape(p); p.repath = 1.2; }
    }
    const tgt = p.path && p.path[p.pi];
    if (!tgt || (leaving && ((p.t > 12 && !los) || p.t > 45))) {
      if (leaving) { p.state = 'gone'; p.speed = 0; this.emit('patGone'); }
      else if (d > 12 || !los) { const q = this.nav.resolve(p.spot.x, p.spot.z, 0.4); if (Math.hypot(q.x - p.x, q.z - p.z) < 2) Object.assign(p, { x: q.x, z: q.z, state: 'hidden', t: 0, speed: 0, stamina: 1 }); else this.pickEscape(p); }
      else this.pickEscape(p);
      return;
    }
    this.walk(p, tgt, leaving ? 1.7 : 2.7 + 1.9 * Math.min(1, p.stamina * 2.5), dt);
  }
  /** One step towards a point; moves on along the path when it is reached or something is in the way. */
  walk(p, tgt, v, dt, r = 0.4) {
    const a = Math.atan2(tgt.x - p.x, tgt.z - p.z); p.rot = turn(p.rot, a, 1 - Math.exp(-9 * dt)); p.speed += (v - p.speed) * (1 - Math.exp(-6 * dt));
    const bx = p.x, bz = p.z, q = this.nav.resolve(p.x + Math.sin(a) * p.speed * dt, p.z + Math.cos(a) * p.speed * dt, r); p.x = q.x; p.z = q.z;
    p.real = Math.hypot(p.x - bx, p.z - bz) / dt; p.stuck = p.real < p.speed * 0.25 ? (p.stuck || 0) + dt : 0;
    if (Math.hypot(tgt.x - p.x, tgt.z - p.z) < 0.6 || p.stuck > 0.4) { p.pi++; p.stuck = 0; }
  }
  caughtPat() {
    const p = this.pat, o = this.olivier;
    o.state = 'move'; o.speed = 0; o.lungeCd = 0.6; p.state = 'hurt'; p.t = 0; p.speed = 0; this.time += GIFT;
    const fx = Math.sin(o.rot), fz = Math.cos(o.rot); p.tx = o.x + fx * 0.9 - fz * 1.15; p.tz = o.z + fz * 0.9 + fx * 1.15;
    this.emit('patCaught', { gift: GIFT });
  }

  /** Olivier asks Suzie to look for OuOu, or calls her back. */
  askSuzie() {
    const s = this.suzie, u = this.ouou;
    if (!s.search && u.seen && u.state !== 'hidden') return this.emit('point'); // already in plain sight
    s.search = !s.search; s.sit = false; s.guide = null; s.track = 0; s.wait = 0;
    this.emit(s.search ? 'seek' : 'heel');
  }
  /** The place where Suzie should be to show the way: a few steps ahead of Olivier on the path to OuOu. */
  guide(dt) {
    const s = this.suzie, o = this.olivier, u = this.ouou;
    if ((s.track -= dt) <= 0) {
      s.track = 0.35; s.guide = null;
      const p = this.nav.path(o.x, o.z, u.x, u.z);
      const a0 = p && p.pts[0], b0 = p && p.pts[1];
      // Stays close when Olivier runs the other way, so no wall gets between them
      const away = b0 && (o.real || 0) > 1 && Math.sin(o.rot) * (b0.x - a0.x) + Math.cos(o.rot) * (b0.z - a0.z) < 0;
      let left = p ? Math.min(away ? 1.6 : LEAD, p.length - 1.6) : 0;
      for (let i = 1; left > 0 && i < p.pts.length; i++) {
        const a = p.pts[i - 1], b = p.pts[i], L = Math.hypot(b.x - a.x, b.z - a.z) || 1e-6, k = Math.min(1, left / L);
        s.guide = { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, rot: Math.atan2(b.x - a.x, b.z - a.z) };
        left -= L;
      }
    }
    if ((s.wait += dt) > 4.5) { s.wait = 0; this.emit('here'); }
    return s.guide;
  }

  /** Suzie trots at Olivier's left side and sits when he stands still. She never gets in anyone's way. */
  moveSuzie(dt) {
    const s = this.suzie, o = this.olivier, fx = Math.sin(o.rot), fz = Math.cos(o.rot), real = o.real || 0;
    s.idle = real > 0.3 ? 0 : s.idle + dt;
    if (s.search && this.ouou.seen && this.ouou.state !== 'hidden') s.search = false; // found: OuOu is on the run
    const back = s.search && Math.hypot(o.x - s.x, o.z - s.z) > LEASH - 0.4; // too far: comes back to him first
    const lead = s.search && !back ? this.guide(dt) : null;
    const still = !lead && s.idle > 0.4, h = lead ? this.nav.resolve(lead.x, lead.z, 0.3) : this.nav.resolve(o.x + fz * 1.05 - fx * (still ? -0.15 : 0.35), o.z - fx * 1.05 - fz * (still ? -0.15 : 0.35), 0.3);
    const d = Math.hypot(h.x - s.x, h.z - s.z), dO = Math.hypot(o.x - s.x, o.z - s.z);
    if (s.sit) { if (dO < 2.3 && real < 0.3) { s.speed = 0; return; } s.sit = false; }
    if (still && (d < 0.35 || (dO < 1.7 && s.idle > 2.5))) { s.speed *= Math.exp(-10 * dt); s.rot = turn(s.rot, o.rot, 1 - Math.exp(-4 * dt)); if (s.idle > 1.6) s.sit = true; return; }
    let tgt = h; s.repath -= dt;
    if (!this.nav.sees(s.x, s.z, h.x, h.z, 0)) {
      if (s.repath <= 0) { const w = this.nav.path(s.x, s.z, h.x, h.z); s.path = w && w.pts; s.pi = 1; s.repath = 0.6; }
      if (s.path && s.path[s.pi]) tgt = s.path[s.pi];
    } else s.path = null;
    const v = Math.min(back ? 12 : 7.4, (back ? 3 : 0) + (tgt === h ? real + (d - 0.15) * 2.4 : 3 + dO)), a = Math.atan2(tgt.x - s.x, tgt.z - s.z), was = s.rot;
    if (lead && d < 0.25) s.rot = turn(s.rot, lead.rot, 1 - Math.exp(-6 * dt)); // looks the way to go
    else if (d < 0.25 && real > 0.3) { s.rot = turn(s.rot, o.rot, 1 - Math.exp(-6 * dt)); }
    s.speed += (Math.max(0, v) - s.speed) * (1 - Math.exp(-8 * dt));
    const bx = s.x, bz = s.z, step = Math.min(s.speed * dt, d), q = this.nav.resolve(s.x + Math.sin(a) * step, s.z + Math.cos(a) * step, 0.25);
    s.x = q.x; s.z = q.z;
    // The limit holds even when Olivier turns and sprints away from her
    const far = Math.hypot(s.x - o.x, s.z - o.z);
    if (s.search && far > LEASH && this.nav.sees(o.x, o.z, s.x, s.z, 0)) { const to = Math.max(LEASH - 0.05, far - 9 * dt) / far, e = this.nav.resolve(o.x + (s.x - o.x) * to, o.z + (s.z - o.z) * to, 0.25); s.x = e.x; s.z = e.z; }
    s.real = Math.hypot(s.x - bx, s.z - bz) / dt;
    if (d >= 0.25) s.rot = turn(was, a, 1 - Math.exp(-9 * dt));
    if (tgt !== h && Math.hypot(tgt.x - s.x, tgt.z - s.z) < 0.6) s.pi++;
    s.lost = s.real < 0.3 && dO > 3 && d > 1 ? (s.lost || 0) + dt : 0;
    if (dO > 24 || s.lost > 2) { const b = this.nav.resolve(o.x - fx * 5, o.z - fz * 5, 0.3); if (this.nav.sees(o.x, o.z, b.x, b.z, 0)) { s.x = b.x; s.z = b.z; } s.lost = 0; }
  }

  caught() {
    const u = this.ouou, o = this.olivier;
    this.round++;
    o.state = 'move'; o.speed = 0; o.lungeCd = 1;
    u.speed = 0; u.state = 'caught'; u.bait = null;
    u.rot = Math.atan2(o.x - u.x, o.z - u.z); o.rot = u.rot + Math.PI;
    this.baits = []; this.suzie.search = false;
    if (this.round >= ROUNDS) { this.phase = 'won'; this.emit('won', { time: this.elapsed }); }
    else { this.phase = 'caught'; this.time += BONUS; this.emit('caught', { round: this.round }); }
  }
  nextRound() { this.hide(false); this.callIn = 5; this.phase = 'play'; this.emit('round', { round: this.round }); }
}
