import { FOR_YOU, IN_HAND, STATUSES } from './statuses.js';
import { btn, el } from './dom.js';

const NS = 'http://www.w3.org/2000/svg';
const R = 42;
const C = 2 * Math.PI * R;
const GAP = 0.8;

export function counts(items) {
  return STATUSES.map(s => [s, items.filter(i => i.status === s.id).length]).filter(([, n]) => n > 0);
}

export const inHand = items => items.filter(i => IN_HAND.has(i.status)).length;

export const forYou = items => items.filter(i => FOR_YOU.has(i.status)).length;

export const statusItems = (items, id) => items.filter(i => i.status === id).sort((a, b) => b.updated.localeCompare(a.updated));

export const arcCounts = list => list.filter(([s]) => IN_HAND.has(s.id) || s.id === 'done');

export function arcs(list, c = C) {
  const total = list.reduce((sum, [, n]) => sum + n, 0);
  let at = 0;
  return list.map(([status, n]) => {
    const length = (c * n) / total;
    const arc = { status, length, offset: at };
    at += length;
    return arc;
  });
}

function svg(tag, attributes) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, String(v));
  return e;
}

export function drawRing(box, items, onOpen) {
  const list = counts(items);
  const shown = arcCounts(list);
  const label = `${forYou(items)} for you. ${inHand(items)} in hand. ${list.map(([s, n]) => `${n} ${s.label}`).join(', ')}`;
  const picture = svg('svg', { viewBox: '0 0 100 100', role: 'img', 'aria-label': label });
  for (const a of arcs(shown))
    picture.append(
      svg('circle', {
        cx: 50,
        cy: 50,
        r: R,
        fill: 'none',
        stroke: `var(${a.status.colour})`,
        'stroke-width': 14,
        'stroke-dasharray': `${Math.max(a.length - GAP, 0.1)} ${C}`,
        'stroke-dashoffset': -a.offset,
        transform: 'rotate(-90 50 50)',
      }),
    );

  const line = (y, n, words) => {
    const t = svg('text', { x: 50, y, 'text-anchor': 'middle', class: 'line' });
    const num = svg('tspan', { class: 'big' });
    num.textContent = String(n);
    const w = svg('tspan', { class: 'small', dx: 3 });
    w.textContent = words;
    t.append(num, w);
    return t;
  };
  picture.append(line(46, forYou(items), 'for you'), line(63, inHand(items), 'in hand'));
  const key = el('div', 'legend');
  for (const [s, n] of list) {
    const row = btn('', `${s.label}: ${n}. Show them.`);
    const swatch = el('i');
    swatch.style.background = `var(${s.colour})`;
    row.append(swatch, s.label, el('b', null, String(n)));
    row.onclick = () => onOpen(s);
    key.append(row);
  }
  box.replaceChildren(picture, key);
}
