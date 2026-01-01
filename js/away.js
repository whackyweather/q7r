import { start } from './main.js';
import { $, clock, el } from './dom.js';
import { keyFor, open } from './unlock.js';
import { limited } from './fresh.js';

const URL_OF_COPY = new URL('c.json', location.href).href;
const KEPT = 'cc-away-key';

function kept() {
  try {
    return JSON.parse(localStorage.getItem(KEPT) ?? 'null');
  } catch {
    return null;
  }
}
function keep(value) {
  try {
    if (value) localStorage.setItem(KEPT, JSON.stringify(value));
    else localStorage.removeItem(KEPT);
  } catch {

  }
}

async function fetchCopy() {
  const r = await fetch(URL_OF_COPY, limited());
  if (!r.ok) throw new Error('The away copy is not there yet. Your Mac sends it from home.');
  return r.json();
}

function askForCode(locked) {
  return new Promise(resolve => {
    const shade = el('div', 'shade');
    const form = el('form', 'sheet unlock');
    const label = el('label', null, 'Your away code');
    const input = el('input');
    Object.assign(input, { type: 'password', id: 'away-code', autocomplete: 'current-password', required: true });
    label.htmlFor = 'away-code';
    const go = el('button', 'yes', 'Open');
    go.type = 'submit';
    const said = el('p', 'meta', 'Typed once on this device.');
    form.append(label, input, go, said);
    shade.append(form);
    document.body.append(shade);
    input.focus();
    form.addEventListener('submit', async e => {
      e.preventDefault();
      go.disabled = true;
      said.textContent = 'Opening…';
      const raw = await keyFor(input.value, locked);
      try {
        await open(locked, raw);
        shade.remove();
        resolve(raw);
      } catch {
        said.textContent = 'That code does not open it. Try again.';
        go.disabled = false;
        input.select();
      }
    });
  });
}

async function awayState() {
  const locked = await fetchCopy();
  let saved = kept();
  if (!saved || saved.salt !== locked.salt) saved = { salt: locked.salt, key: await askForCode(locked) };
  let state;
  try {
    state = await open(locked, saved.key);
  } catch {
    keep(null);
    saved = { salt: locked.salt, key: await askForCode(locked) };
    state = await open(locked, saved.key);
  }
  keep(saved);
  return {
    ...state,
    away: true,
    may: { answer: false, edit: false, visitors: false },
    refresh: 300,
    note: `Away: view only. Copy made at ${clock(state.at, state.zone)}; changes wait until you are home.`,
  };
}

start(awayState);
$('note').replaceChildren(el('div', 'note', 'opening…'));
