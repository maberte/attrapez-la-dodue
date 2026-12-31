// node test/walk.mjs: checks that every place of mission 4 can be reached on foot, then walks everybody round all of them.
import { Walk, SPOTS, PEOPLE } from '../src/walk.js';
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export function tour(w, who, log = console.log) {
  w.start(who); const S = 0.5, key = (i, j) => i * 1000 + j, free = new Map(), ok = (i, j) => { const k = key(i, j); if (!free.has(k)) { const p = { x: i * S - 130, z: j * S - 80 }, x = p.x, z = p.z; w.push(p, 0.32); free.set(k, Math.hypot(p.x - x, p.z - z) < 1e-6); } return free.get(k); };
  let far = 0, steps = 0, lost = 0;
  for (const [n, s] of SPOTS.entries()) {
    const cell = (x, z) => [Math.round((x + 130) / S), Math.round((z + 80) / S)], me = w.me, from = new Map(), end = cell(s.x, s.z), q = [cell(me.x, me.z)]; from.set(key(...q[0]), null); let found = null;
    for (let h = 0; h < q.length && !found; h++) { const [i, j] = q[h]; if (Math.hypot(i - end[0], j - end[1]) * S < s.r - 1) { found = [i, j]; break; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I > 520 || J > 520 || from.has(key(I, J)) || !ok(I, J)) continue; from.set(key(I, J), [i, j]); q.push([I, J]); } }
    if (!found) throw new Error('cannot reach ' + s.id); const path = []; for (let c = found; c; c = from.get(key(...c))) path.unshift([c[0] * S - 130, c[1] * S - 80]);
    for (let i = 0, t = 0; i < path.length && !w.seen.has(n); t++) { if (t > 6000) throw new Error(`stuck on the way to ${s.id} at ${w.me.x.toFixed(1)}, ${w.me.z.toFixed(1)}`); const [x, z] = path[i], dx = x - w.me.x, dz = z - w.me.z, d = Math.hypot(dx, dz); if (d < 0.45) { i++; continue; } w.update(1 / 60, { x: dx / d, z: dz / d, sprint: n % 2 > 0, act: steps % 200 === 0, ball: steps % 900 === 0 }); steps++; for (const p of PEOPLE) { const o = w.folk[p]; if (!Number.isFinite(o.x + o.z + o.rot + w.ball.x + w.ball.y)) throw new Error('not a number: ' + p); far = Math.max(far, Math.hypot(o.x - w.me.x, o.z - w.me.z)); } }
    if (!w.seen.has(n)) throw new Error('did not count ' + s.id); for (let i = 0; i < 240; i++) w.update(1 / 60, { x: 0, z: 0, photo: i === 200, face: 1 }); lost = Math.max(lost, ...PEOPLE.map((p) => Math.hypot(w.folk[p].x - w.me.x, w.folk[p].z - w.me.z))); w.photo = 0;
  }
  const kinds = {}; for (const e of w.events) kinds[e.type] = (kinds[e.type] || 0) + 1; log(who, `${w.seen.size} places in ${(steps / 60).toFixed(0)} s, farthest friend ${far.toFixed(1)} m, ${lost.toFixed(1)} m in the picture`, JSON.stringify(kinds)); return w.seen.size;
}
if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('walk.mjs')) for (const who of PEOPLE) tour(new Walk({}, rnd), who);
