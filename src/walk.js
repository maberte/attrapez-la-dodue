// Mission 4, the walk around the ground: who goes where, walls, the ball, and the places to find again. No drawing here.
import { GOAL } from './match.js';

export const PEOPLE = ['olivier', 'ouou', 'pat', 'adrien', 'stephane', 'mathieu', 'suzie']; // everybody except Jerome
/** Places with a memory: name, position, how close counts as being there, and who has something to say. */
export const SPOTS = [
  { id: 'goal', x: 0, z: 6, r: 5, who: ['mathieu', 'olivier'] }, { id: 'centre', x: 0, z: 50, r: 5, who: ['adrien', 'ouou'] }, { id: 'bench', x: 42, z: 50, r: 5, who: ['pat', 'mathieu'] },
  { id: 'club', x: 46, z: -9.5, r: 5, who: ['ouou', 'olivier'] }, { id: 'cars', x: -8, z: -40, r: 6, who: ['stephane', 'pat'] }, { id: 'cedar', x: -51.5, z: 15, r: 5, who: ['olivier', 'pat'] },
  { id: 'hall', x: -55, z: -20, r: 6, who: ['pat', 'mathieu'] }, { id: 'rugby', x: 83, z: 50, r: 8, who: ['adrien', 'stephane'] }, { id: 'tennis', x: 41, z: 112.5, r: 5, who: ['mathieu', 'pat'] }, { id: 'dome', x: 6, z: 121, r: 5, who: ['ouou', 'adrien'] },
];
/** Walls of the ground: x from, z from, x to, z to, height, and whether you can see through. */
const goal = (x, z, s) => { const { half: H, deep: D, high } = GOAL, b = z - s * D; return [[x - H - 0.06, b - 0.05, x + H + 0.06, b + 0.05, high, 1], ...[-H, H].map((k) => [x + k - 0.06, Math.min(b, z), x + k + 0.06, Math.max(b, z), high, 1])]; };
const small = (x, z, a) => [[x + a * 1.4 - 0.05, z - 2.5, x + a * 1.4 + 0.05, z + 2.5, 2, 1], ...[-2.5, 2.5].map((k) => [Math.min(x, x + a * 1.4), z + k - 0.05, Math.max(x, x + a * 1.4), z + k + 0.05, 2, 1])];
export const GATE = [44, 48]; // the opening in the fence on the side of the big cedar
export const WALLS = [
  [-36.95, -5.95, 36.95, -5.85, 3, 1], [-36.95, 105.85, 36.95, 105.95, 3, 1], [-36.95, -5.95, -36.85, GATE[0], 1.25, 1], [-36.95, GATE[1], -36.85, 105.95, 1.25, 1], [36.85, -5.95, 36.95, 42, 1.25, 1], [36.85, 58, 36.95, 105.95, 1.25, 1],
  [-18.5, 106.2, 18.5, 106.4, 1.9, 0], [38.1, 39.5, 39.6, 46.5, 1.9, 0], [38.1, 53.5, 39.6, 60.5, 1.9, 0], [38.2, 48.8, 39.8, 51.2, 2.1, 0],
  ...goal(0, 0, 1), ...goal(0, 100, -1), ...goal(83, 0, 1), ...goal(83, 100, -1), ...small(35.5, 25, 1), ...small(35.5, 75, 1), ...small(-35.5, 22, -1), ...small(-35.5, 74, -1), ...small(47.5, 30, -1), ...small(47.5, 76, -1),
  [-67.5, 50.5, -52.5, 93.5, 4.3, 0], [-72, 92, -68, 98, 2.6, 0], [-117, -51, -71, 7, 9, 0], [-71.2, -45.3, -62.7, 5.3, 4.3, 0], // brick building, sports hall
  [66, 136, 102, 180, 9, 0], [-4, 126, 16, 164, 8, 0], [-45, 133, -27, 149, 3.9, 0], [23, 119.7, 59, 119.9, 3, 1], [-23, 121.7, -5, 121.9, 3, 1], [-109, 105.7, -73, 105.9, 3, 1],
  [57.5, -32.5, 62.5, -27.5, 3.2, 0], [42, -22.5, 58.5, -17.4, 3, 0], ...[[43, -13.2], [48.6, -12.6]].map(([x, z]) => [x - 0.9, z - 0.9, x + 0.9, z + 0.9, 0.8, 1]), // clubhouse and tables
  ...[[78, -16], [92, -30], [84, -46], [104, -8], [100, -58], [112, -34]].map(([x, z]) => [x - 6.4, z - 6.4, x + 6.4, z + 6.4, 7, 0]), [-95, -72.2, 95, -71.8, 1.2, 0],
];
const EDGE = { x0: -121, x1: 126, z0: -71, z1: 172 };
export const level = (x, z) => (Math.abs(x) < 37 && z > -6 && z < 106) || (x > 45 && x < 121 && z > -8 && z < 114) ? 0 : (Math.abs(x) >= 37 && Math.abs(x) <= 45 && z > -14 && z < 110) ? -0.04 : z < -19 && z > -71.2 && x > -50 && x < 54 ? -0.08 : z < -6 && z > -19 && Math.abs(x) < 52 ? -0.065 : -0.09;
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

const LANE = 1.15; // half the width of the way kept free between Suzie and the camera

export class Walk {
  /** solid: {box: like WALLS, ring: [x, z, radius, tall]} of trees and cars */
  constructor(solid = {}, random = Math.random) { this.R = random; this.events = []; this.active = false; this.boxes = [...WALLS, ...(solid.box || [])]; this.rings = (solid.ring || []).filter(([x, z]) => x > EDGE.x0 - 5 && x < EDGE.x1 + 5 && z > EDGE.z0 - 5 && z < EDGE.z1 + 5); this.folk = {}; this.start('olivier'); this.active = false; }
  emit(type, data) { this.events.push({ type, ...data }); }
  get me() { return this.folk[this.who]; }
  start(who) {
    this.who = who; this.seen = new Set(); this.t = 0; this.still = 0; this.chat = 9; this.photo = 0; this.active = true; this.trail = []; this.events.length = 0;
    const others = PEOPLE.filter((p) => p !== who); this.folk[who] = this.body(who, 0, 27, Math.PI); others.forEach((p, i) => { const a = -1.5 + i * 0.5; this.folk[p] = this.body(p, Math.sin(a) * 3.2, 27 + Math.cos(a) * 3.2, Math.PI); });
    this.face = who === 'suzie' ? 0 : undefined; others.forEach((p, i) => this.aside(this.folk[p], i));
    this.ball = { x: 1, y: 0.115, z: 23, vx: 0, vy: 0, vz: 0, held: 0 }; this.emit('start');
  }
  body(id, x, z, rot) { return { id, x, z, rot, vx: 0, vz: 0, speed: 0, wait: 0, stuck: 0, joy: 0, r: id === 'suzie' ? 0.28 : 0.3, moving: false }; }
  /** Go on as somebody else, from where that person stands. */
  swap(who) { if (who === this.who) return; this.who = who; this.trail = []; this.photo = 0; this.still = 0; for (const p of Object.values(this.folk)) p.vx = p.vz = p.joy = 0; }
  /** Moves a circle out of walls and trees. high: height of its lowest point, so a ball can fly over. */
  push(p, r, high = 0) {
    let hit = null;
    for (const [x, z, R] of this.rings) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), D = R + r; if (d < D && high < 4) { const k = d || 1; hit = [dx / k, dz / k]; p.x = x + hit[0] * D; p.z = z + hit[1] * D; } }
    for (const [x0, z0, x1, z1, h] of this.boxes) {
      if (high >= h || p.x < x0 - r || p.x > x1 + r || p.z < z0 - r || p.z > z1 + r) continue; const cx = Math.max(x0, Math.min(x1, p.x)), cz = Math.max(z0, Math.min(z1, p.z)), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d > 1e-6) { if (d < r) { hit = [dx / d, dz / d]; p.x = cx + hit[0] * r; p.z = cz + hit[1] * r; } }
      else { const [, nx, nz] = [[p.x - x0, -1, 0], [x1 - p.x, 1, 0], [p.z - z0, 0, -1], [z1 - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; hit = [nx, nz]; if (nx) p.x = nx < 0 ? x0 - r : x1 + r; else p.z = nz < 0 ? z0 - r : z1 + r; }
    }
    p.x = Math.max(EDGE.x0, Math.min(EDGE.x1, p.x)); p.z = Math.max(EDGE.z0, Math.min(EDGE.z1, p.z)); return hit;
  }
  /** How far the camera can go back from (x, z) in the direction (dx, dz), up to d. */
  clear(x, z, dx, dz, d) { for (let k = 0.5; k <= d; k += 0.15) { const X = x + dx * k, Z = z + dz * k; if (this.boxes.some(([a, b, c, e, h, see]) => !see && h > 1.7 && X > a - 0.2 && X < c + 0.2 && Z > b - 0.2 && Z < e + 0.2) || this.rings.some(([a, b, r, tall]) => tall && r > 0.7 && Math.hypot(X - a, Z - b) < r + 0.1)) return Math.max(0.6, k - 0.2); } return d; }
  move(p, vx, vz, dt, quick = 10) {
    const k = 1 - Math.exp(-quick * dt); p.vx += (vx - p.vx) * k; p.vz += (vz - p.vz) * k; const x = p.x, z = p.z, step = Math.hypot(p.vx, p.vz) * dt, n = Math.max(1, Math.ceil(step / 0.15)); // small steps, so nobody runs through a fence
    for (let i = 0; i < n; i++) { p.x += p.vx * dt / n; p.z += p.vz * dt / n; this.push(p, p.r); }
    const real = Math.hypot(p.x - x, p.z - z) / dt; p.speed += (real - p.speed) * (1 - Math.exp(-14 * dt)); if (Math.hypot(vx, vz) > 0.3) p.rot = turn(p.rot, Math.atan2(vx, vz), 1 - Math.exp(-10 * dt)); return real;
  }
  /** input: x, z (direction, length up to 1), sprint, act, ball, photo, face (angle from the player to the camera) */
  update(dt, input) {
    if (!this.active) return; this.t += dt; if (input.face !== undefined) this.face = input.face; const me = this.me, L = Math.hypot(input.x, input.z), dog = this.who === 'suzie', top = input.sprint ? (dog ? 8 : 6.6) : dog ? 3.8 : 3.3;
    if (input.photo) this.pose(input.face);
    if (this.photo > 0) { this.photo -= dt; if (this.photo < 5.5 && L > 0.2) this.photo = 0; for (const p of Object.values(this.folk)) p.speed = p.vx = p.vz = 0; this.roll(dt); return; }
    this.move(me, input.x * top, input.z * top, dt, 9); this.still = L > 0.1 ? 0 : this.still + dt; const last = this.trail.at(-1); if (!last || Math.hypot(me.x - last.x, me.z - last.z) > 0.4) { this.trail.push({ x: me.x, z: me.z }); if (this.trail.length > 90) this.trail.shift(); }
    if (input.ball) { const b = this.ball; Object.assign(b, { x: me.x + Math.sin(me.rot) * 0.8, z: me.z + Math.cos(me.rot) * 0.8, y: 0.6, vx: 0, vy: 0, vz: 0, held: 2 }); this.push(b, 0.115, 0); this.emit('ball'); }
    if (input.act) this.act(input);
    this.others(dt); this.roll(dt);
    for (const [i, s] of SPOTS.entries()) if (!this.seen.has(i) && Math.hypot(me.x - s.x, me.z - s.z) < s.r) { this.seen.add(i); const who = s.who.find((p) => p !== this.who); this.folk[who].joy = 1.6; this.chat = 14; this.emit('spot', { id: s.id, who, left: SPOTS.length - this.seen.size }); if (this.seen.size === SPOTS.length) this.emit('all'); }
    this.chat -= dt; if (this.chat <= 0) { this.chat = 15 + this.R() * 12; const near = PEOPLE.filter((p) => p !== this.who && Math.hypot(this.folk[p].x - me.x, this.folk[p].z - me.z) < 9); if (near.length) this.emit('chat', { who: near[Math.floor(this.R() * near.length)] }); }
  }
  /** What the big button would do now. */
  get can() { const m = this.me, b = this.ball; return Math.hypot(b.x - m.x, b.z - m.z) < 1.7 && b.y < 1.2 ? 'kick' : this.nearest(5) ? 'talk' : ''; }
  nearest(far) { const m = this.me; let best = null, d = far; for (const p of Object.values(this.folk)) { const q = Math.hypot(p.x - m.x, p.z - m.z); if (p !== m && q < d) { d = q; best = p; } } return best; }
  act(input) {
    const m = this.me, b = this.ball, can = this.can;
    if (can === 'kick') { const a = Math.hypot(input.x, input.z) > 0.2 ? Math.atan2(input.x, input.z) : m.rot; m.rot = a; m.kick = 0; Object.assign(b, { vx: Math.sin(a) * 17, vz: Math.cos(a) * 17, vy: 3.6, held: 1.2 }); this.emit('kick', { who: m.id }); }
    else if (can === 'talk') { const p = this.nearest(5); p.joy = 1.8; p.wait = 2; p.rot = Math.atan2(m.x - p.x, m.z - p.z); this.chat = 14; this.emit('chat', { who: p.id }); }
  }
  /** Everybody together for a picture: two rows, Suzie in front. */
  pose(face) {
    const m = this.me, fx = Math.sin(face), fz = Math.cos(face), line = PEOPLE.filter((p) => p !== 'suzie'), front = line.includes(this.who) ? this.who : 'olivier', rest = line.filter((p) => p !== front), spots = [[0, 0], [-0.95, 0], [0.95, 0], [-1.45, -0.85], [-0.48, -0.85], [0.48, -0.85]], X = m.x, Z = m.z;
    [front, ...rest].forEach((p, i) => { const [a, b] = spots[i], q = this.folk[p]; Object.assign(q, { x: X + fz * a + fx * b, z: Z - fx * a + fz * b, rot: face, joy: 0, speed: 0 }); this.push(q, q.r); }); const s = this.folk.suzie; Object.assign(s, { x: X + fx * 0.95 + fz * 0.5, z: Z + fz * 0.95 - fx * 0.5, rot: face, speed: 0 }); this.push(s, s.r); this.photo = 7; this.trail = []; this.emit('photo');
  }
  /** Suzie is small: when she is the one played, nobody stands between her and the camera. Moves the point g to the side of that lane; p is who wants to go there, and stays on their own side of it. */
  aside(g, i, p = g) {
    if (this.who !== 'suzie' || this.face === undefined) return; const m = this.me, fx = Math.sin(this.face), fz = Math.cos(this.face), at = (q) => [(q.x - m.x) * fx + (q.z - m.z) * fz, (q.x - m.x) * fz - (q.z - m.z) * fx], [along, side] = at(g), [mine, own] = at(p), W = LANE + (i >> 1) * 0.35, k = Math.abs(own) > 0.1 ? Math.sign(own) : i % 2 ? 1 : -1;
    if (along < -0.3 || along > 5 || (Math.abs(side) >= LANE && (mine < -0.3 || side * k > 0))) return; g.x += fz * (k * W - side); g.z -= fx * (k * W - side); return true;
  }
  others(dt) {
    const me = this.me, b = this.ball, list = PEOPLE.filter((p) => p !== this.who), T = this.trail;
    list.forEach((id, i) => {
      const p = this.folk[id], dog = id === 'suzie'; p.joy -= dt; p.wait -= dt; const back = T[Math.max(0, T.length - 1 - (dog ? 3 : 4 + i * 2))] || me, next = T[Math.min(T.length - 1, Math.max(1, T.length - (dog ? 3 : 4 + i * 2)))] || me; let gx = back.x, gz = back.z, near = 0.7;
      const away = Math.hypot(p.x - me.x, p.z - me.z), dribble = id === 'adrien' && b.held <= 0 && Math.hypot(b.x - me.x, b.z - me.z) < 13 && b.y < 0.5 && Math.hypot(b.vx, b.vz) < 5 && away < 16;
      if (dribble) { // Adrien cannot leave a ball alone: he runs rings round everybody with it
        const dx = b.x - me.x, dz = b.z - me.z, d = Math.hypot(dx, dz) || 1, out = (5 - d) * 0.35, X = -dz / d + dx / d * out, Z = dx / d + dz / d * out, l = Math.hypot(X, Z) || 1; gx = b.x - X / l * 0.3; gz = b.z - Z / l * 0.3; near = 0.05; if (Math.hypot(b.x - p.x, b.z - p.z) < 0.6) { b.vx = X / l * 4.2; b.vz = Z / l * 4.2; this.emit('touch', { who: id }); }
      } else if (this.still > 1.6 || T.length < 8) { const a = me.rot + (i - (list.length - 1) / 2) * 0.62 + Math.sin(this.t * 0.11 + i * 2.4) * 0.25, d = dog ? 1.2 : 2.3 + (i % 2) * 0.7; gx = me.x + Math.sin(a) * d; gz = me.z + Math.cos(a) * d; } // stopped: they gather round
      else { const dx = next.x - back.x, dz = next.z - back.z, l = Math.hypot(dx, dz) || 1, s = (dog ? 1.1 : ((i % 3) - 1) * 0.95); gx += -dz / l * s; gz += dx / l * s; }
      const g = { x: gx, z: gz }; this.aside(g, i, p); gx = g.x; gz = g.z; const block = this.aside({ x: p.x, z: p.z }, i); if (block) near = 0.1;
      const dx = gx - p.x, dz = gz - p.z, d = Math.hypot(dx, dz); p.moving = d > (p.moving ? near * 0.45 : near) && (p.wait <= 0 || !!block);
      const v = p.moving ? Math.min(dog ? 8.2 : 7.4, Math.max(dribble ? 3.4 : block ? 3 : 1.2, d * 1.7)) : 0, real = this.move(p, v ? dx / d * v : 0, v ? dz / d * v : 0, dt);
      p.stuck = v && real < 0.35 ? p.stuck + dt : 0; if ((d > 16 && !dribble) || (p.stuck > 2 && away > 5)) { p.x = back.x; p.z = back.z; p.stuck = 0; this.push(p, p.r); } else if (p.stuck > 0.8) { p.wait = 2.5; p.stuck = 0; } // a fence in between: catches up along the way the player came
      if (!v || (block && this.still > 0.3)) p.rot = turn(p.rot, Math.atan2(me.x - p.x, me.z - p.z), 1 - Math.exp(-4 * dt));
    });
    const all = Object.values(this.folk); for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const p = all[i], q = all[j], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 0.01, over = 0.62 - d; if (over <= 0) continue; const k = Math.min(over, 2.4 * dt), a = p === me ? 0 : q === me ? 1 : 0.5; p.x -= dx / d * k * a; p.z -= dz / d * k * a; q.x += dx / d * k * (1 - a); q.z += dz / d * k * (1 - a); this.push(p, p.r); this.push(q, q.r); }
  }
  roll(dt) {
    const b = this.ball, me = this.me; b.held -= dt;
    const dx = b.x - me.x, dz = b.z - me.z, d = Math.hypot(dx, dz); if (d < 0.5 && b.y < 0.6 && me.speed > 0.4) { const a = Math.atan2(me.vx, me.vz), v = me.speed * 1.22 + 0.6; b.vx = Math.sin(a) * v; b.vz = Math.cos(a) * v; if (b.held < 0.5) this.emit('touch', { who: me.id }); b.held = 1.4; }
    const n = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vz) * dt / 0.08)), h = dt / n;
    for (let i = 0; i < n; i++) {
      const z = b.z, x = b.x; b.vy -= 9.8 * h; b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h; const f = 0.115; if (b.y < f) { b.y = f; b.vy = b.vy < -0.8 ? -b.vy * 0.55 : 0; } if (b.y < f + 0.02) { const k = Math.exp(-0.75 * h); b.vx *= k; b.vz *= k; if (Math.hypot(b.vx, b.vz) < 0.15) b.vx = b.vz = 0; }
      for (const [gx, gz, s] of [[0, 0, 1], [0, 100, -1], [83, 0, 1], [83, 100, -1]]) if ((z - gz) * s > 0 && (b.z - gz) * s <= 0 && Math.abs(x - gx) < GOAL.half - 0.1 && b.y < GOAL.high) this.emit('goal', { x: b.x - gx, y: b.y, main: gx === 0 && gz === 0 });
      const hit = this.push(b, 0.115, b.y - 0.115); if (hit) { const q = b.vx * hit[0] + b.vz * hit[1]; if (q < 0) { b.vx -= 1.45 * q * hit[0]; b.vz -= 1.45 * q * hit[1]; b.vx *= 0.75; b.vz *= 0.75; } }
    }
  }
}
