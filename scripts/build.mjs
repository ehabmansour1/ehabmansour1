// Rebuilds every picture in assets/ and the README from live GitHub data.
// Run locally with: GITHUB_TOKEN=$(gh auth token) node scripts/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from './lib/github.mjs';
import { hero } from './render/hero.mjs';
import { stack, STACK, SHIP } from './render/stack.mjs';
import { year } from './render/year.mjs';
import { single } from './render/single.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const me = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/profile.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error('GITHUB_TOKEN is not set');
const { calendar, repos } = await load(me.login, token);

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = (n) => n.toLocaleString('en-US');
const date = (iso, o = { month: 'short', day: 'numeric' }) => new Date(iso).toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
const days = (n) => `${num(n)} ${n === 1 ? 'day' : 'days'}`;

// ---- pictures: each one has a still copy for people who turn motion off
const kept = new Set();
const save = (name, draw, { play = false } = {}) => {
  for (const [dir, opts] of [['', {}], ['still', { still: true }], ...(play ? [['play', { play: true }]] : [])]) {
    const file = path.join(ROOT, 'assets', dir, `${name}.svg`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, draw(opts));
    kept.add(path.relative(ROOT, file));
  }
};
const picture = (name, alt, attrs) => `<picture><source media="(prefers-reduced-motion: reduce)" srcset="assets/still/${name}.svg"><img src="assets/${name}.svg" alt="${esc(alt)}" ${attrs}></picture>`;

// GitHub shows README pictures as flat images, so the keys can only answer the mouse in the opened file.
const playable = (name, alt) => `<a href="https://raw.githubusercontent.com/${me.login}/${me.login}/main/assets/play/${name}.svg" title="Click to press the keys">${picture(name, alt, 'width="100%"')}</a>`;

const projects = repos.map((r) => {
  const own = me.projects[r.name] ?? {};
  return { ...r, letters: r.name[0].toUpperCase(), cap: 'blue', text: (r.about ?? '').split(/(?<=\.)\s/)[0], ...own, file: `project-${r.name.toLowerCase().replace(/[^a-z0-9-]/g, '')}` };
});

save('hero', hero, { play: true });
save('year', (o) => year(calendar, o));
save('stack', stack, { play: true });
const order = Object.keys(me.projects);
for (const p of projects) save(p.file, (o) => single({ glyph: p.glyph, letters: p.letters, cap: p.cap, label: p.name, at: 0.6 + ((order.indexOf(p.name) + 8) % 8) * 0.7, loop: 7 }, o));
me.links.forEach((l, i) => save(`link-${l.id}`, (o) => single({ ...l, label: l.name, width: 130, at: 0.6 + i * 0.3, loop: 6 }, o)));
for (const dir of ['assets', 'assets/still', 'assets/play']) for (const f of fs.readdirSync(path.join(ROOT, dir))) {
  const rel = path.join(dir, f);
  if (f.endsWith('.svg') && !kept.has(rel)) fs.unlinkSync(path.join(ROOT, rel)); // pictures of projects no longer listed
}

// ---- README
const facts = (p) => [p.version && `v${p.version}`, p.downloads >= 10 && `${num(p.downloads)} downloads`, p.stars >= 5 && `${num(p.stars)} stars`, `updated ${date(p.pushed)}`].filter(Boolean).join(', ');
const cell = (p) => `<td width="50%" align="center" valign="top"><a href="${p.url}">${picture(p.file, p.name, 'width="130"')}</a><br><b><a href="${p.url}">${esc(p.name)}</a></b><br>${esc(p.text)}<br><sub>${facts(p)}</sub></td>`;
const grid = [];
for (let i = 0; i < projects.length; i += 2) grid.push(`<tr>\n${projects.slice(i, i + 2).map(cell).join('\n')}\n</tr>`);
const best = calendar.best;
const streak = calendar.current > 1 && calendar.current === calendar.longest ? `The current streak of ${days(calendar.current)} is the longest.` : `The longest streak is ${days(calendar.longest)}${calendar.current > 1 ? `, and the current one is ${days(calendar.current)}` : ''}.`;

const values = {
  hero: playable('hero', 'Hi, I’m Ehab Mansour. I build web products, and the AI agents inside them.'),
  total: num(calendar.total),
  yearText: `Every key is a day, and a taller key is a busier one. The tallest is ${date(best.date, { month: 'long', day: 'numeric' })}, with ${num(best.count)}. ${streak}`,
  year: `<a href="https://github.com/${me.login}">${picture('year', `${num(calendar.total)} contributions in the last year, one key per day`, 'width="100%"')}</a>`,
  projects: `<table>\n${grid.join('\n')}\n</table>`,
  stack: playable('stack', [...STACK, SHIP].map((g) => `${g.group}: ${g.tools.map((t) => t[0]).join(', ')}`).join('. ')),
  links: `<p align="center">\n${me.links.map((l) => `<a href="${l.url}">${picture(`link-${l.id}`, l.name, 'width="15%"')}</a>`).join('\n')}\n</p>`,
};
const template = fs.readFileSync(path.join(ROOT, 'data/README.template.md'), 'utf8');
fs.writeFileSync(path.join(ROOT, 'README.md'), template.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in values)) throw new Error(`Unknown field ${k}`); return values[k]; }));
console.log(`${num(calendar.total)} contributions, best ${best.date} (${best.count}), longest ${calendar.longest}, current ${calendar.current}, ${projects.length} projects`);
