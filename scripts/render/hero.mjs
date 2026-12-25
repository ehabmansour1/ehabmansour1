// The name, typed on a 3D keyboard while the camera drifts around it.
import { board, onTop, print } from '../lib/board.mjs';
import { CAP } from '../lib/scene.mjs';
import { text, arabic } from '../lib/type.mjs';

const letter = (t) => ({
  t, w: 1, cap: 'chalk', letter: true,
  art: ({ c, T, z }) => [
    print(c.ink, onTop(T.x0 + 0.09, T.y1 - 0.09 - 0.52 * 0.7, z), (f) => text(t, 0.52, f)),
    // the letter an Arabic keyboard has on the same key
    print(c.sub, onTop(T.x1 - 0.09, T.y0 + 0.08, z), (f) => arabic(t, 0.28, 0.2, f)),
  ],
});
const word = (t, w, cap, size, id) => ({
  w, cap, id,
  art: ({ c, z, centre: [x, y] }) => t.map((l, n) => print(c.ink, onTop(x, y + (t.length - 1) * 0.165 - n * 0.33, z), (f) => text(l, size, f, { align: 'center', middle: true }))),
});
const ARROW = [[0.24, 0.2], [0.24, -0.09], [-0.12, -0.09], [-0.12, -0.21], [-0.29, -0.03], [-0.12, 0.15], [-0.12, 0.03], [0.12, 0.03], [0.12, 0.2]];
const enterKey = {
  w: 1, cap: 'ink', id: 'enter',
  art: ({ z, centre: [x, y] }) => [print(CAP.lime.top, onTop(x, y, z), (f) => [...ARROW.map((p, i) => [i ? 'L' : 'M', f(...p)]), ['Z']])],
};

export function hero(opts = {}) {
  const rows = [
    [word(['Hi, I’m'], 3, 'pink', 0.56), ...[...'EHAB'].map(letter)],
    [...'MANSOUR'].map(letter),
    [word(['</>'], 1, 'ink', 0.36), word(['I build web products,', 'and the AI agents inside them.'], 5, 'lime', 0.285, 'space'), enterKey],
  ];
  const keys = rows.flatMap((row, r) => { let x = 0; return row.map((k) => { const q = { ...k, x, y: 2 - r }; x += k.w; return q; }); });

  // type the name, then space, then enter; enter sends a ripple through the board
  let t = 1.2;
  const at = new Map();
  for (const k of keys.filter((k) => k.letter)) { at.set(k, t); t += 0.17; }
  const enter = t + 0.65;
  at.set(keys.find((k) => k.id === 'space'), t + 0.15);
  at.set(keys.find((k) => k.id === 'enter'), enter);
  for (const k of keys) {
    const ripple = enter + 0.2 + Math.hypot(k.x + k.w / 2 - 6.5, k.y) * 0.13;
    k.press = [];
    if (at.has(k)) k.press.push({ at: at.get(k) });
    if (k.id !== 'enter') k.press.push({ at: Math.max(ripple, (at.get(k) ?? 0) + 0.5), force: 0.6 });
    if (k.letter) k.lit = { cap: 'lime', on: at.get(k), off: ripple };
  }
  return board({
    keys, base: { cap: 'blue', well: '#1026a8', shadow: '#0a1a78' }, width: 840, yaw: [6, 17], pitch: 55, loop: 11, sway: 18, pad: [6, 28, 32, 12],
    label: 'Hi, I’m Ehab Mansour. I build web products, and the AI agents inside them.', ...opts,
  });
}
