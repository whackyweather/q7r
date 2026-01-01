import { $, btn, clock, el, weekday } from './dom.js';
import { rightNow, quietDays } from './lanes.js';
import { cardsSheet } from './board.js';
import { showItem } from './detail.js';
import { projectLineOf } from './truth.js';
import { pokeButton, pokedWords } from './voice.js';

export const ROWS_SHOWN = 3;

const open = new Set();
let drawn = '';
let capNow = ROWS_SHOWN;

function rowElement(row, view) {
  const li = el('li', 'row');
  const main = btn(
    'row-main',
    `${row.name}. ${row.state}. ${row.line}.${row.when.words ? ` ${row.when.words}${row.when.note ? `, ${row.when.note}` : ''}.` : ''}`,
  );
  const name = el('span', 'rn');
  name.append(el('b', null, row.name), el('span', `tag truth-${row.key}`, row.state));
  if (row.n > 1) name.append(el('span', 'cnt', `${row.n} cards`));
  const text = el('span', 'rt');
  const target = `item:${row.items[0].id}`;
  const poked = pokedWords(view, target);
  text.append(name, el('span', 'rx', row.line));
  if (poked) text.append(el('span', 'rx poked', poked));
  const icon = el('span', 'ic', row.icon);
  icon.setAttribute('aria-hidden', 'true');
  main.append(icon, text);
  main.onclick = () =>
    row.n === 1
      ? showItem(row.items[0], view)
      : cardsSheet(row.name, [{ heading: '', entries: row.items.map(item => ({ item, when: null })) }], view);
  const when = el('span', `when ${row.when.kind}`);
  if (row.when.words) when.append(row.when.words);
  if (row.when.note) when.append(el('br'), el('small', null, row.when.note));
  li.append(main, when);
  const poke = pokeButton(view, { target, label: `${row.name} (${row.items[0].id})` });
  if (poke) li.append(poke);
  return li;
}

function quietList(block, view, nowMs) {
  const truths = view.truths();
  const at = i => Date.parse(truths.get(i.id).at);
  const cards = view.state.items
    .filter(i => i.project === block.project.id && truths.get(i.id)?.working && nowMs - at(i) >= 24 * 3_600_000)
    .sort((a, b) => at(a) - at(b));
  if (!cards.length) return null;
  const box = el('div', 'quiet-cards');
  box.append(el('h4', null, `Not changed in 24 hours (${cards.length})`));
  const list = el('ul', 'rows');
  for (const item of cards) {
    const truth = truths.get(item.id);
    const days = quietDays(truth.at, nowMs);
    const li = el('li', 'row quiet-row');
    const main = btn('row-main', `${item.title}. ${truth.word}. Quiet ${days} days.`);
    const icon = el('span', 'ic', item.icon);
    icon.setAttribute('aria-hidden', 'true');
    const text = el('span', 'rt');
    const name = el('span', 'rn');
    name.append(el('b', null, item.short), el('span', `tag truth-${truth.key}`, truth.word));
    text.append(name, el('span', 'rx', truth.proof ?? item.title));
    main.append(icon, text);
    main.onclick = () => showItem(item, view);
    li.append(main, el('span', 'when was', `${days} d quiet`));
    list.append(li);
  }
  box.append(list);
  return box;
}

function lineParts(project, view) {
  const said = projectLineOf(project, view.state, view.nowMs(), view.state.zone);
  if (!said.live) return [said.rest];
  const live = el('span', 'plive');
  live.append(`Live ${said.live} `, el('span', 'tag read', `read from the laptop ${said.read}`));
  return [live, said.merged ? ` · ${said.merged}` : '', said.rest ? ` · ${said.rest}` : ''];
}

function blockElement(block, view, cap, nowMs) {
  const { project, rows, live } = block;
  const isOpen = open.has(project.id);
  const section = el('section', rows.length || isOpen ? 'proj' : 'proj quiet');
  section.dataset.project = project.id;
  const head = el('h3', 'pname');
  const toggle = btn(
    'pname-btn',
    `${project.board ?? project.name}: ${rows.length} changed in 24 hours, ${block.quiet} quiet. ` +
      `${isOpen ? 'Close' : 'Open'} the full list.`,
  );
  toggle.textContent = project.board ?? project.name;
  toggle.setAttribute('aria-expanded', String(isOpen));
  toggle.dataset.project = project.id;
  toggle.onclick = () => {
    if (isOpen) open.delete(project.id);
    else open.add(project.id);
    drawNow(view, cap, true);
    $('now').querySelector(`.pname-btn[data-project="${project.id}"]`)?.focus();
  };
  head.append(toggle);
  const line = el('div', 'pwrap');
  const said = el('span', 'pline');
  const parts = lineParts(project, view).filter(Boolean);
  if (!rows.length) said.append(el('i', 'nb', 'nothing built in 24 h'), ...(parts.length ? [' · ', ...parts] : []));
  else said.append(...parts);
  line.append(said);
  if (live) line.append(el('span', 'newlive', `went live ${weekday(live, view.state.zone)} ${clock(live, view.state.zone)}`));
  section.append(head, line);
  const shown = isOpen ? rows : rows.slice(0, cap);
  if (shown.length) {
    const list = el('ul', 'rows');
    list.append(...shown.map(r => rowElement(r, view)));
    section.append(list);
  }
  if (!isOpen && rows.length > shown.length) {
    const more = btn('morerow', `${rows.length - shown.length} more for ${project.board ?? project.name}. Open the full list.`);
    more.textContent = `+ ${rows.length - shown.length} more for ${project.board ?? project.name}`;
    more.setAttribute('aria-expanded', 'false');
    more.onclick = () => {
      open.add(project.id);
      drawNow(view, cap, true);
      $('now').querySelector(`.pname-btn[data-project="${project.id}"]`)?.focus();
    };
    section.append(more);
  }
  if (isOpen) section.append(quietList(block, view, nowMs) ?? '');
  return section;
}

export function summary({ building, preview, merged }) {
  const parts = [`${building} being built`, `${preview} on preview`, merged ? `${merged} merged, not installed` : null].filter(Boolean);
  return `${parts.join(' · ')} · changed in the last 24 hours, soonest time first`;
}

export function drawNow(view, cap = capNow, force = false) {
  capNow = cap;
  const nowMs = view.nowMs();
  const now = rightNow(view.state, new Date(nowMs).toISOString(), view.state.zone, view.truths());
  const key = JSON.stringify([
    cap,
    [...open],
    now.blocks.map(b => [
      b.project.id,
      b.quiet,
      b.live,
      projectLineOf(b.project, view.state, nowMs, view.state.zone),
      b.rows.map(r => [r.ids, r.when.words, r.line, r.state]),
    ]),
  ]);
  if (!force && key === drawn) return;
  drawn = key;
  $('now-sum').textContent = summary(now);
  const kept = document.activeElement?.closest?.('#now') ? document.activeElement.dataset.project : null;
  const box = $('now');
  box.replaceChildren(...now.blocks.map(b => blockElement(b, view, cap, nowMs)));
  box.closest('.panel').classList.toggle('has-open', open.size > 0);
  if (kept) box.querySelector(`.pname-btn[data-project="${kept}"]`)?.focus();
}

export const anyOpen = () => open.size > 0;
