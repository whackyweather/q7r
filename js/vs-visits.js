import { btn, el } from './dom.js';
import { journey, plural } from './vs-parts.js';

const FIRST = 100;
const sites = v => v.sites.map(s => `${s === 'Website' ? '●' : '◆'} ${s}`).join(' ');

export function notesOf(v) {
  const notes = [];
  if (v.bot) notes.push(`✕ likely bot`);
  if (v.briefs?.copy) notes.push('copied the AI brief');
  if (v.briefs?.open) notes.push('opened the AI brief');
  if (v.stayed) notes.push(`stayed ${v.stayed}`);
  return notes;
}

function compactRow(v, withDay, hot, open) {
  const b = btn(`v-crow${hot ? ' hot' : ''}`, `${v.label} ${v.time}, ${journey(v.pages)}, ${v.place}. Open this visit.`);
  const when = el('b', 'mono', withDay ? `${v.label.slice(0, 3)} ${v.time}` : v.time);
  const what = el('span', 'what');
  what.append(
    el('span', 'pg', journey(v.pages)),
    el('small', null, `${v.place} · ${v.device} · ${v.browser}${v.bot ? ' · ✕ likely bot' : ''}`),
  );
  b.append(when, what, el('span', 'go', '›'));
  b.onclick = () => open(v.id);
  return b;
}

function fullTable(list, withDay, hot, open, sort) {
  const table = el('table', 'v-table');
  const head = el('thead');
  const tr = el('tr');
  const time = el('th');
  const words = `Time ${sort.newest ? '▼ newest first' : '▲ oldest first'}`;
  if (sort.flip) {
    const flip = btn('v-sort', `Time: ${sort.newest ? 'newest' : 'oldest'} first. Press to turn it round.`);
    flip.textContent = words;
    flip.onclick = sort.flip;
    time.append(flip);
  } else time.append(words);
  tr.append(time);
  for (const name of ['Country', 'Device', 'Browser', 'Site', 'Pages, in order', 'Came from', 'Note']) tr.append(el('th', null, name));
  head.append(tr);
  const body = el('tbody');
  for (const v of list) {
    const r = el('tr', hot.includes(v.id) ? 'hot' : '');
    const when = el('td');
    const b = btn('v-time mono', `${v.label} ${v.time}${v.place ? `, ${v.place}` : ''}. Open this visit.`);
    b.textContent = withDay ? `${v.label} ${v.time}` : v.time;
    b.onclick = () => open(v.id);
    when.append(b);
    const site = el('td', null, sites(v));
    const notes = el('td');
    for (const n of notesOf(v)) notes.append(el('span', 'tag', n), ' ');
    r.append(
      when,
      el('td', null, v.regionName ? `${v.countryName}, ${v.regionName}` : v.countryName),
      el('td', null, v.device),
      el('td', null, `${v.browser} on ${v.system}`),
      site,
      el('td', null, journey(v.pages)),
      el('td', null, v.came),
      notes,
    );
    r.onclick = event => event.target.closest('button') || open(v.id);
    body.append(r);
  }
  table.append(head, body);
  return table;
}

export function visitsTable({ list, withDay, hot = [], compact, limit = FIRST, open, sort, onMore }) {
  const box = el('div', 'v-visits');
  const ordered = sort.newest ? list.slice().reverse() : list;
  const shown = ordered.slice(0, limit);
  if (compact) {
    const rows = el('div', 'v-crows');
    rows.append(...shown.map(v => compactRow(v, withDay, hot.includes(v.id), open)));
    box.append(rows);
  } else box.append(fullTable(shown, withDay, hot, open, sort));
  if (ordered.length > shown.length) {
    const more = btn('v-pill');
    more.textContent = `Show all ${plural(ordered.length, 'visit')}`;
    more.onclick = onMore;
    box.append(more);
  }
  return box;
}
