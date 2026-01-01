import { $, btn, el, toast } from './dom.js';
import { UNSORTED, kindOf } from './kinds.js';
import { START_HERE, isSorted, waitingGroups } from './priority.js';
import { answerItem, showItem } from './detail.js';
import { isWebLink } from './links.js';
import { began, counter, keepCounting } from './waited.js';
import { markLate } from './due.js';

function focusAfter(nextId, panel) {
  const next = [...document.querySelectorAll('#waiting .todo-row')].find(r => r.dataset.id === nextId);
  if (next) return next.querySelector('.todo-main').focus();
  panel.setAttribute('tabindex', '-1');
  panel.focus();
}

const SURE_MS = 5000;
let armed = null;

function disarm() {
  if (!armed) return;
  const { button, label, timer, outside } = armed;
  armed = null;
  clearTimeout(timer);
  document.removeEventListener('pointerdown', outside, true);
  button.removeEventListener('blur', disarm);
  button.classList.remove('sure');
  button.textContent = 'Yes';
  button.setAttribute('aria-label', label);
}

function arm(button, item) {
  disarm();
  const outside = e => button.contains(e.target) || disarm();
  armed = { button, label: button.getAttribute('aria-label'), timer: setTimeout(disarm, SURE_MS), outside };
  document.addEventListener('pointerdown', outside, true);
  button.addEventListener('blur', disarm);
  button.classList.add('sure');
  button.textContent = 'Sure? Yes';
  button.setAttribute('aria-label', `Sure? Press again to say yes: ${item.short}`);
  toast('Sure? Tap Yes again to send it.');
}

function yesButton(item, view) {
  const b = btn('todo-yes', `Yes, go: ${item.short}`);
  b.textContent = 'Yes';
  b.onclick = async () => {
    if (armed?.button !== b) return arm(b, item);
    disarm();
    b.disabled = true;
    const nextId = b.closest('.todo-row').nextElementSibling?.dataset.id ?? null;
    const panel = b.closest('.panel');
    try {
      await answerItem(item, 'yes');
    } catch (error) {
      b.disabled = false;
      return toast(error.message);
    }
    await view.reload();
    if (!document.contains(b)) focusAfter(nextId, panel);
  };
  return b;
}

function openLink(item) {
  const a = el('a', 'todo-open', 'Open');
  a.href = item.link;
  a.target = '_blank';
  a.rel = 'noopener';
  a.setAttribute('aria-label', `Open ${item.short}`);
  return a;
}

function row(item, view, number = null) {
  const sorted = isSorted(item);
  const words = sorted ? item.ask : item.title;
  const project = view.projectName(item.project);
  const kind = number ? (kindOf(item.kind) ?? UNSORTED).heading : null;
  const li = el('li', sorted ? 'todo-row' : 'todo-row unsorted');
  li.dataset.id = item.id;

  const since = item.waiting_since;
  const zone = view.state.zone;
  const name = [
    number && `Number ${number}`,
    words,
    project,
    kind,
    item.due && `Due ${item.due}`,
    since && `Waiting since ${began(since, Date.now(), zone)}`,
  ];
  const main = btn('todo-main', name.filter(Boolean).join('. '));
  const icon = el('span', 'ic', item.icon);
  icon.setAttribute('aria-hidden', 'true');
  if (number) icon.append(el('span', 'num', String(number)));
  const small = el('span', 'pj', kind ? `${project} · ${kind}` : project);
  if (item.due) {
    const due = el('span', 'due', `due ${item.due}`);
    due.dataset.due = item.due;
    due.dataset.zone = zone;
    markLate(due, Date.now(), zone);
    small.append(' · ', due);
  }
  const text = el('span', 'todo-words');
  text.append(el('span', 'ask', words), small);
  if (since) {
    const waited = el('span', 'waited', 'since ');
    const count = el('span');
    counter(count, since, zone);
    waited.append(count);
    text.append(waited);
  }
  main.append(icon, text);
  main.onclick = () => showItem(item, view);
  li.append(main);
  if (sorted && item.kind === 'look' && isWebLink(item.link)) li.append(openLink(item));
  if (sorted && item.kind === 'yes' && view.may.answer) li.append(yesButton(item, view));
  return li;
}

function part(heading, rows, start = false) {
  const box = el('div', start ? 'todo-group start' : 'todo-group');
  const head = el('h3', null, heading);
  head.append(' ', el('span', 'n', String(rows.length)));
  const list = el(start ? 'ol' : 'ul');
  list.setAttribute('role', 'list');
  list.append(...rows);
  box.append(head, list);
  return box;
}

export function drawWaiting(view) {
  disarm();
  const { start, groups } = waitingGroups(view.state);
  $('you-n').textContent = String(start.length + groups.reduce((n, g) => n + g.items.length, 0));
  const box = $('waiting');
  if (!start.length && !groups.length) return box.replaceChildren(el('div', 'empty', 'Nothing is waiting for you.'));
  const parts = groups.map(g =>
    part(
      g.heading,
      g.items.map(item => row(item, view)),
    ),
  );
  if (start.length)
    parts.unshift(
      part(
        START_HERE.heading,
        start.map((item, n) => row(item, view, n + 1)),
        true,
      ),
    );
  box.replaceChildren(...parts);
  keepCounting();
}
