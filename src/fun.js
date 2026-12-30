// The fun on the race road: ramps, box pyramids and croissants. Places and rules only; stunts.js draws them.
export const RAMP = { long: 6, high: 0.9, half: 2.1 };
export const SLOPE = RAMP.high / RAMP.long;
const G = 13;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sign = (v) => (v < 0 ? -1 : 1);

export const RAMPS = [[98, 1.9], [436, -1.9], [642, 1.9], [882, -1.9], [1122, 1.9]].map(([s, d]) => ({ s, d }));
export const STACKS = [[172, -2.4], [262, 2.3], [540, -2.2], [716, 2.4], [958, 2.2], [1050, -2.4]].map(([s, d]) => ({ s, d }));
// Rows on the road, and an arc in the air behind each ramp
export const SNACKS = [
  ...[[62, 0.5], [350, -1.5], [585, 1.5], [800, -1], [1000, 0.5]].flatMap(([s, d]) => [0, 1, 2].map((i) => ({ s: s + i * 5, d, h: 0.75 }))),
  ...RAMPS.flatMap((r) => [[13, 2.5], [18, 2.9], [23, 2.8]].map(([o, h]) => ({ s: r.s + o, d: r.d, h }))),
];
/** Distance along a closed road from b to a, the short way round. */
export const along = (a, b, L) => (((a - b + L / 2) % L) + L) % L - L / 2;

/** Ramps and flight for one car. Returns 'jump', 'land', 'side' or null. */
export function lift(c, dt, L) {
  if (c.ramp) { // driving up
    const ds = along(c.s, c.ramp.s, L), dd = c.d - c.ramp.d;
    if (ds >= 0 && ds < RAMP.long && Math.abs(dd) < RAMP.half) { c.h = ds * SLOPE; c.vz = 0; c.tilt = Math.atan(SLOPE); return null; }
    const top = ds >= RAMP.long; c.vz = top ? c.v * SLOPE : 0; c.ramp = null; c.fly = c.h > 0.05; c.air = 0; return top && c.v > 12 ? 'jump' : null;
  }
  if (c.fly) {
    c.air += dt; c.vz -= G * dt; c.h += c.vz * dt; c.tilt += (Math.atan2(c.vz, Math.max(10, c.v)) * 0.9 - c.tilt) * (1 - Math.exp(-6 * dt));
    if (c.spin) { c.spin.t += dt; c.roll = Math.min(1, c.spin.t / c.spin.T) * Math.PI * 2 * c.spin.way; if (c.spin.t >= c.spin.T) { c.spin = null; c.roll = 0; } }
    if (c.h > 0) return null;
    c.h = 0; c.fly = false; c.spin = null; c.roll = 0; c.fall = -c.vz; c.vz = 0; return 'land';
  }
  c.tilt *= Math.exp(-14 * dt);
  for (const r of RAMPS) {
    const ds = along(c.s, r.s, L), dd = c.d - r.d, side = sign(dd), outer = side === sign(r.d); if (ds < -9 || ds > RAMP.long + 2 || Math.abs(dd) > 3) continue;
    if (ds < 0) { const to = Math.abs(dd) < 2 || outer ? side * Math.min(Math.abs(dd), 1.1) : side * 3; c.d += (r.d + to - c.d) * (1 - Math.exp(-7 * dt)); } // a wheel's width decides: up the ramp, or past it
    else if (ds < 2 && Math.abs(dd) < 1.5) { c.ramp = r; return null; }
    else { c.d += side * Math.min(3 - Math.abs(dd), 12 * dt); return Math.abs(dd) < 2.6 ? 'side' : null; }
  }
  return null;
}
/** Seconds until a flying car lands. */
export const airLeft = (c) => (c.vz + Math.sqrt(Math.max(0, c.vz * c.vz + 2 * G * c.h))) / G;
export { clamp, sign };
