import { btn, copy, el, toast } from './dom.js';
import { statusOf } from './statuses.js';
import { isWebLink } from './links.js';
import { openSheet, closeSheet } from './sheet.js';
import * as api from './api.js';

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
  yes: { label: 'Yes, go', cls: 'yes', said: item => `Saved. The ${item.chat} chat picks it up.` },
  'not-now': { label: 'Not now', cls: null, said: () => 'Parked.' },
};

export async function answerItem(item, answer) {
  await api.answer(item.id, answer);
  toast(ANSWERS[answer].said(item));
}

function answerButtons(item, view) {
  const row = el('div', 'acts');
  for (const [answer, { label, cls }] of Object.entries(ANSWERS))
    row.append(doButton(label, cls, view.may.answer, () => answerItem(item, answer), view));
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
    const where = [view.projectName(item.project), statusOf(item.status).label, item.ref, `${item.chat} chat`].filter(Boolean);
    list.append(el('div', 'meta', where.join(' · ')));
    if (item.written_by) list.append(el('div', 'meta', `by ${item.written_by}`));
    if (item.status === 'you') {
      list.append(el('h3', null, 'Your call'));
      if (item.ask) list.append(el('p', 'ask', item.ask));
      list.append(answerButtons(item, view));
    }
    if (view.state.order.includes(item.id))
      list.append(el('h3', null, `Number ${view.state.order.indexOf(item.id) + 1} in your order`), moveButtons(item, view));
    const row = el('div', 'acts');
    if (isWebLink(item.link)) {
      const a = el('a', null, 'Open preview');
      a.href = item.link;
      a.target = '_blank';
      a.rel = 'noopener';
      row.append(a);
    }
    row.append(startInChat(item));
    list.append(row);
    const cannot = view.state.note ?? 'This device can look but not press. Open it on one of your own devices.';
    if (!view.may.answer) list.append(el('p', 'meta', cannot));
  });
}
