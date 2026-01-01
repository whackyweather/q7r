import { btn, el } from './dom.js';
import { showItem } from './detail.js';
import { openSheet } from './sheet.js';
import { GROUP_WORDS, summaryOf } from './plans.js';

export function itemProof(row) {
  const said = row.cards.map(c => c.truth.proof ?? (c.truth.said ? `${c.truth.said}, no proof` : null)).filter(Boolean);
  return [...new Set(said)].join(' · ') || 'no branch, no pull request';
}

function itemRow(r, view) {
  const { item } = r;
  const more = r.cards.length > 1 ? ` (+${r.cards.length - 1} card${r.cards.length > 2 ? 's' : ''})` : '';
  const proof = itemProof(r);
  const b = btn('srow plan-row', `${r.n}. ${item.short}${more}. ${GROUP_WORDS[r.group]}. ${proof}. Open.`);
  b.append(
    el('b', 'mono', String(r.n)),
    el('span', 'ic', item.icon),
    el('span', 'lbl', `${item.short}${more}`),
    el('span', `plan-group plan-${r.group}`, GROUP_WORDS[r.group]),
    el('span', 'plan-proof', proof),
  );
  b.onclick = () => showItem(item, view);
  return b;
}

export function openPlan(plan, view) {
  openSheet('🗺️', `${plan.title} ${plan.total}: ${summaryOf(plan).words}`, list => {
    for (const r of plan.rows) {
      if (r.item) list.append(itemRow(r, view));
      else {
        const gap = el('div', 'srow');
        gap.append(el('b', 'mono', String(r.n)), el('span', 'card-nolink wrong', `${r.n} · no card`));
        list.append(gap);
      }
    }
  });
}
