// Single keycaps: one per project, one per contact link.
import { board, onTop, print, lines, frontName } from '../lib/board.mjs';
import { icon, text } from '../lib/type.mjs';

const arc = (cx, cy, r, a, b, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const t = ((a + ((b - a) * i) / n) * Math.PI) / 180; return [cx + Math.cos(t) * r, cy + Math.sin(t) * r]; });
const box = (x0, y0, x1, y1, r) => [...arc(x0 + r, y0 + r, r, 180, 270, 4), ...arc(x1 - r, y0 + r, r, 270, 360, 4), ...arc(x1 - r, y1 - r, r, 0, 90, 4), ...arc(x0 + r, y1 - r, r, 90, 180, 4), [x0, y0 + r]];
const GLYPHS = {
  terminal: [[[-0.25, 0.19], [-0.05, 0.01], [-0.25, -0.17]], [[0.03, -0.19], [0.26, -0.19]]],
  scribble: [Array.from({ length: 41 }, (_, i) => { const t = i / 40, a = t * Math.PI * 5; return [-0.25 + t * 0.5 - Math.sin(a) * 0.1, Math.cos(a) * 0.19]; })],
  phone: [box(-0.16, -0.27, 0.16, 0.27, 0.06), [[-0.03, 0.15], [0.03, 0.15]], [[-0.05, -0.16], [0.05, -0.16]]],
  updown: [[[-0.13, -0.22], [-0.13, 0.22]], [[-0.26, 0.09], [-0.13, 0.22], [0, 0.09]], [[0.14, 0.22], [0.14, -0.22]], [[0.01, -0.09], [0.14, -0.22], [0.27, -0.09]]],
  check: [arc(0, 0, 0.25, 70, -250, 24), [[-0.1, 0], [-0.02, -0.09], [0.24, 0.2]]],
  headset: [arc(0, 0, 0.23, 0, 180, 18), box(-0.28, -0.22, -0.17, 0.02, 0.05), box(0.17, -0.22, 0.28, 0.02, 0.05)],
  gauge: [arc(0, -0.09, 0.27, -10, 190, 20), [[0, -0.09], [0.12, 0.08]], [[-0.01, -0.09], [0.01, -0.09]]],
};

export function single({ glyph, brand, letters, name, cap = 'chalk', label, width = 120, at = 1, loop = 6 }, opts = {}) {
  const key = {
    x: 0, y: 0, w: 1, cap, press: [{ at }],
    art: ({ c, z, centre: [x, y], mesh }) => {
      const f = onTop(x, y, z), out = [];
      if (brand) out.push(print(c.ink, f, (g) => icon(brand, 0.44, g)));
      else if (GLYPHS[glyph]) out.push(lines(c.ink, Math.round(width * 0.46), f, GLYPHS[glyph]));
      else out.push(print(c.ink, f, (g) => text(letters, letters.length > 2 ? 0.36 : letters.length > 1 ? 0.44 : 0.56, g, { align: 'center', middle: true })));
      if (name) out.push(frontName(name, 0.168, c.ink, mesh));
      return out;
    },
  };
  return board({ keys: [key], width, yaw: [8, 32], pitch: name ? 44 : 48, dist: 9, h: 0.5, loop, sway: 9, pad: [6, 12, 20, 6], label, ...opts });
}
