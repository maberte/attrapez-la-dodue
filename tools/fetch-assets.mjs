// Downloads every file in assets-manifest.json into raw-assets/. Files already there with the right size are skipped.
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'raw-assets');
const ALLOWED = new Set(['tevy.dev', 'raw.githubusercontent.com', 'dl.polyhaven.org']);
const list = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'assets-manifest.json')));
let done = 0; const failed = [], queue = [...list];
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let a; (a = queue.shift());) {
    const dest = path.resolve(out, a.dest);
    if (!dest.startsWith(out + path.sep) || !ALLOWED.has(new URL(a.url).host)) { failed.push(a.dest + ' (refused path or host)'); continue; }
    if (fs.existsSync(dest) && fs.statSync(dest).size === a.size) { done++; continue; }
    for (let t = 1; ; t++) {
      try {
        const r = await fetch(a.url, { headers: { 'User-Agent': 'game-asset-fetch' } });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const b = Buffer.from(await r.arrayBuffer());
        if (b.length !== a.size) throw new Error(`size ${b.length}, expected ${a.size}`);
        fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, b); done++; break;
      } catch (e) { if (t === 3) { failed.push(`${a.dest}: ${e.message}`); break; } }
    }
  }
}));
console.log(`${done} of ${list.length} files ready`); if (failed.length) { console.log(failed.join('\n')); process.exitCode = 1; }
