// Mission 3, the football match: three against three with one goal and one neutral goalkeeper, Mathieu.
// The player is Olivier, with Jerome and Lucas in pink, against Adrien, OuOu and Stephan in blue. A team that wins the ball
// must take it out of the penalty area before it may shoot. Adrien never passes and never shoots: he dribbles round the
// penalty area until OuOu takes the ball off his feet, shouts "J'ai !" and shoots. Lucas injures himself whenever he gets the ball.
// Rules only; pitch.js draws it. The goal line is z = 0 and the pitch lies towards +z; the player looks at the goal, so right is +x.
import { rng } from './layout.js';
export const WIN = 5;                              // goals to win
export const GOAL = { half: 3.66, high: 2.44, deep: 1.7 }, AREA = { x: 20.16, z: 16.5 };
const LINE = 0.7, BALL = 0.11;                     // where Mathieu stands, and the size of the ball
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export const SIDE = { olivier: 'pink', jerome: 'pink', lucas: 'pink', adrien: 'blue', ouou: 'blue', stephan: 'blue' };
const ALL = Object.keys(SIDE), BLUES = ['adrien', 'stephan', 'ouou'];
export const inside = (p) => Math.abs(p.x) < AREA.x && p.z < AREA.z;

export class Match {
  constructor(seed = Date.now()) { this.seed = seed; this.events = []; this.reset(); }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  reset() {
    this.R = rng(this.seed++); this.phase = 'ready'; this.t = 0; this.elapsed = 0; this.pink = 0; this.blue = 0; this.saves = 0; this.shots = 0;
    for (const n of ALL) this[n] = { name: n, x: 0, z: 20, rot: Math.PI, speed: 0, state: 'up', t: 0, cool: 0 };
    this.mathieu = { x: 0, z: LINE, rot: 0, speed: 0, state: 'up', t: 0, dir: 0, vx: 0, y: 0 };
    this.ball = { x: 0, y: BALL, z: 24, owner: null, roll: 0, vx: 0, vy: 0, vz: 0 }; this.places('blue'); this.phase = 'ready';
  }
  start() { this.emit('start'); this.go('play'); }
  get active() { return !['ready', 'won', 'lost'].includes(this.phase); }
  go(phase) { this.phase = phase; this.t = 0; }
  /** Everyone in place, with the ball outside the penalty area for one team. */
  places(team) {
    const blue = team === 'blue', at = { adrien: blue ? [0, 24] : [1, 15], ouou: blue ? [-7, 21] : [-5, 13], stephan: blue ? [8, 21] : [6, 12], olivier: blue ? [1, 14.5] : [0, 25], jerome: blue ? [3, 18.5] : [7, 21], lucas: [-12, 17] };
    for (const n of ALL) { const p = this[n]; Object.assign(p, { x: at[n][0], z: at[n][1], speed: 0, cool: 0, state: n === 'lucas' && p.state === 'hurt' ? 'limp' : 'up', t: 0, solo: 0, trick: 0, next: 1.5, way: null, held: 0 }); p.rot = SIDE[n] === team ? Math.PI : 0; }
    this.mathieu.x = 0; this.press = 0; this.target = null; this.block = null; const o = this[blue ? 'adrien' : 'olivier']; Object.assign(this.ball, { x: o.x, y: BALL, z: o.z - 0.55, vx: 0, vy: 0, vz: 0, owner: o.name }); this.side = team; this.clear = true; this.cut = true; o.limit = 5 + this.R() * 3;
  }

  /** input: {x: right, y: towards the goal, both -1 to 1; act: shoot or tackle; pass: pass, or ask for the ball} */
  update(dt, input) {
    if (!this.active) return; dt = Math.min(dt, 0.05); this.t += dt; this.elapsed += dt;
    for (const n of ALL) { const p = this[n]; p.t += dt; p.cool = Math.max(0, p.cool - dt); }
    this.keeper(dt); this.player(dt, input); this.adriens(dt); this.ouous(dt); this.stephans(dt); this.jeromes(dt); this.lucass(dt); this.apart(); this[this.phase](dt); this.pressing(dt);
    // Out of the penalty area with the ball: now they may shoot
    if (!this.clear && this.phase === 'play' && this.ball.owner && !inside(this.ball)) { this.clear = true; this.emit('out', { side: this.side }); }
  }
  /** After the final whistle: the last dive ends, the ball comes to rest. */
  rest(dt) { this.t += dt; this.keeper(dt); for (const n of ALL) { this[n].t += dt; this[n].speed *= Math.exp(-6 * dt); } if (this.phase !== 'ready') this.net(dt); }

  // ---------- Moving about ----------
  /** Runs someone towards a place. Returns the distance left. */
  run(p, x, z, v, dt, face) {
    if (p.state !== 'up' && p.state !== 'limp' && p.state !== 'windup') return 99; if (p.state === 'limp') v = Math.min(v, 1.4);
    const dx = clamp(x, -25, 25) - p.x, dz = clamp(z, 1.2, 42) - p.z, L = Math.hypot(dx, dz); p.speed += (Math.min(v, L * 4) - p.speed) * (1 - Math.exp(-7 * dt)); const step = Math.min(L, p.speed * dt);
    if (L > 0.02) { p.x += dx / L * step; p.z += dz / L * step; } p.rot = turn(p.rot, face ?? (L > 0.4 && p.speed > 0.6 ? Math.atan2(dx, dz) : Math.atan2(this.ball.x - p.x, this.ball.z - p.z)), 1 - Math.exp(-9 * dt)); return L;
  }
  /** Nobody stands inside anybody else. */
  apart() { for (let i = 0; i < ALL.length; i++) for (let k = i + 1; k < ALL.length; k++) { const a = this[ALL[i]], b = this[ALL[k]], d = dist(a, b); if (d < 0.6 && d > 1e-3) { const q = (0.6 - d) / d / 2; a.x += (a.x - b.x) * q; a.z += (a.z - b.z) * q; b.x -= (a.x - b.x) * q; b.z -= (a.z - b.z) * q; } } }
  /** The ball at someone's feet, a little ahead with every stride. */
  carry(p, dt, ahead = 0.55) { const b = this.ball, k = 1 - Math.exp(-16 * dt), a = ahead + Math.sin(this.elapsed * 9) * 0.12 * Math.min(1, p.speed / 4); b.x += (p.x + Math.sin(p.rot) * a - b.x) * k; b.z += (p.z + Math.cos(p.rot) * a - b.z) * k; b.y += (BALL - b.y) * k; }
  /** Somebody has the ball. A team that has just won it must take it out of the penalty area first. */
  gain(p) {
    const team = SIDE[p.name], b = this.ball; b.owner = p.name; b.vx = b.vy = b.vz = 0; p.held = 0; this.press = 0; this.wanted = null;
    if (team !== this.side) { this.side = team; this.clear = !inside(b); this.emit('turnover', { side: team, by: p.name, clear: this.clear }); }
    if (p === this.adrien) { p.solo = 0; p.limit = 5 + this.R() * 4; p.next = 0.9; p.way = null; }
    if (p === this.lucas) { p.state = 'hurt'; p.t = 0; b.owner = null; const a = this.R() * 6.28; b.vx = Math.cos(a) * 3; b.vz = Math.sin(a) * 3; p.cool = 9; this.emit('hurt'); }
    if (p === this.jerome) { p.wrong = this.R() < 0.45; this.emit(p.wrong ? 'wrong' : 'jerome'); }
  }
  loose(x, z, v) { const b = this.ball; if (b.owner) this[b.owner].cool = 0.5; b.owner = null; const L = Math.hypot(x - b.x, z - b.z) || 1; b.vx = (x - b.x) / L * v; b.vz = (z - b.z) / L * v; b.vy = 0; }
  /** Along the ground to a team-mate, just hard enough to get there. */
  pass(p, to) { const lead = to.speed * 0.25, x = to.x + Math.sin(to.rot) * lead, z = to.z + Math.cos(to.rot) * lead; this.loose(x, z, Math.sqrt(8 * Math.hypot(x - this.ball.x, z - this.ball.z)) + 3); this.wanted = to.name; this.emit('pass', { by: p.name, to: to.name }); }
  /** Runs to where a rolling ball is going. */
  chase(p, v, dt) { const b = this.ball, k = Math.min(0.7, dist(p, b) / 8); this.run(p, b.x + b.vx * k, b.z + b.vz * k, v, dt); }
  nearest(names) { return names.map((n) => this[n]).filter((p) => p.state === 'up' || p.state === 'limp').sort((a, b) => dist(a, this.ball) - dist(b, this.ball))[0]; }

  // ---------- Olivier ----------
  player(dt, input) {
    const o = this.olivier, b = this.ball, mine = b.owner === 'olivier', L = Math.hypot(input.x || 0, input.y || 0), k = L > 1 ? 1 / L : 1, mx = (input.x || 0) * k, mz = -(input.y || 0) * k, push = Math.min(1, L);
    if (o.state === 'slide') { const v = 8.5 * Math.exp(-o.t * 1.6); o.x = clamp(o.x + Math.sin(o.rot) * v * dt, -25, 25); o.z = clamp(o.z + Math.cos(o.rot) * v * dt, 1.2, 42); o.speed = 0; this.tackle(o); if (o.state === 'slide' && o.t > 0.5) { o.state = 'fallen'; o.t = 0; o.long = 0.35; } return; }
    if (o.state === 'fallen') { o.speed = 0; if (o.t > o.long + 0.35) { o.state = 'up'; o.t = 0; } return; }
    if (o.state === 'aim') { o.speed *= Math.exp(-5 * dt); o.rot = turn(o.rot, Math.atan2(-o.x, -o.z), 1 - Math.exp(-14 * dt)); if (mine) this.carry(o, dt); if (Math.abs(mx) > 0.3) o.aim = Math.sign(mx); if (!mine) o.state = 'up'; else if (o.t > 0.24) this.strike(o, o.aim); return; }
    if (o.state === 'kick' && o.t > 0.45) o.state = 'up';
    const v = push > 0.12 ? (mine ? 5.5 : 6.3) * push : 0; o.speed += (v - o.speed) * (1 - Math.exp(-9 * dt));
    if (v) o.rot = turn(o.rot, Math.atan2(mx, mz), 1 - Math.exp(-11 * dt)); else if (!mine) o.rot = turn(o.rot, Math.atan2(b.x - o.x, b.z - o.z), 1 - Math.exp(-6 * dt));
    o.x = clamp(o.x + Math.sin(o.rot) * o.speed * dt, -25, 25); o.z = clamp(o.z + Math.cos(o.rot) * o.speed * dt, 1.4, 42); if (mine) this.carry(o, dt);
    if (this.phase !== 'play') return;
    if (input.act) {
      if (mine) { if (this.clear) { o.state = 'aim'; o.t = 0; o.aim = Math.abs(mx) > 0.3 ? Math.sign(mx) : 0; } else this.emit('must'); }
      else if (o.state === 'up' && !(b.owner && SIDE[b.owner] === 'pink')) { o.state = 'slide'; o.t = 0; if (dist(o, b) < 5) o.rot = Math.atan2(b.x + b.vx * 0.2 - o.x, b.z + b.vz * 0.2 - o.z); this.emit('slide'); }
    }
    if (input.pass) {
      if (mine) { const to = ['jerome', 'lucas'].map((n) => this[n]).filter((p) => p.state === 'up'); if (to.length) this.pass(o, to.sort((p, q) => this.fit(q, mx, mz) - this.fit(p, mx, mz))[0]); }
      else if (b.owner === 'jerome') this.pass(this.jerome, o);
    }
  }
  /** How well a team-mate lies in the direction the player is pushing; without one, Jerome. */
  fit(p, mx, mz) { const o = this.olivier, d = dist(o, p) || 1; return ((p.x - o.x) * mx + (p.z - o.z) * mz) / d + (p === this.jerome ? 0.05 : 0); }
  /** A sliding tackle. It fails while Adrien is in the middle of a trick. */
  tackle(o) {
    const b = this.ball, who = b.owner && this[b.owner]; if (this.phase !== 'play' || dist(o, b) > 0.95 || b.y > 0.6) return;
    if (who && who.trick > 0) { o.state = 'fallen'; o.t = 0; o.long = 0.8; this.emit('beaten', { who: 'olivier', kind: who.kind }); return; }
    if (who) { who.cool = 1.4; who.state = 'fallen'; who.t = 0; who.long = 0.7; who.trick = 0; } this.gain(o); o.state = 'up'; o.t = 0; this.emit('tackle', { from: who?.name });
  }

  // ---------- The blue team ----------
  adriens(dt) {
    const a = this.adrien, b = this.ball; if (this.down(a)) return; if (b.owner !== 'adrien') { a.trick = 0; return this.defend(a, 5, dt); }
    a.solo += dt; a.next -= dt; const o = this.olivier;
    if (a.trick > 0) a.trick -= dt; else if (a.next < 0) this.feint(['step', 'spin', 'nutmeg'][Math.floor(this.R() * 3)]);
    if (!a.way || Math.hypot(a.way.x - a.x, a.way.z - a.z) < 1.2) { let best = -1; for (let i = 0; i < 4; i++) { const w = { x: (this.R() - 0.5) * 24, z: 5 + this.R() * 9.5 }, s = Math.hypot(w.x - o.x, w.z - o.z) + Math.min(6, Math.hypot(w.x - a.x, w.z - a.z)); if (s > best) { best = s; a.way = w; } } } // round and round, always inside the penalty area
    this.run(a, a.way.x, a.way.z, a.trick > 0 ? 5.4 : 4.2, dt); if (a.trick > 0 && a.kind === 'spin') a.rot += (1 - a.trick / 0.8) * dt * 9; else if (a.trick > 0) a.x += Math.sin(a.trick * 16) * dt * 2.2; this.carry(a, dt, a.trick > 0 && a.kind === 'nutmeg' ? 1 : 0.5);
  }
  feint(kind) { const a = this.adrien; a.trick = 0.8; a.next = 2 + this.R() * 0.9; a.kind = kind; this.emit('trick', { kind }); }
  ouous(dt) {
    const u = this.ouou, b = this.ball, a = this.adrien; if (this.down(u)) return; if (u.state === 'kick') { if (u.t > 0.6) u.state = 'up'; return; }
    if (b.owner === 'ouou') {
      if (u.state === 'windup') { u.rot = turn(u.rot, Math.atan2(-u.x, -u.z), 1 - Math.exp(-9 * dt)); u.speed *= Math.exp(-4 * dt); this.carry(u, dt, 0.65); if (u.t > 1.15) this.strike(u, this.R() < 0.5 ? -1 : 1); return; }
      if (this.clear && u.z < 25 && this.phase === 'play') { u.state = 'windup'; u.t = 0; this.emit('jai'); return; }
      this.run(u, u.x * 0.9, 18.6, 3.9, dt); this.carry(u, dt); return;
    }
    if (b.owner === 'adrien') { // he waits for a pass that never comes, then helps himself
      if (a.solo > a.limit) { this.run(u, a.x, a.z, 5.6, dt); if (dist(u, a) < 1.1 && a.trick <= 0) { this.gain(u); a.cool = 1.5; this.emit('grab'); } } else this.run(u, clamp(-a.x * 0.5, -8, 8), 17.4, 3.4, dt); return;
    }
    this.defend(u, 3.8, dt);
  }
  stephans(dt) {
    const s = this.stephan, b = this.ball; if (this.down(s)) return;
    if (b.owner === 'stephan') { s.held += dt; this.run(s, s.x * 0.95, 19.5, 4.4, dt); this.carry(s, dt); if (this.phase === 'play' && this.clear && s.held > 0.8 && this.ouou.state === 'up' && !this.ouou.cool) this.pass(s, this.ouou); return; }
    if (b.owner && SIDE[b.owner] === 'blue') { this.run(s, this[b.owner].x > 0 ? -9 : 9, 18.5, 3.6, dt); return; } this.defend(s, 4.5, dt);
  }
  /** The nearest one goes for the ball, the others get between it and the goal. */
  defend(p, v, dt) {
    const b = this.ball; if (this.phase === 'caught' || this.phase === 'throw' || this.phase === 'wide') { if (this.receiver === p.name && this.phase === 'throw') return this.run(p, this.path.x1, this.path.z1, v, dt); return this.run(p, { adrien: 1, stephan: 6, ouou: -6 }[p.name], 13, v * 0.7, dt); }
    if (this.phase === 'goal' || this.phase === 'shot') return this.run(p, p.x, p.z, 0, dt); if (this.wanted === p.name) return this.chase(p, v, dt);
    if (this.nearest(BLUES) === p) return b.owner ? this.run(p, b.x, b.z, v, dt) : this.chase(p, v, dt);
    const L = Math.hypot(b.x, b.z) || 1, back = BLUES.indexOf(p.name) === 0 ? 0.62 : 0.42, off = BLUES.indexOf(p.name) === 1 ? 1.1 : -1.1; this.run(p, b.x * back + off * b.z / L, Math.max(3.5, b.z * back), v, dt);
  }
  down(p) { if (p.state !== 'fallen') return false; p.speed = 0; if (p.t > p.long + 0.35) { p.state = 'up'; p.t = 0; } return true; }
  /** Half a second with a blue shirt on his heels and Olivier loses the ball. */
  pressing(dt) {
    const b = this.ball, p = b.owner && this[b.owner]; if (this.phase !== 'play' || !p || SIDE[p.name] !== 'pink') { this.press = 0; return; }
    const q = BLUES.map((n) => this[n]).filter((q) => q.state === 'up' && !q.cool).sort((a, c) => dist(a, b) - dist(c, b))[0]; this.press = q && dist(q, b) < 0.95 ? this.press + dt : Math.max(0, this.press - dt * 0.7);
    if (this.press > (p === this.olivier ? 0.55 : 0.3)) { p.cool = 1; if (p.state === 'aim') p.state = 'up'; if (p === this.jerome) { p.state = 'fallen'; p.t = 0; p.long = 1.1; } this.gain(q); this.emit('stolen', { by: q.name, from: p.name }); }
  }

  // ---------- Olivier's team ----------
  jeromes(dt) {
    const j = this.jerome, b = this.ball, o = this.olivier, a = this.adrien; if (this.down(j)) return;
    if (j.state === 'lunge') { j.speed = 0; j.x += Math.sin(j.rot) * 2.5 * dt; j.z += Math.cos(j.rot) * 2.5 * dt; if (j.t > 0.4) { j.state = 'fallen'; j.t = 0; j.long = 1.3; this.emit('beaten', { who: 'jerome', kind: a.kind }); } return; }
    if (b.owner === 'jerome') { // now and then he starts the wrong way
      j.held += dt; const lost = j.wrong && j.held < 1.7; if (j.wrong && j.held >= 1.7) { j.wrong = false; this.emit('turned'); }
      this.run(j, lost ? j.x + (j.x > 0 ? 6 : -6) : j.x * 0.9, lost ? 34 : 19.5, 4.6, dt); this.carry(j, dt); if (this.phase === 'play' && !lost && this.clear && j.held > 2.6 && o.state === 'up') this.pass(j, o); return;
    }
    if (['caught', 'throw', 'wide'].includes(this.phase)) return this.run(j, 7, 17, 3.6, dt); if (this.phase !== 'play') return this.run(j, j.x, j.z, 0, dt);
    if (b.owner === 'adrien') { if (!j.cool && dist(j, a) < 1.9 && a.trick <= 0) { j.cool = 5; j.state = 'lunge'; j.t = 0; j.rot = Math.atan2(a.x - j.x, a.z - j.z); this.feint(['step', 'spin', 'nutmeg'][Math.floor(this.R() * 3)]); return; } return j.cool ? this.run(j, 5, 15, 3, dt) : this.run(j, a.x, a.z, 4.3, dt); }
    if (this.wanted === 'jerome' || (!b.owner && dist(j, b) < dist(o, b) && this.wanted !== 'olivier')) return this.chase(j, 5, dt);
    if (b.owner === 'olivier') return this.run(j, clamp(o.x + (o.x > 4 ? -7 : 7), -16, 16), clamp(o.z + 1, 9, 21), 4.2, dt); this.run(j, b.x * 0.6 + 2, Math.min(17, b.z + 2), 3.6, dt);
  }
  lucass(dt) {
    const l = this.lucas, o = this.olivier; if (l.state === 'hurt') { l.speed = 0; if (l.t > 6) { l.state = 'limp'; l.t = 0; } return; } if (l.state === 'limp' && l.t > 6) l.state = 'up';
    if (this.wanted === 'lucas') return this.chase(l, 4.5, dt); this.run(l, o.x > -2 ? -12 : 13, this.ball.owner === 'olivier' ? clamp(o.z - 1, 10, 20) : 17, 3.2, dt);
  }

  // ---------- The ball ----------
  play(dt) {
    const b = this.ball; if (b.owner) return; const v = Math.hypot(b.vx, b.vz), k = v > 0 ? Math.max(0, v - 4 * dt) / v : 0; b.vx *= k; b.vz *= k; b.vy -= 9.8 * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt; if (b.y < BALL) { b.y = BALL; b.vy *= -0.45; }
    if (Math.abs(b.x) > 23) { b.x = Math.sign(b.x) * 23; b.vx *= -0.4; } if (b.z > 38) { b.z = 38; b.vz *= -0.4; } if (b.z < 1.6) { b.z = 1.6; b.vz = Math.abs(b.vz) * 0.4; }
    if (b.y > 0.9) return; const p = ALL.map((n) => this[n]).filter((q) => !q.cool && (q.state === 'up' || (q === this.lucas && q.state === 'limp' && q.t > 3)) && dist(q, b) < (this.wanted === q.name ? 1.1 : 0.75)).sort((p, q) => dist(p, b) - dist(q, b))[0]; if (p) this.gain(p);
  }
  /** A shot. aim: -1 left, 0 middle, 1 right. */
  strike(p, aim) {
    const R = this.R, b = this.ball, o = this.mathieu, me = p === this.olivier, d = Math.hypot(b.x, b.z), miss = 0.35 + d * 0.022;
    const x = me ? aim * 2.85 + (R() - 0.5) * 2 * miss : aim * (1 + R() * 2.4), y = 0.25 + R() * R() * (me ? 2.1 : 1.95), T = clamp(d / 21, 0.42, 1.25);
    this.shots++; this.target = { x, y }; b.owner = null; this.path = { x0: b.x, y0: b.y, z0: b.z, x1: x, y1: y, z1: LINE, T, top: 0.15 + d * 0.015 }; p.state = 'kick'; p.t = 0; p.cool = 1; this.shooter = p.name; this.wanted = null;
    // Somebody from the other team in the way?
    const ux = (x - b.x) / d, uz = (LINE - b.z) / d, n = Math.hypot(ux, uz); this.block = null;
    for (const q of ALL) { if (SIDE[q] === SIDE[p.name] || !['up', 'slide', 'lunge'].includes(this[q].state)) continue; const s = ((this[q].x - b.x) * ux + (this[q].z - b.z) * uz) / n, off = Math.abs((this[q].x - b.x) * uz - (this[q].z - b.z) * ux) / n; if (s > 0.6 && s < 10 && off < 0.55 && (q === 'olivier' || R() < 0.55)) { const at = s / (d * n) * T; if (!this.block || at < this.block.T) this.block = { by: q, T: at }; } }
    // Mathieu sees it a moment late; the corner far from him is the hard one to reach
    const late = 0.24 + R() * 0.16; this.wide = Math.abs(x) > GOAL.half - 0.05 || y > GOAL.high - 0.05; this.plan = { late, done: false, saved: !this.wide && Math.abs(x - o.x) < 1.1 + Math.max(0, T - late) * 5 };
    this.go('shot'); this.emit('shot', { by: p.name, T });
  }
  shot(dt) {
    const b = this.ball, q = this.path, u = Math.min(1, this.t / q.T); b.x = q.x0 + (q.x1 - q.x0) * u; b.z = q.z0 + (q.z1 - q.z0) * u; b.y = q.y0 + (q.y1 - q.y0) * u + 4 * q.top * u * (1 - u);
    if (this.block && this.t >= this.block.T) { const p = this[this.block.by]; p.cool = p === this.olivier ? 0 : 0.4; b.vx = (this.R() - 0.5) * 8; b.vz = 4 + this.R() * 3; b.vy = 2; this.emit('blocked', { by: this.block.by }); this.block = null; this.go('play'); return; }
    if (u < 1) return; const o = this.mathieu, other = SIDE[this.shooter] === 'pink' ? 'blue' : 'pink';
    if (this.plan.saved) { this.saves++; b.owner = 'mathieu'; this.toTeam = other; this.emit('saved', { by: this.shooter, dive: o.state !== 'up' }); this.go('caught'); return; }
    const k = 1 / q.T; Object.assign(b, { vx: (q.x1 - q.x0) * k * 0.45, vz: (q.z1 - q.z0) * k * 0.55, vy: -1 });
    if (this.wide) { b.vx *= 1.6; b.vz *= 1.5; this.toTeam = other; this.emit('wide', { by: this.shooter }); this.go('wide'); return; }
    const team = SIDE[this.shooter]; this[team]++; this.emit('goal', { side: team, by: this.shooter }); if (this[team] >= WIN) { const won = team === 'pink'; this.go(won ? 'won' : 'lost'); this.emit(won ? 'won' : 'lost', { time: this.elapsed }); } else this.go('goal');
  }
  goal(dt) { this.net(dt); if (this.t > 2.6) { this.places(SIDE[this.shooter] === 'pink' ? 'blue' : 'pink'); this.go('play'); this.emit('kickoff', { side: this.side }); } } // the team that let it in starts, outside the penalty area
  /** Past the post: Mathieu gets another ball. */
  wideBall(dt) { const b = this.ball; b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < BALL) { b.y = BALL; b.vy *= -0.4; b.vx *= 0.9; b.vz *= 0.9; } if (b.z < -6) { b.z = -6; b.vz = b.vx = 0; } }
  /** The ball in the net. */
  net(dt) { const b = this.ball; if (b.owner) return; b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < BALL) { b.y = BALL; b.vy *= -0.4; b.vx *= 0.8; b.vz *= 0.8; } if (b.z < -GOAL.deep + 0.25) { b.z = -GOAL.deep + 0.25; b.vz *= -0.12; b.vx *= 0.3; } if (Math.abs(b.x) > GOAL.half - 0.2) { b.x = Math.sign(b.x) * (GOAL.half - 0.2); b.vx *= -0.2; } }

  // ---------- Mathieu, in goal for both teams ----------
  keeper(dt) {
    const o = this.mathieu, b = this.ball, s = this.plan; o.t += dt; if (this.toss > 0) this.toss -= dt;
    if (this.phase === 'shot' && !s.done && this.t > s.late && !this.wide) {
      s.done = true; const D = this.target.x - o.x, left = Math.max(0.1, this.path.T - this.t);
      if (Math.abs(D) > 0.6 || this.target.y > 2) { o.dir = Math.abs(D) > 0.6 ? Math.sign(D) : 0; o.state = 'dive'; o.t = 0; o.vx = o.dir * (s.saved ? clamp((Math.abs(D) - 0.95) / left, 0.3, 6) : clamp((Math.abs(D) - 1.7) / left, 0.3, 3)); this.emit('dive', { dir: o.dir }); }
    }
    if (o.state === 'up') { const x = this.active && !['goal', 'caught', 'throw'].includes(this.phase) ? clamp(b.x / Math.max(b.z, 5) * 3.2, -1.7, 1.7) + Math.sin(this.elapsed * 1.1) * 0.75 : 0, v = this.phase === 'shot' ? 0 : clamp((x - o.x) * 3, -2.4, 2.4); o.vx += (v - o.vx) * (1 - Math.exp(-9 * dt)); o.rot = turn(o.rot, 0, 1 - Math.exp(-9 * dt)); } // he sways: watch which corner he leaves open
    else if (o.state === 'dive') { o.vx *= Math.exp(-(o.t < 0.6 ? 0 : 7) * dt); if (o.t > (o.dir ? 0.62 : 0.5)) { o.state = o.dir ? 'down' : 'up'; o.t = 0; } } else { o.vx *= Math.exp(-9 * dt); if (o.t > 0.75) { o.state = 'up'; o.t = 0; } }
    o.speed = Math.abs(o.vx); o.x = clamp(o.x + o.vx * dt, -GOAL.half + 0.2, GOAL.half - 0.2); o.z = LINE; o.y = o.state === 'dive' ? Math.sin(Math.min(1, o.t / (o.dir ? 0.62 : 0.5)) * Math.PI) * (o.dir ? 0.45 : 0.4) : 0;
  }
  wide(dt) { if (this.t < 1.3) return this.wideBall(dt); this.ball.owner = 'mathieu'; this.go('caught'); }
  /** After a save or a miss, Mathieu throws the ball to the team that did not shoot. */
  caught() {
    if (this.t < 1.2 || this.mathieu.state !== 'up') return; const b = this.ball; let to = this.olivier;
    if (this.toTeam === 'blue') { const l = [this.adrien, this.adrien, this.adrien, this.stephan, this.ouou].filter((p) => p.state === 'up'); to = l[Math.floor(this.R() * l.length)] || this.adrien; }
    const s = Math.sin(to.rot) * to.speed * 0.6, c = Math.cos(to.rot) * to.speed * 0.6; this.receiver = to.name; b.owner = null; b.y = 1.6; this.path = { x0: b.x, y0: 1.6, z0: b.z, x1: clamp(to.x + s, -22, 22), y1: BALL, z1: clamp(to.z + c, 5, 30), T: 1, top: 1.6 }; this.toss = 0.5; this.go('throw'); this.emit('throw', { to: to.name });
  }
  throw() {
    const b = this.ball, q = this.path, u = Math.min(1, this.t / q.T); b.x = q.x0 + (q.x1 - q.x0) * u; b.z = q.z0 + (q.z1 - q.z0) * u; b.y = q.y0 + (q.y1 - q.y0) * u + 4 * q.top * u * (1 - u); if (u < 1) return;
    const p = this[this.receiver]; b.vx = b.vz = b.vy = 0; this.go('play'); if (dist(p, b) < 2.5 && p.state === 'up') this.gain(p); else this.wanted = p.name;
  }
}
