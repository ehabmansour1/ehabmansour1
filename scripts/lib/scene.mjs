// A very small 3D engine that outputs SVG. World axes: x right, y away from the viewer, z up.
// One unit is one key. Output coordinates are integers in a viewBox ten times the display size.
export const PX = 10;

export function camera({ yaw, pitch, dist = 30, scale, cx, cy, target = [0, 0, 0] }) {
  const a = (yaw * Math.PI) / 180, b = (pitch * Math.PI) / 180;
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
  const project = ([px, py, pz]) => {
    const x = px - target[0], y = py - target[1], z = pz - target[2];
    const x1 = x * ca + y * sa, y1 = -x * sa + y * ca;
    const s = dist / (dist + y1 * cb - z * sb);
    return [(cx + x1 * s * scale) * PX, (cy - (y1 * sb + z * cb) * s * scale) * PX];
  };
  return project;
}

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((n) => n / l); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Rounded rectangle, counter-clockwise seen from above, starting at the front-left corner.
export function ring(x0, y0, x1, y1, r, z, seg = 4) {
  const out = [];
  const corner = (cx, cy, from) => {
    for (let i = 0; i <= seg; i++) {
      const t = from + (i / seg) * (Math.PI / 2);
      out.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r, z]);
    }
  };
  corner(x0 + r, y0 + r, Math.PI);
  corner(x1 - r, y0 + r, Math.PI * 1.5);
  corner(x1 - r, y1 - r, 0);
  corner(x0 + r, y1 - r, Math.PI * 0.5);
  return out;
}

// ---- colour -------------------------------------------------------------
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');

// The keycap colours of ehabmansour.com: top light, top base, lip, and a deeper lip for the shaded side.
export const CAP = {
  chalk: { top: '#ffffff', bot: '#ecece8', lip: '#d2d2cc', deep: '#a9a9a2', ink: '#141414', sub: '#2447ff' },
  ink: { top: '#38383d', bot: '#1a1a1d', lip: '#0e0e10', deep: '#000000', ink: '#ffffff', sub: '#c0ec5e' },
  blue: { top: '#4660ff', bot: '#2442f6', lip: '#1530c8', deep: '#0b1c86', ink: '#ffffff', sub: '#c0ec5e' },
  lime: { top: '#c0ec5e', bot: '#aadf37', lip: '#82b11c', deep: '#5c8110', ink: '#141414', sub: '#141414' },
  pink: { top: '#f6559f', bot: '#ef2583', lip: '#b3135f', deep: '#7d0a40', ink: '#ffffff', sub: '#ffffff' },
  green: { top: '#2fbf65', bot: '#1aa451', lip: '#11823c', deep: '#0a5727', ink: '#ffffff', sub: '#ffffff' },
};

const LIGHT = norm([-0.55, -0.62, 0.56]);

// ---- keycap mesh --------------------------------------------------------
// Returns { sides: [{pts, shade}], top, dish, hull, plane helpers } in world space.
export function keycap({ x, y, w = 1, d = 1, z = 0, h = 0.5, gap = 0.035, taper = 0.1, rBase = 0.09, rTop = 0.17, seg = 3 }) {
  const b = ring(x + gap, y + gap, x + w - gap, y + d - gap, rBase, z, seg);
  const front = taper * 1.15, back = taper * 0.6;
  const T = { x0: x + gap + taper, y0: y + gap + front, x1: x + w - gap - taper, y1: y + d - gap - back };
  const t = ring(T.x0, T.y0, T.x1, T.y1, rTop, z + h, seg);
  const k = 0.05;
  const dish = ring(T.x0 + k, T.y0 + k, T.x1 - k, T.y1 - k, rTop - k * 0.7, z + h, seg);
  const sides = b.map((p, i) => {
    const j = (i + 1) % b.length;
    const n = norm(cross(sub(b[j], p), sub(t[i], p)));
    return { pts: [p, b[j], t[j], t[i]], n, light: Math.max(0, dot(n, LIGHT)) };
  });
  return {
    sides, top: t, dish, base: b, z: z + h, T,
    // point on the top face, u and v from 0 to 1
    onTop: (u, v) => [T.x0 + (T.x1 - T.x0) * u, T.y0 + (T.y1 - T.y0) * v, z + h],
    // point on the slanted front face, u left to right, v bottom to top
    onFront: (u, v) => {
      const lo = [x + gap + (w - 2 * gap) * u, y + gap, z], hi = [T.x0 + (T.x1 - T.x0) * u, T.y0, z + h];
      return add(lo, sub(hi, lo).map((n) => n * v));
    },
  };
}

export const facing = (P, pts) => {
  const [a, b, c] = pts.slice(0, 3).map(P);
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0;
};

// ---- path output --------------------------------------------------------
// segs: [cmd, [x,y], ...] in projected coordinates. Relative integers keep files small.
export function toD(segs) {
  let cx = 0, cy = 0, sx = 0, sy = 0, d = '';
  const num = (n) => (n < 0 || d === '' || /[a-z]$/.test(d) ? '' : ' ') + n;
  for (const [c, ...pts] of segs) {
    if (c === 'Z') { d += 'z'; cx = sx; cy = sy; continue; }
    d += c.toLowerCase();
    let ex = cx, ey = cy;
    for (const p of pts) {
      ex = Math.round(p[0]); ey = Math.round(p[1]);
      d += num(ex - cx); d += num(ey - cy);
    }
    cx = ex; cy = ey;
    if (c === 'M') { sx = cx; sy = cy; }
  }
  return d;
}
export const polys = (P, list) => toD(list.flatMap((pts) => [...pts.map((p, i) => [i ? 'L' : 'M', P(p)]), ['Z']]));
export const poly = (P, pts) => toD([...pts.map((p, i) => [i ? 'L' : 'M', P(p)]), ['Z']]);

// Convex hull, used for shadows.
export function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => {
    const o = [];
    for (const q of list) {
      while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (q[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (q[0] - o.at(-2)[0]) <= 0) o.pop();
      o.push(q);
    }
    o.pop();
    return o;
  };
  return [...half(p), ...half([...p].reverse())];
}
