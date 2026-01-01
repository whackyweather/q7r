import { $, el } from './dom.js';
import { limited, onReturn } from './fresh.js';

const AGAIN_MS = 5 * 60_000;
const put = (box, ...parts) => (box.append(...parts), box);

function bar({ words, value, part, look }, cls = 'c-m') {
  const top = put(el('div', 't'), words instanceof Node ? words : el('span', null, words), el('b', look === 'red' ? 'c-red' : null, value));
  const line = el('span', `c-b ${part === null ? 'none' : look}`.trim());
  if (part !== null) {
    const fill = el('i');
    fill.style.width = `${part}%`;
    line.append(fill);
  }
  return put(el('div', cls), top, line);
}

const pair = (name, value, red = false) => [el('span', 'c-k', name), el('span', `c-v${red ? ' c-red' : ''}`, value)];

function total(t) {
  const words = put(
    el('span'),
    'Everything together: ',
    el('b', t.red ? 'c-red' : null, t.spent ?? 'not known'),
    ` of ${t.budget} this month`,
  );
  if (t.example) put(words, ' ', el('i', 'ex', `${t.budget} is an example`));
  const value = t.part === null ? '' : `${t.part}%`;
  return put(el('section', 'c-all'), bar({ words, value, part: t.part, look: t.red ? 'red' : '' }), el('span', 'c-s', t.note));
}

function service(s) {
  const cost = put(el('div', 'c-cost'), el('span', 'c-k', 'Cost so far'));
  cost.append(el('span', `${s.money ? 'c-big' : 'c-v'}${s.red && !s.calm ? ' c-red' : ''}`, s.cost));
  for (const line of s.costNote) cost.append(el('span', 'c-s', line));
  const limits = el('div', 'c-lim');
  for (const b of s.bars) limits.append(...('part' in b ? [bar(b)] : pair(b.words, b.value)));
  return put(
    el('section', `c-svc${s.red ? ' red' : ''}`),
    put(el('div', 'c-nm'), el('h2', null, s.name), el('span', null, s.does)),
    cost,
    limits,
    put(el('div'), ...pair('Starts again', s.again)),
    put(el('div'), ...pair('Errors', s.errors, s.errorsRed)),
    el('div', `c-from${s.from.bad ? ' bad' : ''}`, s.from.words),
  );
}

function box(name, heads, rows) {
  const row = (cells, cls = 'c-r', red = false) =>
    put(
      el('div', cls),
      el('b', null, cells[0]),
      ...cells.slice(1).map((c, i) => el('span', red && i === cells.length - 2 ? 'c-red' : null, c)),
    );
  const out = put(el('section', 'c-box'), el('h2', null, name));
  if (typeof rows === 'string') return put(out, row([rows]));
  return put(out, row(heads, 'c-r h'), ...rows.map(r => row(r.cells, 'c-r', r.red)));
}

function draw(a) {
  const stores = typeof a.stores === 'string' ? a.stores : a.stores.map(s => ({ cells: [s.name, s.space, s.moved] }));
  const machines = a.machines.map(m => ({ cells: [m.name, m.busy, m.disk], red: m.red }));
  $('costs').replaceChildren(
    total(a.total),
    el('h1', 'v-headline', a.headline),
    ...a.services.map(service),
    put(
      el('div', 'c-two'),
      box('Cloud stores', ['Store', 'Space', 'Up / down, 7 days'], stores),
      box('Our two machines', ['Machine', 'Processor', 'Disk'], machines),
    ),
  );
}

let timer = null;
let drawn = false;

function say(words) {
  const line = el('p', 'v-empty', words);
  line.id = 'costs-said';
  $('costs-said')?.remove();
  if (drawn) $('costs').prepend(line);
  else $('costs').replaceChildren(line);
}

async function load() {
  clearTimeout(timer);
  try {
    const r = await fetch('/api/costs', limited());
    const answer = await r.json();
    if (r.ok) (draw(answer), (drawn = true));
    else say(answer.said ?? 'The board could not answer.');
  } catch {
    say(drawn ? 'The board can’t be reached. These are the last figures it gave.' : 'The board can’t be reached.');
  }
  timer = setTimeout(load, AGAIN_MS);
}

onReturn(load);
load();
