import { $, btn, clock, el } from './dom.js';
import { bars } from './bars.js';
import { getVisitors } from './api.js';
import { openVisitorDetails } from './visitors-details.js';
import { COUNTING, chart, dayBars, figures, zeroRow } from './visitors-parts.js';

const FRESH_MS = 10 * 60_000;
const RETRY_MS = 60_000;
let known = null;
let askedAt = 0;
let asking = false;

function headRow(view) {
  const head = el('div', 'head');
  const more = btn('pill', 'Details: everything GoatCounter has about the visitors');
  more.textContent = 'Details';
  more.onclick = () => openVisitorDetails(view);
  head.append(el('h3', null, 'Website visitors'), more);
  return head;
}

function glance(basics, view) {
  const days = dayBars(basics.days, false);
  const top = Math.max(1, ...days.map(d => d.value));
  const head = headRow(view);
  const picture = chart(bars(days, { width: 400, top }));
  picture.append(el('span', 'small', 'last 30 days'));
  const body = el('div', 'body');
  body.append(figures(basics), picture);
  const parts = [head, body];
  const said = [];
  if (basics.countries.length) said.push(`Top countries: ${basics.countries.map(c => `${c.name} ${c.share}%`).join(', ')}`);
  if (basics.top) said.push(`Most opened: ${basics.top.name}, ${basics.top.count} in 30 days`);
  if (said.length) parts.push(el('p', 'line', said.join(' · ')));
  if (basics.stale) parts.push(el('p', 'line warn', `Last read ${clock(basics.at, view.state.zone)}. ${basics.stale}`));
  return parts;
}

const NOTHING = { today: 0, week: 0, month: 0 };

function empty(view, why) {
  const zeros = el('div', 'zeros');
  zeros.append(figures(NOTHING), zeroRow());
  return [headRow(view), zeros, el('p', 'line', why)];
}

export function drawVisitors(view) {
  const box = $('visitors');
  box.hidden = !view.may.visitors;
  if (box.hidden) return box.replaceChildren();
  if (!known) return box.replaceChildren(...empty(view, 'Reading GoatCounter…'));
  if (known.said) return box.replaceChildren(...empty(view, known.said));
  if (!known.basics.month) return box.replaceChildren(...empty(view, COUNTING));
  box.replaceChildren(...glance(known.basics, view));
}

export async function keepVisitors(view) {
  if (!view.may.visitors || asking) return;
  if (known && Date.now() - askedAt < (known.said ? RETRY_MS : FRESH_MS)) return;
  asking = true;
  try {
    known = { basics: await getVisitors('basics') };
  } catch (error) {
    known = { said: error.message };
  }
  asking = false;
  askedAt = Date.now();
  drawVisitors(view);
}
