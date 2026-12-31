// node test/match.mjs FROM TO [good|slow|still]: a simple player plays the match many times as Olivier.
// "good" tackles between Adrien's tricks and shoots at the open corner; "slow" tackles at random and shoots anywhere; "still" never moves and must lose.
import { Match, SIDE, inside } from '../src/match.js';
const [FROM, TO] = [Number(process.argv[2] || 1), Number(process.argv[3] || 40)], KIND = process.argv[4] || 'good', DT = 1 / 60;
let won = 0, lost = 0; const T = [], ev = {}, add = (k) => { ev[k] = (ev[k] || 0) + 1; };
for (let seed = FROM; seed <= TO; seed++) {
  const m = new Match(seed); m.start(); let n = 0, cool = 0, last = 0, tried = 0, clear = true;
  while (m.active) {
    if (++n > 60 * 900) throw new Error(`stuck in ${m.phase}, ball ${m.ball.owner}, seed ${seed}`);
    const input = { x: 0, y: 0, act: false, pass: false }, o = m.olivier, b = m.ball; cool -= DT;
    const to = (x, z) => { const L = Math.hypot(x - o.x, z - o.z); if (L > 0.3) { input.x = (x - o.x) / L; input.y = -(z - o.z) / L; } };
    if (KIND !== 'still' && m.phase === 'play') {
      if (b.owner === 'olivier') {
        if (KIND === 'slow' && !tried && seed % 3 === 0) { input.pass = true; tried = 1; }
        if (!m.clear) { to(o.x, 20); if (seed % 5 === 0 && n % 90 === 0) input.act = true; } else if (o.state === 'aim') input.x = m.mathieu.x > 0 || KIND === 'slow' ? -1 : 1; else if (Math.hypot(o.x, o.z) > 14) to(0, 9); else { input.x = m.mathieu.x > 0 || KIND === 'slow' ? -1 : 1; input.act = true; }
      } else if (!b.owner || SIDE[b.owner] === 'blue') { tried = 0; to(b.x + b.vx * 0.2, b.z + b.vz * 0.2); const d = Math.hypot(b.x - o.x, b.z - o.z); if (cool < 0 && b.owner && d < 2.4 && (KIND === 'slow' ? m.R() < 0.02 : m.adrien.trick <= 0 && m.adrien.next > 0.3)) { input.act = true; cool = 0.8; } }
    }
    m.update(DT, input);
    for (const k of [...Object.keys(SIDE), 'mathieu', 'ball']) if (!Number.isFinite(m[k].x + m[k].z)) throw new Error('NaN ' + k + ' ' + m.phase);
    for (const e of m.events) {
      add(e.type === 'goal' || e.type === 'throw' ? `${e.type}-${e.by || e.to}` : e.type === 'shot' ? 'shot-' + e.by : e.type);
      if (e.type === 'shot' && !clear) throw new Error('shot before leaving the penalty area, seed ' + seed); if (e.type === 'shot' && e.by === 'adrien') throw new Error('Adrien never shoots');
      if (e.type === 'pass' && e.by === 'adrien') throw new Error('Adrien never passes'); if (e.type === 'turnover' && e.clear !== !inside(b)) throw new Error('rule');
    }
    clear = m.clear; m.events.length = 0;
  }
  m.phase === 'won' ? won++ : lost++; T.push(m.elapsed);
}
T.sort((a, b) => a - b); if ((ev.jai || 0) < (ev['shot-ouou'] || 0)) throw new Error('every shot of OuOu needs its shout');
console.log(KIND, { won, lost, shortest: T[0].toFixed(0) + ' s', middle: T[T.length >> 1].toFixed(0) + ' s', longest: T.at(-1).toFixed(0) + ' s' }, JSON.stringify(ev));
