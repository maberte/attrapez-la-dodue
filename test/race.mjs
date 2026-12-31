// node test/race.mjs FROM TO [idle]: a simple driver chases Stephane's car many times and proves the race can be won.
// With "idle" it drives behind them and never pushes: that must lose.
import { Track, ROAD } from '../src/track.js'; import { Race } from '../src/race.js';
const track = new Track(), [FROM, TO] = [Number(process.argv[2] || 1), Number(process.argv[3] || 20)], IDLE = process.argv[4] === 'idle', CLUMSY = process.argv[4] === 'clumsy'; // clumsy: reacts late, oversteers, uses no turbo
let tight = 0; for (const p of track.p) tight = Math.max(tight, Math.abs(p.bend)); let steep = 0; track.p.forEach((p, i) => { steep = Math.max(steep, Math.abs(track.p[(i + 1) % track.N].y - p.y) / track.step); });
console.log({ length: track.length.toFixed(0) + ' m', tightest: (1 / tight).toFixed(0) + ' m', steepest: (steep * 100).toFixed(0) + ' %' });
let won = 0; const T = [], drive = [], foot = [], hits = [], ev = {}; let far = 0, top = 0;
for (let seed = FROM; seed <= TO; seed++) {
  const r = new Race(track, seed); r.start(); let push = 0;
  while (r.active) {
    const a = r.me, b = r.them; let input = {};
    if (r.phase === 'drive') {
      far = Math.max(far, r.gap); let aim = b.d > 0 ? b.d - 2.6 : b.d + 2.6; // the inside, to push them outwards
      if (IDLE) aim = 0; else if (Math.abs(r.gap) < 3.4) push += 1 / 60; else push = 0;
      let steer = Math.max(-1, Math.min(1, (aim - a.d) * 0.5 - a.psi * 3 + track.at(a.s + 8).bend * 8));
      if (push > 0.25) steer = b.d > a.d ? 1 : -1;
      if (CLUMSY) { r.lag ||= []; r.lag.push(Math.abs(steer) < 0.3 ? 0 : Math.sign(steer)); steer = r.lag.length > 18 ? r.lag.shift() : 0; }
      input = { steer, gas: !IDLE || r.gap > 14, brake: false, turbo: !CLUMSY && r.gap > 12, throw: !CLUMSY && r.gap < 20 && r.gap > 0 && r.t % 3 < 0.02, horn: r.t % 9 < 0.02, tap: r.t % 0.5 < 0.02 }; top = Math.max(top, a.h);
    } else if (r.phase === 'foot') { const o = r.olivier, u = r.ouou, L = r.distance; input = { x: (u.x - o.x) / L, z: (u.z - o.z) / L, sprint: true, lunge: L < 2 }; if (r.t > 60) { console.log('foot stuck', seed); break; } }
    const p = r.phase, t = r.t; r.update(1 / 60, input); if (p === 'drive' && r.phase !== 'drive') drive.push(t); if (p === 'foot' && r.phase === 'won') foot.push(t);
    for (const k of ['s', 'd', 'v', 'psi', 'h']) if (!Number.isFinite(a[k]) || !Number.isFinite(b[k])) throw new Error('NaN ' + k);
    for (const e of r.events) ev[e.type] = (ev[e.type] || 0) + 1; r.events.length = 0;
    if (r.phase === 'spin' && r.t > 15) { console.log('spin stuck', seed, a, b); break; }
  }
  if (r.phase === 'won') { won++; T.push(r.elapsed); hits.push(r.hits); }
}
const mid = (l) => (l.sort((a, b) => a - b), l.length ? `${l[0].toFixed(1)} / ${l[l.length >> 1].toFixed(1)} / ${l.at(-1).toFixed(1)}` : '-');
console.log({ won, of: TO - FROM + 1, total: mid(T), drive: mid(drive), foot: mid(foot), hits: mid(hits), biggestGap: far.toFixed(0), highest: top.toFixed(1) + ' m' }, JSON.stringify(ev));
