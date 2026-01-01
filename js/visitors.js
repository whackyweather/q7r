import { $, btn, clock, el } from './dom.js';
import { columns } from './bars.js';
import { getVisitors } from './api.js';
import { openVisitorDetails } from './visitors-details.js';
import { lastVisit } from './visitors-times.js';
import { COUNTING, VIEWS, dayBars, figures, meterRow, viewOf, zeroRow } from './visitors-parts.js';

const FRESH_MS = 10 * 60_000;
const RETRY_MS = 60_000;
let shown = VIEWS[0].key;
const known = {};
const askedAt = {};
const asking = {};

function switchRow(view) {
  const group = el('div', 'switch');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Which visitors');
  for (const { key, name } of VIEWS) {
    const b = btn('pill');
    b.textContent = name;
    b.dataset.view = key;
    b.setAttribute('aria-pressed', String(key === shown));
    b.onclick = () => {
      shown = key;
      drawVisitors(view);
      keepVisitors(view);
    };
    group.append(b);
  }
  return group;
}

function headRow(view) {
  const head = el('div', 'head');
  const more = btn('pill details', `Details: everything GoatCounter has about the ${viewOf(shown).title.toLowerCase()}`);
  more.textContent = 'Details';
  more.onclick = () => openVisitorDetails(view, shown);
  head.append(el('h3', null, 'Visitors'), switchRow(view), more);
  return head;
}

function countries(list) {
  const box = el('div', 'vbox');
  box.append(el('span', 'small', 'Top countries'), ...list.slice(0, 3).map(c => meterRow(c, false)));
  return box;
}

function mostOpened(top) {
  const box = el('div', 'vbox');
  box.append(el('span', 'small', 'Most opened'), el('span', 'name', top.name), el('span', 'small', `${top.count} in 30 days`));
  return box;
}

function glance(basics, view) {
  const body = el('div', 'vglance');
  const trend = el('div', 'vbox trend');
  trend.append(el('span', 'small', 'Visitors, last 30 days'), columns(dayBars(basics.days), 'Visitors, last 30 days'));
  body.append(lastVisit(basics.last, view.state.zone), figures(basics), trend);
  if (basics.countries.length) body.append(countries(basics.countries));
  if (basics.top) body.append(mostOpened(basics.top));
  const parts = [headRow(view), body];
  if (basics.stale) parts.push(el('p', 'line warn', `Last read ${clock(basics.at, view.state.zone)}. ${basics.stale}`));
  return parts;
}

const STUDIO_COUNTING = 'The studio has had no visitors counted yet.';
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
  const now = known[shown];
  const kept = box.contains(document.activeElement) ? document.activeElement.dataset.view : null;
  if (!now) box.replaceChildren(...empty(view, 'Reading GoatCounter…'));
  else if (now.said) box.replaceChildren(...empty(view, now.said));
  else if (!now.basics.month) box.replaceChildren(...empty(view, shown === 'studio' ? STUDIO_COUNTING : COUNTING));
  else box.replaceChildren(...glance(now.basics, view));
  if (kept) box.querySelector(`[data-view="${kept}"]`)?.focus();
}

export async function keepVisitors(view) {
  const which = shown;
  if (!view.may.visitors || asking[which]) return;
  if (known[which] && Date.now() - askedAt[which] < (known[which].said ? RETRY_MS : FRESH_MS)) return;
  asking[which] = true;
  try {
    known[which] = { basics: await getVisitors('basics', which) };
  } catch (error) {
    known[which] = { said: error.message };
  } finally {
    asking[which] = false;
  }
  askedAt[which] = Date.now();
  drawVisitors(view);
}
