export const PLANS = [{ name: 'review-11dec', title: 'Review plan', total: 33 }];

const TAG = /\b([a-z][a-z0-9]*-[a-z0-9-]+)((?:\s+(?:helps\s+)?#\d+)+)/gi;
const NUMBER = /(helps\s+)?#(\d+)/gi;

export const tagsOf = ref =>
  [...String(ref ?? '').matchAll(TAG)].flatMap(m =>
    [...m[2].matchAll(NUMBER)].map(k => ({ name: m[1].toLowerCase(), n: Number(k[2]), helps: Boolean(k[1]) })),
  );

export function groupOf(cards) {
  const closing = cards.filter(c => !c.helps);
  if (closing.length && closing.every(c => c.truth.finished)) return 'done';
  if (cards.some(c => c.truth.working)) return 'built';
  if (cards.some(c => c.truth.finished)) return 'part';
  return 'none';
}

function planItems(plan, items, truths) {
  const byNumber = new Map();
  for (const item of items)
    for (const t of tagsOf(item.ref)) {
      if (t.name !== plan.name || !truths.has(item.id)) continue;
      const list = byNumber.get(t.n) ?? [];
      if (!list.some(c => c.item.id === item.id)) list.push({ item, truth: truths.get(item.id), helps: t.helps });
      byNumber.set(t.n, list);
    }
  const total = Math.max(plan.total, ...byNumber.keys(), 0);
  return Array.from({ length: total }, (_, i) => {
    const cards = byNumber.get(i + 1) ?? [];
    return { n: i + 1, cards, item: (cards.find(c => !c.helps) ?? cards[0])?.item ?? null, group: groupOf(cards) };
  });
}

export function plansOf(items, truths, table = PLANS) {
  const seen = new Map(table.map(p => [p.name, { ...p }]));
  for (const item of items)
    for (const t of tagsOf(item.ref)) if (!seen.has(t.name)) seen.set(t.name, { name: t.name, title: t.name, total: 0 });
  return [...seen.values()]
    .map(plan => ({ ...plan, rows: planItems(plan, items, truths) }))
    .map(plan => ({ ...plan, total: plan.rows.length }));
}

export function summaryOf(plan) {
  const count = group => plan.rows.filter(r => r.group === group).length;
  const [done, built, part, none] = ['done', 'built', 'part', 'none'].map(count);
  return { done, built, part, none, words: `${done} done · ${built} being built · ${part} part done · ${none} not started` };
}

export const GROUP_WORDS = { done: 'Done', built: 'Being built', part: 'Part done', none: 'Not started' };
