// Draws a set of 3D keycaps (and the case under them) as one animated SVG.
// The camera drift is real: every face is projected again for each camera position,
// and the browser blends between them.
import { camera, keycap, ring, poly, polys, toD, facing, mix, CAP, PX } from './scene.mjs';
import { text } from './type.mjs';

const THERE = [0, 1, 2, 3, 4, 3, 2, 1, 0];
const TIMES = THERE.map((_, i) => {
  const p = i <= 4 ? i / 4 : (i - 4) / 4, e = Math.acos(1 - 2 * p) / Math.PI;
  return +(i <= 4 ? e / 2 : 0.5 + e / 2).toFixed(4);
}).join(';');

export function board({ keys, base = null, width, yaw, pitch, dist = 24, sway = 18, loop, pad = [12, 10, 12, 30], h = 0.46, label, still = false, play = false }) {
  const X0 = Math.min(...keys.map((k) => k.x)), X1 = Math.max(...keys.map((k) => k.x + k.w));
  const Y0 = Math.min(...keys.map((k) => k.y)), Y1 = Math.max(...keys.map((k) => k.y + 1));
  const m = base ? 0.2 : 0, zc = base ? -0.42 : 0;
  const target = [(X0 + X1) / 2, (Y0 + Y1) / 2, 0.1];
  const cam = (scale, cx, cy) => Array.from({ length: 5 }, (_, i) => camera({ yaw: yaw[0] + ((yaw[1] - yaw[0]) * i) / 4, pitch, dist, scale, cx, cy, target }));

  // fit every camera position inside the picture
  const extent = [...ring(X0 - m, Y0 - m, X1 + m, Y1 + m, 0.1, zc), ...ring(X0, Y0, X1, Y1, 0.1, h + 0.03)];
  const pts = cam(1, 0, 0).flatMap((P) => extent.map(P)).map((p) => p.map((n) => n / PX));
  const lo = [0, 1].map((i) => Math.min(...pts.map((p) => p[i]))), hi = [0, 1].map((i) => Math.max(...pts.map((p) => p[i])));
  const scale = (width - pad[1] - pad[3]) / (hi[0] - lo[0]);
  const height = Math.ceil((hi[1] - lo[1]) * scale + pad[0] + pad[2]);
  const views = cam(scale, pad[3] - lo[0] * scale, pad[0] - lo[1] * scale);

  let frozen = still;
  const path = (attrs, make) => {
    if (frozen) return `<path ${attrs} d="${make(views[2])}"/>`;
    const f = views.map(make);
    return `<path ${attrs} d="${f[0]}"><animate attributeName="d" dur="${sway}s" repeatCount="indefinite" keyTimes="${TIMES}" values="${THERE.map((i) => f[i]).join(';')}"/></path>`;
  };
  const used = new Set();
  const solid = (mesh, c) => mesh.sides
    .map((s) => ({ s, n: views.filter((P) => facing(P, s.pts)).length })).filter((q) => q.n).sort((a, b) => a.n - b.n)
    .map(({ s }) => {
      const f = mix(c.deep, c.lip, Math.min(1, s.light * 1.75));
      return path(`fill="${f}" stroke="${f}" stroke-width="7" stroke-linejoin="round"`, (P) => poly(P, s.pts));
    }).join('');
  const fill = (n) => (used.add(n), `fill="url(#${n})"`);

  let out = '', css = '';
  const px = (n) => Math.round(n * scale * PX);
  const draw = () => {
  const S = [X0 - m + 0.12, Y0 - m - 0.2, X1 + m + 0.12, Y1 + m - 0.3];
  out += `<g filter="url(#soft)">${path(`fill="#0a0f3c" fill-opacity="${base ? 0.34 : 0.4}"`, (P) => poly(P, ring(...S, base ? 0.4 : 0.16, zc - (base ? 0.12 : 0.02), 5)))}</g>`;
  if (base) {
    const body = keycap({ x: X0 - m, y: Y0 - m, w: X1 - X0 + 2 * m, d: Y1 - Y0 + 2 * m, z: zc, h: -zc, gap: 0, taper: 0, rBase: 0.34, rTop: 0.34, seg: 8 });
    out += solid(body, CAP[base.cap]);
    out += path(fill(base.cap), (P) => poly(P, body.top));
    out += path(`fill="${base.well}"`, (P) => poly(P, ring(X0 - 0.04, Y0 - 0.04, X1 + 0.04, Y1 + 0.04, 0.16, 0, 4)));
  }

  const mirror = yaw[0] + yaw[1] < 0 ? -1 : 1;
  const pc = (s) => ((s / loop) * 100).toFixed(2) + '%';
  [...keys].sort((a, b) => b.y - a.y || (a.x - b.x) * mirror).forEach((k, i) => {
    const c = CAP[k.cap], mesh = keycap({ x: k.x, y: k.y, w: k.w, h });
    if (base) out += path(`fill="${base.shadow}" fill-opacity=".55"`, (P) => poly(P, ring(k.x + 0.05, k.y - 0.03, k.x + k.w + 0.03, k.y + 0.95, 0.1, 0, 3)));
    let cap = solid(mesh, c);
    if (k.lit) {
      const seen = mesh.sides.filter((q) => views.some((P) => facing(P, q.pts)));
      cap += path(`class="l l${i}" fill="${CAP[k.lit.cap].bot}" style="mix-blend-mode:multiply"`, (P) => polys(P, seen.map((q) => q.pts)));
    }
    cap += path(fill(k.cap), (P) => poly(P, mesh.top));
    cap += path((used.add(k.cap), `fill="url(#${k.cap}d)"`), (P) => poly(P, mesh.dish));
    if (k.lit) cap += path(`class="l l${i}" fill="${CAP[k.lit.cap].bot}"`, (P) => poly(P, mesh.top));
    const T = mesh.T, centre = [(T.x0 + T.x1) / 2, (T.y0 + T.y1) / 2];
    for (const a of k.art({ c, T, z: mesh.z, centre, mesh })) cap += path(a.attrs, (P) => a.draw(P));
    // the hit area stays put while the key moves, so the pointer never slips off it
    if (play) cap = `${path('fill="none" pointer-events="all"', (P) => polys(P, [...mesh.sides.filter((q) => views.some((V) => facing(V, q.pts))).map((q) => q.pts), mesh.top]))}<g class="k">${cap}</g>`;
    out += play ? `<g class="h">${cap}</g>` : `<g class="k k${i}">${cap}</g>`;

    if (still || play) return;

    const stops = [['0%', 0]];
    for (const p of k.press ?? []) {
      const deep = px(0.2 * (p.force ?? 1)), up = -px(0.03);
      stops.push([pc(p.at - 0.09), 0], [pc(p.at), deep], [pc(p.at + 0.07), deep], [pc(p.at + 0.24), up], [pc(p.at + 0.36), 0]);
    }
    if (stops.length > 1) css += `.k${i}{animation-name:k${i}}@keyframes k${i}{${[...stops, ['100%', 0]].map(([p, y]) => `${p}{transform:translateY(${y}px)}`).join('')}}`;
    if (k.lit) css += `.l${i}{animation-name:l${i}}@keyframes l${i}{0%,${pc(k.lit.on - 0.06)}{opacity:0}${pc(k.lit.on)},${pc(k.lit.off)}{opacity:1}${pc(k.lit.off + 0.6)},100%{opacity:0}}`;
  });

  };
  draw();
  if (play) {
    // a second copy without the camera drift, shown to people who turn motion off
    const moving = out;
    out = ''; frozen = true;
    draw();
    out = `<g class="drift">${moving}</g><g class="rest">${out}</g>`;
  }

  let defs = `<filter id="soft" x="-15%" y="-15%" width="130%" height="140%"><feGaussianBlur stdDeviation="${base ? 130 : 45}"/></filter>`;
  for (const n of used) {
    const c = CAP[n];
    defs += `<linearGradient id="${n}" x2="0" y2="1"><stop stop-color="${mix(c.top, '#ffffff', n === 'ink' ? 0.16 : 0.35)}"/><stop offset="1" stop-color="${c.bot}"/></linearGradient>`;
    defs += `<linearGradient id="${n}d" x2=".25" y2="1"><stop stop-color="${c.bot}"/><stop offset="1" stop-color="${c.top}"/></linearGradient>`;
  }
  css = still ? '.l{opacity:0}' : `.k,.l{animation:${loop}s linear infinite}.l{opacity:0}${css}@media(prefers-reduced-motion:reduce){.k,.l{animation:none}}`;
  let size = `viewBox="0 0 ${width * PX} ${height * PX}" width="${width}" height="${height}"`;
  if (play) {
    size = `viewBox="${-width} ${-width} ${width * (PX + 2)} ${height * PX + width * 2}"`; // no width or height: it fills the window
    css = `svg{background:#fff}.h{cursor:pointer}.k{transition:transform .35s cubic-bezier(.2,1.6,.4,1)}.l{opacity:0;transition:opacity .9s ease-out .15s}.h:hover .k{transform:translateY(${-px(0.07)}px);filter:brightness(1.07);transition-duration:.12s}.h:hover .l{opacity:1;transition:opacity .08s}.h:active .k{transform:translateY(${px(0.2)}px);transition-duration:.05s}.rest{display:none}@media(prefers-color-scheme:dark){svg{background:#0d1117}}@media(prefers-reduced-motion:reduce){.drift{display:none}.rest{display:inline}.k,.l{transition:none}}`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" ${size} role="img" aria-label="${label}"><style>${css}</style><defs>${defs}</defs>${out}</svg>\n`;
}

// ---- things to print on a key --------------------------------------------
export const onTop = (ox, oy, z) => (P) => (x, y) => P([ox + x, oy + y, z]);
export const print = (fill, f, segs) => ({ attrs: `fill="${fill}"`, draw: (P) => toD(segs(f(P))) });
export const lines = (colour, width, f, list) => ({
  attrs: `fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`,
  draw: (P) => { const g = f(P); return toD(list.flatMap((l) => l.map((p, i) => [i ? 'L' : 'M', g(...p)]))); },
});
// a name on the slanted front of a key
export const frontName = (str, size, colour, mesh, { w = 1, v = 0.42 } = {}) => ({
  attrs: `fill="${colour}"`,
  draw: (P) => toD(text(str, size, (x, y) => P(mesh.onFront(0.5 + x / w, v + y / 0.5)), { align: 'center', middle: true })),
});
