// node test/match.mjs FROM TO [slow|still]: a simple goalkeeper plays the match many times.
// It sees the shot 0.3 s late and dives once. "slow" reacts much later; "still" never moves and must lose.
import { Match, GOAL } from '../src/match.js';
const [FROM, TO] = [Number(process.argv[2] || 1), Number(process.argv[3] || 40)], KIND = process.argv[4] || 'good', LATE = KIND === 'slow' ? 0.5 : 0.3;
let won = 0, lost = 0; const T = [], ev = {}, kinds = {};
for (let seed = FROM; seed <= TO; seed++) {
  const m = new Match(seed); m.start(); let n = 0, done = false;
  while (m.active) {
    if (++n > 60 * 600) throw new Error('stuck in ' + m.phase + ', seed ' + seed);
    const input = { x: 0, dive: false }, o = m.olivier;
    if (KIND !== 'still') {
      if (m.phase === 'shot' && m.t > LATE) { const d = m.target.x - o.x; if (Math.abs(d) > 0.5) input.x = -Math.sign(d); if (!done && (Math.abs(d) > 0.6 || m.target.y > 2)) { input.dive = true; done = true; } }
      if (m.phase !== 'shot') { done = false; if (!['hold', 'caught'].includes(m.phase) && Math.abs(o.x) > 0.15) input.x = Math.sign(o.x) * 0.5; }
    }
    if (m.phase === 'hold') { input.x = seed % 2 ? -1 : 1; input.dive = m.t > 0.5; }
    m.update(1 / 60, input);
    for (const k of ['olivier', 'ouou', 'adrien', 'jerome', 'lucas', 'ball']) if (!Number.isFinite(m[k].x + m[k].z)) throw new Error('NaN ' + k + ' ' + m.phase);
    for (const e of m.events) { ev[e.type] = (ev[e.type] || 0) + 1; if (e.kind && e.type === 'dribble') kinds[e.kind] = (kinds[e.kind] || 0) + 1; } m.events.length = 0;
  }
  m.phase === 'won' ? won++ : lost++; T.push(m.elapsed);
}
T.sort((a, b) => a - b); if (ev.jai !== ev.shot) throw new Error('every shot needs its shout');
console.log(KIND, { won, lost, shortest: T[0].toFixed(0) + ' s', middle: T[T.length >> 1].toFixed(0) + ' s', longest: T.at(-1).toFixed(0) + ' s' }, JSON.stringify(ev), JSON.stringify(kinds));
