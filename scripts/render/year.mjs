// The contribution year as a skyline: 53 weeks by 7 days, one key per day.
import { camera, ring, poly, toD, CAP, PX } from '../lib/scene.mjs';
import { text, measure } from '../lib/type.mjs';

const W = 840, YAW = 17, PITCH = 40, GAP = 0.09, TALL = 6.6;
const TONES = [
  ['#dfe4ff', '#a9b5f5', '#8492e0'],
  ['#e6f8bd', '#b9d67a', '#93b053'],
  ['#c9f06f', '#97c631', '#739c1c'],
  ['#aadf37', '#82b11c', '#5f8611'],
  ['#8fca1b', '#6a970f', '#4d7008'],
];
const BEST = [CAP.pink.bot, CAP.pink.lip, CAP.pink.deep];
const day = (iso, o) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', ...o });

export function year(cal, { still = false } = {}) {
  const weeks = cal.weeks, n = weeks.length, max = Math.max(1, cal.best.count);
  const m = 0.55, deep = 1.55; // case margin and height
  // One huge day would flatten the rest, so days above the 97th percentile share the last part of the height.
  // A busier day is still always a taller key. Tones mark the quietest 30%, the middle, the busiest 35% and the busiest 10%.
  const active = weeks.flat().map((d) => d.count).filter(Boolean).sort((a, b) => a - b);
  const at = (q) => active[Math.min(active.length - 1, Math.floor(q * active.length))] ?? 1;
  const ref = at(0.97), cuts = [at(0.3), at(0.65), at(0.9)];
  const tall = (c) => (c ? 0.4 + (TALL - 2) * Math.sqrt(Math.min(c, ref) / ref) + (c > ref ? 0.3 + (1.7 * (c - ref)) / Math.max(1, max - ref) : 0) : 0.22);
  const tone = (c) => (c ? 1 + cuts.filter((q) => c >= q).length : 0);
  const make = (scale, cx, cy) => camera({ yaw: YAW, pitch: PITCH, dist: 1e5, scale, cx, cy, target: [n / 2, 3.5, 0] });

  // fit: the case, plus room for the tallest key and its flag
  const flat = make(1, 0, 0), u = (p) => flat(p).map((v) => v / PX);
  const bi = weeks.findIndex((w) => w.some((d) => d.date === cal.best.date)), bd = weeks[bi].find((d) => d.date === cal.best.date).day;
  const ex = [...ring(-m, -m, n + m, 7 + m, 0.6, -deep), ...ring(-m, -m, n + m, 7 + m, 0.6, 0)].map(u);
  weeks.forEach((w, x) => w.forEach((d) => ex.push(u([x + 0.5, 6.5 - d.day, tall(d.count)]))));
  const x0 = Math.min(...ex.map((p) => p[0])), x1 = Math.max(...ex.map((p) => p[0])), y0 = Math.min(...ex.map((p) => p[1])), y1 = Math.max(...ex.map((p) => p[1]));
  const scale = (W - 34) / (x1 - x0), flagTop = u([bi + 0.5, 6.5 - bd, tall(max)])[1] - 44 / scale;
  const top = Math.min(y0, flagTop), H = Math.ceil((y1 - top) * scale + 44);
  const P = make(scale, 12 - x0 * scale, 10 - top * scale);
  const p = (x, y, z) => P([x, y, z]);

  let out = `<g filter="url(#soft)"><path fill="#0a0f3c" fill-opacity=".32" d="${poly(P, ring(-m + 0.5, -m - 1.1, n + m + 0.6, 7 + m - 1, 0.8, -deep - 0.5))}"/></g>`;
  // case: front and right sides, then the top
  const c = CAP.blue, B = ring(-m, -m, n + m, 7 + m, 0.6, 0, 6), low = B.map(([x, y]) => [x, y, -deep]);
  const wall = (from, to, fill) => { const a = B.slice(from, to + 1), b = low.slice(from, to + 1).reverse(); return `<path fill="${fill}" stroke="${fill}" stroke-width="5" d="${poly(P, [...a, ...b])}"/>`; };
  out += wall(3, 9, c.lip) + wall(9, 15, c.deep) + `<path fill="url(#top)" d="${poly(P, B)}"/><path fill="#1026a8" d="${poly(P, ring(-0.12, -0.12, n + 0.12, 7.12, 0.25, 0))}"/>`;

  // months along the front of the case
  let last = -9;
  weeks.forEach((w, x) => {
    const first = w.find((d) => d.date.endsWith('-01'));
    if (!first || x - last < 3 || x > n - 2) return;
    last = x;
    out += `<path fill="#fff" d="${toD(text(day(first.date, { month: 'short' }), 0.95, (a, b) => p(x + a, -m, -deep / 2 + b), { middle: true }))}"/>`;
  });

  const abs = (list) => toD([...list.map((q, i) => [i ? 'L' : 'M', q]), ['Z']]);
  weeks.forEach((w, x) => {
    let g = '';
    for (const d of w) {
      const y = 6 - d.day, h = tall(d.count), a = x + GAP, b = x + 1 - GAP, f = y + GAP, k = y + 1 - GAP;
      const [t, l, r] = d.date === cal.best.date ? BEST : TONES[tone(d.count)];
      g += `<path fill="${l}" d="${abs([p(a, f, 0), p(b, f, 0), p(b, f, h), p(a, f, h)])}"/><path fill="${r}" d="${abs([p(b, f, 0), p(b, k, 0), p(b, k, h), p(b, f, h)])}"/><path fill="${t}" d="${abs([p(a, f, h), p(b, f, h), p(b, k, h), p(a, k, h)])}"/>`;
    }
    out += still ? g : `<g class="w" style="--i:${x}">${g}</g>`;
  });

  // flag on the busiest day
  const [fx, fy] = p(bi + 0.5, 6.5 - bd, tall(max)), msg = `${day(cal.best.date, { month: 'short', day: 'numeric' })}: ${cal.best.count}`;
  const tw = measure(msg, 150) + 170, left = Math.min(Math.max(fx - tw / 2, 60), W * PX - tw - 60);
  out += `<g class="f"><path stroke="${CAP.pink.lip}" stroke-width="22" stroke-linecap="round" d="M${fx.toFixed()} ${(fy - 20).toFixed()}v-150"/><rect x="${left.toFixed()}" y="${(fy - 385).toFixed()}" width="${tw.toFixed()}" height="250" rx="125" fill="${CAP.pink.lip}"/><rect x="${left.toFixed()}" y="${(fy - 415).toFixed()}" width="${tw.toFixed()}" height="250" rx="125" fill="${CAP.pink.bot}"/><path fill="#fff" d="${toD(text(msg, 150, (a, b) => [left + 85 + a, fy - 290 - b], { middle: true }))}"/></g>`;

  const css = still ? '' : `.w{animation:drop .7s cubic-bezier(.2,1.25,.4,1) calc(var(--i)*28ms) both,wave 9s ease-in-out calc(3.2s + var(--i)*45ms) infinite}.f{animation:flag .5s cubic-bezier(.2,1.6,.4,1) 2.3s both}@keyframes drop{0%{transform:translateY(-1100px);opacity:0}35%{opacity:1}100%{transform:none}}@keyframes wave{0%,9%,100%{transform:none}4%{transform:translateY(-95px)}}@keyframes flag{0%{opacity:0;transform:translateY(-200px)}100%{transform:none}}@media(prefers-reduced-motion:reduce){.w,.f{animation:none}}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W * PX} ${H * PX}" width="${W}" height="${H}" role="img" aria-label="${cal.total.toLocaleString('en-US')} contributions in the last year, drawn as one key per day. Busiest day: ${day(cal.best.date, { month: 'long', day: 'numeric' })}, with ${cal.best.count}."><style>${css}</style><defs><linearGradient id="top" y2="1"><stop stop-color="${c.top}"/><stop offset="1" stop-color="${c.bot}"/></linearGradient><filter id="soft" x="-10%" y="-20%" width="120%" height="150%"><feGaussianBlur stdDeviation="110"/></filter></defs>${out}</svg>\n`;
}
