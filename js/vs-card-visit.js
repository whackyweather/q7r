import { btn, el } from './dom.js';
import { cardHead, crumbs, byDay } from './vs-card.js';
import { note, pill, plural, tile, title } from './vs-parts.js';
import { visitsTable } from './vs-visits.js';

const seconds = clock => Number(clock.slice(0, 2)) * 3600 + Number(clock.slice(3, 5)) * 60 + Number(clock.slice(6, 8));
const span = s => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60 ? `${s % 60} s` : ''}`.trim());
const STAYED = {
  '10 s +': 'at least 10 seconds',
  '30 s +': 'at least 30 seconds',
  '2 min +': 'at least 2 minutes',
  '10 min +': 'at least 10 minutes',
};

function link(words, open) {
  const b = btn('v-link');
  b.textContent = `${words} ›`;
  b.onclick = open;
  return b;
}

function pagesList(v) {
  const box = el('ol', 'v-pages');
  v.pages.forEach((p, i) => {
    const li = el('li');
    const gap = i
      ? `${span(seconds(p.clock) - seconds(v.pages[i - 1].clock))} later`
      : v.came === 'Direct or not said'
        ? 'arrived directly (no link)'
        : `came from ${v.came}`;
    const what = el('span', 'what');
    what.append(el('b', null, p.words), el('small', null, `${gap}${i === v.pages.length - 1 && i ? ' · last page' : ''}`));
    li.append(el('span', 'mono', p.clock), el('span', 'dot', v.sites[0] === 'Studio' ? '◆' : '●'), what);
    box.append(li);
  });
  return box;
}

function whoTable(v, ctx) {
  const table = el('table', 'v-kv');
  const add = (name, cell) => {
    const tr = el('tr');
    tr.append(el('th', null, name));
    const td = el('td');
    td.append(cell);
    tr.append(td);
    table.append(tr);
  };
  const family = text => text.replace(/\s+[\d.]+$/, '');
  add(
    'Country',
    link(v.countryName, () => ctx.selectCard(`country:${v.country}`)),
  );
  add('Region', v.regionName ? link(v.regionName, () => ctx.selectCard(`region:${v.region}`)) : 'Region not said');
  add(
    'Device',
    link(v.device, () => ctx.selectCard(`device:${v.device}`)),
  );
  add('Screen', v.screen && Number(v.screen.split(',')[0]) ? `${v.screen.split(',')[0]} px wide` : 'Screen not said');
  add(
    'Browser',
    link(v.browser, () => ctx.selectCard(`browser:${family(v.browser)}`)),
  );
  add(
    'System',
    link(v.system, () => ctx.selectCard(`system:${family(v.system)}`)),
  );
  add(
    'Came from',
    link(v.came, () => ctx.selectCard(`came:${v.came}`)),
  );
  add('Stayed', v.stayed ? `${STAYED[v.stayed]} (a stay mark was sent)` : 'under 10 seconds (no stay mark sent)');
  return table;
}

function verdict(card, ctx, ids = [card.visit.id]) {
  const { verdict: v } = card;
  const box = el('div', 'v-verdict');
  box.append(note(v.words, 'v-note says'));
  const call = (words, as) => box.append(pill(words, () => ctx.call(ids, as)));
  if (v.state === 'bot') call('Count it as a person', 'person');
  else call('Treat it as a likely bot', 'bot');
  if (v.call) call('Let the rule decide again', 'rule');
  return box;
}

export function visitCard(data, ctx) {
  const v = data.card.visit;
  const root = el('div', 'v-card');
  root.append(cardHead('Visit', ctx));
  root.append(
    crumbs([{ name: 'Visitors', press: ctx.close }, { name: v.label, press: () => ctx.showDay(v.day) }, { name: `${v.time} visit` }]),
  );
  root.append(el('h2', 'v-title', `${v.label}, ${v.time}`));
  const took = v.pages.length > 1 ? ` in ${span(seconds(v.pages.at(-1).clock) - seconds(v.pages[0].clock))}` : '';
  root.append(note(`${plural(v.pages.length, 'page')}${took} · ${v.sites.join(' and ')}${v.bot ? ' · ✕ likely bot' : ''}`));
  root.append(
    title('Pages, in order'),
    pagesList(v),
    title('Who, as far as is known'),
    whoTable(v, ctx),
    title('Bot or person'),
    verdict(data.card, ctx),
  );
  const like = Object.entries(data.card.like);
  if (like.length) {
    const words = {
      country: 'Same country',
      region: 'Same region',
      pages: 'Same pages in the same order',
      browser: `Same browser, ${v.browser}`,
      device: 'Same device',
    };
    root.append(title('Others like this'));
    const chips = el('div', 'v-chips');
    for (const [key, { n, filter }] of like) chips.append(pill(`${words[key]} · ${n}`, () => ctx.showList(filter)));
    root.append(chips);
  }
  return root;
}

export function findingCard(f, data, ctx) {
  const root = el('div', 'v-card');
  root.append(cardHead('Worth a look', ctx));
  root.append(crumbs([{ name: 'Visitors', press: ctx.close }, { name: 'Worth a look', press: ctx.close }, { name: f.title }]));
  root.append(
    el('h2', 'v-title', f.title),
    note(`${f.label} ${f.time} · ${plural(f.visits, 'visit')} · ${plural(f.views, 'page view')}${f.kind === 'bots' ? ' · hidden' : ''}`),
  );
  root.append(title('Why it surfaced'), note(f.words, 'v-note says'));
  if (f.browsers.length) root.append(title('Browsers'), note(f.browsers.join(' · ')), title('Pages'), note(f.pages.join(' → ')));
  root.append(title(`The ${plural(f.visits, 'visit')}`));
  root.append(
    visitsTable({
      list: data.visits,
      withDay: true,
      compact: true,
      limit: 6,
      open: ctx.openVisit,
      sort: { newest: true },
      onMore: () => ctx.showList({ ids: f.visitIds, bots: 'show' }),
    }),
  );
  const acts = el('div', 'v-acts');
  if (f.kind !== 'note') {
    if (f.kind === 'bots' && f.call !== 'bot')
      acts.append(pill('Count them as people', () => ctx.call(f.visitIds, 'person'), f.call === 'person' ? '' : 'on'));
    if (f.kind === 'unsure') acts.append(pill('Treat them as likely bots', () => ctx.call(f.visitIds, 'bot')));
    if (f.call) acts.append(pill('Let the rule decide again', () => ctx.call(f.visitIds, 'rule')));
  }
  acts.append(pill('Open in timeline', () => ctx.timeline({ ids: f.visitIds, bots: 'show' })));
  root.append(acts);
  return root;
}

export function briefCard(data, ctx) {
  const b = data.totals.briefs;
  const root = el('div', 'v-card');
  root.append(cardHead('Studio · AI brief', ctx));
  root.append(crumbs([{ name: 'Visitors', press: ctx.close }, { name: 'Studio' }, { name: 'AI brief' }]));
  root.append(el('h2', 'v-title', 'AI brief'), note(`The studio sends “brief-copy” and “brief-open” · ${data.period.name}`));
  const by = kind => data.visits.filter(v => v.briefs?.[kind]).length;
  const tiles = el('div', 'v-tiles two');
  tiles.append(
    tile(b.copied, 'copied', `by ${plural(by('copy'), 'visit')}`, by('copy') ? () => ctx.showList({ brief: 'copy' }) : null),
    tile(b.opened, 'opened', `by ${plural(by('open'), 'visit')}`, by('open') ? () => ctx.showList({ brief: 'open' }) : null),
  );
  root.append(tiles);
  const days = data.days.map(d => ({ ...d, visits: b.days.find(x => x.day === d.day)?.presses ?? 0 }));
  if (days.length > 1) root.append(title('By day'), byDay(days, ctx.showDay));
  root.append(title('The visits that did it'));
  root.append(
    visitsTable({
      list: data.visits,
      withDay: true,
      compact: true,
      limit: 5,
      open: ctx.openVisit,
      sort: { newest: true },
      onMore: () => ctx.showList({ brief: 'any' }),
    }),
  );
  return root;
}
