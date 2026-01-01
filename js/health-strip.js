import { $, btn, clock, el } from './dom.js';
import { BOARD_JOB, agoWords, brokenLines, everyWords, healthNow, projectHealth, staleAfter } from './health.js';
import { cutWords } from './lanes.js';
import { openSheet } from './sheet.js';

const MARK = { ok: '✓', failed: '✕', stale: '✕', never: '·', none: '·' };

function lineRow(l, nowMs, zone) {
  const row = el('div', `hline ${l.state}`);
  const job = `${l.job === BOARD_JOB ? 'the board itself' : `the Mac job "${l.job}"`}, ${everyWords(l.every_minutes)}`;
  let when;
  if (l.state === 'never') when = `Not run yet: ${job} has not reported since this board was installed.`;
  else if (l.state === 'stale')
    when = `Last ran ${clock(l.at, zone)} (${agoWords(l.at, nowMs)}): older than ${staleAfter(l)} min, so ${job} has stopped.`;
  else when = `Last ran ${clock(l.at, zone)} (${agoWords(l.at, nowMs)}) by ${job}.`;
  const result = l.state === 'never' ? 'No result yet.' : `${l.state === 'failed' ? 'Problem' : 'Result'}: ${l.text}`;
  row.append(el('b', null, `${MARK[l.state]} ${l.name}`), el('span', null, l.about), el('span', null, result));
  if (l.unable) row.append(el('span', null, `Could not look at: ${l.unable}.`));
  row.append(el('small', null, when));
  return row;
}

function healthSheet(entries, view) {
  const zone = view.state.zone;
  const nowMs = view.nowMs();
  openSheet('', 'Is everything working?', list => {
    for (const entry of entries) {
      list.append(el('h3', null, entry.project.name));
      if (!entry.lines.length) list.append(el('p', 'd', 'Nothing checks this yet.'));
      for (const l of entry.lines) list.append(lineRow(l, nowMs, zone));
    }
  });
}

export const openHealth = view => {
  const { state } = view;
  const lines = healthNow(state.health ?? [], state.checks, view.nowMs());
  healthSheet(projectHealth(state.projects, lines), view);
};

export function drawBroken(view) {
  const { state } = view;
  const nowMs = view.nowMs();
  const lines = healthNow(state.health ?? [], state.checks, nowMs);
  const { red, grey } = brokenLines(lines, state.zone, nowMs, state.items);
  const box = $('broken');
  box.classList.toggle('bad', red.length > 0);
  const head = btn('panel-open', `Broken: ${red.length}. Show every check.`);
  head.id = 'h-broken';
  head.textContent = `Broken · ${red.length}`;
  head.onclick = () => openHealth(view);
  const parts = [el('div', 'phead'), el('ul', 'plain')];
  parts[0].dataset.poke = 'Broken';
  parts[0].append(el('h2', null));
  parts[0].firstChild.append(head);
  if (!red.length) parts[1].append(el('li', 'calm', 'Nothing is broken.'));
  for (const b of red) {
    const li = el('li');
    li.append(el('b', null, b.name), `: ${cutWords(b.text, 95)}`);
    if (b.small) li.append(el('small', 'since', b.small));
    parts[1].append(li);
  }

  for (const g of grey) parts[1].append(el('li', 'unable', g.text));
  box.replaceChildren(...parts);
}
