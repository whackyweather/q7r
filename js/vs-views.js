import { dayWords, el } from './dom.js';
import { note, pill, plural } from './vs-parts.js';
import { cardOf } from './vs-state.js';
import { clockTimeline, daysFrom, laneTimeline } from './vs-timeline.js';
import { visitsTable } from './vs-visits.js';

export function emptyWords(d) {
  if (!d.record.rows) return 'Nothing has been kept yet: the first export from GoatCounter has not arrived.';
  if (d.period.beforeRecord)
    return `Nothing was kept before ${d.record.fromLabel} ${d.record.fromClock.slice(0, 5)}, so ${d.period.name} has nothing to show.`;
  return `No visits in ${d.period.name} with these filters.`;
}

function hotIds(state, data) {
  const card = cardOf(state);
  if (card?.kind === 'visit') return [card.key];
  if (card?.kind !== 'finding') return [];
  const f = data.findings.find(x => `${x.rule}|${x.at}` === card.key);
  return (f?.visitIds ?? []).map(id => id.slice(0, 8));
}

export function visitsDrawer(p) {
  const { data, ctx, view } = p;
  const box = el('section', 'v-card drawer');
  const head = el('div', 'v-dhead2');
  const longer = data.period.from !== data.period.to;
  head.append(
    el('b', null, `${plural(data.visits.length, 'visit')} ${longer ? 'in this period' : 'on this day'}`),
    el('span', 'hint', p.withCard ? 'newest first · compact while a card is open' : 'newest first'),
  );
  head.append(pill('Export CSV', ctx.exportCsv));
  const sort = { newest: view.newest, flip: view.flip };
  box.append(
    visitsTable({
      list: data.visits,
      withDay: longer,
      hot: hotIds(p.state, data),
      compact: p.withCard,
      limit: view.all ? 1e9 : 7,
      open: ctx.openVisit,
      sort,
      onMore: view.showAll,
    }),
  );
  return box;
}

function figures(data) {
  const t = data.totals;
  const box = el('div', 'v-stats');
  const kept = n => (data.period.beforeRecord ? '–' : String(n));
  for (const [n, w] of [
    [t.visits, 'visits'],
    [t.views, 'page views'],
    [t.countries, 'countries'],
    [t.bots.visits, t.botsShown ? 'bots shown' : 'bots hidden'],
  ]) {
    const s = el('span');
    s.append(el('b', null, kept(n)), w);
    box.append(s);
  }
  return box;
}

function zoomBar(p) {
  const { state, view } = p;
  const box = el('div', 'v-zoom');
  const button = (words, press, off) => {
    const b = pill(words, press);
    b.disabled = off;
    return b;
  };
  const last = 2 ** state.zoom - 1;
  box.append(
    button('– Zoom out', () => view.zoom(-1), state.zoom === 0),
    button('+ Zoom in', () => view.zoom(1), state.zoom === 3),
  );
  if (state.zoom)
    box.append(
      button('‹ Earlier', () => view.move(-1), view.pan === 0),
      button('Later ›', () => view.move(1), view.pan >= last),
    );
  box.append(
    el(
      'span',
      'v-legend',
      '● website visit · ◆ studio visit · ✕ likely bot · shaded = night (18:00 to 06:00) · press a mark to see that visit',
    ),
  );
  return box;
}

export function timelineView(p) {
  const { data, state, ctx, width } = p;
  const days = daysFrom(data.period.from, data.period.to);
  const head = el('div', 'v-tlhead');
  const what = days.length === 1 ? dayWords(days[0]) : data.period.name;
  head.append(el('h1', 'v-h1', `${what}, ${{ site: 'by site', country: 'by country', clock: 'time of day' }[state.lens]}`), figures(data));
  const last = data.totals.last ? ` · last ${data.totals.last.time} ${data.totals.last.label}` : '';
  const said = data.period.beforeRecord
    ? 'Nothing kept for this day'
    : `${plural(data.totals.visits, 'visit')}, ${plural(data.totals.views, 'page view')}${last}`;
  const read = data.record.readAt ? ctx.clock(data.record.readAt) : 'not yet';
  const parts = [head, note(`${said} · times read ${read}`, 'v-subline')];
  if (!data.visits.length) return parts.concat(note(emptyWords(data), 'v-empty'));
  const hot = hotIds(state, data);
  const hidden = state.f.bots === 'hide' && data.totals.bots.visits;
  const picture =
    state.lens === 'clock' && days.length > 1
      ? clockTimeline({ visits: data.visits, days, width, hot, onPick: ctx.openVisit })
      : laneTimeline({
          visits: data.visits,
          days,
          lens: state.lens === 'country' ? 'country' : 'site',
          width,
          zoom: state.zoom,
          pan: p.view.pan,
          bots: state.f.bots !== 'hide',
          hot,
          onPick: ctx.openVisit,
          hiddenNote: hidden ? `${plural(data.totals.bots.views, 'page view')} hidden. Switch on “Show likely bots” to see them here.` : '',
        });
  const card = el('section', 'v-card');
  card.append(picture, zoomBar(p));
  return parts.concat(card, visitsDrawer(p));
}

export function listView(p) {
  const { data } = p;
  const where = data.ask.country.length ? ` from ${data.ask.country.map(c => data.labels.country[c] ?? c).join(', ')}` : '';
  const parts = [el('h1', 'v-h1', `${plural(data.totals.visits, 'visit')}${where}`), note(data.period.name, 'v-subline')];
  if (!data.visits.length) return parts.concat(note(emptyWords(data), 'v-empty'));
  return parts.concat(visitsDrawer(p));
}
