import { $, btn, el } from './dom.js';
import { statusOf } from './statuses.js';
import { showItem } from './detail.js';

function statusChip(item) {
  const chip = el('span', 'st', statusOf(item.status).label);
  chip.style.background = `var(${statusOf(item.status).colour})`;
  return chip;
}

export function drawOrder(view) {
  const ordered = view.state.order.map(id => view.itemOf(id)).filter(Boolean);
  const podium = $('podium');
  const rest = $('rest');
  podium.replaceChildren();
  rest.replaceChildren();

  podium.dataset.n = String(Math.min(ordered.length, 3));
  rest.hidden = ordered.length <= 3;
  if (!ordered.length) return podium.append(el('div', 'empty', 'No order yet.'));
  ordered.slice(0, 3).forEach((item, n) => {
    const b = btn(`tok ${n === 0 ? 'first' : 'second'}`, `Number ${n + 1}: ${item.title}`);
    if (n === 0) b.append(el('span', 'ic', item.icon), el('span', 'lbl', `1 · ${item.short}`), statusChip(item));
    else b.append(el('span', 'num', String(n + 1)), el('span', 'ic', item.icon), el('span', 'lbl', item.short), statusChip(item));
    b.onclick = () => showItem(item, view);
    podium.append(b);
  });
  ordered.slice(3).forEach((item, k) => {
    const b = btn('mini', `Number ${k + 4}: ${item.title}`);
    b.append(el('span', 'ic', item.icon), el('span', 'num', String(k + 4)), el('span', 'lbl', item.short));
    b.onclick = () => showItem(item, view);
    rest.append(b);
  });
}
