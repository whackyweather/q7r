import { btn, el } from './dom.js';
import { openSheet } from './sheet.js';
import { showItem } from './detail.js';
import { statusItems } from './ring.js';

export function openStatus(status, view) {
  const items = statusItems(view.state.items, status.id);
  openSheet('', `${status.label} (${items.length})`, list => {
    if (!items.length) list.append(el('p', 'd', 'Nothing here.'));
    for (const item of items) {
      const row = btn('srow', item.title);
      row.append(el('span', 'ic', item.icon), el('span', 'lbl', item.title));
      row.onclick = () => showItem(item, view);
      list.append(row);
    }
  });
}
