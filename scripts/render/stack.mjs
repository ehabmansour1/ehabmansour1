// The tools, one keycap each. The key colour is the part of the job.
import { board, onTop, print, lines, frontName } from '../lib/board.mjs';
import { icon } from '../lib/type.mjs';

export const STACK = [
  { group: 'Front end', cap: 'chalk', tools: [['TypeScript', 'typescript'], ['React', 'react'], ['Next.js', 'nextdotjs'], ['Tailwind', 'tailwindcss'], ['Redux', 'redux']] },
  { group: 'Back end', cap: 'blue', tools: [['Node.js', 'nodedotjs'], ['NestJS', 'nestjs'], ['Python', 'python'], ['PHP', 'php'], ['PostgreSQL', 'postgresql']] },
  { group: 'AI and agents', cap: 'lime', tools: [['Claude', 'claude'], ['MCP', 'modelcontextprotocol'], ['Gemini', 'googlegemini'], ['OpenAI', 'openai'], ['LiveKit', null]] },
];
export const SHIP = { group: 'Shipping', cap: 'ink', tools: [['Vercel', 'vercel'], ['Docker', 'docker'], ['Actions', 'githubactions']] };
const VOICE = [[-0.24, 0.07], [-0.12, 0.17], [0, 0.26], [0.12, 0.13], [0.24, 0.05]].map(([x, h]) => [[x, -h], [x, h]]);

const ROW = 1.34; // rows sit apart so the names on the fronts stay readable

export function stack(opts = {}) {
  const key = ([name, id], cap, x, y) => ({
    x, y, w: 1, cap,
    art: ({ c, z, centre: [cx, cy], mesh }) => [
      id ? print(c.ink, onTop(cx, cy, z), (f) => icon(id, 0.46, f)) : lines(c.ink, 80, onTop(cx, cy, z), VOICE),
      frontName(name, 0.162, c.ink, mesh, { v: 0.56 }),
    ],
  });
  const keys = STACK.flatMap((r, i) => [...r.tools.map((t, x) => key(t, r.cap, x, (2 - i) * ROW)), key(SHIP.tools[i], SHIP.cap, 5, (2 - i) * ROW)]);
  // a steady, unhurried typing order that jumps around the board
  keys.forEach((_, i) => { keys[(i * 7 + 3) % keys.length].press = [{ at: 0.6 + i * 0.5 }]; });
  return board({
    keys, base: { cap: 'chalk', well: '#8f8f88', shadow: '#33332f' }, width: 840, yaw: [-16, -5], pitch: 47, h: 0.5, loop: 10, sway: 16, pad: [6, 34, 36, 10],
    label: [...STACK, SHIP].map((g) => `${g.group}: ${g.tools.map((t) => t[0]).join(', ')}`).join('. ') + '.', ...opts,
  });
}
