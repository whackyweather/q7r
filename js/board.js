import { el } from './dom.js';
import { card } from './cards.js';
import { nextLane } from './lanes.js';
import { openSheet } from './sheet.js';

export function cardsSheet(title, groups, view) {
  const now = view.nowMs();
  openSheet('', title, list => {
    if (!groups.some(g => g.entries.length)) list.append(el('p', 'd', 'Nothing here.'));
    for (const g of groups.filter(x => x.entries.length)) {
      if (g.heading) list.append(el('h3', null, `${g.heading} (${g.entries.length})`));
      const grid = el('div', 'cards');
      for (const { item, when } of g.entries) grid.append(card(item, view, { when: when && { words: when.words }, now }));
      list.append(grid);
    }
  });
}

export const lanesOf = view => nextLane(view.state, new Date(view.nowMs()).toISOString(), view.state.zone, view.truths());

export const openNext = view =>
  cardsSheet(`Next, picked (${lanesOf(view).picked.length})`, [{ heading: '', entries: lanesOf(view).picked }], view);

export function openLater(view) {
  const { later } = lanesOf(view);
  cardsSheet(`Later (${later.rest.length})`, [{ heading: '', entries: later.rest.map(item => ({ item, when: null })) }], view);
}
