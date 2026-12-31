// The car chase after the park: Stephane drives OuOu away, Olivier follows and pushes their car off the road.
// Then OuOu gets out, and Olivier catches him on foot. Rules only: racing.js draws it.
import { rng } from './layout.js';
import { ROAD } from './track.js';
import { RAMPS, STACKS, SNACKS, along, lift, airLeft } from './fun.js';

export const RACE_TIME = 180;
export const SHOVES = 5;         // times their car has to be pushed onto the verge; Stephane saves it every time but the last
const LONG = 4.3, WIDE = 1.85;   // room a car takes
const TOP = 39, TURBO = 48, THEIRS = 33;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sign = (v) => (v < 0 ? -1 : 1);
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export class Race {
  constructor(track, seed = Date.now()) { this.track = track; this.seed = seed; this.events = []; this.reset(); }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  reset() {
    this.R = rng(this.seed++); this.phase = 'ready'; this.t = 0; this.time = RACE_TIME; this.elapsed = 0;
    this.them = { s: 34, d: 2.4, psi: 0, v: 0, push: 0, dv: 0, loose: 0, off: 0, aim: 0, wander: 0, swerve: 0, next: 5, flee: 0, blind: 0, h: 0, vz: 0, tilt: 0, roll: 0 };
    this.me = { s: 14, d: -1.6, psi: 0, v: 0, push: 0, dv: 0, steer: 0, turbo: 1, boost: false, off: false, h: 0, vz: 0, tilt: 0, roll: 0 };
    this.shoves = 0; this.hits = 0; this.hitCd = 0;
    this.snacks = 2; this.flight = null; this.throwCd = 0; this.hornCd = 0; this.rage = 0; this.rageCd = 0; // rage: seconds until Stephane shouts, 0 when calm
    this.stacks = STACKS.map(() => 0); this.eaten = SNACKS.map(() => 0); // seconds until each one is back
    // On foot. seat: 'run' to the car, 'car', then 'out'
    const c = this.track.at(this.them.s - 9, 3.6);
    this.ouou = { x: c.x, z: c.z, rot: c.rot, speed: 0, seat: 'run', t: 0 };
    this.olivier = { x: 0, z: 0, rot: 0, speed: 0, real: 0, state: 'move', t: 0, lungeCd: 0, stamina: 1, winded: false, seat: 'car' };
  }
  start() { this.phase = 'board'; this.t = 0; this.emit('board'); }
  get active() { return !['ready', 'won', 'lost'].includes(this.phase); }
  get gap() { return this.them.s - this.me.s; }
  get distance() { return Math.hypot(this.olivier.x - this.ouou.x, this.olivier.z - this.ouou.z); }

  /** input: {steer, gas, brake, turbo} in the car; {x, z, sprint, lunge} on foot; skip ends the opening */
  update(dt, input) {
    if (!this.active) return;
    dt = Math.min(dt, 0.05); this.t += dt; this.elapsed += dt;
    this[this.phase](dt, input);
    this.rageCd -= dt; if (this.rage > 0 && (this.rage -= dt) <= 0 && ['drive', 'spin', 'out'].includes(this.phase)) { this.rage = 0; this.rageCd = 2; this.emit('angry'); }
  }
  board(dt, input) {
    const u = this.ouou, h = this.them, door = this.track.at(h.s - 0.4, h.d + 1.15);
    if (u.seat === 'run') {
      const a = Math.atan2(door.x - u.x, door.z - u.z), left = Math.hypot(door.x - u.x, door.z - u.z);
      u.rot = a; u.speed += (3.6 - u.speed) * (1 - Math.exp(-5 * dt)); u.x += Math.sin(a) * Math.min(left, u.speed * dt); u.z += Math.cos(a) * Math.min(left, u.speed * dt);
      if (left < 0.15 || input.skip) { u.seat = 'car'; u.speed = 0; u.t = 0; this.emit('in'); }
    } else {
      u.t += dt;
      if (u.t > 0.7) { h.v += 9 * dt; h.s += h.v * dt; }
      if (u.t > 2 || (input.skip && u.t > 0.1)) { this.phase = 'drive'; this.t = 0; this.emit('go'); }
    }
  }

  /** Stephane shouts only when he is pushed onto the side of the road. */
  anger(wait = 0.25) { if (this.rageCd <= 0 && !this.rage) this.rage = wait; }
  /** Croissants, horn, box pyramids and tricks. */
  fool(dt, input) {
    const a = this.me, b = this.them, L = this.track.length; this.throwCd -= dt; this.hornCd -= dt;
    if (input.horn && this.hornCd <= 0) { this.hornCd = 1.4; this.emit('horn'); }
    if (input.throw && this.throwCd <= 0) {
      if (!this.snacks) { this.throwCd = 0.5; this.emit('empty'); }
      else { this.snacks--; this.throwCd = 0.9; const hit = this.gap > -3 && this.gap < 28; this.flight = { t: 0, T: 0.35 + clamp(Math.abs(this.gap), 0, 28) * 0.02, hit }; this.emit('throw'); }
    }
    if (this.flight && (this.flight.t += dt) >= this.flight.T) { const { hit } = this.flight; this.flight = null; if (hit) { b.blind = 2.4; this.emit('splat'); } else this.emit('short'); }
    if (input.tap && a.fly && !a.spin) { const left = airLeft(a); if (left > 0.5) { a.spin = { t: 0, T: Math.min(0.8, left * 0.94), way: input.steer < -0.2 ? -1 : 1 }; a.turbo = 1; a.dry = false; this.emit('roll'); } }
    for (const [c, mine] of [[a, true], [b, false]]) STACKS.forEach((q, i) => { if (!this.stacks[i] && c.h < 1.3 && Math.abs(along(c.s, q.s, L)) < 2.4 && Math.abs(c.d - q.d) < 2.1) { this.stacks[i] = 15; c.v *= 0.93; this.emit('boxes', { i, mine, v: c.v, side: (q.d - c.d) || 0.1 }); } });
    SNACKS.forEach((q, i) => { if (!this.eaten[i] && Math.abs(along(a.s, q.s, L)) < 2.3 && Math.abs(a.d - q.d) < 1.6 && Math.abs(a.h + 0.75 - q.h) < 1.3) { this.eaten[i] = 15; this.snacks = Math.min(5, this.snacks + 1); a.turbo = Math.min(1, a.turbo + 0.12); this.emit('snack'); } });
    for (const l of [this.stacks, this.eaten]) for (let i = 0; i < l.length; i++) l[i] = Math.max(0, l[i] - dt);
  }
  drive(dt, input) {
    this.time -= dt;
    if (this.time <= 0) { this.time = 0; this.phase = 'lost'; return this.emit('lost'); }
    this.hitCd -= dt;
    this.driveMe(dt, input); this.driveThem(dt);
    for (const [c, mine] of [[this.me, true], [this.them, false]]) { const e = lift(c, dt, this.track.length); if (e === 'side') { if (mine) this.bump(1.5); } else if (e) this.emit(e, { mine, fall: c.fall || 0 }); }
    this.collide(input); this.fool(dt, input);
    const h = this.them, over = Math.abs(h.d) - ROAD;
    if (over < -0.35 || h.flee > 0 || h.fly || h.ramp) return;
    // On the verge: Stephane gets back on the road and speeds away, except the last time
    h.side = sign(h.d);
    if (++this.shoves >= SHOVES) { this.phase = 'spin'; this.t = 0; this.emit('forced', { hits: this.hits }); this.rageCd = 0; this.anger(1.2); }
    else { h.flee = 2.6; h.push = -h.side * 3.4; h.loose = 0; h.swerve = 0; this.me.v *= 0.86; this.emit('verge', { left: SHOVES - this.shoves }); this.anger(0.5); }
  }
  driveMe(dt, input) {
    const c = this.me, b = this.track.at(c.s).bend, was = c.d;
    c.steer += (clamp(input.steer, -1, 1) - c.steer) * (1 - Math.exp(-9 * dt));
    c.boost = !!input.turbo && c.turbo > 0 && !c.dry; c.turbo = clamp(c.turbo + (c.boost ? -dt / 3 : dt / 9), 0, 1); if (c.turbo <= 0) c.dry = true; else if (c.turbo > 0.25) c.dry = false;
    c.off = Math.abs(c.d) > ROAD - 0.3 && !c.fly; const grip = c.fly ? 0.3 : 1;
    let top = (c.boost ? TURBO : TOP) * (c.off ? 0.55 : 1);
    // Side by side, his foot matches their speed, so the player only has to steer
    if (input.gas && !c.boost && Math.abs(this.gap) < 5.5) top = Math.min(top, Math.max(12, this.them.v - clamp(-this.gap, -4, 4) * 1.2 + 0.6));
    const want = input.brake ? 0 : input.gas ? top : c.v * 0.4;
    c.v += clamp(want - c.v, -(input.brake ? 22 : c.off ? 16 : 9) * dt, (c.boost ? 17 : 11) * dt);
    c.psi += (c.steer * 1.25 * grip * Math.min(1, c.v / 8) - b * c.v * 0.32) * dt; c.psi *= Math.exp(-(Math.abs(c.steer) < 0.15 ? 3 : 1.1) * dt); c.psi = clamp(c.psi, -0.42, 0.42);
    c.push *= Math.exp(-3 * dt);
    c.s += (c.v * Math.cos(c.psi) * dt) / (1 - b * c.d); c.d += (c.v * Math.sin(c.psi) + c.push) * dt;
    if (Math.abs(c.d) > ROAD + 2) { c.d = sign(c.d) * (ROAD + 2); c.psi *= -0.2; c.v *= Math.exp(-1.5 * dt); }
    c.dv = (c.d - was) / dt;
  }
  driveThem(dt) {
    const h = this.them, me = this.me, g = this.gap, was = h.d, beside = Math.abs(g) < 7;
    h.loose -= dt; h.next -= dt; h.swerve -= dt; h.flee -= dt; h.blind -= dt; h.wander += dt;
    // Stephane weaves, blocks the way, and now and then swerves at Olivier
    if (h.next <= 0) { h.next = 3 + this.R() * 3; if (beside) { h.swerve = 0.7; this.emit('swerve'); } }
    h.aim = h.swerve > 0 ? me.d : beside ? h.d * 0.5 : g > 0 && g < 16 && this.R() < 0.9 ? clamp(me.d, -2.4, 2.4) * 0.7 : Math.sin(h.wander * 0.6) * 1.7;
    // He likes the ramps too; with jam on the window he zigzags
    if (!beside) for (const r of RAMPS) { const ds = along(r.s, h.s, this.track.length); if (ds > 0 && ds < 45) h.aim = r.d; }
    const seeing = h.blind <= 0; if (!seeing) { h.aim = Math.sin(h.wander * 4.2) * 3.4; h.loose = Math.max(h.loose, 0.05); }
    const grip = h.fly ? 0.15 : !seeing ? 1 : h.loose > 0 ? 0.35 : 1, off = Math.abs(h.d) > ROAD - 0.5, most = seeing ? 2.6 : 4.5;
    h.d += clamp((h.aim - h.d) * (seeing ? 1.4 : 2.2), -most, most) * grip * dt + h.push * dt; h.push *= Math.exp(-1.9 * dt);
    // He eases off when Olivier is far behind, so nobody loses sight of the race
    const want = h.flee > 0 ? 45 : (g > 70 ? 25 : g > 30 ? 29 : THEIRS) * (g < -4 ? 1.42 : 1) * (off ? 0.72 : 1) * (seeing ? 1 : 0.88) * (1 - Math.min(0.2, Math.abs(this.track.at(h.s + 12).bend) * 7));
    h.v += clamp(want - h.v, -9 * dt, (h.flee > 0 ? 16 : 10) * dt); h.s += (h.v * dt) / (1 - this.track.at(h.s).bend * h.d);
    h.dv = (h.d - was) / dt; h.psi += (clamp(Math.atan2(h.dv, Math.max(8, h.v)), -0.3, 0.3) - h.psi) * (1 - Math.exp(-8 * dt));
  }
  collide(input) {
    const a = this.me, b = this.them, ds = b.s - a.s, dd = b.d - a.d, q = LONG - Math.abs(ds), p = WIDE - Math.abs(dd);
    if (q <= 0 || p <= 0) return;
    const to = sign(dd), dh = a.h - b.h;
    if (a.fly && a.vz < 0 && dh > 0.5 && dh < 1.35) { a.vz = 4.2; b.push = to * 5; b.loose = 0.9; this.hits++; this.emit('roof'); return; } // bounces off their roof
    if (Math.abs(dh) > 0.6) return;
    if (Math.abs(ds) < LONG * 0.82 || p < 0.5) { // side by side: the harder Olivier steers into them, the further they go
      const hit = Math.max(0, (a.dv - b.dv) * to), lean = Math.max(0, a.steer * to);
      b.d += to * p * 0.7; a.d -= to * p * 0.3;
      if (hit > 0.4 || lean > 0.2) { b.push = to * clamp(Math.max(b.push * to, 0) + hit * 0.55 + lean * 0.9, 0, 6.5); b.loose = 0.8; if (b.flee > 0) b.push *= 0.3; }
      a.psi *= 0.55; a.push -= to * Math.min(1.6, hit * 0.25);
      this.bump(hit);
    } else { // nose to tail
      const rear = ds > 0, dv = rear ? a.v - b.v : b.v - a.v;
      a.s -= sign(ds) * q * 0.5; b.s += sign(ds) * q * 0.5;
      if (dv > 0) { if (rear) { a.v -= dv * 0.7; b.v += dv * 0.5; b.push += to * Math.min(3, 0.8 + dv * 0.2); b.loose = 0.6; } else { a.v += dv * 0.5; b.v -= dv * 0.7; } }
      this.bump(dv * 0.7);
    }
  }
  bump(force) { if (this.hitCd > 0 || force < 0.6) return; this.hitCd = 0.45; this.hits++; this.emit('bump', { force: Math.min(1, force / 6) }); }

  /** Their car slides onto the verge and stops; Olivier pulls up behind it. */
  spin(dt) {
    for (const q of [this.them, this.me]) lift(q, dt, this.track.length);
    const h = this.them, c = this.me, k = 1 - Math.exp(-2.5 * dt);
    h.v = Math.max(0, h.v - 15 * dt); h.s += h.v * dt; h.d += (h.side * (ROAD + 1.5) - h.d) * k; h.psi += (h.side * 0.5 * Math.min(1, this.t) - h.psi) * k;
    const stop = Math.max(0, this.gap - 9.5), want = this.gap < 7 && h.v > 1 ? 0 : Math.min(c.v, Math.sqrt(2 * 13 * stop));
    c.v += clamp(want - c.v, -26 * dt, 0); if (h.v === 0 && c.v < 1 && this.gap < 8.5) c.v = 0; c.boost = false; c.steer = 0;
    c.s += c.v * dt; c.d += (h.side * 1.2 - c.d) * k; c.psi += (0 - c.psi) * k;
    if (h.v < 0.1 && c.v < 1.2 && this.t > 2) {
      h.v = c.v = 0; this.phase = 'out'; this.t = 0; const u = this.ouou, o = this.olivier, p = this.track.at(h.s + 0.2, h.d + h.side * 1.9), q = this.track.at(c.s - 0.2, c.d - h.side * -1.6);
      Object.assign(u, { x: p.x, z: p.z, rot: p.rot, speed: 0, seat: 'out', t: 0 }); Object.assign(o, { x: q.x, z: q.z, rot: q.rot, speed: 0, seat: 'out' }); this.emit('out');
    }
  }
  /** OuOu climbs out and gets his breath back for a moment. */
  out(dt) {
    const u = this.ouou, o = this.olivier; u.rot = turn(u.rot, Math.atan2(o.x - u.x, o.z - u.z), 1 - Math.exp(-6 * dt)); o.rot = turn(o.rot, Math.atan2(u.x - o.x, u.z - o.z), 1 - Math.exp(-6 * dt));
    if (this.t > 1.5) { this.phase = 'foot'; this.t = 0; u.head = this.track.at(this.them.s).rot; this.emit('foot'); }
  }
  /** The last catch. OuOu is tired from the ride, so he does not get far. */
  foot(dt, input) {
    const o = this.olivier, u = this.ouou, mag = Math.min(1, Math.hypot(input.x, input.z)); o.lungeCd -= dt; o.t += dt;
    let want = 0;
    if (o.state === 'move') {
      want = mag * (input.sprint ? 6.1 : 3.8); if (mag > 0.05) o.rot = turn(o.rot, Math.atan2(input.x, input.z), 1 - Math.exp(-12 * dt));
      if (input.lunge && o.lungeCd <= 0) { o.state = 'lunge'; o.t = 0; const a = Math.atan2(u.x - o.x, u.z - o.z); if (this.distance < 4 && Math.cos(a - o.rot) > 0.5) o.rot = a; this.emit('lunge'); }
    }
    if (o.state === 'lunge') { want = 8.2; if (o.t > 0.38) { o.state = 'recover'; o.t = 0; this.emit('miss'); } } else if (o.state === 'recover') { want = 0.6; if (o.t > 0.6) { o.state = 'move'; o.lungeCd = 0.3; } }
    o.speed += (want - o.speed) * (1 - Math.exp(-(o.state === 'lunge' ? 30 : 9) * dt));
    const bx = o.x, bz = o.z; this.walk(o, o.rot, o.speed * dt); o.real = Math.hypot(o.x - bx, o.z - bz) / dt;
    // He runs away along the road, turning from Olivier
    const away = Math.atan2(u.x - o.x, u.z - o.z), r = this.track.near(u.x, u.z), back = Math.abs(r.d) > ROAD + 4 ? this.track.at(r.s, 0) : null;
    const go = back ? Math.atan2(back.x - u.x, back.z - u.z) : this.distance < 9 ? away + Math.sin(this.t * 1.7) * 0.7 : u.head;
    u.rot = turn(u.rot, go, 1 - Math.exp(-4 * dt)); u.speed += (Math.max(1.9, 4.3 - this.t * 0.22) - u.speed) * (1 - Math.exp(-4 * dt)); this.walk(u, u.rot, u.speed * dt);
    if (this.distance < (o.state === 'lunge' ? 1.3 : 0.9)) { this.phase = 'won'; u.speed = o.speed = o.real = 0; o.state = 'move'; u.rot = Math.atan2(o.x - u.x, o.z - u.z); o.rot = u.rot + Math.PI; this.emit('won', { time: this.elapsed }); }
  }
  /** Moves someone, keeping them out of the two cars. */
  walk(p, rot, step) {
    p.x += Math.sin(rot) * step; p.z += Math.cos(rot) * step;
    for (const c of [this.me, this.them]) for (const o of [-1.2, 0, 1.2]) { const q = this.track.at(c.s + o, c.d + Math.sin(c.psi) * o), dx = p.x - q.x, dz = p.z - q.z, L = Math.hypot(dx, dz) || 1; if (L < 1.25) { p.x = q.x + dx / L * 1.25; p.z = q.z + dz / L * 1.25; } }
  }
}
