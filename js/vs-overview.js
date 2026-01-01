import { btn, el } from './dom.js';
import { whenInTheDay } from './vs-card.js';
import { columns, lineChart } from './vs-chart.js';
import { note, pill, plural, row, rowList, tile, title } from './vs-parts.js';
import { selectionBlock } from './vs-selection.js';

const KIND_WORDS = { bots: 'likely bots, hidden', unsure: 'not sure, counted', note: 'worth a look' };
const NOUN = { day: 'day', week: 'week', month: 'month', all: 'period', custom: 'period' };

export function against(now, before, preset) {
  if (before === null || before === undefined) return `no earlier ${NOUN[preset] ?? 'period'} in the record`;
  if (now > before) return `▲ ${now - before} vs ${before} before`;
  if (now < before) return `▼ ${before - now} vs ${before} before`;
  return `same as before (${before})`;
}

const list = names => (names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

export function headlineOf(data) {
  const t = data.totals;
  const f = data.ask;
  const where = f.country.length
    ? ` from ${list(f.country.map(c => data.labels.country[c] ?? c))}`
    : t.countries > 1
      ? ` from ${t.countries} countries`
      : '';
  const region = f.region.length ? ` in ${list(f.region.map(r => data.labels.region[r] ?? r))}` : '';
  const device = f.device.length ? ` on ${list(f.device.map(d => `${d.toLowerCase()}s`))}` : '';
  const page = f.page.length ? ` that opened ${list(f.page)}` : '';
  const hours = f.hours ? ` between ${String(f.hours[0]).padStart(2, '0')}:00 and ${String(f.hours[1] % 24).padStart(2, '0')}:00` : '';
  const lists = [f.country, f.region, f.device, f.page, f.browser, f.system, f.came, f.depth, f.ids];
  const filtered = lists.some(l => l.length) || f.hours || f.q || f.site !== 'both';
  const study = !filtered && t.studio.visits ? `, ${t.studio.visits} of them to the studio` : '';
  const when = filtered ? `, ${data.period.name.replace('Last 7 days', 'the last 7 days')}` : '';
  if (!t.visits) return `No visits${where}${region}${device}${page}${hours}${when}.`;
  return `${plural(t.visits, 'visit')}${where}${region}${device}${page}${hours}${when}${study}.`;
}

export function theirsLine(data) {
  const f = data.ask;
  const filtered =
    [f.country, f.region, f.device, f.page, f.browser, f.system, f.came, f.depth, f.ids].some(l => l.length) || f.hours || f.q;
  const before = filtered ? '; all visits, before the filters' : '';
  const words =
    `GoatCounter’s own count for this period: ${data.totals.goatcounter} ` +
    `(it counts every page once per session, stay marks and bots included${before}).`;
  return el('p', 'v-theirs', words);
}

export function sublineOf(data) {
  const parts = [];
  const top = data.facets.countries.filter(c => c.key).slice(0, 4);
  if (top.length > 1)
    parts.push(
      `Most from ${top[0].name} (${top[0].visits}), then ${top
        .slice(1)
        .map(c => `${c.name} (${c.visits})`)
        .join(', ')
        .replace(/, ([^,]*)$/, ' and $1')}`,
    );
  const busiest = data.days.reduce((a, d) => (d.visits > (a?.visits ?? 0) ? d : a), null);
  if (busiest && data.days.length > 1) parts.push(`busiest day ${busiest.label}`);
  const bots = data.totals.bots.visits;
  if (bots) parts.push(`${plural(bots, 'likely bot')} ${data.totals.botsShown ? 'shown, not counted' : 'hidden'}`);
  if (data.findings.length) parts.push(`${plural(data.findings.length, 'finding')} worth a look`);
  return parts.join(' · ');
}

function chartCard(data, state, ctx) {
  const box = el('section', 'v-card hero');
  const head = el('div', 'v-hh');
  const oneDay = data.days.length === 1;
  head.append(
    el('span', null, oneDay ? 'Visits by hour · press an hour to see its visits' : 'Visits by day, by site · press a day to open it'),
  );
  const link = btn('v-lnk');
  link.textContent = 'Open in timeline →';
  link.onclick = ctx.timeline;
  head.append(link);
  box.append(head);
  const days = data.days.slice().reverse();
  const first = data.record.fromDay;
  const prior = data.before?.days?.slice().reverse() ?? null;
  const item = d => ({
    key: d.day,
    label: `${d.weekday} ${Number(d.day.slice(8))}`,
    bold: d.day === days.at(-1).day,
    said: d.label,
    hatched: first && d.day < first,
  });
  if (oneDay) {
    const start = data.record.fromDay === data.period.from ? Number(data.record.fromClock.slice(0, 2)) : 0;
    const hours = data.hours.map(h => ({
      key: String(h.hour),
      label: String(h.hour).padStart(2, '0'),
      said: `${String(h.hour).padStart(2, '0')}:00`,
      hatched: h.hour < start - 1,
    }));
    box.append(
      lineChart({
        days: hours,
        series: [{ name: 'Visits', mark: 'circle', tone: 'website', values: data.hours.map((h, i) => (i < start ? null : h.visits)) }],
        width: ctx.width - 60,
        onPick: ctx.pickHour,
        said: `Visits by hour: ${data.hours.map(h => `${h.hour}:00 ${h.visits}`).join(', ')}`,
      }),
    );
    return box;
  }
  const series = [
    { name: 'Website', mark: 'circle', tone: 'website', values: days.map(d => d.website.visits) },
    { name: 'Studio', mark: 'diamond', tone: 'studio', values: days.map(d => d.studio.visits) },
  ].filter(s => (s.name === 'Website' ? data.ask.site !== 'studio' : data.ask.site !== 'website'));
  if (prior && state.compare)
    series.push({ name: 'Before', mark: 'circle', tone: 'before', dashed: true, values: days.map((d, i) => prior[i]?.visits ?? null) });
  box.append(
    lineChart({
      days: days.map(item),
      series,
      width: ctx.width - 60,
      onPick: ctx.pickDay,
      said: `Visits by day: ${days.map(d => `${d.label} ${d.website.visits + d.studio.visits}`).join(', ')}`,
    }),
  );
  return box;
}

function tiles(data, state, ctx) {
  const t = data.totals;
  const b = data.before?.totals ?? null;
  const preset = state.preset;
  const box = el('div', 'v-tiles six');
  const open = (n, patch) => (n ? () => ctx.showList(patch) : null);
  box.append(
    tile(t.visits, 'visits', against(t.visits, b?.visits, preset), open(t.visits, {})),
    tile(t.views, 'page views', against(t.views, b?.views, preset), open(t.views, {})),
    tile(t.countries, t.countries === 1 ? 'country' : 'countries', against(t.countries, b?.countries, preset), open(t.countries, {})),
    tile(
      t.studio.visits,
      'visits to the studio',
      against(t.studio.visits, b?.studio.visits, preset),
      open(t.studio.visits, { site: 'studio' }),
    ),
    tile(
      t.bots.visits,
      t.botsShown ? 'likely bots, shown' : 'likely bots, hidden',
      t.bots.visits ? 'all marked by the rule below' : 'none marked',
      open(t.bots.visits, { bots: 'only' }),
    ),
    tile(
      t.last?.time ?? '–',
      'last visit',
      t.last ? `${t.last.label}, ${t.last.place}` : 'nothing in this period',
      t.last ? () => ctx.openVisit(t.last.id) : null,
    ),
  );
  return box;
}

function briefTile(data, ctx) {
  const b = data.totals.briefs;
  if (data.ask.site === 'website') return null;
  const box = el('div', 'v-tiles one');
  if (!b.copied && !b.opened) {
    const live = b.live;
    const t = tile(
      live ? 'none yet' : 'not live',
      'AI brief copied, opened',
      live
        ? `Counted since ${b.since.label} ${b.since.time}; none in this period.`
        : 'Counting starts when the studio’s AI brief goes live.',
    );
    t.classList.add('plain');
    box.append(t);
  } else
    box.append(tile(b.copied + b.opened, `AI brief: copied ${b.copied}, opened ${b.opened}`, 'press for who and when ›', ctx.openBrief));
  return box;
}

function findingsCard(data, ctx) {
  const box = el('section', 'v-card');
  box.append(
    title(
      'Worth a look',
      `${data.findings.length} this ${NOUN[data.ask.range === 'all' ? 'all' : 'week']}`.replace(/ this .*/, ` in this period`),
    ),
  );
  if (!data.findings.length) {
    box.append(note('Nothing stands out.'));
    return box;
  }
  const rows = el('div', 'v-finds');
  const draw = list => {
    for (const f of list) {
      const b = btn('v-find', `${f.title}. ${f.words} Open.`);
      const pip = el('span', `pip ${f.kind}`, f.kind === 'bots' ? '✕' : f.kind === 'unsure' ? '?' : '!');
      const what = el('span', 'what');
      what.append(
        el('b', null, f.title),
        el('small', null, `${f.label} ${f.time} · ${KIND_WORDS[f.kind]} · ${plural(f.views, 'page view')}`),
      );
      b.append(pip, what, el('span', 'go', '›'));
      b.onclick = () => ctx.openFinding(f);
      rows.append(b);
    }
  };
  draw(data.findings.slice(0, 3));
  box.append(rows);
  if (data.findings.length > 3) {
    const more = pill(`See all ${data.findings.length}`, () => {
      draw(data.findings.slice(3));
      more.remove();
    });
    box.append(more);
  }
  return box;
}

function cameFromCard(data, ctx) {
  const box = el('section', 'v-card');
  box.append(title('Where they came from', plural(data.totals.visits, 'visit')));
  if (!data.facets.came.length) box.append(note('Nothing in this period.'));
  else
    box.append(
      rowList(data.facets.came, {
        press: c => ctx.select('came', c.key),
        cut: 5,
      }),
    );
  return box;
}

function arrivingCard(data, ctx) {
  const box = el('section', 'v-card');
  const r = data.record;
  box.append(title('Is the count arriving?', r.readAt ? `read ${ctx.clock(r.readAt)}` : 'not read yet'));
  for (const [key, name, glyph] of [
    ['website', 'Website', '●'],
    ['studio', 'Studio', '◆'],
  ]) {
    const last = data.totals.lastBySite[key];
    const line = last ? btn('v-arrive', `${name}: last visit ${last.time} ${last.label}. Open it.`) : el('div', 'v-arrive');
    const what = el('span', 'what');
    what.append(
      el('b', null, `${glyph} ${name}`),
      el('small', null, last ? `last visit ${last.time} ${last.label}` : 'no visit in this period'),
    );
    line.append(what);
    if (last) {
      line.append(el('span', 'go', '›'));
      line.onclick = () => ctx.openVisit(last.id);
    }
    box.append(line);
  }
  if (r.said) box.append(note(`The export said: ${r.said}`, 'v-note warn'));
  box.append(note('Visit times arrive once an hour (GoatCounter’s limit), so the newest can be an hour behind.'));
  return box;
}

function weekdays(data) {
  const sums = new Map();
  for (const d of data.days) sums.set(d.weekday, (sums.get(d.weekday) ?? 0) + d.visits);
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(w => ({ label: w, value: sums.get(w) ?? 0, hot: false }));
}

function aboutCards(data, ctx) {
  const box = el('div', 'v-cards4');
  const when = el('section', 'v-card');
  when.append(
    title('When in the day', 'Bangkok time'),
    whenInTheDay(data.hours, data.totals.visits, hours => ctx.showList({ hours })),
  );
  const week = el('section', 'v-card');
  week.append(title('Day of the week'));
  if (data.days.length > 1) {
    const w = weekdays(data);
    const top = Math.max(...w.map(d => d.value));
    w.forEach(d => (d.hot = d.value === top && top > 0));
    week.append(columns(w, { name: 'Visits by day of the week', height: 70 }));
    week.append(note('One of each day so far; this means more after a few weeks.'));
  } else week.append(note('A period of one day has one weekday.'));
  const stay = el('section', 'v-card');
  stay.append(title('How long they stayed', `of ${plural(data.totals.visits, 'visit')}`));
  const s = data.detail.stays;
  const rows = [
    ['30 seconds or more', s.over30s, '30s'],
    ['2 minutes or more', s.over2m, '2m'],
    ['10 minutes or more', s.over10m, '10m'],
  ];
  const top = Math.max(1, ...rows.map(r => r[1]));
  const list = el('div', 'v-rows');
  for (const [name, n, key] of rows)
    list.append(
      row({ name, count: n, share: n / top, press: () => ctx.showList({ stay: key }) }) ?? el('div', 'v-row none', `${name}: none`),
    );
  stay.append(list);
  const lang = el('section', 'v-card');
  lang.append(title('Languages', 'their browsers ask for'), ctx.languagesBox());
  const stack = el('div', 'v-stack');
  stack.append(stay, lang);
  box.append(when, week, stack);
  return box;
}

function dayTable(data, ctx) {
  const box = el('section', 'v-card');
  box.append(title('Day by day'));
  const table = el('table', 'v-table days');
  const head = el('tr');
  for (const [name, num] of [
    ['Day'],
    ['Visits', 1],
    ['Page views', 1],
    ['● Website', 1],
    ['◆ Studio', 1],
    ['Countries', 1],
    ['Likely bots', 1],
    ['Visits as a bar'],
  ])
    head.append(el('th', num ? 'num' : '', name));
  const thead = el('thead');
  thead.append(head);
  table.append(thead);
  const body = el('tbody');
  const top = Math.max(1, ...data.days.map(d => d.visits));
  for (const d of data.days.slice().reverse()) {
    const tr = el('tr', d.day === data.days[0].day ? 'today' : '');
    const first = el('td');
    const b = btn('v-lnk', `${d.label}: ${plural(d.visits, 'visit')}. Open the day.`);
    b.textContent = d.label;
    b.onclick = () => ctx.showDay(d.day);
    first.append(b);
    const small =
      d.day === data.record.fromDay ? ` (from ${data.record.fromClock.slice(0, 5)})` : d.day === data.days[0].day ? ' (today, so far)' : '';
    if (small) first.append(el('small', null, small));
    tr.append(first);
    const num = n => el('td', 'num', String(n));
    const bar = el('td', 'barc');
    const mark = el('span', 'mbar');
    mark.style.width = `${Math.round((100 * d.visits) / top)}%`;
    bar.append(mark);
    tr.append(
      num(d.visits),
      num(d.views),
      num(d.website.visits),
      num(d.studio.visits),
      num(d.countries),
      num(d.bots.visits ? `${d.bots.visits}${data.totals.botsShown ? '' : ' hidden'}` : 0),
      bar,
    );
    body.append(tr);
  }
  table.append(body);
  box.append(table);
  return box;
}

export function overview(data, state, ctx) {
  const eyebrow = `${(state.preset === 'custom' ? 'dates' : state.preset).toUpperCase()} · ${data.period.name.toUpperCase()}`;
  const top = el('div', 'v-eyebrowrow');
  top.append(
    el('p', 'v-eyebrow', eyebrow),
    pill('Export CSV', ctx.exportCsv),
    pill('Print', () => window.print()),
  );
  const parts = [top, el('h1', 'v-headline', headlineOf(data)), el('p', 'v-subline', sublineOf(data)), theirsLine(data)];

  const selection = selectionBlock(data, state, ctx);
  if (selection) parts.push(selection);
  parts.push(chartCard(data, state, ctx), tiles(data, state, ctx));
  const brief = briefTile(data, ctx);
  if (brief) parts.push(brief);
  parts.push(ctx.postsBox());
  const three = el('div', 'v-cards3');
  three.append(findingsCard(data, ctx), cameFromCard(data, ctx), arrivingCard(data, ctx));
  parts.push(three, aboutCards(data, ctx), dayTable(data, ctx));
  parts.push(
    note(
      'Every number counts the visits for the sites and countries switched on in the left column, with likely bots left out. ' +
        '“Before” is the period of the same length just before. Times are Bangkok time.',
      'v-foot',
    ),
  );
  return parts;
}
