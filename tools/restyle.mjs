// Olivier's look, painted by hand over the stock Rocketbox textures: shaved head, reddish-brown beard,
// brown eyes, navy zip jacket with a white fleece lining over a white polo collar.
// Coordinates are on a 1024 grid; the textures are 2048.
import sharp from 'sharp'; import { rng, noise } from '../src/layout.js';
const N = 2048, R = rng(11);
const mirror = '<g transform="translate(1024 0) scale(-1 1)">', two = (s) => `<g>${s}</g>${mirror}${s}</g>`;
async function mask(shapes, blur = 0) {
  let s = sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}" viewBox="0 0 1024 1024"><g fill="#fff" stroke="none">${shapes}</g></svg>`)).flatten({ background: '#000' });
  if (blur) s = sharp(await s.png().toBuffer()).blur(blur);
  return s.toColourspace('b-w').raw().toBuffer();
}
const mix = (d, i, c, k) => { for (let q = 0; q < 3; q++) d[i * 3 + q] = Math.max(0, Math.min(255, d[i * 3 + q] * (1 - k) + c[q] * k)); };
const lum = (d, i) => d[i * 3] * 0.3 + d[i * 3 + 1] * 0.59 + d[i * 3 + 2] * 0.11;
const flat = (d, m, amount = 1) => { for (let i = 0; i < N * N; i++) if (m[i]) mix(d, i, [128, 128, 255], (m[i] / 255) * amount); };

const SCALP = two('<path d="M0 0H512V112L478 142L440 156L352 158L336 215L330 300L328 398L296 396L288 318L240 298L192 316L172 380L172 450L120 520L60 575H0Z"/>');
const BEARD = '<path d="M296 296L330 296Q334 372 364 402Q398 440 440 424Q452 384 484 374Q512 368 540 374Q572 384 584 424Q626 440 662 408Q690 372 694 296L728 296Q730 420 716 468Q680 540 600 556Q512 574 424 556Q344 540 308 468Q294 420 296 296Z"/>';
const LIPS = '<path fill="#000" d="M456 414Q484 398 512 402Q540 398 568 414Q540 438 512 438Q484 438 456 414Z"/>';

/** head: {color, normal, spec} as raw RGB buffers of 2048 x 2048. Returns the beard mask, which also gives the beard some volume. */
export async function restyleHead({ color, normal, spec }) {
  const scalp = await mask(SCALP, 16), beard = await mask(BEARD + LIPS, 7), hairy = await mask(two('<path d="M0 200Q200 150 335 210L330 398L296 396L288 318L240 298L192 316L172 380L172 450L100 505H0Z"/>'), 26);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, k = scalp[i] / 255;
    if (k) { // bare skin with a faint shadow of shaved hair at the sides
      const n = (noise(x * 0.012, y * 0.012) - 0.5) * 14 + (noise(x * 0.3, y * 0.3) - 0.5) * 9, sh = (hairy[i] / 255) * (0.13 + 0.16 * (noise(x * 0.55, y * 0.55) > 0.6 ? 1 : 0));
      mix(color, i, [199 + n, 149 + n, 116 + n].map((v, q) => v * (1 - sh * [1, 0.92, 0.85][q])), k); mix(spec, i, [62, 62, 62], k);
    }
  }
  flat(normal, scalp, 0.92);
  // Beard: a soft base, then thousands of short hairs that follow the jaw
  const lines = []; const inside = (x, y) => beard[(Math.round(y * 2) * N + Math.round(x * 2))] || 0;
  for (let i = 0; i < 26000; i++) {
    const x = 290 + R() * 444, y = 312 + R() * 262, b = inside(x, y); if (b < 40 + R() * 150) continue;
    const side = (x - 512) / 200, a = Math.PI / 2 - side * 0.5 + (R() - 0.5) * 0.9, l = 3 + R() * 5, t = R();
    lines.push(`<path stroke="rgb(${58 + t * 84 | 0},${31 + t * 47 | 0},${19 + t * 28 | 0})" stroke-opacity="${(0.45 + R() * 0.45).toFixed(2)}" stroke-width="${(0.45 + R() * 0.5).toFixed(2)}" d="M${x.toFixed(1)} ${y.toFixed(1)}q${(Math.cos(a) * l * 0.5 + R() - 0.5).toFixed(1)} ${(Math.sin(a) * l * 0.5).toFixed(1)} ${(Math.cos(a) * l).toFixed(1)} ${(Math.sin(a) * l).toFixed(1)}"/>`);
  }
  for (let i = 0; i < N * N; i++) if (beard[i]) { mix(color, i, [86, 49, 31], (beard[i] / 255) * 0.72); mix(spec, i, [28, 28, 28], beard[i] / 255); }
  const hair = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}" viewBox="0 0 1024 1024"><g fill="none" stroke-linecap="round">${lines.join('')}</g></svg>`)).raw().toBuffer();
  for (let i = 0; i < N * N; i++) { const a = hair[i * 4 + 3] / 255; if (!a) continue; mix(color, i, [hair[i * 4], hair[i * 4 + 1], hair[i * 4 + 2]], a); const g = (hair[i * 4] - 120) * 0.35; mix(normal, i, [128 + g, 128 + g * 0.5, 235], a * 0.6); }
  // Eyebrows a shade warmer, irises brown
  const brow = await mask(two('<path d="M385 280Q392 244 440 240L490 252L488 270L440 262Z"/>'), 5);
  for (let i = 0; i < N * N; i++) if (brow[i] && lum(color, i) < 120) { const l = lum(color, i); mix(color, i, [l * 1.35, l * 0.95, l * 0.7], (brow[i] / 255) * 0.8); }
  for (let y = 1860; y < 1960; y++) for (let x = 490; x < 590; x++) { const i = y * N + x, r = Math.hypot(x - 538, y - 1910); if (r < 37) { const l = lum(color, i); if (l < 200) mix(color, i, [l * 0.98 + 8, l * 0.6 + 3, l * 0.32], Math.min(1, (37 - r) / 4)); } }
  return [beard, scalp];
}

const TORSO = '<path d="M300 0H724V960H640L590 905H440L390 960H300Z"/>', SLEEVE = two('<path d="M0 440H318V600L290 760H0Z"/>'), FORE = two('<path d="M0 742H262V850Q130 872 0 850Z"/>');
const OPEN = '<path d="M478 462L512 660L548 462Z"/>'; // the jacket is unzipped to here
export async function restyleBody({ color, normal, spec }) {
  const cloth = await mask(TORSO + SLEEVE), fore = await mask(FORE, 1.5), tee = await mask('<path d="M430 895H594V1024H430Z"/>'), src = Buffer.from(color);
  const fleece = await mask('<path d="M462 486L468 506L500 640L512 672L524 640L556 506L562 486Z"/>', 3);
  const inner = await mask('<path d="M486 470L486 500L512 610L540 500L540 470Z"/>', 2), collar = await mask('<path d="M372 846H652V912H588L560 906Q512 900 464 906L436 912H372Z"/>', 1.5);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, l = lum(src, i), blue = src[i * 3 + 2] > src[i * 3] + 14 && l > 62;
    const weave = 1 + (noise(x * 0.8, y * 0.8) - 0.5) * 0.12;
    const navy = (s) => { const v = Math.pow(s / 160, 1.7) * weave; return [19 * v + 3, 25 * v + 4, 43 * v + 6]; };
    if (cloth[i] > 128 && (blue || (x > 960 && x < 1100 && y > 1000 && l > 40))) mix(color, i, navy(x > 1000 && x < 1056 && y > 1160 && y < 1720 ? 150 : l), 1);
    if (fore[i]) { const m = 1484 - Math.min(480, Math.max(0, (y - 1484) * 1.4 + 90)), j = Math.round(m) * N + x, s = src[j * 3 + 2] > src[j * 3] ? lum(src, j) : 150; mix(color, i, navy(y > 1668 ? s * 0.86 : s), fore[i] / 255); mix(spec, i, [22, 22, 22], fore[i] / 255); mix(normal, i, [normal[j * 3], normal[j * 3 + 1], normal[j * 3 + 2]], fore[i] / 255); }
    if (tee[i] > 128 && l > 60) mix(color, i, [l * 1.45, l * 1.45, l * 1.43], 1);
    if (fleece[i] && l > 12) { const c = noise(x * 0.11, y * 0.11) * 0.5 + noise(x * 0.27 + 9, y * 0.27) * 0.5; mix(color, i, [232, 228, 218].map((v) => v * (0.72 + 0.34 * c)), fleece[i] / 255); mix(normal, i, [128 + (noise(x * 0.27, y * 0.27) - 0.5) * 110, 128 + (noise(x * 0.27 + 40, y * 0.27) - 0.5) * 110, 225], fleece[i] / 255); mix(spec, i, [12, 12, 12], fleece[i] / 255); }
    if (inner[i] && l > 12) mix(color, i, [226, 227, 228], inner[i] / 255);
    if (collar[i] && l > 12 && blue) mix(color, i, [240, 241, 242].map((v) => v * Math.min(1, 0.55 + l / 330)), collar[i] / 255);
  }
  // Zip: metal teeth from the end of the opening down to the hem
  for (let y = 1310; y < 1722; y++) for (let x = 1002; x < 1046; x++) { const i = y * N + x, d = Math.abs(x - 1024); mix(normal, i, [128, 128, 255], 1); if (d < 5) { const on = (y >> 2) & 1; mix(color, i, on ? [176, 178, 184] : [70, 72, 80], 1); mix(spec, i, [190, 190, 190], 1); } else if (d < 14) mix(color, i, [16, 20, 36], 0.8); }
}

// ---------- OuOu: very short light brown hair with a high hairline, short ginger beard, blue-grey eyes,
// dark navy button-up jacket over a cream T-shirt ----------
/** Draws short hairs inside a mask. dir(x, y) gives their angle; tone(t) their colour for t from 0 (dark) to 1 (light). */
async function hairs(color, normal, m, count, box, dir, len, tone, solid = 0.9) {
  const lines = [], at = (x, y) => m[Math.min(N - 1, Math.round(y * 2)) * N + Math.min(N - 1, Math.round(x * 2))] || 0;
  for (let i = 0; i < count; i++) {
    const x = box[0] + R() * box[2], y = box[1] + R() * box[3]; if (at(x, y) < 40 + R() * 170) continue;
    const a = dir(x, y) + (R() - 0.5) * 0.9, l = len * (0.6 + R() * 0.8);
    lines.push(`<path stroke="rgb(${tone(R()).map(Math.round)})" stroke-opacity="${((0.45 + R() * 0.55) * solid).toFixed(2)}" stroke-width="${(0.4 + R() * 0.5).toFixed(2)}" d="M${x.toFixed(1)} ${y.toFixed(1)}l${(Math.cos(a) * l).toFixed(1)} ${(Math.sin(a) * l).toFixed(1)}"/>`);
  }
  const h = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}" viewBox="0 0 1024 1024"><g fill="none" stroke-linecap="round">${lines.join('')}</g></svg>`), { unlimited: true }).ensureAlpha().raw().toBuffer();
  for (let i = 0; i < N * N; i++) { const a = h[i * 4 + 3] / 255; if (!a) continue; mix(color, i, [h[i * 4], h[i * 4 + 1], h[i * 4 + 2]], a); const g = (h[i * 4] - 130) * 0.3; mix(normal, i, [128 + g, 128 + g * 0.5, 238], a * 0.6); }
}
const OLDHAIR = two('<path d="M0 0H512V178L470 194L420 222L372 256L346 308L312 384L292 384L286 348L246 346L213 362L212 424L170 490L110 474L40 440L0 438Z"/>');
const CROP = two('<path d="M0 0H512V104Q466 104 436 134Q412 160 396 200Q366 236 346 300L322 376L294 376L288 346L246 338L208 356L200 420L160 446L100 446L0 430Z"/>');
const GINGER = '<path d="M298 366L322 366Q332 432 380 446Q432 456 448 424Q452 392 484 380Q512 374 540 380Q572 392 576 424Q592 456 644 446Q692 432 702 366L726 366Q730 440 700 484Q640 540 512 544Q384 540 324 484Q294 440 298 366Z"/>';

export async function restyleHead2({ color, normal, spec }) {
  const old = await mask(OLDHAIR, 9), crop = await mask(CROP, 14), beard = await mask(GINGER + '<path fill="#000" d="M460 414Q484 396 512 400Q540 396 564 414Q540 440 512 440Q484 440 460 414Z"/>', 8);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, k = old[i] / 255; if (!k) continue; const n = (noise(x * 0.012, y * 0.012) - 0.5) * 12 + (noise(x * 0.3, y * 0.3) - 0.5) * 9; mix(color, i, [203 + n, 158 + n, 130 + n], k); mix(spec, i, [58, 58, 58], k); }
  flat(normal, old, 0.95);
  for (let i = 0; i < N * N; i++) { if (crop[i]) { mix(color, i, [100, 75, 54], (crop[i] / 255) * 0.85); mix(spec, i, [30, 30, 30], crop[i] / 255); } if (beard[i]) { mix(color, i, [138, 90, 60], (beard[i] / 255) * 0.62); mix(spec, i, [30, 30, 30], beard[i] / 255); } }
  await hairs(color, normal, crop, 90000, [0, 0, 1024, 460], (x, y) => Math.PI / 2 + (x < 512 ? 0.5 : -0.5), 6, (t) => [66 + t * 88, 48 + t * 70, 34 + t * 52]);
  await hairs(color, normal, beard, 26000, [290, 360, 444, 190], (x) => Math.PI / 2 - (x - 512) / 400, 5, (t) => [100 + t * 88, 62 + t * 62, 40 + t * 44]);
  const brow = await mask(two('<path d="M385 275Q392 240 440 238L486 248L486 264L440 258Z"/>'), 5);
  for (let i = 0; i < N * N; i++) if (brow[i] && lum(color, i) < 130) { const l = lum(color, i); mix(color, i, [l * 1.5 + 14, l * 1.15 + 8, l * 0.85 + 4], (brow[i] / 255) * 0.8); }
  for (let y = 1860; y < 1960; y++) for (let x = 490; x < 590; x++) { const i = y * N + x, r = Math.hypot(x - 538, y - 1910); if (r < 37) { const l = lum(color, i); if (l > 34 && l < 205) mix(color, i, [l * 0.92 + 6, l * 1.02 + 10, l * 1.12 + 16], Math.min(1, (37 - r) / 4)); } }
  return [beard, old];
}

export async function restyleBody2({ color, normal, spec }) {
  const coat = await mask('<path d="M326 0H698V944H326Z"/>' + two('<path d="M0 492L30 475L95 444L190 444L265 478L320 530V640H0Z"/>')), arm = await mask(two('<path d="M0 634H312V846Q150 868 0 846Z"/>'), 1.5);
  const shoes = await mask(two('<path d="M320 700L336 790L334 886L352 880L440 1000V1024H213V900L240 880V760L286 712Z"/>'));
  const tee = await mask('<path d="M456 430H570L564 500Q548 580 514 664Q480 580 462 500Z"/>', 1.2), rib = await mask('<path fill="none" stroke="#fff" stroke-width="7" d="M470 506Q512 552 556 506"/>', 1);
  // Boxing clothes: a crimson satin robe with gold lapels and his name on the back, gold shorts, tall laced boots
  const gold = await mask('<path fill="none" stroke="#fff" stroke-width="20" d="M458 492Q478 584 514 670Q550 584 570 492M514 664V880"/>' + two('<path d="M0 622H312V640H0Z"/><path d="M0 826H312V850H0Z"/>'), 0.7), line = await mask('<path fill="none" stroke="#fff" stroke-width="2" d="M447 494Q468 588 505 672M581 494Q560 588 523 672M503 664V880M525 664V880"/>', 0.6);
  const name = await mask('<g transform="rotate(180 512 215)"><text x="512" y="234" text-anchor="middle" font-family="Georgia" font-weight="bold" font-size="58" letter-spacing="2">OUOU</text><path d="M424 256H600V261H424ZM424 172H600V177H424Z"/></g>', 0.7);
  const shorts = await mask(two('<path d="M0 0H312V256H0Z"/>')), band = await mask(two('<path d="M0 222H312V257H0Z"/>'), 0.7), shaft = await mask(two('<path d="M0 366H316V478L265 478L190 444H95L30 475L0 492Z"/>')), rimB = await mask(two('<path d="M0 366H316V380H0Z"/>'), 0.7), sole = await mask(two('<path d="M320 700L336 790L334 886L300 880L240 880V760L286 712Z"/>'));
  const small = await sharp(color, { raw: { width: N, height: N, channels: 3 } }).resize(512).toColourspace('b-w').raw().toBuffer(), wide = Buffer.alloc(512 * 512), src = Buffer.from(color);
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { let m = 0; for (let k = -5; k <= 5; k++) m = Math.max(m, small[Math.min(511, Math.max(0, y + k)) * 512 + x]); wide[y * 512 + x] = m; }
  const shade = await sharp(wide, { raw: { width: 512, height: 512, channels: 1 } }).blur(5).resize(N).toColourspace('b-w').raw().toBuffer();
  const GOLD = (v) => [214 * v, 158 * v, 52 * v], SATIN = [150, 150, 150];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, foot = shoes[i] > 128 && (x < 672 || x > 1376 || y > 1888) && y > 1400, on = coat[i] > 128 && !foot, k = on ? 1 : foot ? 0 : arm[i] / 255, thread = 1 + (noise(x * 0.9, y * 0.25) - 0.5) * 0.1;
    if (k) {
      const fold = noise(x * 0.012, y * 0.03), v = Math.pow(arm[i] > 128 ? 0.8 + 0.22 * fold : Math.max(0.45, shade[i] / 205), 1.4) * thread;
      mix(color, i, [158 * v, 17 * v, 30 * v], k); mix(spec, i, SATIN, k);
      if (arm[i]) mix(normal, i, [128 + (noise(x * 0.012 + 0.6, y * 0.03) - fold) * 70, 128 + (noise(x * 0.012, y * 0.03 + 0.6) - fold) * 70, 244], arm[i] / 255);
      if (gold[i]) mix(color, i, GOLD(v * 1.05), gold[i] / 255); if (line[i]) mix(color, i, [70, 8, 14], line[i] / 255 * 0.7); if (name[i]) mix(color, i, GOLD(1.08 * thread), name[i] / 255);
      if (tee[i]) { const c = 0.9 + 0.12 * noise(x * 0.02, y * 0.02) + (noise(x * 0.7, y * 0.7) - 0.5) * 0.06; mix(color, i, [232 * c, 221 * c, 196 * c], tee[i] / 255); mix(normal, i, [128, 128, 255], tee[i] / 255); mix(spec, i, [20, 20, 20], tee[i] / 255); }
      if (rib[i]) mix(color, i, [206, 194, 168], rib[i] / 255 * 0.7);
    } else if (foot) { // boots: crimson leather over a white sole
      const l = lum(src, i), v = sole[i] > 128 ? 1 : 0.72 + l / 420; mix(color, i, sole[i] > 128 ? [214, 210, 200] : [142 * v, 16 * v, 26 * v], 1); if (sole[i] <= 128) mix(color, i, [224, 220, 210], Math.max(0, Math.min(1, (l - 150) / 60)) * 0.35); mix(spec, i, [95, 95, 95], 1);
    } else if (shaft[i]) { const v = (0.86 + 0.2 * noise(x * 0.02, y * 0.02)) * (1 + (noise(x * 0.5, y * 0.5) - 0.5) * 0.08); mix(color, i, [148 * v, 17 * v, 28 * v], shaft[i] / 255); mix(spec, i, [95, 95, 95], shaft[i] / 255); mix(normal, i, [128, 128, 255], shaft[i] / 255 * 0.8); if (rimB[i]) mix(color, i, GOLD(v), rimB[i] / 255); }
    else if (shorts[i]) { const v = Math.max(0.4, Math.min(1.15, lum(src, i) / 150)) * thread; mix(color, i, GOLD(v), shorts[i] / 255); if (band[i]) mix(color, i, [24 * v, 20 * v, 22 * v], band[i] / 255); mix(spec, i, SATIN, shorts[i] / 255); }
  }
}

// ---------- Pat: short dark hair under a cap, light stubble, blue-grey eyes, a big smile,
// olive-khaki winter parka with a tan lining, open over a chunky grey-beige sweater ----------
const tint = (d, m, c, k) => { for (let i = 0; i < N * N; i++) if (m[i]) mix(d, i, c, (m[i] / 255) * k); };
export async function restyleHead3({ color, normal, spec }) {
  const hair = await mask(SCALP, 8), stubble = await mask(BEARD + LIPS, 14), brow = await mask(two('<path d="M385 280Q392 244 440 240L490 252L488 270L440 262Z"/>'), 5);
  tint(color, hair, [44, 33, 27], 0.9); tint(spec, hair, [36, 36, 36], 1); flat(normal, hair, 0.9);
  await hairs(color, normal, hair, 60000, [0, 90, 1024, 480], (x) => Math.PI / 2 + (x < 512 ? 0.4 : -0.4), 7, (t) => [26 + t * 50, 19 + t * 38, 15 + t * 30]);
  tint(color, stubble, [92, 72, 62], 0.2);
  await hairs(color, normal, stubble, 15000, [290, 312, 444, 262], () => Math.PI / 2, 1.5, (t) => [48 + t * 40, 36 + t * 30, 30 + t * 26], 0.55);
  for (let i = 0; i < N * N; i++) if (brow[i] && lum(color, i) < 135) { const l = lum(color, i); mix(color, i, [l * 0.62, l * 0.5, l * 0.42], (brow[i] / 255) * 0.85); }
  for (let y = 1860; y < 1960; y++) for (let x = 490; x < 590; x++) { const i = y * N + x, q = Math.hypot(x - 538, y - 1910); if (q < 37) { const l = lum(color, i); if (l > 34 && l < 205) mix(color, i, [l * 0.86 + 5, l * 0.97 + 8, l * 1.07 + 13], Math.min(1, (37 - q) / 4)); } }
  // Teeth between the lips
  tint(color, await mask('<path d="M466 411Q512 419 558 411Q540 430 512 431Q484 430 466 411Z"/>', 1.5), [96, 44, 40], 0.9);
  const teeth = await mask('<path d="M470 412Q512 419 554 412Q536 427 512 428Q488 427 470 412Z"/>', 1.2); tint(color, teeth, [238, 232, 222], 1); tint(spec, teeth, [140, 140, 140], 1);
  for (let y = 818; y < 860; y++) for (let x = 940; x < 1108; x++) { const i = y * N + x; if (teeth[i] && Math.abs((x - 1024) % 22) < 1.2) mix(color, i, [176, 160, 150], teeth[i] / 255 * 0.5); }
  return [null, null];
}

export async function restyleBody3({ color, normal, spec }) {
  const cloth = await mask(TORSO + SLEEVE), fore = await mask(FORE, 1.5), tee = await mask('<path d="M430 895H594V1024H430Z"/>'), src = Buffer.from(color);
  const lining = await mask('<path d="M474 474L452 560L446 860H578L572 560L550 474Z"/>', 2), knit = await mask('<path d="M484 466L468 560L464 862H560L556 560L540 466Z"/>', 1.5), neck = await mask('<path d="M372 846H652V912H588L560 906Q512 900 464 906L436 912H372Z"/>', 1.5);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, l = lum(src, i), blue = src[i * 3 + 2] > src[i * 3] + 14 && l > 62, weave = 1 + (noise(x * 0.8, y * 0.8) - 0.5) * 0.14;
    const olive = (q) => { const v = Math.pow(q / 160, 1.3) * weave; return [84 * v + 4, 79 * v + 4, 52 * v + 3]; };
    const wool = () => { const a = Math.sin(x * 0.19) , b = Math.sin(y * 0.24 + Math.abs(((x * 0.0605) % 2) - 1) * 5), v = 0.8 + 0.13 * a * b + 0.1 * b + (noise(x * 0.5, y * 0.5) - 0.5) * 0.16; mix(normal, i, [128 + Math.cos(x * 0.19) * 46, 128 + Math.cos(y * 0.24 + Math.abs(((x * 0.0605) % 2) - 1) * 5) * 52, 222], 1); mix(spec, i, [10, 10, 10], 1); return [186 * v, 176 * v, 158 * v]; };
    if (cloth[i] > 128 && (blue || (x > 960 && x < 1100 && y > 1000 && l > 40))) mix(color, i, olive(l), 1);
    if (neck[i] && l > 12 && blue) mix(color, i, olive(Math.max(90, l * 0.95)), neck[i] / 255);
    if (fore[i]) { const m = 1484 - Math.min(480, Math.max(0, (y - 1484) * 1.4 + 90)), j = Math.round(m) * N + x, q = src[j * 3 + 2] > src[j * 3] ? lum(src, j) : 150; mix(color, i, olive(y > 1668 ? q * 0.8 : q), fore[i] / 255); mix(spec, i, [20, 20, 20], fore[i] / 255); mix(normal, i, [normal[j * 3], normal[j * 3 + 1], normal[j * 3 + 2]], fore[i] / 255); }
    if (lining[i] && l > 12) { const c = noise(x * 0.11, y * 0.11) * 0.5 + noise(x * 0.27 + 9, y * 0.27) * 0.5; mix(color, i, [188, 146, 98].map((v) => v * (0.68 + 0.4 * c)), lining[i] / 255); mix(spec, i, [12, 12, 12], lining[i] / 255); }
    if (knit[i] > 128 && l > 12) mix(color, i, wool(), 1); else if (tee[i] > 128 && l > 60) mix(color, i, wool(), 1);
  }
}

/** Cap cloth, unrolled: the front of the cap is the middle of the picture. */
export const capTexture = () => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="512"><defs><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0.12 0 0 0 0 0.1 0 0 0 0 0.08 0.9 0 0 0 -0.32"/></filter></defs>
  <rect width="2048" height="512" fill="#7a7063"/><rect width="2048" height="512" filter="url(#n)"/>
  <g stroke="#4c453c" stroke-width="3" opacity="0.8">${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M${171 + i * 341.3} 0V512"/><path stroke-dasharray="7 5" stroke-width="1.6" d="M${180 + i * 341.3} 0V512M${162 + i * 341.3} 0V512"/>`).join('')}<path d="M0 484H2048" stroke-dasharray="7 5" stroke-width="1.6"/></g>
  <g transform="translate(1024 318) scale(3.1)" fill="none" stroke-linejoin="miter"><g id="letter"><path stroke="#5a2a0c" stroke-width="13" d="M17 -13V-20L10 -27H-10L-17 -20V-9L-10 -2H10L17 5V17L10 24H-10L-17 17V10"/><path stroke="#e8701c" stroke-width="9" d="M17 -13V-20L10 -27H-10L-17 -20V-9L-10 -2H10L17 5V17L10 24H-10L-17 17V10"/></g></g></svg>`)).png().toBuffer();

/** What OuOu wears under his clothes, in the same layout as his body texture: cream T-shirt, long boxer shorts with hearts, socks. */
export async function underBody2(color) {
  const shirt = await mask('<path d="M326 0H698V944H326Z"/>' + two('<path d="M0 492L30 475L95 430L190 430L265 478L320 530V629Q150 640 0 629Z"/>')), shorts = await mask(two('<path d="M0 0H312V256H0Z"/>'));
  const shoes = await mask(two('<path d="M320 700L336 790L334 886L352 880L440 1000V1024H213V900L240 880V760L286 712Z"/>')), sock = await mask(two('<path d="M0 410H316V478L265 478L190 444H95L30 475L0 492Z"/>'));
  let h = ''; for (let j = 0; j < 7; j++) for (let i = 0; i < 9; i++) h += `<path transform="translate(${8 + i * 36 + (j % 2) * 18} ${22 + j * 37}) rotate(${(i * 7 + j * 5) % 5 * 7 - 14}) scale(0.95)" d="M0 9C-13 0 -9 -10 -3 -8Q0 -7 0 -3Q0 -7 3 -8C9 -10 13 0 0 9Z"/>`;
  const hearts = await mask(two(h), 0.8), small = await sharp(color, { raw: { width: N, height: N, channels: 3 } }).resize(512).toColourspace('b-w').raw().toBuffer(), wide = Buffer.alloc(512 * 512);
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { let m = 0; for (let k = -5; k <= 5; k++) m = Math.max(m, small[Math.min(511, Math.max(0, y + k)) * 512 + x]); wide[y * 512 + x] = m; }
  const shade = await sharp(wide, { raw: { width: 512, height: 512, channels: 1 } }).blur(5).resize(N).toColourspace('b-w').raw().toBuffer(), src = Buffer.from(color);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, w = 1 + (noise(x * 0.8, y * 0.8) - 0.5) * 0.08;
    if (shoes[i] > 128 && y > 1400 && (x < 672 || x > 1376 || y > 1888)) { const v = (0.9 + 0.1 * Math.sin(x * 0.5)) * w; mix(color, i, [206 * v, 200 * v, 176 * v], 1); }
    else if (sock[i] > 128) { const v = (0.9 + 0.1 * Math.sin(x * 0.5)) * w; mix(color, i, y < 860 ? [180 * v, 40 * v, 40 * v] : [206 * v, 200 * v, 176 * v], 1); }
    else if (shirt[i]) { const v = Math.max(0.72, Math.min(1.04, shade[i] / 205)) * w; mix(color, i, [232 * v, 221 * v, 196 * v], shirt[i] / 255); }
    else if (shorts[i]) { const v = Math.max(0.45, Math.min(1.1, lum(src, i) / 158)) * w; mix(color, i, [226 * v, 230 * v, 234 * v], shorts[i] / 255); if (hearts[i]) mix(color, i, [196 * v, 34 * v, 48 * v], hearts[i] / 255); }
  }
  return color;
}

// ---------- Footballers: the stock short-sleeved figure, painted in a kit. Shorts and shirt take their folds from the stock cloth ----------
/** kit: {shirt, trim, shorts, socks, boots, name, number} with [r, g, b] colours; stripe: faint darker hoops, band: a colour across the chest */
export async function kitBody({ color, normal, spec }, kit) {
  const coat = await mask('<path d="M326 0H698V944H326Z"/>' + two('<path d="M0 492L30 475L95 444L190 444L265 478L320 530V628H0Z"/>')), shoes = await mask(two('<path d="M320 700L336 790L334 886L352 880L440 1000V1024H213V900L240 880V760L286 712Z"/>')), sole = await mask(two('<path d="M320 700L336 790L334 886L300 880L240 880V760L286 712Z"/>'));
  const shorts = await mask(two('<path d="M0 0H312V256H0Z"/>')), socks = await mask(two('<path d="M0 366H316V478L265 478L190 444H95L30 475L0 492Z"/>'), 1), rim = await mask(two('<path d="M0 366H316V384H0Z"/>'), 0.7);
  const trim = await mask(two('<path d="M0 604H320V628H0Z"/><path d="M326 0H344V330H326ZM332 560H350V880H332Z"/><path d="M272 0H312V256H272Z"/>') + '<path d="M448 424H576L566 520Q540 548 512 572Q484 548 458 520Z"/>', 1);
  const chest = await mask('<path d="M326 604H698V668H326Z"/>', 0.7);
  const print = await mask(`<g transform="rotate(180 512 215)" text-anchor="middle" font-family="Arial" font-weight="bold"><text x="512" y="150" font-size="34" textLength="${Math.min(170, kit.name.length * 26)}">${kit.name}</text><text x="512" y="290" font-size="150">${kit.number}</text></g><text x="512" y="662" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="72">${kit.number}</text>`, 0.7);
  const src = Buffer.from(color), small = await sharp(src, { raw: { width: N, height: N, channels: 3 } }).resize(512).toColourspace('b-w').raw().toBuffer(), wide = Buffer.alloc(512 * 512);
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { let m = 0; for (let k = -5; k <= 5; k++) m = Math.max(m, small[Math.min(511, Math.max(0, y + k)) * 512 + x]); wide[y * 512 + x] = m; } // loses the printed stripes, keeps the folds
  const shade = await sharp(wide, { raw: { width: 512, height: 512, channels: 1 } }).blur(5).resize(N).toColourspace('b-w').raw().toBuffer(), put = (i, c, v, k) => mix(color, i, c.map((q) => q * v), k);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, foot = shoes[i] > 128 && (x < 672 || x > 1376 || y > 1888) && y > 1400, mesh = 1 + (((x >> 2) + (y >> 2)) % 2 ? 0.02 : -0.02) + (noise(x * 0.9, y * 0.9) - 0.5) * 0.06;
    if (coat[i] > 128 && !foot) { const v = Math.pow(Math.max(0.5, shade[i] / 200), 1.3) * mesh * (kit.stripe && Math.sin(y * 0.105) > 0 ? 0.8 : 1); put(i, kit.shirt, v, 1); if (kit.band && chest[i] && y > 1100) put(i, kit.band, v, chest[i] / 255); if (trim[i]) put(i, kit.trim, v, trim[i] / 255); if (print[i]) put(i, kit.trim, v, print[i] / 255); mix(spec, i, [70, 70, 70], 1); }
    else if (foot) { const l = lum(src, i), v = 0.6 + l / 300; put(i, sole[i] > 128 ? [40, 40, 42] : kit.boots, v, 0.92); mix(spec, i, [110, 110, 110], 1); }
    else if (shorts[i]) { const v = Math.max(0.45, Math.min(1.2, lum(src, i) / 145)) * mesh; put(i, kit.shorts, v, shorts[i] / 255); if (trim[i]) put(i, kit.trim, v, trim[i] / 255); mix(spec, i, [70, 70, 70], 1); }
    else if (socks[i]) { const v = (0.88 + 0.18 * noise(x * 0.02, y * 0.02)) * (1 + Math.sin(x * 0.55) * 0.05); put(i, kit.socks, v, socks[i] / 255); if (rim[i]) put(i, kit.trim, v, rim[i] / 255); mix(normal, i, [128, 128, 255], socks[i] / 255 * 0.8); mix(spec, i, [25, 25, 25], socks[i] / 255); }
  }
}
/** hair: [r, g, b] at full light; stubble 0-1 */
export async function kitHead({ color, normal, spec }, { hair, stubble = 0, short }) {
  if (short) { // cut the long hair off, then short hair that stands up a little
    const old = await mask(OLDHAIR, 9), crop = await mask(CROP, 7), dark = hair.map((c) => c * 0.75);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, k = old[i] / 255; if (!k) continue; const n = (noise(x * 0.012, y * 0.012) - 0.5) * 12 + (noise(x * 0.3, y * 0.3) - 0.5) * 9; mix(color, i, [203 + n, 158 + n, 130 + n], k); if (crop[i]) mix(color, i, dark, crop[i] / 255 * 0.96); mix(spec, i, [48, 48, 48], k); }
    flat(normal, old, 0.95); await hairs(color, normal, crop, 70000, [0, 0, 1024, 460], (x, y) => -Math.PI / 2 + Math.sin(x * 0.09 + y * 0.05) * 0.7, 11, (t) => hair.map((c) => c * (0.5 + t * 1.5) + t * 16));
    for (let y = 1860; y < 1960; y++) for (let x = 490; x < 590; x++) { const i = y * N + x, r = Math.hypot(x - 538, y - 1910); if (r < 37) { const l = lum(color, i); if (l < 200) mix(color, i, [l * 0.8 + 8, l * 0.5 + 3, l * 0.3], Math.min(1, (37 - r) / 4)); } }
  }
  const m = short ? Buffer.alloc(N * N) : await mask(OLDHAIR, 9), brow = await mask(two('<path d="M385 280Q392 244 440 240L490 252L488 270L440 262Z"/>'), 5), src = Buffer.from(color);
  for (let i = 0; i < N * N; i++) { const k = Math.max(m[i], lum(src, i) < 110 ? brow[i] * 0.8 : 0) / 255; if (k) { const v = Math.min(1.05, Math.pow(lum(src, i) / 80, 0.75)); mix(color, i, hair.map((c) => c * v), k * Math.min(1, Math.max(0, (112 - lum(src, i)) / 45))); } }
  if (stubble) { const b = await mask(BEARD + LIPS, 14); tint(color, b, [78, 60, 52], 0.25 * stubble); await hairs(color, normal, b, 16000 * stubble | 0, [290, 312, 444, 262], () => Math.PI / 2, 1.8, (t) => [40 + t * 36, 30 + t * 26, 24 + t * 22], 0.6); }
}
/** Olivier's goalkeeper kit on his own figure: a long-sleeved shirt and dark trousers. */
export async function keeperBody({ color }, kit) {
  const cloth = await mask(TORSO + SLEEVE + FORE), src = Buffer.from(color), fore = await mask(FORE, 1.5), collar = await mask('<path d="M448 452H576L560 512L512 556L464 512Z"/>', 1.5), cuff = await mask(two('<path d="M0 820H262V870H0Z"/>'), 1), pad = await mask(two('<path d="M40 640H230V720H40Z"/>'), 8), hem = await mask(two('<path d="M296 0H318V480H296Z"/>'), 1);
  const print = await mask(`<g transform="rotate(180 512 215)" text-anchor="middle" font-family="Arial" font-weight="bold"><text x="512" y="160" font-size="34">${kit.name}</text><text x="512" y="300" font-size="150">${kit.number}</text></g><text x="512" y="690" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="60">${kit.number}</text>`, 0.7);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, l = lum(src, i), q = 1 + (((x >> 2) + (y >> 2)) % 2 ? 0.02 : -0.02), blue = src[i * 3 + 2] > src[i * 3] + 14 && l > 40;
    if (cloth[i] > 128 && (blue || fore[i] || (x > 800 && x < 1240 && y > 880 && y < 1700))) { const plain = fore[i] || (x > 990 && x < 1060 && y > 1000) || !blue, v = (plain ? 0.96 + 0.1 * noise(x * 0.02, y * 0.03) : Math.pow(l / 158, 1.4)) * q; const c = kit.shirt.map((z) => z * v); mix(color, i, c, 1); if (pad[i]) mix(color, i, kit.dark.map((z) => z * v), pad[i] / 255 * 0.6); for (const m of [collar, cuff, print, hem]) if (m[i]) mix(color, i, kit.trim.map((z) => z * v), m[i] / 255); }
    else if (y > 1700 && x > 860 && x < 1190 && l > 40) mix(color, i, kit.shirt.map((z) => z * l / 175), 1);
    else if (y < 940 && (x < 620 || x > 1428)) { const v = 0.4 + l / 70; mix(color, i, kit.shorts.map((z) => z * v), 1); } }
}
