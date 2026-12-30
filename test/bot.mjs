// node test/bot.mjs FROM TO [pat|dog]: with "pat", the bot goes for Pat first; with "dog", it only follows Suzie's search.
// A simple bot plays the game many times: proves OuOu can be reached, runs, and can be caught.
import { buildLayout } from '../src/layout.js';
import { Game } from '../src/game.js';
const layout = buildLayout();
const kinds = {}; for (const i of layout.items) kinds[i.type] = (kinds[i.type] || 0) + 1;
const PAT = process.argv[4] === 'pat'; const DOG = process.argv[4] === 'dog'; let leash = 0, suzieFar = 0, suzieTime = 0;
let won = 0, bare = 0, thrown = 0; const times = [], ev = {}; let stuck = 0; const [FROM, TO] = [Number(process.argv[2] || 1), Number(process.argv[3] || 10)], N = TO - FROM + 1;
for (let s = FROM; s <= TO; s++) {
  const g = new Game(layout, s); g.start();
  let path = null, pi = 0, re = 0, still = 0;
  while (g.phase !== 'won' && g.phase !== 'lost') {
    if (g.phase === 'caught') { g.nextRound(); re = 0; }
    const o = g.olivier, u = PAT && g.patFree ? g.pat : g.ouou;
    re -= 1 / 60;
    if (re <= 0) {
      re = 0.5;
      // Knows only what a player knows: the trail, or OuOu when in view
      const t = DOG && !u.seen ? g.suzie : u.seen || u === g.pat ? u : g.croissants.length ? g.croissants.reduce((a, c) => Math.hypot(c.x - o.x, c.z - o.z) < Math.hypot(a.x - o.x, a.z - o.z) ? c : a) : u;
      const p = g.nav.path(o.x, o.z, t.x, t.z); path = p ? [...p.pts.slice(1), t] : [t]; pi = 0;
    }
    let t = path[pi]; if (t && pi < path.length - 1 && Math.hypot(t.x - o.x, t.z - o.z) < 0.6) t = path[++pi];
    const dx = t.x - o.x, dz = t.z - o.z, L = Math.hypot(dx, dz) || 1;
    g.update(1 / 60, { x: dx / L, z: dz / L, sprint: u.seen, sneak: false, lunge: u.seen && Math.hypot(u.x - o.x, u.z - o.z) < 2.4, bait: false, seek: DOG && !g.suzie.search && !(u.seen && u.state !== 'hidden') });
    if (g.suzie.search) leash = Math.max(leash, Math.hypot(g.suzie.x - o.x, g.suzie.z - o.z));
    suzieTime++; const dog = Math.hypot(g.suzie.x - o.x, g.suzie.z - o.z); if (dog > 6) suzieFar++; if (!Number.isFinite(dog)) throw new Error('Suzie NaN');
    if (!(Number.isFinite(u.x) && Number.isFinite(o.x))) throw new Error('NaN');
    for (const e of g.events) ev[e.type] = (ev[e.type] || 0) + 1; g.events.length = 0;
    if (o.real < 0.05 && o.state === 'move') { if (++still === 300) { stuck++; console.log('STUCK seed', s, 'olivier', o.x.toFixed(2), o.z.toFixed(2), 'target', JSON.stringify(t), 'step', pi, 'of', path.length, 'ouou', u.state, u.x.toFixed(2), u.z.toFixed(2)); break; } } else still = 0;
  }
  thrown += g.thrown; if (g.thrown === 6) bare++;
  if (g.phase === 'won') { won++; times.push(g.elapsed); }
}
times.sort((a, b) => a - b);
console.log({ won, of: N, fastest: times[0], median: times[times.length >> 1], slowest: times.at(-1), botStuck: stuck, thrownPerGame: (thrown / N).toFixed(1), downToBoxers: bare, searchFarthest: leash.toFixed(2) + ' m', suzieFar: (suzieFar / suzieTime * 100).toFixed(2) + ' % of the time over 6 m away' }, JSON.stringify(ev));
