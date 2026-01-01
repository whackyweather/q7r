import { el } from './dom.js';

const NS = 'http://www.w3.org/2000/svg';

export function svg(tag, attributes, text) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, String(v));
  if (text !== undefined) e.textContent = text;
  return e;
}

export function bars(days, { width, top, values = false }) {
  const step = width / days.length;

  const room = values ? 30 : 40;
  const picture = svg('svg', { viewBox: `0 0 ${width} 60`, role: 'img', 'aria-label': days.map(d => d.said).join(', ') });
  days.forEach((d, i) => {
    const h = Math.max((room * d.value) / top, 0.5);
    const x = i * step + step * 0.18;
    picture.append(svg('rect', { x, y: 46 - h, width: step * 0.64, height: h, rx: 1.5, class: d.today ? 'bar today' : 'bar' }));
    if (d.letter) {
      const anchor = d.anchor ?? 'middle';
      const at = { start: x, middle: i * step + step / 2, end: x + step * 0.64 }[anchor];
      picture.append(svg('text', { x: at, y: 57, 'text-anchor': anchor, class: 'day' }, d.letter));
    }
    if (values && d.value)
      picture.append(svg('text', { x: i * step + step / 2, y: 43 - h, 'text-anchor': 'middle', class: 'val' }, d.value));
  });
  return picture;
}

export function pairBars(days, top) {
  const box = el('span', 'hbars');
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', days.map(d => `${d.letter}: ${d.future ? 'not yet' : d.hours} hours, last week ${d.last}`).join(', '));
  for (const d of days) {
    const col = el('span', `hb${d.today ? ' today' : ''}${d.future ? ' future' : ''}`);
    const plot = el('span', 'hcol');
    const last = el('span', 'hlast');
    last.style.height = `${(100 * d.last) / top}%`;
    const now = el('span', 'hnow');
    now.style.height = `${(100 * d.hours) / top}%`;
    plot.append(last, now);
    col.append(el('span', 'hv', d.future ? '' : String(Math.round(d.hours * 10) / 10)), plot, el('span', 'hd', d.letter));
    box.append(col);
  }
  return box;
}

export function miniColumns(list, name) {
  const top = Math.max(1, ...list.map(d => d.value));
  const box = el('span', 'vcols');
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', `${name}: ${list.map(d => d.said).join(', ')}`);
  for (const d of list) {
    const col = el('span', d.today ? 'vc today' : 'vc');
    col.style.height = `${Math.max(2, (100 * d.value) / top)}%`;
    col.title = d.said;
    box.append(col);
  }
  return box;
}
