import { btn, el } from './dom.js';
import { columns } from './vs-chart.js';
import { note, pill, plural, rowList, tile, title } from './vs-parts.js';
import { visitsTable } from './vs-visits.js';

export const KIND_WORDS = {
  country: 'Country',
  region: 'Region',
  page: 'Page',
  device: 'Device',
  browser: 'Browser',
  system: 'System',
  came: 'Came from',
};

export const FILTER_OF = {
  country: 'country',
  region: 'region',
  page: 'page',
  device: 'device',
  browser: 'browser',
  system: 'system',
  came: 'came',
};

export function nameOf(kind, key, data) {
  if (kind === 'country') return data.labels.country[key] ?? key;
  if (kind === 'region') return data.labels.region[key] ?? key;
  if (kind === 'came') return key === 'Direct or not said' ? key : key;
  return key === '/' ? 'Front page /' : key;
}

export function cardHead(label, ctx) {
  const head = el('div', 'v-card-head');
  const nav = el('span', 'nav');
  for (const [dir, glyph, words] of [
    [-1, '‹', 'Previous in the list'],
    [1, '›', 'Next in the list'],
  ]) {
    const b = btn('v-sq', words);
    b.textContent = glyph;
    b.disabled = !ctx.steps[dir < 0 ? 'prev' : 'next'];
    b.onclick = () => ctx.step(dir);
    nav.append(b);
  }
  const close = btn('v-sq', 'Close this card');
  close.textContent = '✕';
  close.onclick = ctx.close;
  nav.append(close);
  head.append(el('span', 'v-kind', label), nav);
  return head;
}

export function crumbs(steps) {
  const line = el('nav', 'v-crumbs');
  line.setAttribute('aria-label', 'Where you are');
  steps.forEach((s, i) => {
    if (i) line.append(el('span', 'sep', '›'));
    if (s.press) {
      const b = btn('v-crumb');
      b.textContent = s.name;
      b.onclick = s.press;
      line.append(b);
    } else line.append(el('b', null, s.name));
  });
  return line;
}

export function whenInTheDay(hours, total, press = null) {
  const box = el('div');
  const list = hours.map(h => ({ label: String(h.hour).padStart(2, '0'), value: h.visits, hot: false }));
  const peak = Math.max(...list.map(h => h.value));
  list.forEach(h => (h.hot = h.value === peak && peak > 0));
  const two = n => String(n).padStart(2, '0');
  const bands = press
    ? Array.from({ length: 8 }, (_, i) => ({
        from: i * 3,
        to: i * 3 + 3,
        words: `${two(i * 3)}:00 to ${two(i * 3 + 3)}:00. Show these visits.`,
        press: () => press(`${i * 3}-${i * 3 + 3}`),
      }))
    : null;
  box.append(columns(list, { name: 'Visits by hour of the day, Bangkok time', every: 3, bands }));
  let best = 0;
  let at = 0;
  for (let h = 0; h < 22; h++) {
    const sum = hours[h].visits + hours[h + 1].visits + hours[h + 2].visits;
    if (sum > best) [best, at] = [sum, h];
  }
  if (best && total) {
    box.append(note(`${best} of ${total} between ${two(at)}:00 and ${two(at + 3)}:00 Bangkok time.`, 'v-note says'));
  }
  return box;
}

export function byDay(days, press = null) {
  const list = days
    .slice()
    .reverse()
    .map(d => ({ label: `${d.weekday} ${Number(d.day.slice(8))}`, value: d.visits, hot: false }));
  list.at(-1).hot = true;
  const bands =
    press && list.length <= 9
      ? days
          .slice()
          .reverse()
          .map((d, i) => ({ from: i, to: i + 1, words: `${d.label}: ${d.visits}. Open the day.`, press: () => press(d.day) }))
      : null;
  return columns(list, { name: 'Visits by day', every: list.length > 12 ? 3 : 1, height: 70, bands });
}

export function latestVisits(data, ctx) {
  const box = el('div');
  const list = data.visits;
  box.append(title('Latest visits'));
  box.append(
    visitsTable({ list, withDay: true, compact: true, limit: 3, open: ctx.openVisit, sort: { newest: true }, onMore: ctx.showAll }),
  );
  return box;
}

export function cardButtons(thing, ctx) {
  const box = el('div', 'v-acts');
  box.append(
    pill(`Show only ${thing.name}`, () => ctx.showOnly(thing), 'on'),
    pill('Add to filters', () => ctx.addFilter(thing)),
    pill('Open in timeline', () => ctx.timeline(thing)),
  );
  return box;
}

function tilesOf(data, ctx) {
  const t = data.totals;
  const d = data.detail;
  const share = d.allVisits ? `${Math.round((100 * t.visits) / d.allVisits)}% of all` : null;
  const press = patch => (t.visits ? () => ctx.showList(patch) : null);
  const box = el('div', 'v-tiles two');
  box.append(
    tile(t.visits, 'visits', share, press({}), `${plural(t.visits, 'visit')}. Show them.`),
    tile(t.views, 'page views', null, press({}), `${plural(t.views, 'page view')}. Show the visits.`),
    tile(d.stays.over30s, 'stayed 30 s +', `of ${t.visits}`, d.stays.over30s ? () => ctx.showList({ stay: '30s' }) : null),
    tile(t.bots.visits, 'likely bots', t.botsShown ? 'shown' : 'hidden', t.bots.visits ? () => ctx.showList({ bots: 'only' }) : null),
  );
  return box;
}

const LISTS = {
  country: ['regions', 'pages', 'devices', 'came'],
  region: ['pages', 'devices', 'came'],
  page: ['before', 'after', 'countries', 'came', 'devices'],
  device: ['countries', 'browsers', 'systems', 'pages', 'came'],
  browser: ['versions', 'countries', 'pages', 'came', 'devices'],
  system: ['versions', 'countries', 'pages', 'came', 'devices'],
  came: ['countries', 'pages', 'devices'],
};
const LIST_WORDS = {
  regions: ['Where in', 'region'],
  pages: ['Pages they opened', 'page'],
  devices: ['Devices', 'device'],
  came: ['Came from', 'came'],
  before: ['Opened before it', 'page'],
  after: ['Opened after it', 'page'],
  countries: ['Countries', 'country'],
  browsers: ['Browsers', 'browser'],
  systems: ['Systems', 'system'],
  versions: ['Versions', 'version'],
};

function versionsOf(data) {
  const seen = new Map();
  for (const v of data.visits) {
    const name = data.ask.browser.length ? v.browser : v.system;
    seen.set(name, (seen.get(name) ?? 0) + 1);
  }
  return [...seen.entries()].map(([name, visits]) => ({ key: name, name, visits })).sort((a, b) => b.visits - a.visits);
}

function listOf(name, data, ctx, card) {
  const f = data.facets;
  const around = data.detail.around;
  const source = {
    regions: f.regions.map(r => ({ ...r, open: `region:${r.key}` })),
    pages: f.pages.map(p => ({ ...p, open: `page:${p.key}` })),
    devices: f.devices.map(x => ({ ...x, open: `device:${x.key}` })),
    came: f.came.map(x => ({ ...x, open: `came:${x.key}` })),
    countries: f.countries.filter(c => c.key).map(c => ({ ...c, open: `country:${c.key}` })),
    browsers: f.browsers.map(x => ({ ...x, open: `browser:${x.key}` })),
    systems: f.systems.map(x => ({ ...x, open: `system:${x.key}` })),
    before: (around?.before ?? []).map(x => ({ ...x, open: x.key ? `page:${x.key}` : null, list: { first: card.key } })),
    after: (around?.after ?? []).map(x => ({ ...x, open: x.key ? `page:${x.key}` : null, list: { last: card.key } })),
    versions: versionsOf(data).map(x => ({
      ...x,
      open: null,
      list: card.kind === 'browser' ? { browser: card.key, q: x.name } : { system: card.key, q: x.name },
    })),
  }[name];
  if (!source?.length) return null;
  const [words] = LIST_WORDS[name];
  const box = el('div');
  box.append(title(name === 'regions' ? `${words} ${data.labels.country[card.key] ?? 'the country'}` : words));
  box.append(
    rowList(source, {
      press: item => (item.open ? ctx.selectCard(item.open) : ctx.showList(item.list)),
      cut: 5,
    }),
  );
  return box;
}

export function genericCard(card, data, ctx) {
  const { kind, key } = card;
  const name = nameOf(kind, key, data);
  const root = el('div', 'v-card');
  root.append(cardHead(KIND_WORDS[kind], ctx));
  const way = [{ name: 'Visitors', press: ctx.close }];
  if (kind === 'region')
    way.push({ name: data.labels.region[key]?.split(', ')[1] ?? key.slice(0, 2), press: () => ctx.openCard(`country:${key.slice(0, 2)}`) });
  way.push({ name: kind === 'region' ? name.split(', ')[0] : name });
  root.append(crumbs(way), el('h2', 'v-title', name));
  const { first, last } = data.detail;
  const seen = first ? `first ${first.label} ${first.time} · last ${last.label} ${last.time} · ${data.period.name}` : data.period.name;
  root.append(note(seen, 'v-note'));
  root.append(tilesOf(data, ctx));
  root.append(
    title('When in the day (Bangkok time)'),
    whenInTheDay(data.hours, data.totals.visits, hours => ctx.showList({ hours })),
  );
  if (data.days.length > 1) root.append(title('By day'), byDay(data.days, ctx.showDay));
  for (const list of LISTS[kind]) {
    const part = listOf(list, data, ctx, card);
    if (part) root.append(part);
    if (list === 'regions' && part) root.append(note('GoatCounter gives a region only when it knows it, and never a town.'));
  }
  root.append(latestVisits(data, ctx), cardButtons({ name, kind, key, filter: FILTER_OF[kind] }, ctx));
  return root;
}
