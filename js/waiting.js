import { $, btn, el, toast } from './dom.js';
import { arm, disarm, isArmed } from './sure.js';
import { UNSORTED, kindOf } from './kinds.js';
import { START_HERE, isSorted, waitingGroups, waitingInOrder } from './priority.js';
import { openSheet, closeSheet } from './sheet.js';
import { answerItem, showItem } from './detail.js';
import { isWebLink } from './links.js';
import { linkPart } from './cards.js';
import { began, counter, keepCounting } from './waited.js';
import { dueShown, markLate } from './due.js';
import { previewRow } from './previews.js';
import { pokedWords } from './voice.js';
import { approvalLabel } from './approval.js';
import { changedLine, coversLine } from './covers.js';

function focusAfter(nextId, panel) {
  const next = [...document.querySelectorAll('#waiting .todo-row')].find(r => r.dataset.id === nextId);
  if (next) return next.querySelector('.todo-main').focus();
  panel.setAttribute('tabindex', '-1');
  panel.focus();
}

function yesButton(item, view, inSheet) {
  const answer = item.kind === 'do' ? 'done' : 'yes';
  const word = answer === 'done' ? 'Done' : 'Yes';
  const b = btn('todo-yes', `${word}: ${approvalLabel(item)}`);
  b.textContent = word;
  b.onclick = async () => {
    if (!isArmed(b))
      return arm(b, {
        text: `Sure? ${word}`,
        label: `Sure? Press again to say ${word.toLowerCase()}: ${approvalLabel(item)}`,
        toast: `Sure? Tap ${word} again to send it.`,
      });
    disarm();
    await send(b, item, view, inSheet, answer);
  };
  return b;
}

function notNowButton(item, view, inSheet) {
  const b = btn('todo-later', `Not now: ${approvalLabel(item)}`);
  b.textContent = 'Not now';
  b.onclick = () => {
    disarm();
    return send(b, item, view, inSheet, 'not-now');
  };
  return b;
}

async function send(b, item, view, inSheet, answer) {
  const buttons = [...b.closest('.todo-row').querySelectorAll('button')];
  buttons.forEach(x => (x.disabled = true));
  const nextId = b.closest('.todo-row').nextElementSibling?.dataset.id ?? null;
  const panel = b.closest('.panel');
  try {
    await answerItem(item, answer, view);
  } catch (error) {
    buttons.forEach(x => (x.disabled = false));
    return toast(error.message);
  }
  if (inSheet) closeSheet();
  await view.reload();
  if (!inSheet && !document.contains(b)) focusAfter(nextId, panel);
}

const answerable = (item, sorted, view) => sorted && (item.kind === 'yes' || item.kind === 'do') && view.may.answer;

function openLink(item) {
  const a = el('a', 'todo-open', 'Open');
  a.href = item.link;
  a.target = '_blank';
  a.rel = 'noopener';
  a.setAttribute('aria-label', `Open ${approvalLabel(item)}`);
  return a;
}

function row(item, view, number = null, inSheet = false) {
  const sorted = isSorted(item);
  const words = approvalLabel(item);
  const project = view.projectName(item.project);
  const kind = number ? (kindOf(item.kind) ?? UNSORTED).heading : null;
  const li = el('li', sorted ? 'todo-row' : 'todo-row unsorted');
  li.dataset.id = item.id;

  const since = item.waiting_since;
  const zone = view.state.zone;
  const name = [
    number && `Number ${number}`,
    words,
    coversLine(item.covers),
    project,
    kind,
    item.due && `Due ${dueShown(item.due, Date.now(), zone)}`,
    since && `Waiting since ${began(since, Date.now(), zone)}`,
  ];
  const main = btn('todo-main', name.filter(Boolean).join('. '));
  const icon = el('span', 'ic', item.icon);
  icon.setAttribute('aria-hidden', 'true');
  if (number) icon.append(el('span', 'num', String(number)));
  const small = el('span', 'pj', kind ? `${project} · ${kind}` : project);
  if (item.due) {
    const due = el('span', 'due', `due ${dueShown(item.due, Date.now(), zone)}`);
    due.dataset.due = item.due;
    due.dataset.zone = zone;
    markLate(due, Date.now(), zone);
    small.append(' · ', due);
  }
  const text = el('span', 'todo-words');
  text.append(el('span', 'ask', words), small);
  for (const line of [coversLine(item.covers), changedLine(item.changed)]) if (line) text.append(el('span', 'waited', line));
  const poked = pokedWords(view, `item:${item.id}`);
  if (poked) text.append(el('span', 'waited poked', poked));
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
  if (isWebLink(item.link)) li.append(openLink(item));

  else if (!answerable(item, sorted, view)) li.append(linkPart(item));
  if (answerable(item, sorted, view)) li.append(yesButton(item, view, inSheet), notNowButton(item, view, inSheet));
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

export const waitingPreviews = state => (state.previews ?? []).filter(p => p.waits);

function groupParts(view) {
  const { start, groups } = waitingGroups(view.state);
  const previews = waitingPreviews(view.state);
  const parts = groups.map(g =>
    part(
      g.heading,
      g.items.map(item => row(item, view, null, true)),
    ),
  );
  if (start.length)
    parts.unshift(
      part(
        START_HERE.heading,
        start.map((item, n) => row(item, view, n + 1, true)),
        true,
      ),
    );
  if (previews.length)
    parts.unshift(
      part(
        'Previews to look at',
        previews.map(p => previewRow(p, view)),
      ),
    );
  return parts;
}

function openList(view, total) {
  openSheet('✉', `Waiting for you (${total})`, list => {
    const box = el('div', 'todo');
    box.append(...groupParts(view));
    list.append(box);
  });
}

export const SHOWN = 3;

export function drawWaiting(view, shown = SHOWN) {
  disarm();
  const { ranked, unranked } = waitingInOrder(view.state);

  const all = [...waitingPreviews(view.state).map(p => ({ preview: p })), ...ranked, ...unranked];
  $('you-n').textContent = String(all.length);
  const box = $('waiting');
  box.closest('.panel').classList.toggle('quiet', !all.length);
  if (!all.length) return box.replaceChildren(el('div', 'empty', 'Nothing is waiting for you.'));
  const list = el('ul', 'todo-group compact');
  list.setAttribute('role', 'list');
  list.append(...all.slice(0, shown).map(item => (item.preview ? previewRow(item.preview, view) : row(item, view))));

  const parts = view.state.cannot ? [el('div', 'empty', view.state.cannot), list] : [list];
  if (all.length > shown) {
    const more = btn('todo-more', `${all.length - shown} more waiting for you. Show the whole list.`);
    more.textContent = `${all.length - shown} more`;
    more.onclick = () => openList(view, all.length);
    parts.push(more);
  }
  box.replaceChildren(...parts);
  keepCounting();
}
