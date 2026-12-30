// Makes the texture of what OuOu wears under his clothes. Run: node tools/build-under.mjs
import fs from 'node:fs'; import sharp from 'sharp'; import { underBody2 } from './restyle.mjs';
const b = fs.readFileSync('raw-assets/rocketbox/m002_body_color.tga'), w = b.readUInt16LE(12), h = b.readUInt16LE(14), c = b[16] / 8, o = 18 + b[0], d = Buffer.alloc(w * h * 3);
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = o + ((b[17] & 32 ? y : h - 1 - y) * w + x) * c, k = (y * w + x) * 3; d[k] = b[i + 2]; d[k + 1] = b[i + 1]; d[k + 2] = b[i]; }
await underBody2(d);
for (const [dir, size] of [['assets', 2048], ['assets-lite', 1024]]) { const f = `public/${dir}/models/ouou_under.webp`; await sharp(d, { raw: { width: w, height: h, channels: 3 } }).resize(size).webp({ quality: 84 }).toFile(f); console.log(f, fs.statSync(f).size); }
