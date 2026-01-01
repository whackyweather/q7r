import { $, clock, el } from './dom.js';
import { columns } from './bars.js';
import { card, dayBars, figures, group, monthDay, note, viewOf, zeroRow } from './visitors-parts.js';
import { downGroups, lastVisit, pageCards, whenTab } from './visitors-times.js';
import { getVisitors } from './api.js';
import { isWebLink } from './links.js';
import { openSheet, sheetOpen } from './sheet.js';
import { tabs } from './tabs.js';

const GROUPS = ['pages', 'screens', 'countries', 'browsers', 'systems', 'referrers', 'languages'];
const HOW =
  'Counted by GoatCounter, each person once per page and day. The stay-time events are not counted as visits. ' +
  'The server asks GoatCounter at most every 10 minutes.';
const SOURCE = {
  website: 'This is whackyweather.cloud, without the studio.',
  studio: 'This is the studio, the pages under /studio/ on whackyweather.cloud.',
  both: 'This is whackyweather.cloud and the studio together.',
};
let latest = 0;

const STAY_WORDS = [
  ['over30s', '30 seconds or more'],
  ['over2m', '2 minutes or more'],
  ['over10m', '10 minutes or more'],
];

function stayed(given, month) {
  const s = given ?? { of: month };
  const rows = STAY_WORDS.map(([key, words]) => ({ name: `stayed ${words}`, count: 0, share: 0, ...s[key] }));
  const big = el('div', 'stays');
  for (const r of rows) {
    const one = el('div', 'stay');
    one.append(el('span', 'big', `${r.share}%`), el('span', 'small', `${r.name} (${r.count})`));
    big.append(one);
  }
  return card('How long people stayed', [big, note(`Of ${s.of} visitors in 30 days.`)]);
}

const NONE = {
  today: 0,
  week: 0,
  month: 0,
  days: [],
  stayed: null,
  last: null,
  ...Object.fromEntries(GROUPS.map(key => [key, { rows: [], more: 0 }])),
};

function top(all, zone) {
  const head = el('div', 'vtop');
  head.append(lastVisit(all.last, zone), figures(all));
  if (!all.days.length) return [head, zeroRow()];
  const busiest = all.days.reduce((a, b) => (b.visitors > a.visitors ? b : a), all.days[0]);
  const days = card('Visitors, last 30 days', [
    columns(dayBars(all.days), 'Visitors, last 30 days'),
    note(`Busiest day: ${monthDay(busiest.day)}, ${busiest.visitors} visitors.`, 'vsays'),
  ]);
  return [head, days];
}

function grid(parts) {
  const box = el('div', 'vcards');
  box.append(...parts.flat().filter(Boolean));
  return box;
}

function tabList(all, zone) {
  const when = whenTab(all.times, zone);
  const list = when ? [{ name: 'When', parts: when }] : [];
  const pages = [group('Pages', all.pages), pageCards(all)];
  if (all.morePages) pages.push(note('There are more pages than were read (the first 100).'));
  list.push(
    {
      name: 'Who',
      parts: [
        grid([
          stayed(all.stayed, all.month),
          group('Countries', all.countries),
          downGroups(all.regions, 'regions'),
          group('Languages', all.languages),
        ]),
      ],
    },
    {
      name: 'Where from',
      parts: [
        grid([
          group('Where they came from', all.referrers),
          all.campaigns ? group('Campaigns (links tagged ?utm_campaign=)', all.campaigns) : null,
        ]),
      ],
    },
    { name: 'Pages', parts: [grid(pages)] },
    {
      name: 'Devices',
      parts: [
        grid([
          group('Screens', all.screens),
          group('Browsers', all.browsers),
          group('Operating systems', all.systems),
          downGroups(all.browserVersions, 'versions'),
          downGroups(all.systemVersions, 'versions'),
        ]),
      ],
    },
  );
  return tabs('Visitors, by subject', list);
}

export function sections(all, zone, line = null, view = 'both') {
  const parts = [];
  if (line) parts.push(note(line, 'vsays warn'));
  parts.push(note(SOURCE[view]), ...top(all, zone), ...tabList(all, zone));
  const read = all.at ? ` Read at ${clock(all.at, zone)}.` : '';
  parts.push(note(`${HOW}${read}${all.stale ? ` Not the latest: ${all.stale}` : ''}`));
  if (isWebLink(all.dashboard)) {
    const link = el('a', null, 'Open the full GoatCounter dashboard');
    Object.assign(link, { href: all.dashboard, target: '_blank', rel: 'noopener noreferrer' });
    const acts = el('div', 'acts');
    acts.append(link);
    parts.push(acts);
  }
  return parts;
}

const stillMine = (mine, title) => mine === latest && sheetOpen() && $('sheet-title').textContent.endsWith(title);

export async function openVisitorDetails(view, which = 'both') {
  const mine = ++latest;
  const { title } = viewOf(which);
  openSheet('📈', title, list => list.append(note('Reading everything GoatCounter has…', 'vsays')), { wide: true });
  let parts;
  try {
    parts = sections(await getVisitors('details', which), view.state.zone, null, which);
  } catch (error) {
    parts = sections(NONE, view.state.zone, error.message, which);
  }
  if (stillMine(mine, title)) $('sheet-list').replaceChildren(...parts);
}
