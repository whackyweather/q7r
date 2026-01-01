import { clock, dayOf, el, hourOf } from './dom.js';
import { columns } from './bars.js';
import { card, dayBars, few, figureRow, group, monthDay, note } from './visitors-parts.js';

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOW_TIMES =
  'Times come from GoatCounter’s export, which it lets the server start once an hour, so the newest visits can be up to ' +
  'an hour or two behind the figures above.';
const VISITS_SHOWN = 5;
const JOURNEYS_SHOWN = 3;

export function dayHeading(day, today) {
  if (day === today) return 'Today';
  const noon = key => Date.parse(`${key}T12:00:00Z`);
  if (noon(today) - noon(day) === 86_400_000) return 'Yesterday';
  return `${WEEKDAY[new Date(noon(day)).getUTCDay()]} ${monthDay(day)}`;
}

export function lastVisit(last, zone) {
  const box = el('div', 'vlast');
  box.append(el('span', 'small', 'Last visitor'));
  if (!last) {
    box.append(el('span', 'big', 'No time yet'), el('span', 'small', 'Times come from the hourly export.'));
    return box;
  }
  const day = dayHeading(last.day, dayOf(new Date().toISOString(), zone));
  const when = day === 'Today' || day === 'Yesterday' ? day.toLowerCase() : `on ${day}`;
  box.append(el('span', 'big', `${last.time} ${when}`), el('span', 'small', `${last.place} · ${last.page}`));
  return box;
}

export function hourBars(counts, now = -1) {
  return counts.map((value, hour) => ({
    value,
    today: hour === now,
    said: `${String(hour).padStart(2, '0')}:00: ${value}`,
    letter: hour % 6 === 0 ? String(hour).padStart(2, '0') : '',
    anchor: hour === 0 ? 'start' : 'middle',
  }));
}

function busiest(counts) {
  const most = Math.max(...counts);
  if (!most) return 'Nothing yet.';
  const h = counts.indexOf(most);
  const two = n => String(n % 24).padStart(2, '0');
  return `Busiest ${two(h)}:00 to ${two(h + 1)}:00 (${most} page view${most === 1 ? '' : 's'}).`;
}

const chartCard = (title, list, words) => card(title, [columns(list, title), note(words, 'vsays')]);

function visitRow(v) {
  const row = el('div', 'vvisit');
  const what = el('div', 'what');
  what.append(el('span', 'name', v.page));
  const how = [v.place, v.device, `${v.browser} on ${v.system}`, `from ${v.from}`];
  if (v.first) how.push('arrived');
  what.append(el('span', 'how', how.join(' · ')));
  if (v.title) what.append(el('span', 'how', `“${v.title}”`));
  row.append(el('span', 'time', v.time), what);
  return row;
}

function latest(times) {
  if (!times.latest.length) return card('Latest visits', [note('No visits with a time yet.')]);
  const parts = [];
  let day = null;
  let cut = 0;
  times.latest.forEach((v, i) => {
    if (v.day !== day) parts.push(el('p', 'vday', dayHeading((day = v.day), times.today)));
    parts.push(visitRow(v));
    if (i === VISITS_SHOWN - 1) cut = parts.length;
  });
  return card(`Latest visits (the last ${times.latest.length})`, few(parts, cut || parts.length, times.latest.length));
}

function journeys(times) {
  if (!times.journeys.length) return card('Journeys: two pages or more (7 days)', [note('Nobody opened two pages or more yet.')]);
  const rows = times.journeys.map(j => {
    const row = el('div', 'vvisit');
    const what = el('div', 'what');
    const long = [`${j.minutes} min between first and last page`, j.stayed ? `stayed ${j.stayed}` : null].filter(Boolean);
    what.append(el('span', 'name', j.pages.join(' → ')), el('span', 'how', [j.place, j.device, ...long].join(' · ')));
    row.append(el('span', 'time', `${dayHeading(j.day, times.today)} ${j.time}`), what);
    return row;
  });
  return card('Journeys: two pages or more (7 days)', few(rows, JOURNEYS_SHOWN));
}

export function whenTab(times, zone) {
  if (!times) return null;
  const parts = [];
  if (times.said) parts.push(note(times.said, 'vnote warn'));
  const hourNow = hourOf(new Date().toISOString(), zone);
  const week = times.weekdays.map(d => ({ value: d.views, said: `${d.name}: ${d.views}`, letter: d.name }));
  const top = week.reduce((a, b) => (b.value > a.value ? b : a), week[0]);
  const cards = el('div', 'vcards');
  cards.append(
    chartCard('Today, hour by hour', hourBars(times.hoursToday, hourNow), busiest(times.hoursToday)),
    chartCard('Time of day, last 30 days', hourBars(times.hoursMonth), busiest(times.hoursMonth)),
    chartCard('Days of the week, last 30 days', week, top?.value ? `Busiest: ${top.letter} (${top.value} page views).` : 'Nothing yet.'),
    card('Counted from the visit times, 30 days', [
      figureRow([
        [times.views, 'page views'],
        [times.visits, 'visits (arrivals)'],
        [times.bots, 'bots left out'],
      ]),
    ]),
    latest(times),
    journeys(times),
  );
  const read = times.readAt ? ` Last read at ${clock(times.readAt, zone)}.` : ' Not read yet.';
  parts.push(cards, note(`${HOW_TIMES}${read}`));
  return parts;
}

function pageCard(page) {
  const box = el('details', 'vpage');
  const summary = el('summary', null);
  summary.append(el('span', 'name', page.name), el('span', 'num', `${page.count}`));
  box.append(summary);
  if (page.title) box.append(note(`Title: “${page.title}”`));
  if (page.days.length) box.append(columns(dayBars(page.days), `${page.name}, visitors by day`));
  box.append(group('Where they came from', page.refs));
  return box;
}

export const pageCards = all =>
  all.pageCards?.length ? card('The top pages on their own (tap one)', all.pageCards.map(pageCard), true) : null;

export const downGroups = (list, words) => (list ?? []).map(d => group(`${d.name}: ${words}`, d.list));
