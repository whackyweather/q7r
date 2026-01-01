import { clock, el } from './dom.js';
import { openSheet } from './sheet.js';
import { isGod } from './unread.js';

const unread = (entry, view) => {
  const looked = view.state.god?.looked;
  return Boolean(entry.written_by) && !isGod(entry.written_by) && (!looked || Date.parse(entry.at) > Date.parse(looked));
};

function row(entry, view) {
  const r = el('li', unread(entry, view) ? 'feed-row unread' : 'feed-row');
  const words = el('span');
  words.append(
    el(
      'span',
      'meta',
      [
        clock(entry.at, view.state.zone),
        view.projectName(entry.project),
        entry.written_by && `by ${entry.written_by}`,
        unread(entry, view) && 'new for God',
      ]
        .filter(Boolean)
        .join(' · '),
    ),
    el('span', 'd', entry.text),
  );
  r.append(el('span', 'ic', entry.icon), words);
  return r;
}

export function openToday(view) {
  const entries = [...view.state.today].reverse();
  openSheet('', `Today, as it happens (${entries.length})`, sheet => {
    if (!entries.length) return sheet.append(el('p', 'd', 'Nothing has changed yet today.'));
    const list = el('ul', 'feed all');
    list.setAttribute('aria-label', `Today: ${entries.length} changes, newest first`);
    entries.forEach(e => list.append(row(e, view)));
    sheet.append(list);
  });
}
