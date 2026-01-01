import { btn, copy, el, toast } from './dom.js';
import { dueShown } from './due.js';
import { isWebLink, sameLink } from './links.js';
import { NO_LINK } from './link-words.js';
import { openSheet, closeSheet } from './sheet.js';
import * as api from './api.js';
import { pokeButton, pokedWords } from './voice.js';
import { proofLines } from './truth.js';
import { approvalLabel } from './approval.js';
import { changedLine, coversLine } from './covers.js';

function startInChat(item) {
  const b = btn();
  b.textContent = 'Start in a chat';
  b.onclick = async () => {
    const where = item.ref || 'no doc';
    const text = `From God: "${item.title}" (${where}). Read 00 START HERE, then this item, and tell me where it stands.`;
    toast((await copy(text)) ? `Copied. Paste it into the ${item.chat} chat.` : text);
  };
  return b;
}

function doButton(label, cls, may, run, view) {
  const b = btn(cls);
  b.textContent = label;
  b.disabled = !may;
  b.onclick = async () => {

    const row = [...b.closest('.list').querySelectorAll('.acts button')];
    row.forEach(x => (x.disabled = true));
    try {
      await run();
      closeSheet();
      await view.reload();
    } catch (error) {
      row.forEach(x => (x.disabled = false));
      toast(error.message);
    }
  };
  return b;
}

const ANSWERS = {
  yes: { label: 'Yes, go', cls: 'yes', said: item => `You said yes: ${approvalLabel(item)}. The ${item.chat} chat picks it up.` },
  done: { label: 'Done', cls: 'yes', said: item => `You did it: ${approvalLabel(item)}. The ${item.chat} chat checks it.` },
  'not-now': { label: 'Not now', cls: null, said: () => 'Parked.' },
};

const answersFor = item => [item.kind === 'do' ? 'done' : 'yes', 'not-now'];

export async function answerItem(item, answer, view) {

  const shown = answer === 'yes' ? (view?.state?.previews ?? []).find(p => sameLink(p.link, item.link)) : null;
  await api.answer(item.id, answer, answer === 'yes' ? (item.approval_sha ?? shown?.sha) : undefined);
  toast(ANSWERS[answer].said(item));
}

function answerButtons(item, view) {
  const row = el('div', 'acts');
  for (const answer of answersFor(item)) {
    const { label, cls } = ANSWERS[answer];
    row.append(doButton(label, cls, view.may.answer, () => answerItem(item, answer, view), view));
  }
  return row;
}

function moveButtons(item, view) {
  const at = view.state.order.indexOf(item.id);
  const last = view.state.order.length - 1;
  const row = el('div', 'acts');
  const to = (label, where, off) =>
    doButton(
      label,
      null,
      view.may.answer && !off,
      async () => {
        const n = await api.move(item.id, where);
        toast(`Now number ${n + 1}.`);
      },
      view,
    );
  row.append(to('Make it number 1', 0, at === 0), to('Earlier', at - 1, at === 0), to('Later', at + 1, at === last));
  return row;
}

export function showItem(item, view) {
  openSheet(item.icon, item.title, list => {
    if (item.detail) list.append(el('p', 'd', item.detail));

    const truth = view.truthOf(item);
    const where = [view.projectName(item.project), truth.word, item.ref, `${item.chat} chat`].filter(Boolean);
    list.append(el('div', 'meta', where.join(' · ')));
    for (const line of proofLines(truth)) list.append(el('div', 'meta', line));
    if (item.written_by) list.append(el('div', 'meta', `by ${item.written_by}`));
    if (item.next) list.append(el('div', 'meta', `Next: ${item.next}`));
    if (item.due) list.append(el('div', 'meta', `Due: ${dueShown(item.due, view.nowMs(), view.state.zone)}`));
    if (item.status === 'you') {
      list.append(el('h3', null, 'Your call'));
      if (item.ask) list.append(el('p', 'ask', approvalLabel(item)));
      for (const line of [coversLine(item.covers), changedLine(item.changed)]) if (line) list.append(el('div', 'meta', line));
      list.append(answerButtons(item, view));
    }
    if (view.state.order.includes(item.id))
      list.append(el('h3', null, `Number ${view.state.order.indexOf(item.id) + 1} in your order`), moveButtons(item, view));
    const row = el('div', 'acts');
    if (isWebLink(item.link)) {
      const a = el('a', null, 'Open');
      a.href = item.link;
      a.target = '_blank';
      a.rel = 'noopener';
      row.append(a);
    } else
      row.append(
        el('span', 'meta', item.link === NO_LINK ? 'Nothing to open: only you can do it.' : 'No link: this card does not open anything.'),
      );
    row.append(startInChat(item));
    const poke = pokeButton(
      view,
      { target: `item:${item.id}`, label: `${item.status === 'you' ? approvalLabel(item) : item.short} (${item.id})` },
      'Poke God',
    );
    if (poke) row.append(poke);
    list.append(row);
    const poked = pokedWords(view, `item:${item.id}`);
    if (poked) list.append(el('p', 'meta', poked.replace(/^poked/, 'You poked')));
    const cannot = view.state.cannot ?? view.state.note ?? 'This device can look but not press. Open it on one of your own devices.';
    if (!view.may.answer) list.append(el('p', 'meta', cannot));
  });
}
