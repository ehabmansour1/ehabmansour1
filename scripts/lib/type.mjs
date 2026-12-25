// Text and icons as outlines, so the SVGs need no fonts and look the same everywhere.
import fs from 'node:fs';
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../../data/${f}`, import.meta.url)));
const G = read('glyphs.json');
export const ICONS = read('icons.json');
const CAP_H = 0.7; // cap height of Bricolage Grotesque in em

const place = (cmds, f) => cmds.map(([c, ...n]) => {
  const pts = [];
  for (let i = 0; i < n.length; i += 2) pts.push(f(n[i], n[i + 1]));
  return [c, ...pts];
});

export function measure(str, size, track = -0.012) {
  let x = 0;
  [...str].forEach((c, i, a) => {
    const g = G.glyphs[c] ?? G.glyphs['?'];
    x += g.w + (i < a.length - 1 ? (G.kern[c + a[i + 1]] ?? 0) + track * G.upm : 0);
  });
  return (x / G.upm) * size;
}

// f maps local (x, y up) to projected 2D. Returns path segments.
export function text(str, size, f, { align = 'left', track = -0.012, middle = false } = {}) {
  const total = measure(str, size, track);
  let x = align === 'center' ? -total / 2 : align === 'right' ? -total : 0;
  const dy = middle ? (-CAP_H * size) / 2 : 0, k = size / G.upm, out = [];
  [...str].forEach((c, i, a) => {
    const g = G.glyphs[c] ?? G.glyphs['?'];
    const ox = x;
    out.push(...place(g.p, (gx, gy) => f(ox + gx * k, gy * k + dy)));
    x += (g.w + (G.kern[c + a[i + 1]] ?? 0) + track * G.upm) * k;
  });
  return out;
}

const bounds = (p) => {
  const xs = [], ys = [];
  for (const [, ...n] of p) for (let i = 0; i < n.length; i += 2) { xs.push(n[i]); ys.push(n[i + 1]); }
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

// Arabic letter for the same key on an Arabic keyboard. Fits in a box, anchored bottom right.
export function arabic(letter, maxW, maxH, f) {
  const g = G.ar[letter], [x0, y0, x1, y1] = bounds(g.p);
  const k = Math.min(maxW / (x1 - x0), maxH / (y1 - y0), 0.36 / G.arUpm);
  return place(g.p, (x, y) => f((x - x1) * k, (y - y0) * k));
}

// 24 by 24 icon centred on the origin.
export const icon = (name, size, f) => place(ICONS[name], (x, y) => f(((x - 12) / 24) * size, ((12 - y) / 24) * size));
