import { $, clock, el } from './dom.js';

function row(entry, view) {
  const r = el('li', 'feed-row');
  const words = el('span');
  words.append(
    el(
      'span',
      'meta',
      [clock(entry.at, view.state.zone), view.projectName(entry.project), entry.written_by && `by ${entry.written_by}`]
        .filter(Boolean)
        .join(' · '),
    ),
    el('span', 'd', entry.text),
  );
  r.append(el('span', 'ic', entry.icon), words);
  return r;
}

export function drawFeed(view) {
  const box = $('today');
  const entries = [...view.state.today].reverse();
  if (!entries.length) return box.replaceChildren(el('div', 'empty', 'Nothing has changed yet today.'));
  const list = el('ul', 'feed');
  list.setAttribute('aria-label', `Today: ${entries.length} changes, newest first`);
  list.tabIndex = 0;
  entries.forEach(e => list.append(row(e, view)));
  box.replaceChildren(list);
}
