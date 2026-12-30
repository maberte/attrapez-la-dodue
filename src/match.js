// Mission 3, the football match. Adrien dribbles past Jerome and passes to OuOu, who shouts "J'ai !" and shoots.
// The player is Olivier in goal. After a save he throws the ball to Jerome, or to Lucas, who hurts himself every time.
// Rules only; pitch.js draws it. The goal line is z = 0, the pitch lies towards +z, and the keeper's right hand is at -x.
import { rng } from './layout.js';
export const SAVES = 5, GOALS = 4;                 // saves to win, goals to lose
export const GOAL = { half: 3.66, high: 2.44, deep: 1.7 };
const LINE = 0.7, BALL = 0.11;                     // where Olivier stands, and the size of the ball
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export class Match {
  constructor(seed = Date.now()) { this.seed = seed; this.events = []; this.reset(); }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  reset() {
    this.R = rng(this.seed++); this.phase = 'ready'; this.t = 0; this.elapsed = 0; this.saves = 0; this.goals = 0; this.shots = 0; this.pick = 1;
    const who = (x, z, rot = Math.PI) => ({ x, z, rot, speed: 0, state: 'up', t: 0 });
    this.olivier = { ...who(0, LINE, 0), dir: 0, vx: 0, y: 0, reach: 1 }; this.adrien = who(2, 31); this.ouou = who(-3, 15); this.jerome = who(1, 17, 0); this.lucas = who(-8, 12, 0);
    this.ball = { x: 2, y: BALL, z: 30.4, owner: 'adrien', roll: 0, vx: 0, vy: 0, vz: 0 }; this.quick = false;
  }
  start() { this.emit('start'); this.attack(31); }
  get active() { return !['ready', 'won', 'lost'].includes(this.phase); }
  go(phase) { this.phase = phase; this.t = 0; }

  /** input: {x: -1 left to 1 right as the player sees it, dive} */
  update(dt, input) {
    if (!this.active) return;
    dt = Math.min(dt, 0.05); this.t += dt; this.elapsed += dt;
    this.keeper(dt, input); this[this.phase](dt, input); this.others(dt);
  }
  /** After the final whistle: the last dive ends, the ball comes to rest. */
  rest(dt) { this.t += dt; this.keeper(dt, {}); this.others(dt); if (this.phase === 'lost') this.net(dt); }
  /** Runs someone towards a place. Returns the distance left. */
  run(p, x, z, v, dt, face) {
    const dx = x - p.x, dz = z - p.z, L = Math.hypot(dx, dz); p.speed += (Math.min(v, L * 4) - p.speed) * (1 - Math.exp(-7 * dt)); const step = Math.min(L, p.speed * dt);
    if (L > 0.02) { p.x += dx / L * step; p.z += dz / L * step; } p.rot = turn(p.rot, face ?? (L > 0.4 && p.speed > 0.6 ? Math.atan2(dx, dz) : Math.atan2(this.ball.x - p.x, this.ball.z - p.z)), 1 - Math.exp(-9 * dt)); return L;
  }
  /** The ball at someone's feet, a little ahead with every stride. */
  carry(p, dt, ahead = 0.55) { const b = this.ball, k = 1 - Math.exp(-16 * dt), a = ahead + Math.sin(this.elapsed * 9) * 0.12 * Math.min(1, p.speed / 4), ox = b.x, oz = b.z; b.x += (p.x + Math.sin(p.rot) * a - b.x) * k; b.z += (p.z + Math.cos(p.rot) * a - b.z) * k; b.y += (BALL - b.y) * k; b.roll += Math.hypot(b.x - ox, b.z - oz) / BALL; }

  // ---------- Olivier ----------
  keeper(dt, input) {
    const o = this.olivier; o.t += dt; const free = !['hold', 'give', 'flop', 'counter', 'goal', 'won', 'lost'].includes(this.phase), side = -clamp(input.x || 0, -1, 1); // the screen's right is -x
    if (o.state === 'up') {
      const v = free ? side * 3.4 : 0; o.vx += (v - o.vx) * (1 - Math.exp(-12 * dt)); o.speed = Math.abs(o.vx);
      if (input.dive && free) { o.dir = Math.abs(input.x || 0) > 0.3 ? Math.sign(side) : 0; o.state = 'dive'; o.t = 0; o.vx = o.dir * this.leap(o); this.emit('dive', { dir: o.dir }); }
      else if (!free) { this.run(o, 0, LINE, 2.5, dt, 0); o.vx = 0; }
    } else if (o.state === 'dive') { o.vx *= Math.exp(-(o.t < 0.6 ? 0 : 7) * dt); if (o.t > (o.dir ? 0.62 : 0.5)) { o.state = o.dir ? 'down' : 'up'; o.t = 0; } } else { o.vx *= Math.exp(-9 * dt); if (o.t > 0.75) { o.state = 'up'; o.t = 0; } }
    if (free || o.state !== 'up') { o.x = clamp(o.x + o.vx * dt, -GOAL.half + 0.2, GOAL.half - 0.2); if (free) { o.z += (LINE - o.z) * (1 - Math.exp(-5 * dt)); o.rot = turn(o.rot, 0, 1 - Math.exp(-9 * dt)); } }
    o.y = o.state === 'dive' ? Math.sin(Math.min(1, o.t / (o.dir ? 0.62 : 0.5)) * Math.PI) * (o.dir ? 0.45 : 0.4) : 0;
  }
  /** Speed of a dive: with the ball in the air on that side, he throws himself at it. */
  leap(o) { if (this.phase !== 'shot') return 3; const left = Math.max(0.12, this.path.T - this.t); return clamp(((this.target.x - o.x) * o.dir - 0.95) / Math.min(left, 0.6), 0.5, 3.8); }
  /** Does he reach a ball at x, y on his line? */
  reaches(x, y) {
    const o = this.olivier, d = x - o.x;
    if (o.state === 'up') return Math.abs(d) < 0.62 && y < 2.05;
    if (!o.dir) return Math.abs(d) < 0.85;
    const f = d * o.dir; return f > -0.45 && f < 0.55 + (o.state === 'dive' ? Math.min(1, o.t / 0.28) : 1); // along his whole body, and his arms once they are out
  }

  // ---------- The attack ----------
  attack(z) {
    const R = this.R, x = (R() - 0.5) * 12; Object.assign(this.adrien, { x: this.phase === 'ready' ? x : this.adrien.x, state: 'up' }); this.jerome.state = 'up'; if (this.lucas.state !== 'hurt') this.lucas.state = 'up';
    this.plan = { x, z, side: R() < 0.5 ? -1 : 1, kind: ['step', 'spin', 'nutmeg'][Math.floor(R() * 3)], ox: clamp(-x * 0.7 + (R() - 0.5) * 5, -6.5, 6.5), meet: 21 + R() * 2 }; this.quick = false; this.ball.owner = 'adrien'; this.go('come');
  }
  come(dt) { // Adrien runs at Jerome
    const a = this.adrien, j = this.jerome, p = this.plan; this.run(a, p.x, p.meet - 3, 6.2, dt); this.carry(a, dt); if (j.state === 'up') this.run(j, a.x, Math.min(p.meet - 1.5, a.z - 2.2), 3.4, dt);
    if (a.z - j.z < 2.7 && Math.abs(a.x - j.x) < 1.6 || this.t > 6) { p.x0 = a.x; p.z0 = a.z; p.r0 = a.rot; p.b0 = this.ball.z; j.state = 'lunge'; j.t = 0; j.dir = -p.side; this.go('dribble'); this.emit('dribble', { kind: p.kind }); }
  }
  dribble(dt) { // and goes round him
    const a = this.adrien, j = this.jerome, p = this.plan, b = this.ball, T = 1.25, u = Math.min(1, this.t / T), e = ease(u), ox = a.x, oz = a.z;
    a.x = p.x0 + p.side * (p.kind === 'step' ? 1.7 * ease((u - 0.3) / 0.5) - Math.sin(Math.min(1, u / 0.3) * Math.PI) * 0.55 : 1.6 * Math.sin(Math.min(1, u * 1.1) * Math.PI / 2)); a.z = p.z0 - 5.6 * e; a.speed = Math.hypot(a.x - ox, a.z - oz) / dt;
    a.rot = Math.PI + (p.kind === 'spin' ? p.side * Math.PI * 2 * ease((u - 0.15) / 0.6) : Math.sin(u * Math.PI * 2) * 0.4 * p.side);
    if (p.kind === 'nutmeg') { b.z = p.b0 - 6 * ease(u * 1.15); b.x += (j.x - b.x) * (1 - Math.exp((u < 0.5 ? -9 : 0) * dt)); if (u > 0.6) b.x += (a.x - b.x) * (1 - Math.exp(-7 * dt)); b.y = BALL; b.roll += 0.4; } else { b.x += (a.x + (p.kind === 'spin' ? 0 : p.side * 0.25) - b.x) * (1 - Math.exp(-14 * dt)); b.z += (a.z - 0.5 - b.z) * (1 - Math.exp(-14 * dt)); b.roll += 0.3; }
    if (u > 0.45 && j.state === 'lunge') { j.state = 'fallen'; j.t = 0; this.emit('beaten', { kind: p.kind }); }
    if (u >= 1) this.go('advance');
  }
  advance(dt) { const a = this.adrien, p = this.plan; this.run(a, a.x * 0.8, 13, 6, dt); this.carry(a, dt); if (this.t > 0.75 || a.z < 15) { this.kick(p.ox, 12.2, 0.62, 0.35); this.go('pass'); this.emit('pass'); } }
  /** Sends the ball to (x, z) in T seconds, rising by top metres. */
  kick(x, z, T, top, y = BALL) { const b = this.ball; b.owner = null; this.path = { x0: b.x, y0: b.y, z0: b.z, x1: x, y1: y, z1: z, T, top }; }
  fly(dt) { const b = this.ball, q = this.path, u = Math.min(1, (q.t = (q.t || 0) + dt) / q.T); b.x = q.x0 + (q.x1 - q.x0) * u; b.z = q.z0 + (q.z1 - q.z0) * u; b.y = q.y0 + (q.y1 - q.y0) * u + 4 * q.top * u * (1 - u); b.roll += dt * 22; return u >= 1; }
  pass(dt) { this.run(this.ouou, this.plan.ox, 13.1, 5, dt); if (this.fly(dt)) this.callForIt(); }
  /** "J'ai !": OuOu settles the ball, shouts and runs up. */
  callForIt() { this.ball.owner = 'ouou'; this.spot = { x: this.ball.x, z: this.ball.z }; this.go('windup'); this.emit('jai'); }
  windup(dt) {
    const u = this.ouou, s = this.spot, T = this.quick ? 0.85 : 1.15; if (this.t < T - 0.45) this.run(u, s.x + 0.25, s.z + 1.9, 4.5, dt, Math.PI); else { this.run(u, s.x + 0.1, s.z + 0.35, 6, dt, Math.PI); u.speed = Math.max(u.speed, 3); }
    this.ball.y = BALL; if (this.t >= T) this.shoot();
  }
  shoot() {
    const R = this.R, o = this.olivier, n = this.shots++, wide = clamp(1.7 + n * 0.16, 0, 3.15), way = R() < 0.68 ? (o.x > 0.25 ? -1 : o.x < -0.25 ? 1 : R() < 0.5 ? -1 : 1) : R() < 0.5 ? -1 : 1;
    const x = way * (0.5 + R() * (wide - 0.5)), y = 0.2 + R() * R() * 1.95, T = clamp(0.98 - n * 0.022, 0.72, 1) * (this.quick ? 0.92 : 1); this.target = { x, y }; this.kick(x, LINE, T, 0.25 + R() * 0.5, y); this.ouou.state = 'kick'; this.ouou.t = 0; this.go('shot'); this.emit('shot', { T });
  }
  shot(dt) {
    const o = this.olivier; if (!this.fly(dt)) return; const { x, y } = this.target;
    if (this.reaches(x, y)) { this.saves++; this.ball.owner = 'olivier'; o.high = y; this.emit('saved', { high: y > 1.5, dive: o.state !== 'up' }); if (this.saves >= SAVES) { this.go('won'); this.emit('won', { time: this.elapsed }); } else this.go('caught'); }
    else { this.goals++; this.emit('goal'); const q = this.path, k = 1 / q.T; Object.assign(this.ball, { vx: (q.x1 - q.x0) * k * 0.45, vz: (q.z1 - q.z0) * k * 0.55, vy: -1 }); if (this.goals >= GOALS) { this.go('lost'); this.emit('lost'); } else this.go('goal'); }
  }
  goal(dt) { this.net(dt); if (this.t > 2.3) { Object.assign(this.ball, { vx: 0, vz: 0 }); this.fresh(); } }
  /** The ball in the net. */
  net(dt) { const b = this.ball; b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < BALL) { b.y = BALL; b.vy *= -0.4; b.vx *= 0.8; b.vz *= 0.8; } if (b.z < -GOAL.deep + 0.25) { b.z = -GOAL.deep + 0.25; b.vz *= -0.12; b.vx *= 0.3; } if (Math.abs(b.x) > GOAL.half - 0.2) { b.x = Math.sign(b.x) * (GOAL.half - 0.2); b.vx *= -0.2; } }
  fresh() { Object.assign(this.adrien, { x: (this.R() - 0.5) * 10, z: 33, speed: 0 }); Object.assign(this.ball, { x: this.adrien.x, z: 32.4, y: BALL }); this.phase = 'ready'; this.attack(31); }

  // ---------- Olivier has the ball ----------
  caught() { if (this.t > 0.9 && this.olivier.state === 'up') { this.go('hold'); this.emit('hold'); } }
  hold(dt, input) {
    if (Math.abs(input.x || 0) > 0.3) this.pick = input.x > 0 ? 1 : -1; // Jerome is on the left, Lucas on the right
    if ((input.dive && this.t > 0.15) || this.t > 7) { const to = this.pick < 0 ? 'jerome' : 'lucas', p = this[to]; this.to = to; this.ball.y = 1.6; this.kick(p.x, p.z - 0.5, 0.95, 1.6, BALL); this.olivier.state = 'up'; this.toss = 0.5; this.go('give'); this.emit('give', { to }); }
  }
  give(dt) { if (this.fly(dt)) { this.ball.owner = this.to; if (this.to === 'lucas') { this.lucas.state = 'hurt'; this.lucas.t = 0; this.emit('hurt'); this.go('flop'); } else { this.lostWay = this.R() < 0.5; this.go('counter'); this.emit('counter', { wrong: this.lostWay }); } } }
  /** Jerome runs off with the ball until Adrien takes it back. */
  counter(dt) {
    const j = this.jerome, a = this.adrien, lost = this.lostWay && this.t < 1.5; if (lost) this.run(j, 4, 4, 4, dt); else this.run(j, j.x * 0.6 + a.x * 0.4, 24, 5, dt); this.carry(j, dt); // now and then he starts towards his own goal
    if (this.lostWay && this.t > 1.5) { this.lostWay = false; this.emit('turned'); } this.run(a, j.x, j.z + 1, 4.6, dt);
    if (Math.hypot(a.x - j.x, a.z - j.z) < 1.5 && this.t > 1.2 || this.t > 5) { this.emit('stolen'); this.ball.owner = 'adrien'; j.state = 'fallen'; j.t = 0; this.go('regroup'); }
  }
  regroup(dt) { const a = this.adrien; const L = this.run(a, this.ball.owner ? a.x : a.x, 31, 6.4, dt); this.carry(a, dt); if (L < 1 || this.t > 4) this.attack(31); }
  /** Lucas is down, and the ball rolls to OuOu, who shoots at once. */
  flop(dt) {
    const u = this.ouou, b = this.ball; if (this.t < 0.9) { b.y = BALL; return; }
    if (!this.path2) { this.path2 = true; this.kick(clamp(u.x, -5, 5), 12.4, 0.8, 0.05); } if (this.fly(dt)) { this.path2 = false; this.quick = true; this.callForIt(); }
  }
  /** Everyone without a job right now. */
  others(dt) {
    const { adrien: a, ouou: u, jerome: j, lucas: l, phase } = this; for (const p of [a, u, j, l]) p.t += dt; if (this.toss > 0) this.toss -= dt;
    if (j.state === 'fallen') { j.speed = 0; if (j.t > 1.9) { j.state = 'up'; j.t = 0; } } else if (j.state === 'lunge') { j.x += j.dir * 1.9 * dt; j.speed = 0; }
    else if (phase !== 'counter' && phase !== 'come') { if (['caught', 'hold', 'give'].includes(phase)) this.run(j, 6, 11, 5, dt); else this.run(j, 3, 17, 3.2, dt); }
    if (u.state === 'kick' && u.t > 0.7) u.state = 'up';
    if (!['pass', 'windup'].includes(phase) && u.state === 'up') this.run(u, phase === 'come' || phase === 'dribble' || phase === 'advance' ? this.plan.ox : clamp(u.x, -4, 4), phase === 'hold' || phase === 'caught' || phase === 'give' ? 16 : 14.2, 3.4, dt);
    if (['pass', 'windup', 'shot', 'goal'].includes(phase)) this.run(a, a.x, 15, 2, dt); else if (['caught', 'hold', 'give', 'flop'].includes(phase)) this.run(a, 3, 20, 4, dt);
    if (l.state === 'hurt') { l.speed = 0; if (l.t > 6.5) { l.state = 'limp'; l.t = 0; } } else this.run(l, phase === 'hold' || phase === 'give' || phase === 'caught' ? -6 : -9.5, phase === 'hold' || phase === 'give' || phase === 'caught' ? 11 : 14, l.state === 'limp' ? 1.4 : 3, dt);
  }
}
