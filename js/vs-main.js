import { $, clock, dayOf, dayWords, el } from './dom.js';
import { callVisits, getLanguages, getPosts, getVisits } from './api.js';
import { bar } from './vs-bar.js';
import { briefCard, findingCard, visitCard } from './vs-card-visit.js';
import { genericCard, FILTER_OF, cardHead, crumbs } from './vs-card.js';
import { csvName, visitsCsv } from './vs-csv.js';
import { aboutData, pickDates } from './vs-dialogs.js';
import { filtersPanel } from './vs-filters.js';
import { openJump } from './vs-jump.js';
import { overview } from './vs-overview.js';
import { postsCard } from './vs-posts.js';
import { note, pill, plural, rowList, title } from './vs-parts.js';
import { rail } from './vs-rail.js';
import { LISTS, PRESETS, SELECTS, askOf, blank, cardOf, isSelecting, readState, swapped, writeState } from './vs-state.js';
import { listView, timelineView } from './vs-views.js';

let state = readState(location.search);
let data = null;
let cardData = null;
let languages = null;
let posts = null;
let atPosts = location.hash === '#posts';
let siblings = [];
let failure = null;
let ticket = 0;
let sort = { newest: true };
let shownAll = false;
let pan = 0;

function cardAsk(card) {
  const { kind, key } = card;
  if (FILTER_OF[kind]) return askOf(state, { list: true, drop: [FILTER_OF[kind]], extra: { [FILTER_OF[kind]]: key, detail: '1' } });
  if (kind === 'visit') return askOf(state, { extra: { visit: key } });
  if (kind === 'brief') return askOf(state, { list: true, extra: { brief: 'any' } });
  if (kind === 'finding') {
    const f = data?.findings.find(x => `${x.rule}|${x.at}` === key);
    if (!f) return null;
    const p = new URLSearchParams({ range: 'all', bots: 'show', list: '1' });
    for (const id of f.visitIds) p.append('ids', id.slice(0, 8));
    return p;
  }
  return null;
}

async function load() {
  const mine = ++ticket;
  try {
    const wantList = state.view !== 'overview' || state.card === 'brief' || isSelecting(state);
    const main = await getVisits(askOf(state, { list: wantList, extra: { detail: '1' } }));
    if (mine !== ticket) return;
    data = main;
    failure = null;
    cardData = null;
    const card = cardOf(state);
    const ask = card ? cardAsk(card) : null;
    draw();
    if (ask) {
      const got = await getVisits(ask);
      if (mine !== ticket) return;
      cardData = got;
    }
    if (state.view === 'overview' && !languages) loadLanguages();
  } catch (error) {
    if (mine !== ticket) return;
    failure = error.message;
  }
  draw();
  scrollToPosts();
}

async function loadPosts() {
  try {
    posts = { answer: await getPosts() };
  } catch (error) {
    posts = { said: error.message };
  }
  draw();
  scrollToPosts();
}

function scrollToPosts() {
  const panel = document.getElementById('posts');
  if (!atPosts || (state.view === 'overview' && !panel)) return;
  atPosts = false;
  panel?.scrollIntoView();
}

async function loadLanguages() {
  try {
    languages = await getLanguages(data.period.from, data.period.to);
  } catch (error) {
    languages = { said: error.message };
  }
  draw();
}

function go(change, { push = true, keepCard = false } = {}) {
  const next = structuredClone(state);
  change(next);
  if (!keepCard && next.card === state.card && change.closes) next.card = '';
  state = next;
  if (push) history.pushState(null, '', `/visitors${writeState(state)}`);
  languages = state.view === 'overview' ? null : languages;
  shownAll = false;
  load();
}

const zoneDay = () => dayOf(data.now, data.zone);

function apply(next, patch) {
  for (const [k, v] of Object.entries(patch)) {
    if (LISTS.includes(k)) next.f[k] = [].concat(v);
    else next.f[k] = v;
  }
}

const ctx = {
  get width() {
    return Math.max(480, $('vs-main').clientWidth - 40);
  },
  clock: iso => clock(iso, data.zone),
  get rangeWords() {
    const { from, to } = data.period;
    return from === to ? dayWords(from) : `${dayWords(from)} – ${dayWords(to)}`;
  },
  setView: view => go(s => ((s.view = view), (s.card = s.card === 'filters' ? s.card : ''))),
  setLens: lens => go(s => ((s.lens = lens), (s.zoom = 0))),
  setBots: bots => go(s => (s.f.bots = bots), { keepCard: true }),

  setSite: key => go(s => (s.f.site = s.f.site === key ? 'both' : key), { keepCard: true }),
  setSite2: site => go(s => (s.f.site = site), { keepCard: true }),
  toggle: (kind, key) =>
    go(s => (s.f[kind] = s.f[kind].includes(key) ? s.f[kind].filter(v => v !== key) : [...s.f[kind], key]), { keepCard: true }),
  setHours: hours => go(s => (s.f.hours = hours), { keepCard: true }),
  setBrief: brief => go(s => (s.f.brief = brief), { keepCard: true }),
  setQ: q => go(s => ((s.f.q = q), q && s.view === 'overview' && (s.view = 'list')), { keepCard: true }),
  without: (kind, value) =>
    go(
      s => {
        if (Array.isArray(s.f[kind])) s.f[kind] = value === undefined ? [] : s.f[kind].filter(v => v !== value);
        else s.f[kind] = blank().f[kind];
      },
      { keepCard: true },
    ),
  clearAll: () => go(s => ((s.f = blank().f), (s.card = s.card === 'filters' ? s.card : ''))),
  openCard: (str, list = []) => {
    siblings = list;
    go(s => (s.card = str), { keepCard: true });
  },

  select: (kind, key) => go(s => Object.assign(s, swapped(s, kind, key)), { keepCard: true }),

  selectCard: str => {
    const at = str.indexOf(':');
    if (at > 0 && SELECTS.includes(str.slice(0, at))) ctx.select(str.slice(0, at), str.slice(at + 1));
    else ctx.openCard(str);
  },
  openDetail: (kind, key) => ctx.openCard(`${kind}:${key}`),
  openVisit: id => ctx.openCard(`visit:${id}`, data?.visits?.map(v => `visit:${v.id}`) ?? []),
  openFinding: f =>
    ctx.openCard(
      `finding:${f.rule}|${f.at}`,
      data.findings.map(x => `finding:${x.rule}|${x.at}`),
    ),
  openBrief: () => ctx.openCard('brief'),
  showList: patch => go(s => ((s.view = 'list'), (s.card = ''), apply(s, patch)), { keepCard: true }),
  showDay: day => go(s => ((s.preset = 'day'), (s.anchor = day), (s.view = 'timeline'), (s.card = '')), { keepCard: true }),
  pickDay: day => ctx.showDay(day),
  pickHour: h => go(s => ((s.f.hours = `${h}-${Number(h) + 1}`), (s.view = 'list'), (s.card = '')), { keepCard: true }),
  timeline: () => go(s => ((s.view = 'timeline'), (s.card = '')), { keepCard: true }),
  redraw: () => draw(),
  setPreset: key =>
    go(s => {
      s.preset = key;
      s.anchor = '';
      s.from = s.to = '';
      if (key !== 'day' && s.view === 'timeline' && s.lens === 'site') s.zoom = 0;
    }),
  canGo: dir => {
    if (!data || state.preset === 'all' || state.preset === 'custom') return false;
    return dir < 0 ? !(data.record.fromDay && data.period.from <= data.record.fromDay) : data.period.to < zoneDay();
  },
  shift: dir =>
    go(s => {
      const span = PRESETS.find(p => p.key === s.preset).days;
      const at = new Date(`${data.period.to}T00:00:00Z`);
      at.setUTCDate(at.getUTCDate() + dir * span);
      const next = at.toISOString().slice(0, 10);
      s.anchor = next >= zoneDay() ? '' : next;
    }),
  pickDates: () =>
    pickDates({
      from: data.period.from,
      to: data.period.to,
      first: data.record.fromDay ?? zoneDay(),
      today: zoneDay(),
      apply: (from, to) => go(s => ((s.preset = 'custom'), (s.from = from), (s.to = to), (s.anchor = ''))),
    }),
  filters: () => go(s => (s.card = s.card === 'filters' ? '' : 'filters'), { keepCard: true }),
  compare: () => go(s => (s.compare = !s.compare), { keepCard: true }),
  jump: () =>
    openJump(data, zoneDay(), {
      day: ctx.showDay,
      card: str => ctx.selectCard(str),
      site: key => go(s => (s.f.site = key), { keepCard: true }),
      text: q => ctx.setQ(q),
    }),
  about: () => aboutData(data, { clock: ctx.clock, dashboard: data.dashboard, csv: exportCsv, print: () => window.print() }),
  call: async (ids, call) => {
    try {
      await callVisits(
        ids.map(id => id.slice(0, 8)),
        call,
      );
    } catch (error) {
      failure = error.message;
    }
    load();
  },
  languagesBox: () => languagesBox(),
  postsBox: () => postsCard(posts, () => draw()),
  exportCsv: () => exportCsv(),
};

function languagesBox() {
  const box = el('div');
  if (!languages) return (box.append(note('Reading GoatCounter…')), box);
  if (languages.said) return (box.append(note(languages.said, 'v-note warn')), box);
  if (!languages.languages.length) return (box.append(note('No language counted in this period.')), box);
  const list = el('ul', 'v-plain');
  for (const l of languages.languages) list.append(el('li', null, `${l.name}  ${l.count}`));
  box.append(list, note('GoatCounter gives these as totals only, so they cannot filter.'));
  return box;
}

async function exportCsv() {
  const got = data.visits?.length || state.view !== 'overview' ? data : await getVisits(askOf(state, { list: true }));
  const url = URL.createObjectURL(new Blob([visitsCsv(got.visits)], { type: 'text/csv' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: csvName(got.period) });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function cardCtx(card) {
  const at = siblings.indexOf(state.card);
  const thing = FILTER_OF[card.kind] ? { filter: FILTER_OF[card.kind], key: card.key } : null;
  const only = patch => ({ ...(thing ? { [thing.filter]: thing.key } : {}), ...patch });
  return {
    ...ctx,
    steps: { prev: at > 0, next: at >= 0 && at < siblings.length - 1 },
    step: dir => go(s => (s.card = siblings[at + dir]), { keepCard: true }),
    close: () => go(s => (s.card = ''), { keepCard: true }),
    showList: patch => ctx.showList(only(patch)),
    showAll: () => ctx.showList(only({})),
    showDay: day =>
      go(s => ((s.preset = 'day'), (s.anchor = day), (s.view = 'timeline'), (s.card = ''), thing && (s.f[thing.filter] = [thing.key])), {
        keepCard: true,
      }),
    showOnly: t => go(s => ((s.f[t.filter] = [t.key]), (s.card = '')), { keepCard: true }),
    addFilter: t => go(s => ((s.f[t.filter] = [...new Set([...s.f[t.filter], t.key])]), (s.card = '')), { keepCard: true }),
    timeline: t =>
      t.ids ? ctx.showListOn(t) : go(s => ((s.f[t.filter] = [t.key]), (s.view = 'timeline'), (s.card = '')), { keepCard: true }),
    showListOn: t => go(s => (apply(s, { ids: t.ids, bots: t.bots }), (s.view = 'timeline'), (s.card = '')), { keepCard: true }),
  };
}

function listCard(kind, ctx2) {
  const root = el('div', 'v-card');
  root.append(
    cardHead(kind === 'findings' ? 'Worth a look' : 'Pages', ctx2),
    crumbs([{ name: 'Visitors', press: ctx2.close }, { name: kind === 'findings' ? 'Worth a look' : 'All pages' }]),
  );
  if (kind === 'allpages') {
    root.append(el('h2', 'v-title', 'All pages'), title('Page views', plural(data.facets.pages.length, 'page')));
    root.append(
      rowList(data.facets.pages, {
        press: p => ctx2.select('page', p.key),
        cut: 14,
        unit: 'page views',
      }),
    );
  } else {
    root.append(el('h2', 'v-title', `${plural(data.findings.length, 'finding')} worth a look`));
    for (const f of data.findings) {
      const b = pill(`${f.label} ${f.time} · ${f.title}`, () => ctx2.openFinding(f));
      b.classList.add('wide');
      root.append(b);
    }
  }
  return root;
}

function sideCard() {
  const card = cardOf(state);
  if (!card) return null;
  const c = cardCtx(card);
  if (card.kind === 'filters') return filtersPanel(data, state, c);
  if (['findings', 'allpages'].includes(card.kind)) return listCard(card.kind, c);
  if (!cardData) return el('div', 'v-card', 'Reading…');
  if (card.kind === 'visit') return cardData.card ? visitCard(cardData, c) : el('div', 'v-card', 'That visit is not in the record.');
  if (card.kind === 'brief') return briefCard(cardData, c);
  if (card.kind === 'finding') {
    const f = data.findings.find(x => `${x.rule}|${x.at}` === card.key);
    return f ? findingCard(f, cardData, c) : el('div', 'v-card', 'That finding is not in this period any more.');
  }
  return FILTER_OF[card.kind] ? genericCard(card, cardData, c) : null;
}

function draw() {

  $('vs-body').classList.toggle('bare', Boolean(failure && !data));
  if (failure && !data) {
    $('vs-main').replaceChildren(el('p', 'v-empty', failure), ...(state.view === 'overview' ? [postsCard(posts, () => draw())] : []));
    return;
  }
  if (!data) return $('vs-main').replaceChildren(el('p', 'v-empty', 'Reading the visits…'));
  const kept = document.activeElement?.getAttribute?.('aria-label') ?? null;
  $('vs-sub').textContent = state.f.site === 'studio' ? 'Studio' : state.f.site === 'website' ? 'Website' : 'Website and studio';
  $('vs-bar').replaceChildren(bar(data, state, ctx));
  const side = sideCard();
  const main = el('div', 'v-main');
  if (failure) main.append(note(failure, 'v-note warn'));
  const views = {
    withCard: Boolean(side),
    data,
    state,
    ctx,
    width: ctx.width - 40,
    view: {
      pan,
      newest: sort.newest,
      all: shownAll,
      flip: () => ((sort = { newest: !sort.newest }), draw()),
      showAll: () => ((shownAll = true), draw()),
      zoom: dir => go(s => ((s.zoom = Math.min(3, Math.max(0, s.zoom + dir))), (pan = 0)), { keepCard: true }),
      move: dir => ((pan = Math.max(0, pan + dir)), draw()),
    },
  };
  const parts = state.view === 'timeline' ? timelineView(views) : state.view === 'list' ? listView(views) : overview(data, state, ctx);
  main.append(...parts);
  const pane = el('aside', 'v-side');
  pane.id = 'vs-side';
  if (side) pane.append(side);
  pane.hidden = !side;
  const mainBox = $('vs-main');
  const scroll = mainBox.scrollTop;
  mainBox.replaceChildren(main);
  mainBox.scrollTop = scroll;
  $('vs-rail').replaceChildren(rail(data, state, ctx));
  $('vs-card').replaceChildren(pane);
  $('vs-body').classList.toggle('with-card', Boolean(side));
  if (kept) document.querySelector(`[aria-label="${CSS.escape(kept)}"]`)?.focus();
}

addEventListener('popstate', () => {
  state = readState(location.search);
  load();
});
let resizing = 0;
addEventListener('resize', () => {
  clearTimeout(resizing);
  resizing = setTimeout(() => data && draw(), 150);
});
load();
loadPosts();
