import { $, btn, el } from './dom.js';
import { firstClause } from './lanes.js';
import { openToday } from './feed.js';

const MOST = 4;

export function drawLive(view) {
  const list = view.state.live ?? [];
  const head = el('h2');
  const top = el('div', 'phead');
  top.dataset.poke = 'Went live';
  const open = btn('panel-open', `Went live in the last 24 hours: ${list.length}. Show today's log.`);
  open.id = 'h-live';
  open.textContent = 'Went live · 24 h';
  open.onclick = () => openToday(view);
  head.append(open);
  top.append(head);
  const ul = el('ul', 'plain');
  if (!list.length) ul.append(el('li', 'calm', 'Nothing went live in the last 24 hours.'));
  const shown = list.length > MOST ? list.slice(0, MOST - 1) : list;
  for (const e of shown) {
    const li = el('li');
    const project = view.state.projects.find(p => p.id === e.project);
    li.append(el('b', null, project?.board ?? project?.name ?? 'All'), `: ${firstClause(e.text, 90)}`);
    ul.append(li);
  }
  if (shown.length < list.length) ul.append(el('li', 'calm', `+ ${list.length - shown.length} more`));
  $('live').replaceChildren(top, ul);
}
