import { KINDS, KIND_IDS, UNSORTED, kindOf } from './kinds.js';

export const START_HERE = { count: 3, heading: 'Start here' };

export const isSorted = item => Boolean(item.ask && kindOf(item.kind));

export function waitingInOrder(state) {
  const waiting = state.items.filter(i => i.status === 'you');
  const priority = state.priority ?? [];
  const ranked = priority.map(id => waiting.find(i => i.id === id)).filter(Boolean);
  const key = item => {
    const at = state.order.indexOf(item.id);
    const kind = isSorted(item) ? KIND_IDS.indexOf(item.kind) : KIND_IDS.length;
    return [
      kind === KIND_IDS.length ? 1 : 0,
      item.due ? 0 : 1,
      kind,
      at < 0 ? Infinity : at,
      state.projects.findIndex(p => p.id === item.project),
    ];
  };
  const before = (a, b) => key(a).reduce((d, x, n) => d || x - key(b)[n], 0);
  const unranked = waiting.filter(i => !priority.includes(i.id)).sort(before);
  return { ranked, unranked };
}

export function waitingGroups(state) {
  const { ranked, unranked } = waitingInOrder(state);
  const start = ranked.slice(0, START_HERE.count);
  const rest = [...ranked.slice(START_HERE.count), ...unranked];
  const groups = KINDS.map(k => ({ kind: k.id, heading: k.heading, items: rest.filter(i => isSorted(i) && i.kind === k.id) }));
  groups.push({ kind: UNSORTED.id, heading: UNSORTED.heading, items: rest.filter(i => !isSorted(i)) });
  return { start, groups: groups.filter(g => g.items.length) };
}
