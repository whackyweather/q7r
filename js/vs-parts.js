import { btn, el } from './dom.js';

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function tile(n, words, sub = null, press = null, name = null) {
  const box = press ? btn('v-tile press', name ?? `${n} ${words}. Show them.`) : el('div', 'v-tile');
  box.append(el('b', null, String(n)), el('span', 'w', words));
  if (sub) box.append(el('i', null, sub));
  if (press) box.onclick = press;
  return box;
}

export function title(words, side = null) {
  const h = el('h3', 'v-h');
  h.append(el('span', null, words));
  if (side) h.append(el('small', null, side));
  return h;
}

export function row({ name, count, share, press, label, cls = '' }) {
  if (!(count > 0)) return null;
  const b = btn(`v-row ${cls}`.trim(), label ?? `${name}, ${count}. Open.`);
  const bar = el('span', 'bar');
  const fill = el('span', 'fill');
  fill.style.width = `${Math.max(2, Math.round(100 * share))}%`;
  bar.append(fill);
  b.append(el('span', 'nm', name), bar, el('span', 'ct', String(count)), el('span', 'go', '›'));
  b.onclick = press;
  return b;
}

export function rowList(items, { press, cut = 5, unit = 'visits' }) {
  const top = Math.max(1, ...items.map(i => i.visits));
  const rows = items
    .map(i =>
      row({
        name: i.name,
        count: i.visits,
        share: i.visits / top,
        press: () => press(i),
        label: `${i.name}, ${plural(i.visits, unit.replace(/s$/, ''))}. Open.`,
      }),
    )
    .filter(Boolean);
  const box = el('div', 'v-rows');
  box.append(...rows.slice(0, cut));
  if (rows.length > cut) {
    const more = btn('v-more', `Show the other ${rows.length - cut}`);
    more.textContent = `+ ${rows.length - cut} more`;
    more.onclick = () => {
      box.append(...rows.slice(cut));
      more.remove();
    };
    box.append(more);
  }
  return box;
}

export function pill(words, press, cls = '') {
  const b = btn(`v-pill ${cls}`.trim());
  b.textContent = words;
  b.onclick = press;
  return b;
}

export const note = (words, cls = 'v-note') => el('p', cls, words);

export function journey(pages) {
  const parts = [];
  for (const p of pages) {
    const name = p.path === '/' ? 'Front page /' : p.path;
    const last = parts.at(-1);
    if (last && last.name === name) last.n++;
    else parts.push({ name, n: 1 });
  }
  return parts.map(p => (p.n > 1 ? `${p.name} (${p.n} times)` : p.name)).join(' → ');
}
