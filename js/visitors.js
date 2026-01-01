import { $, el } from './dom.js';
import { getVisits } from './api.js';
import { miniColumns } from './bars.js';

const FRESH_MS = 2 * 60_000;
const RETRY_MS = 60_000;
const COLUMNS = 14;
let known = null;
let askedAt = 0;
let asking = false;

export const keptDays = answer => answer.days.filter(d => d.day >= (answer.record.fromDay ?? '9999')).reverse();

export function usualPerDay(days, pick) {
  const before = days.slice(-7, -1).map(pick);
  return before.length ? Math.round(before.reduce((sum, n) => sum + n, 0) / before.length) : 0;
}

export const lastDays = (days, pick) =>
  days.slice(-COLUMNS).map((d, i, all) => ({ value: pick(d), today: i === all.length - 1, said: `${d.label}: ${pick(d)}` }));

const ROWS = [
  ['website', 'Website', d => d.website.visits],
  ['studio', 'Studio', d => d.studio.visits],
];

function siteRow(answer, [key, name, pick]) {
  const days = keptDays(answer);
  const today = days.length ? pick(days.at(-1)) : 0;
  const usual = usualPerDay(days, pick);
  const a = el('a', 'vopen vsite');
  a.href = `/visitors?p=day&site=${key}`;
  a.dataset.view = key;
  a.setAttribute('aria-label', `${name}: ${today} today, usual about ${usual} a day. Open the visitors for today.`);
  a.append(el('span', 'lab', name), el('span', 'vn', String(today)), el('span', 'vu', `usual about ${usual} a day`));
  a.append(days.length ? miniColumns(lastDays(days, pick), `${name} visitors, last days`) : el('span', 'vcols'));
  return a;
}

function lastLine(answer) {
  const last = answer.totals.last;
  const today = answer.days[0];
  if (!last) return 'No visit kept yet.';
  const bots = today?.bots.visits ? ` · ${today.bots.visits} likely ${today.bots.visits === 1 ? 'bot' : 'bots'} hidden today` : '';
  const when = last.day === today?.day ? 'today' : `on ${last.label}`;
  return `Last visitor ${last.time} ${when}, ${last.place}, ${last.page}${bots} · press for the visitors`;
}

function parts() {
  const head = el('h2');
  head.id = 'h-vis';
  head.textContent = 'Visitors today';
  if (!known) return [head, el('p', 'last', 'Reading the visits…')];
  if (known.said) return [head, el('p', 'last warn', known.said)];
  const rows = el('div', 'vrows');
  rows.append(...ROWS.map(row => siteRow(known.answer, row)));
  return [head, rows, el('p', 'last', lastLine(known.answer))];
}

export function drawVisitors(view) {
  const box = $('vcompact');
  box.hidden = !view.may.visitors;
  if (box.hidden) return box.replaceChildren();
  const kept = box.contains(document.activeElement) ? document.activeElement.dataset.view : null;
  box.replaceChildren(...parts());
  if (kept) box.querySelector(`[data-view="${kept}"]`)?.focus();
}

export async function keepVisitors(view) {
  if (!view.may.visitors || asking) return false;
  if (known && Date.now() - askedAt < (known.said ? RETRY_MS : FRESH_MS)) return false;
  asking = true;
  try {
    const answer = await getVisits(new URLSearchParams({ days: '30' }));
    if (!Array.isArray(answer.days) || !answer.record) throw new Error('The visits came back in a form this page does not know.');
    known = { answer };
  } catch (error) {
    known = { said: error.message };
  } finally {
    asking = false;
  }
  askedAt = Date.now();
  drawVisitors(view);
  return true;
}
