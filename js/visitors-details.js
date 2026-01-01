import { $, clock, el } from './dom.js';
import { bars } from './bars.js';
import { chart, dayBars, figures, monthDay, zeroRow } from './visitors-parts.js';
import { getVisitors } from './api.js';
import { isWebLink } from './links.js';
import { openSheet, sheetOpen } from './sheet.js';

const TITLE = 'Website visitors';
const GROUPS = [
  ['pages', 'Pages'],
  ['screens', 'Screens'],
  ['countries', 'Countries'],
  ['browsers', 'Browsers'],
  ['systems', 'Operating systems'],
  ['referrers', 'Where they came from'],
  ['languages', 'Languages'],
];
const HOW =
  'Counted by GoatCounter on whackyweather.cloud, each person once per page and day. The stay-time events are not counted as visits. ' +
  'The server asks GoatCounter at most every 10 minutes.';
let latest = 0;

export function meterRow(row) {
  const line = el('div', 'vrow');
  const bar = el('span', 'meter');
  bar.setAttribute('aria-hidden', 'true');
  const fill = el('span', 'fill');
  fill.style.width = `${row.share}%`;
  bar.append(fill);
  line.append(el('span', 'name', row.name), bar, el('span', 'num', `${row.count} · ${row.share}%`));
  return line;
}

function group(title, list) {
  const part = el('section', 'vgroup');
  part.append(el('h3', null, title));
  if (!list.rows.length) part.append(el('p', 'meta', 'Nothing counted yet.'));
  for (const row of list.rows) part.append(meterRow(row));
  if (list.more) part.append(el('p', 'meta', `and ${list.more} more at GoatCounter`));
  return part;
}

const ZERO_STAYED = { of: 0 };
const STAY_WORDS = [
  ['over30s', '30 seconds'],
  ['over2m', '2 minutes'],
  ['over10m', '10 minutes'],
];

function stayed(given) {
  const s = given ?? ZERO_STAYED;
  const part = el('section', 'vgroup');
  part.append(el('h3', null, 'How long people stayed'));
  const row = el('div', 'stays');
  for (const [key, words] of STAY_WORDS) {
    const one = el('div', 'stay');
    const { share = 0, count = 0 } = s[key] ?? {};
    one.append(el('span', 'big', `${share}%`), el('span', 'small', `stayed ${words} or more (${count})`));
    row.append(one);
  }
  part.append(row, el('p', 'meta', `Of ${s.of} visitors in 30 days.`));
  return part;
}

const NONE = {
  today: 0,
  week: 0,
  month: 0,
  days: [],
  stayed: null,
  ...Object.fromEntries(GROUPS.map(([key]) => [key, { rows: [], more: 0 }])),
};

export function sections(all, zone, line = null) {
  const parts = [];
  if (line) parts.push(el('p', 'd', line));
  parts.push(figures(all));
  if (all.days.length) {
    const busiest = all.days.reduce((a, b) => (b.visitors > a.visitors ? b : a), all.days[0]);
    parts.push(
      chart(bars(dayBars(all.days), { width: 300, top: Math.max(1, busiest.visitors) })),
      el('p', 'meta', `Busiest day: ${monthDay(busiest.day)}, ${busiest.visitors} visitors.`),
    );
  } else parts.push(zeroRow());
  parts.push(stayed(all.stayed), ...GROUPS.map(([key, title]) => group(title, all[key])));
  if (all.morePages) parts.push(el('p', 'meta', 'There are more pages than were read (the first 100).'));
  const read = all.at ? ` Read at ${clock(all.at, zone)}.` : '';
  parts.push(el('p', 'meta', `${HOW}${read}${all.stale ? ` Not the latest: ${all.stale}` : ''}`));
  if (isWebLink(all.dashboard)) {
    const link = el('a', null, 'Open the full GoatCounter dashboard');
    Object.assign(link, { href: all.dashboard, target: '_blank', rel: 'noopener noreferrer' });
    const acts = el('div', 'acts');
    acts.append(link);
    parts.push(acts);
  }
  return parts;
}

const stillMine = mine => mine === latest && sheetOpen() && $('sheet-title').textContent.endsWith(TITLE);

export async function openVisitorDetails(view) {
  const mine = ++latest;
  openSheet('📈', TITLE, list => list.append(el('p', 'd', 'Reading everything GoatCounter has…')));
  let parts;
  try {
    parts = sections(await getVisitors('details'), view.state.zone);
  } catch (error) {
    parts = sections(NONE, view.state.zone, error.message);
  }
  if (stillMine(mine)) $('sheet-list').replaceChildren(...parts);
}
