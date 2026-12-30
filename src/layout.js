// The park: where everything stands. Pure data, no rendering, so it can be tested in Node.
export const HALF = 52; // the playable park is a 104 m square

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (t) => t * t * (3 - 2 * t);
const hash = (x, z) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), u = smooth(x - xi), v = smooth(z - zi);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export const COTTAGE = { x: 6, z: -8, w: 11, d: 8 };

export function heightAt(x, z) {
  let h = (noise(x * 0.035 + 7, z * 0.035 + 3) - 0.5) * 4.2 + (noise(x * 0.11, z * 0.11) - 0.5) * 0.7;
  // Level ground under the ruined cottage
  const dc = Math.hypot((x - COTTAGE.x) / 11, (z - COTTAGE.z) / 9);
  const k = smooth(Math.min(1, Math.max(0, (dc - 0.7) / 0.9)));
  h *= k;
  // Hills outside the wall close off the horizon
  const out = Math.max(Math.abs(x), Math.abs(z)) - HALF - 3;
  if (out > 0) h += Math.min(9, out * out * 0.012);
  return h;
}

// Dirt paths as polylines; used for ground colour and to keep them free of plants.
export const PATHS = [
  [[0, 50], [-2, 34], [-10, 22], [-6, 8], [4, 0], [6, -3]],
  [[-10, 22], [-28, 16], [-40, 2], [-34, -20], [-18, -34], [0, -30], [6, -14]],
  [[4, 0], [22, 6], [36, 20], [28, 38], [8, 40], [-2, 34]],
  [[22, 6], [38, -10], [32, -34], [12, -40], [0, -30]],
];
export function pathDistance(x, z) {
  let best = 1e9;
  for (const p of PATHS)
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1];
      const dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
  return best;
}

/**
 * items:     {type, x, z, rot, scale}   things to draw
 * circles:   {x, z, r, h}               solid obstacles; h is how high they block the view
 * boxes:     {x, z, hw, hd, rot, h}     solid oriented boxes (walls, tables)
 * hideSpots: {x, z, name}               places OuOu can crouch
 */
export function buildLayout(seed = 7) {
  const R = rng(seed);
  const items = [], circles = [], boxes = [], hideSpots = [];
  const taken = [];
  const free = (x, z, r) => taken.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + r);
  const take = (x, z, r) => taken.push({ x, z, r });
  const put = (type, x, z, scale = 1, rot = R() * Math.PI * 2) => items.push({ type, x, z, rot, scale });
  const place = (tries, margin, r, onPath, fn) => {
    for (let i = 0; i < tries; i++) {
      const x = (R() * 2 - 1) * (HALF - margin), z = (R() * 2 - 1) * (HALF - margin);
      if (pathDistance(x, z) < onPath || !free(x, z, r)) continue;
      take(x, z, r);
      fn(x, z);
      return true;
    }
    return false;
  };

  take(0, 48, 5); // Olivier's starting point

  // Ruined cottage: four walls with gaps
  const c = COTTAGE;
  take(c.x, c.z, 9);
  const wall = (x, z, len, rot, h) => boxes.push({ x, z, hw: len / 2, hd: 0.25, rot, h, kind: 'wall' });
  wall(c.x - 3.6, c.z + c.d / 2, 3.8, 0, 2.7);
  wall(c.x + 3.3, c.z + c.d / 2, 4.4, 0, 2.2);
  wall(c.x, c.z - c.d / 2, 6, 0, 2.9);
  wall(c.x - c.w / 2, c.z, c.d, Math.PI / 2, 2.9);
  wall(c.x + c.w / 2, c.z + 1.7, 4.6, Math.PI / 2, 1.9);
  wall(c.x + 1.2, c.z - 1.6, 3.4, Math.PI / 2, 2.2);
  hideSpots.push({ x: c.x + 3, z: c.z - 2.2, name: 'cottage' });

  // Low garden walls
  for (const [x, z, len, rot] of [[-22, 28, 9, 0.3], [24, 24, 10, -0.9], [-24, -10, 9, 1.2], [20, -24, 11, 0.4], [-8, -18, 7, 0.1], [40, 0, 8, 1.5]]) {
    boxes.push({ x, z, hw: len / 2, hd: 0.28, rot, h: 1.35, kind: 'lowwall' });
    take(x, z, len / 2 + 0.6);
    hideSpots.push({ x: x - Math.sin(rot) * 1.1, z: z - Math.cos(rot) * 1.1, name: 'low wall' });
  }

  // Large trees
  for (let i = 0; i < 34; i++)
    place(60, 4, 3.6, 2.6, (x, z) => {
      const s = 0.85 + R() * 0.4;
      put(R() < 0.55 ? 'treeA' : 'treeB', x, z, s);
      circles.push({ x, z, r: 0.42 * s, h: 4 });
    });

  // Thickets: a ring of bushes with a hollow in the middle to hide in
  for (let i = 0; i < 13; i++)
    place(80, 7, 3.4, 3, (x, z) => {
      const open = R() * Math.PI * 2, n = 7;
      for (let k = 0; k < n; k++) {
        const a = open + 1.15 + (k / (n - 1)) * (Math.PI * 2 - 2.3);
        const bx = x + Math.cos(a) * 1.9, bz = z + Math.sin(a) * 1.9;
        put(['shrubA', 'shrubB', 'shrubC'][Math.floor(R() * 3)], bx, bz, 1.4 + R() * 0.4);
        circles.push({ x: bx, z: bz, r: 0.62, h: 1.3 });
      }
      hideSpots.push({ x, z, name: 'thicket' });
    });

  // Boulders
  for (let i = 0; i < 9; i++)
    place(60, 5, 2.4, 2.4, (x, z) => {
      const s = 1 + R() * 0.45;
      put('boulder', x, z, s);
      circles.push({ x, z, r: 1.05 * s, h: 1.4 });
      const a = R() * Math.PI * 2;
      hideSpots.push({ x: x + Math.cos(a) * (1.05 * s + 0.65), z: z + Math.sin(a) * (1.05 * s + 0.65), name: 'boulder' });
    });

  // Picnic area, benches, barrels, crates
  for (const [x, z, rot] of [[14, 12, 0.4], [18, 16, 1.3], [11, 17, -0.3], [-18, 8, 0.9]]) {
    put('picnic', x, z, 1, rot);
    boxes.push({ x, z, hw: 1.05, hd: 1.4, rot, h: 0.7, kind: 'prop' });
    take(x, z, 2);
  }
  for (const [x, z, rot] of [[-4, 24, 0.4], [30, 12, 2.2], [-34, 12, 1.2], [10, -34, 0.2]]) {
    put('bench', x, z, 1, rot);
    boxes.push({ x, z, hw: 0.8, hd: 0.35, rot, h: 0.6, kind: 'prop' });
    take(x, z, 1.4);
  }
  for (const [x, z] of [[-3, -5], [16, -13], [-30, -26], [33, 30]]) {
    for (const [dx, dz] of [[0, 0], [0.85, 0.1], [0.4, 0.8]]) {
      put('barrel', x + dx, z + dz, 1);
      circles.push({ x: x + dx, z: z + dz, r: 0.42, h: 1.0 });
    }
    put('crate', x - 0.95, z + 0.3, 1, 0.3);
    circles.push({ x: x - 0.95, z: z + 0.3, r: 0.45, h: 0.6 });
    take(x, z, 2);
    hideSpots.push({ x: x + 0.3, z: z - 1.1, name: 'barrels' });
  }
  put('gnome', c.x - 1, c.z + 5.4, 1, 0);

  // Small solid things
  for (let i = 0; i < 12; i++) place(40, 4, 1.4, 2, (x, z) => { put('stump', x, z, 0.9 + R() * 0.4); circles.push({ x, z, r: 0.5, h: 0.4 }); });
  for (let i = 0; i < 5; i++) place(40, 6, 2.6, 2.6, (x, z) => { const rot = R() * 6.28; put('log', x, z, 1, rot); boxes.push({ x, z, hw: 1.8, hd: 0.25, rot, h: 0.4, kind: 'prop' }); });
  for (let i = 0; i < 16; i++) place(40, 3, 1.6, 1.8, (x, z) => put(R() < 0.5 ? 'rocksA' : 'rocksB', x, z, 0.7 + R() * 0.6));

  // Loose bushes: they hide things but only slow you down, they are not solid
  for (let i = 0; i < 60; i++) place(30, 2, 0.9, 1.9, (x, z) => put(['shrubA', 'shrubB', 'shrubC'][Math.floor(R() * 3)], x, z, 0.7 + R() * 0.5));

  // Trees and bushes outside the wall
  for (let i = 0; i < 150; i++) {
    const side = Math.floor(R() * 4), t = (R() * 2 - 1) * (HALF + 14), d = HALF + 4 + R() * 16;
    const [x, z] = [[t, d], [t, -d], [d, t], [-d, t]][side];
    put(R() < 0.5 ? 'treeA' : 'treeB', x, z, 0.9 + R() * 0.6);
    put(['shrubA', 'shrubB', 'shrubC'][i % 3], x + R() * 5 - 2.5, z + R() * 5 - 2.5, 1 + R() * 0.8);
  }

  // Ground cover, in loose patches
  const patch = (types, patches, each, spread) => {
    for (let i = 0; i < patches; i++) {
      const cx = (R() * 2 - 1) * (HALF - 3), cz = (R() * 2 - 1) * (HALF - 3);
      for (let k = 0; k < each; k++) {
        const x = cx + (R() + R() - 1) * spread, z = cz + (R() + R() - 1) * spread;
        const inHouse = Math.abs(x - c.x) < c.w / 2 && Math.abs(z - c.z) < c.d / 2;
        if (pathDistance(x, z) < 1.5 || inHouse || Math.max(Math.abs(x), Math.abs(z)) > HALF - 1 || circles.some((q) => Math.hypot(q.x - x, q.z - z) < q.r * 0.8)) continue;
        put(types[Math.floor(R() * types.length)], x, z, 0.7 + R() * 0.7);
      }
    }
  };
  patch(['fernA', 'fernB'], 26, 6, 2.6);
  patch(['weed'], 30, 9, 3);
  patch(['dandelion'], 26, 10, 4);
  patch(['periwinkle'], 24, 8, 2);

  return { items, circles, boxes, hideSpots, start: { x: 0, z: 46 } };
}

/** Collision, line of sight and path-finding over a layout. */
export class Nav {
  constructor(layout) {
    this.l = layout;
    this.n = HALF * 2;
    this.blocked = new Uint8Array(this.n * this.n);
    for (let j = 0; j < this.n; j++)
      for (let i = 0; i < this.n; i++) {
        const p = this.center(i, j);
        const q = this.resolve(p.x, p.z, 0.4);
        const edge = i < 1 || j < 1 || i > this.n - 2 || j > this.n - 2;
        if (edge || Math.hypot(q.x - p.x, q.z - p.z) > 0.12) this.blocked[j * this.n + i] = 1;
      }
  }
  center(i, j) { return { x: i - HALF + 0.5, z: j - HALF + 0.5 }; }
  cell(x, z) {
    const f = (v) => Math.max(0, Math.min(this.n - 1, Math.floor(v + HALF)));
    return [f(x), f(z)];
  }

  /** Pushes a body of radius r out of anything solid. */
  resolve(x, z, r) {
    for (let pass = 0; pass < 2; pass++) {
      for (const c of this.l.circles) {
        const dx = x - c.x, dz = z - c.z, m = c.r + r, d2 = dx * dx + dz * dz;
        if (d2 < m * m) {
          const d = Math.sqrt(d2) || 1e-4;
          x = c.x + (dx / d) * m; z = c.z + (dz / d) * m;
        }
      }
      for (const b of this.l.boxes) {
        const cs = Math.cos(b.rot), sn = Math.sin(b.rot);
        const dx = x - b.x, dz = z - b.z;
        const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; // matches a three.js rotation.y
        const qx = Math.max(-b.hw, Math.min(b.hw, lx)), qz = Math.max(-b.hd, Math.min(b.hd, lz));
        let ox = lx - qx, oz = lz - qz, nx = lx, nz = lz;
        const d = Math.hypot(ox, oz);
        if (d >= r) continue;
        if (d > 1e-5) { nx = qx + (ox / d) * r; nz = qz + (oz / d) * r; }
        else if (b.hw - Math.abs(lx) < b.hd - Math.abs(lz)) nx = Math.sign(lx || 1) * (b.hw + r);
        else nz = Math.sign(lz || 1) * (b.hd + r);
        x = b.x + nx * cs + nz * sn; z = b.z - nx * sn + nz * cs;
      }
    }
    const lim = HALF - 0.6;
    return { x: Math.max(-lim, Math.min(lim, x)), z: Math.max(-lim, Math.min(lim, z)) };
  }

  /** Can someone at a see someone at b? Only things taller than minH block the view. */
  sees(ax, az, bx, bz, minH = 1.0) {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1e-6;
    for (const c of this.l.circles) {
      if (c.h < minH) continue;
      const t = ((c.x - ax) * dx + (c.z - az) * dz) / (L * L);
      if (t <= 0 || t >= 1) continue;
      if (Math.hypot(ax + dx * t - c.x, az + dz * t - c.z) < c.r) return false;
    }
    for (const b of this.l.boxes) {
      if (b.h < minH) continue;
      const cs = Math.cos(b.rot), sn = Math.sin(b.rot);
      const lo = (x, z) => [(x - b.x) * cs - (z - b.z) * sn, (x - b.x) * sn + (z - b.z) * cs];
      const [px, pz] = lo(ax, az), [qx, qz] = lo(bx, bz);
      let t0 = 0, t1 = 1, hit = true;
      for (const [p, d, h] of [[px, qx - px, b.hw], [pz, qz - pz, b.hd]]) {
        if (Math.abs(d) < 1e-9) { if (Math.abs(p) > h) hit = false; continue; }
        const a = (-h - p) / d, e = (h - p) / d;
        t0 = Math.max(t0, Math.min(a, e)); t1 = Math.min(t1, Math.max(a, e));
      }
      if (hit && t0 < t1) return false;
    }
    return true;
  }

  /** Nearest walkable cell on the same side of any wall as the point itself. */
  nearestFree(px, pz) {
    const [i, j] = this.cell(px, pz);
    if (!this.blocked[j * this.n + i]) return [i, j];
    let any = null;
    for (let r = 1; r < 6; r++) {
      let best = null, bd = 1e9;
      for (let b = -r; b <= r; b++)
        for (let a = -r; a <= r; a++) {
          const x = i + a, y = j + b;
          if (x < 0 || y < 0 || x >= this.n || y >= this.n) continue;
          if (this.blocked[y * this.n + x]) continue;
          any ||= [x, y];
          const c = this.center(x, y), d = Math.hypot(c.x - px, c.z - pz);
          if (d < bd && this.sees(px, pz, c.x, c.z, 0)) { bd = d; best = [x, y]; }
        }
      if (best) return best;
    }
    return any || [i, j];
  }

  /** A* on a 1 m grid. avoid = {x, z} makes the route bend away from that point. */
  path(ax, az, bx, bz, avoid = null) {
    const n = this.n;
    const [si, sj] = this.nearestFree(ax, az);
    const [ei, ej] = this.nearestFree(bx, bz);
    const start = sj * n + si, end = ej * n + ei;
    const g = new Float32Array(n * n).fill(Infinity), from = new Int32Array(n * n).fill(-1), done = new Uint8Array(n * n);
    const heap = [];
    const push = (f, k) => {
      let i = heap.push([f, k]) - 1;
      while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) {
          let m = i; const l = 2 * i + 1, r = l + 1;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]]; i = m;
        }
      }
      return top;
    };
    g[start] = 0; push(0, start);
    while (heap.length) {
      const [, k] = pop();
      if (done[k]) continue;
      done[k] = 1;
      if (k === end) break;
      const ci = k % n, cj = (k / n) | 0;
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          if (!a && !b) continue;
          const i = ci + a, j = cj + b;
          if (i < 0 || j < 0 || i >= n || j >= n) continue;
          const q = j * n + i;
          if (this.blocked[q] || done[q]) continue;
          if (a && b && (this.blocked[cj * n + i] || this.blocked[j * n + ci])) continue;
          let cost = a && b ? 1.414 : 1;
          if (avoid) {
            const p = this.center(i, j), d = Math.hypot(p.x - avoid.x, p.z - avoid.z);
            if (d < 9) cost += (9 - d) * 1.6;
          }
          if (g[k] + cost < g[q]) { g[q] = g[k] + cost; from[q] = k; push(g[q] + Math.hypot(i - ei, j - ej), q); }
        }
    }
    if (from[end] < 0 && end !== start) return null;
    const pts = [];
    for (let k = end; k >= 0; k = from[k]) pts.push(this.center(k % n, (k / n) | 0));
    pts.reverse();
    let length = 0;
    for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    return { pts, length };
  }
}
