import { $, btn, clock, el } from './dom.js';
import { agoWords, healthNow, projectHealth, uncovered } from './health.js';
import { staleCount, staleLines, staleOf } from './stale.js';
import { proofOf, truthsOf } from './truth.js';
import { openSheet } from './sheet.js';
import { showItem } from './detail.js';
import { lacksLink } from './cards.js';

export const LATE_MS = 15 * 60_000;

export function godNote(state, nowMs) {
  const god = state.god;
  if (!god) return null;

  const working = [...truthsOf(state.items, proofOf(state), nowMs, state.zone).values()].some(t => t.working);
  const age = god.looked ? nowMs - Date.parse(god.looked) : Infinity;
  const late = god.unread > 0 && working && age >= LATE_MS;
  const text = god.unread ? `${god.unread} note${god.unread === 1 ? '' : 's'} for God not read` : 'God has read every note';
  const since = god.looked
    ? `God last looked ${clock(god.looked, state.zone)} · ${agoWords(god.looked, nowMs)}${late ? ', work running' : ''}`
    : 'God has not marked any note read yet';
  return { text, since, late };
}

export function openQuiet(view) {
  const nowMs = view.nowMs();
  const found = staleOf(view.state, nowMs);
  openSheet('⏳', `Gone quiet (${staleCount(found)})`, list => {
    const why = staleLines(found, nowMs);
    [...found.quiet, ...found.undated].forEach((item, n) => {
      const b = btn('srow', item.title);
      b.append(el('span', 'ic', item.icon), el('span', 'lbl', `${item.title} — ${why[n].split(': ').slice(1).join(': ')}`));
      b.onclick = () => showItem(item, view);
      list.append(b);
    });
    if (!staleCount(found)) list.append(el('p', 'd', 'No card has gone quiet.'));
  });
}

function deskRow(words, small, onclick) {
  const row = el('div', 'desk-row');
  const text = el('span');
  text.append(el('span', null, words), ...(small ? [el('small', null, small)] : []));
  row.append(text);
  if (onclick) {
    const b = btn('pill', `${words}. Show them.`);
    b.textContent = 'Show';
    b.onclick = onclick;
    row.append(b);
  }
  return row;
}

function noLinkSheet(view, cards) {
  openSheet('🔗', `No link yet (${cards.length})`, list => {
    for (const item of cards) {
      const b = btn('srow', item.title);
      b.append(el('span', 'ic', item.icon), el('span', 'lbl', item.title));
      b.onclick = () => showItem(item, view);
      list.append(b);
    }
  });
}

export function drawDesk(view) {
  const { state } = view;
  const nowMs = view.nowMs();
  const note = godNote(state, nowMs);
  const found = staleOf(state, nowMs);
  const missing = state.items.filter(lacksLink);
  const rows = [];
  if (note) rows.push(deskRow(note.text, note.since + (note.late ? ' (not looked for 15 minutes)' : ''), null));
  rows.push(deskRow(`${staleCount(found)} cards have gone quiet`, null, staleCount(found) ? () => openQuiet(view) : null));

  const none = uncovered(state.projects, projectHealth(state.projects, healthNow(state.health ?? [], state.checks, nowMs)));
  if (none) rows.push(deskRow(none, 'A job to build, not a breakage', null));
  rows.push(
    deskRow(
      `${missing.length} cards that should open something have no link`,
      null,
      missing.length ? () => noLinkSheet(view, missing) : null,
    ),
  );
  $('desk-rows').replaceChildren(...rows);
  $('desk').hidden = false;
}
