import { btn, el } from './dom.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const VIEWS = [
  { key: 'website', name: 'Website', title: 'Website visitors' },
  { key: 'studio', name: 'Studio', title: 'Studio visitors' },
  { key: 'both', name: 'Both', title: 'Website and studio visitors' },
];
export const viewOf = key => VIEWS.find(v => v.key === key) ?? VIEWS[0];

export const monthDay = key => `${Number(key.slice(8, 10))} ${MONTHS[Number(key.slice(5, 7)) - 1]}`;

export function dayBars(days, labels = true) {
  return days.map((d, i) => ({
    value: d.visitors,
    today: i === days.length - 1,
    said: `${monthDay(d.day)}: ${d.visitors}`,
    letter: labels && (i === 0 || i === days.length - 1) ? monthDay(d.day) : '',
    anchor: i === 0 ? 'start' : 'end',
  }));
}

export function figureRow(list) {
  const row = el('div', 'figs');
  for (const [n, words] of list) {
    const one = el('span', 'fig');
    one.append(el('span', 'big', String(n)), el('span', 'small', words));
    row.append(one);
  }
  return row;
}

export const figures = basics =>
  figureRow([
    [basics.today, 'today'],
    [basics.week, '7 days'],
    [basics.month, '30 days'],
  ]);

export const COUNTING = 'Counting starts when the counter goes live on whackyweather.cloud.';

export const zeroRow = () =>
  figureRow([
    [0, 'countries'],
    [0, 'devices'],
    ['0%', 'stayed 30 s +'],
  ]);

export function card(title, parts, wide = false) {
  const box = el('section', wide ? 'vcard wide' : 'vcard');
  box.append(el('h3', null, title), ...parts);
  return box;
}

export const note = (words, cls = 'vnote') => el('p', cls, words);

export function meterRow(row, withCount = true) {
  const line = el('div', 'vrow');
  const bar = el('span', 'meter');
  bar.setAttribute('aria-hidden', 'true');
  const fill = el('span', 'mfill');
  fill.style.width = `${row.share}%`;
  bar.append(fill);
  line.append(el('span', 'name', row.name), bar, el('span', 'num', withCount ? `${row.count} · ${row.share}%` : `${row.share}%`));
  return line;
}

export function few(parts, cut, count = parts.length) {
  if (parts.length <= cut + 1) return parts;
  const rest = parts.slice(cut);
  const more = btn('more');
  const show = open => {
    for (const p of rest) p.hidden = !open;
    more.setAttribute('aria-expanded', String(open));
    more.textContent = open ? 'Show fewer' : `Show all ${count}`;
  };
  more.onclick = () => show(more.getAttribute('aria-expanded') !== 'true');
  show(false);
  return [...parts, more];
}

const SHOWN = 5;

export function group(title, list) {
  const parts = list.rows.length
    ? few(
        list.rows.map(r => meterRow(r)),
        SHOWN,
      )
    : [note('Nothing counted yet.')];
  if (list.more) parts.push(note(`and ${list.more} more at GoatCounter`));
  return card(title, parts);
}
