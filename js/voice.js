import { btn, clock, el, toast } from './dom.js';
import * as api from './api.js';
import { closeSheet, openSheet } from './sheet.js';

const LIMIT = { poke: 200, message: 600, question: 1000 };

export const pokeOf = (view, target) => (view.state.pokes ?? []).find(n => n.kind === 'poke' && n.target === target) ?? null;

export function pokedWords(view, target) {
  const poke = pokeOf(view, target);
  return poke ? `poked ${clock(poke.at, view.state.zone)}, waiting for God` : '';
}

function field(kind, name, max) {
  const box = el(kind === 'line' ? 'input' : 'textarea', 'say-field');
  if (kind === 'line') box.type = 'text';
  else box.rows = 4;
  box.maxLength = max;
  box.setAttribute('aria-label', name);
  return box;
}

function openPoke(view, { target, label }) {
  openSheet('', `Poke God: ${label}`, list => {
    list.append(el('p', 'd', "One optional line. It goes to the top of God's next look and stays on this until God answers."));
    const line = field('line', 'Your line for God, optional', LIMIT.poke);
    line.placeholder = 'Optional: one line';
    const send = btn('say-send');
    send.textContent = 'Send poke';
    send.onclick = async () => {
      send.disabled = true;
      try {
        await api.poke(target, label, line.value);
      } catch (error) {
        send.disabled = false;
        return toast(error.message);
      }
      closeSheet();
      toast("Poked. It is at the top of God's next look.");
      await view.reload();
    };
    line.onkeydown = e => e.key === 'Enter' && send.click();
    list.append(line, send);
    line.focus();
  });
}

export function pokeButton(view, spec, words = null) {
  if (!view.may.answer || view.state.away) return null;
  const waiting = pokedWords(view, spec.target);
  const b = btn(words ? 'poke-text' : 'poke', `Poke God about ${spec.label}${waiting ? `. ${waiting}. Poke again.` : ''}`);
  if (words) b.textContent = words;
  b.title = waiting || `Poke God about ${spec.label}`;
  b.classList.toggle('poked', Boolean(waiting));
  b.onclick = e => {
    e.stopPropagation();
    openPoke(view, spec);
  };
  return b;
}

export function drawPokes(view) {
  for (const gone of document.querySelectorAll('.poke-note, .phead .poke')) gone.remove();
  for (const head of document.querySelectorAll('[data-poke]')) {
    const spec = { target: `panel:${head.dataset.poke}`, label: head.dataset.poke };
    const button = pokeButton(view, spec);
    if (!button) continue;
    const note = pokedWords(view, spec.target);
    if (note) head.append(el('span', 'poke-note', note));
    head.append(button);
  }
}

function box(kind, title, about, name, max, sendWords, send) {
  const wrap = el('section', `say ${kind}`);
  const input = field('area', name, max);
  const go = btn('say-send');
  go.textContent = sendWords;
  go.onclick = async () => {
    if (!input.value.trim()) return toast('Write something first.');
    go.disabled = true;
    try {
      await send(input.value);
      input.value = '';
    } catch (error) {
      toast(error.message);
    }
    go.disabled = false;
  };
  wrap.append(el('h3', null, title), el('p', 'd', about), input, go);
  return wrap;
}

function questionStatus(q, zone) {
  if (q.status === 'instruction') return 'Made an instruction: sent to God.';
  if (q.status === 'answered') return `Answered by ${q.answered_by} at ${clock(q.answered_at, zone)}: ${q.answer}`;
  return 'Waiting for an answer from a helper. God does not see it.';
}

function questionRow(q, view, again) {
  const li = el('li', `ask-row ${q.status}`);
  li.append(el('span', 'qw', q.words), el('span', 'qs', `${clock(q.at, view.state.zone)} · ${questionStatus(q, view.state.zone)}`));
  if (q.status !== 'instruction') {
    const b = btn('make-instruction', `Make this an instruction: ${q.words.slice(0, 60)}`);
    b.textContent = 'Make this an instruction';
    b.onclick = async () => {
      b.disabled = true;
      try {
        await api.instruction(q.id);
        toast("Sent to God as an instruction. It is at the top of God's next look.");
      } catch (error) {
        b.disabled = false;
        return toast(error.message);
      }
      await view.reload();
      again();
    };
    li.append(b);
  }
  return li;
}

function waitingForGod(view) {
  const list = el('ul', 'ask-list');
  for (const n of view.state.pokes ?? []) {
    const what = n.kind === 'god' ? `To God: ${n.words}` : `Poke on ${n.label}${n.words ? `: ${n.words}` : ''}`;
    list.append(el('li', 'ask-row', `${clock(n.at, view.state.zone)} · ${what} · waiting for God`));
  }
  return list.children.length ? list : el('p', 'd', 'Nothing of yours is waiting for God.');
}

export function openTellGod(view) {
  openSheet('', 'Tell God', list => {
    const fill = async () => {
      const mine = list.querySelector('.mine');
      const waiting = list.querySelector('.waiting');
      waiting.replaceChildren(waitingForGod(view));
      try {
        const questions = await api.getQuestions();
        const rows = el('ul', 'ask-list');
        rows.append(...questions.map(q => questionRow(q, view, fill)));
        mine.replaceChildren(questions.length ? rows : el('p', 'd', 'No questions yet.'));
      } catch (error) {
        mine.replaceChildren(el('p', 'd', error.message));
      }
    };
    const toGod = box(
      'togod',
      'To God',
      "An instruction. It goes to the top of God's next look.",
      'Your instruction for God',
      LIMIT.message,
      'Send to God',
      async words => {
        await api.toGod(words);
        toast("Sent to God. It is at the top of God's next look.");
        await view.reload();
        fill();
      },
    );
    const note = box(
      'note',
      'Question / note',
      'Talk it through. God does not see this; a helper answers it here.',
      'Your question or note',
      LIMIT.question,
      'Save question',
      async words => {
        await api.ask(words);
        toast('Saved. A helper answers it here; God does not see it.');
        fill();
      },
    );
    const boxes = el('div', 'say-boxes');
    boxes.append(toGod, note);
    const mine = el('div', 'mine');
    const waiting = el('div', 'waiting');
    list.append(boxes, el('h3', null, 'Your questions and notes'), mine, el('h3', null, 'Waiting for God'), waiting);
    fill();
  });
}

export function tellGodButton(view) {
  if (!view.may.answer || view.state.away) return null;
  const b = btn('tell-god', 'Tell God: send an instruction or a question');
  b.textContent = 'Tell God';
  b.onclick = () => openTellGod(view);
  return b;
}
