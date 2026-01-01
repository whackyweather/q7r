import { btn, el } from './dom.js';
import { cardHead } from './vs-card.js';
import { note, pill } from './vs-parts.js';

let openRow = '';

const HOURS = Array.from({ length: 25 }, (_, h) => h);
const two = n => String(n).padStart(2, '0');

function daysEditor(ctx) {
  const box = el('div');
  box.append(note('The days are set at the top: Day, Week, Month or All, or your own dates.'), pill('Pick dates', ctx.pickDates, 'on'));
  return box;
}

function choice(name, visits, on, press) {
  const b = btn(`v-pill${on ? ' on' : ''}`);
  b.textContent = `${on ? '✓ ' : ''}${name}${visits === null ? '' : ` · ${visits}`}`;
  b.setAttribute('aria-pressed', String(on));
  b.onclick = press;
  return b;
}

function listChoices(kind, items, state, ctx) {
  const box = el('div', 'v-chips');
  const on = state.f[kind];
  const rows = items
    .filter(i => i.key || kind === 'came')
    .slice()
    .sort((a, b) => Number(on.includes(b.key)) - Number(on.includes(a.key)));
  for (const i of rows.slice(0, 24)) box.append(choice(i.name, i.visits, on.includes(i.key), () => ctx.toggle(kind, i.key)));
  if (!rows.length) box.append(note('Nothing to choose from in this period.'));
  return box;
}

function hoursEditor(state, ctx) {
  const box = el('div', 'v-hours');
  const [a, b] = state.f.hours ? state.f.hours.split('-').map(Number) : [0, 24];
  const select = (name, value, from, to) => {
    const s = el('select');
    s.setAttribute('aria-label', name);
    for (const h of HOURS.filter(x => x >= from && x <= to)) {
      const o = el('option', null, `${two(h % 24 === 0 && h ? 0 : h)}:00${h === 24 ? ' (end of the day)' : ''}`);
      o.value = String(h);
      o.selected = h === value;
      s.append(o);
    }
    return s;
  };
  const [from, to] = [select('From', a, 0, 23), select('Up to', b, 1, 24)];
  box.append(el('label', null, 'From'), from, el('label', null, 'Up to'), to);
  const keep = pill('Keep', () => Number(from.value) < Number(to.value) && ctx.setHours(`${from.value}-${to.value}`), 'on');
  box.append(
    keep,
    pill('Any time', () => ctx.setHours('')),
  );
  return box;
}

function segmented(options, current, press) {
  const box = el('div', 'v-segs');
  for (const [key, words] of options) {
    const b = btn(`v-seg${current === key ? ' on' : ''}`);
    b.textContent = words;
    b.setAttribute('aria-pressed', String(current === key));
    b.onclick = () => press(key);
    box.append(b);
  }
  return box;
}

function valueWords(kind, state, data) {
  const v = state.f[kind];
  if (kind === 'hours') return v ? `${v.split('-')[0].padStart(2, '0')}:00 to ${v.split('-')[1].padStart(2, '0')}:00` : 'any';
  if (kind === 'site') return { both: 'Website and Studio', website: 'Website only', studio: 'Studio only' }[v];
  if (kind === 'bots') return { hide: 'Hide likely bots', show: 'Show them', only: 'Only them' }[v];
  if (kind === 'days') return data.period.name;
  if (kind === 'brief') return { '': 'not asked', any: 'copied or opened', copy: 'copied', open: 'opened' }[v];
  return v.length ? v.map(x => data.labels[kind]?.[x] ?? x).join(', ') : 'any';
}

function searchBox(state, ctx) {
  const search = el('form', 'v-search');
  const input = el('input');
  input.type = 'search';
  input.value = state.f.q;
  input.placeholder = 'Search: a place, a page, a browser';
  input.setAttribute('aria-label', 'Search the visits');
  search.append(
    input,
    pill('Search', () => ctx.setQ(input.value.trim()), 'on'),
  );
  search.onsubmit = event => {
    event.preventDefault();
    ctx.setQ(input.value.trim());
  };
  return search;
}

const isSet = (kind, state) =>
  ({
    days: false,
    hours: Boolean(state.f.hours),
    site: state.f.site !== 'both',
    bots: state.f.bots !== 'hide',
    brief: Boolean(state.f.brief),
  })[kind] ?? state.f[kind].length > 0;

function groupsOf(data, ctx) {
  const F = data.facets;
  const list = (kind, items) => state => listChoices(kind, items, state, ctx);
  const regions = state =>
    F.regions.length
      ? listChoices('region', F.regions, state, ctx)
      : note('Choose a country first: regions are listed for the countries chosen.');
  const site = state =>
    segmented(
      [
        ['both', 'Both'],
        ['website', 'Website'],
        ['studio', 'Studio'],
      ],
      state.f.site,
      ctx.setSite2,
    );
  const brief = state =>
    segmented(
      [
        ['', 'Not asked'],
        ['any', 'Copied or opened'],
        ['copy', 'Copied'],
        ['open', 'Opened'],
      ],
      state.f.brief,
      ctx.setBrief,
    );
  const bots = state =>
    segmented(
      [
        ['hide', 'Hide'],
        ['show', 'Show them'],
        ['only', 'Only them'],
      ],
      state.f.bots,
      ctx.setBots,
    );
  return [
    [
      'When',
      [
        ['days', 'Days', () => daysEditor(ctx)],
        ['hours', 'Time of day', state => hoursEditor(state, ctx)],
      ],
    ],
    [
      'Where',
      [
        ['country', 'Country', list('country', F.countries)],
        ['region', 'Region', regions],
      ],
    ],
    [
      'What',
      [
        ['site', 'Site', site],
        ['page', 'Page', list('page', F.pages)],
        ['depth', 'Pages per visit', list('depth', F.depth)],
        ['brief', 'AI brief', brief],
      ],
    ],
    [
      'Device',
      [
        ['device', 'Device', list('device', F.devices)],
        ['browser', 'Browser', list('browser', F.browsers)],
        ['system', 'System', list('system', F.systems)],
      ],
    ],
    ['How they came', [['came', 'Came from', list('came', F.came)]]],
    ['Bots', [['bots', 'Likely bots', bots]]],
  ];
}

export function filtersPanel(data, state, ctx) {
  const root = el('div', 'v-card');
  root.append(
    cardHead('Filters', ctx),
    note('Each filter narrows everything on the screen. Press one to choose; ✕ on a chip removes it.'),
    searchBox(state, ctx),
  );
  for (const [name, rows] of groupsOf(data, ctx)) {
    root.append(el('h3', 'v-h', name));
    for (const [kind, label, editor] of rows) {
      const words = valueWords(kind, state, data);
      const b = btn(`v-frow${isSet(kind, state) ? ' set' : ''}`, `${label}: ${words}. Press to choose.`);
      b.setAttribute('aria-expanded', String(openRow === kind));
      b.append(el('span', 'k', label), el('span', 'val', `${isSet(kind, state) ? '● ' : ''}${words}`), el('span', 'go', '›'));
      b.onclick = () => {
        openRow = openRow === kind ? '' : kind;
        ctx.redraw();
      };
      root.append(b);
      if (openRow === kind) {
        const box = el('div', 'v-editor');
        box.append(editor(state));
        root.append(box);
      }
    }
  }
  return root;
}
