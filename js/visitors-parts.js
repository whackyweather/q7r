import { el } from './dom.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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

export function chart(picture) {
  const box = el('div', 'chart');
  box.append(picture);
  return box;
}
