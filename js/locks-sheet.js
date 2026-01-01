import { btn, el, toast } from './dom.js';
import { getLocks } from './api.js';
import { openSheet } from './sheet.js';

export const LOCKS_LINK = 'Locks and gates';

function more(rule, labels, id) {
  const box = el('div', 'lock-more');
  box.id = id;
  box.hidden = true;
  for (const key of Object.keys(labels)) {
    box.append(el('h4', null, labels[key]), el('p', null, rule.more[key]));
  }
  return box;
}

function ruleBlock(rule, labels) {
  const block = el('section', 'lock');
  const id = `lock-${rule.id}`;
  const press = btn('srow lock-press');
  press.setAttribute('aria-expanded', 'false');
  press.setAttribute('aria-controls', id);
  const words = el('span', 'lock-words');
  words.append(el('b', 'lock-name', rule.name), el('span', 'lock-plain', rule.plain));
  press.append(words);
  const detail = more(rule, labels, id);
  press.onclick = () => {
    const open = press.getAttribute('aria-expanded') !== 'true';
    press.setAttribute('aria-expanded', String(open));
    detail.hidden = !open;
  };
  block.append(press, detail);
  if (rule.figures.length) {
    const nums = el('p', 'lock-figures');
    for (const f of rule.figures) {
      const one = el('span', 'lock-figure');
      one.append(el('b', 'mono', String(f.n)), ` ${f.says}`);
      nums.append(one);
    }
    block.append(nums);
  }
  if (rule.items.length) {
    const rows = el('ul', 'lock-items');
    for (const item of rule.items) {
      const row = el('li');
      row.append(el('b', null, item.name), ' ', el('span', null, item.plain));
      rows.append(row);
    }
    block.append(rows);
  }
  return block;
}

export async function openLocks() {
  let answer;
  try {
    answer = await getLocks();
  } catch (error) {
    toast(error.message);
    return;
  }
  openSheet('🔒', LOCKS_LINK, list => {
    for (const step of answer.steps) {
      list.append(el('h3', 'lock-step', `${step.n}. ${step.name}`));
      for (const rule of step.rules) list.append(ruleBlock(rule, answer.labels));
    }
  });
}
