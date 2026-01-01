import { btn, el } from './dom.js';
import { isWebLink } from './links.js';
import { note, pill, plural } from './vs-parts.js';

export function dialog(titleWords, subWords, fill, { wide = false } = {}) {
  const back = document.activeElement;
  const shade = el('div', 'v-shade');
  const box = el('div', `v-dialog${wide ? ' wide' : ''}`);
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', titleWords);
  const head = el('div', 'v-dhead');
  const x = btn('v-sq', `Close ${titleWords}`);
  x.textContent = '✕';
  const title = el('span');
  title.append(el('b', null, titleWords), subWords ? el('small', null, ` ${subWords}`) : '');
  head.append(title, x);
  const body = el('div', 'v-dbody');
  fill(body);
  box.append(head, body);
  shade.append(box);
  const close = () => {
    shade.remove();
    document.removeEventListener('keydown', onKey);
    back?.focus();
  };
  const onKey = event => event.key === 'Escape' && close();
  document.addEventListener('keydown', onKey);
  x.onclick = close;
  shade.onclick = event => event.target === shade && close();
  document.body.append(shade);
  x.focus();
  return { close };
}

export function pickDates({ from, to, first, today, apply }) {
  const handle = dialog('Pick dates', 'any two days of the record', body => {
    const row = el('div', 'v-dates');
    const mk = (label, value) => {
      const l = el('label', null, label);
      const i = el('input');
      i.type = 'date';
      i.min = first;
      i.max = today;
      i.value = value;
      l.append(i);
      return [l, i];
    };
    const [lf, f] = mk('From', from);
    const [lt, t] = mk('To', to);
    row.append(lf, lt);
    const said = el('p', 'v-note warn');
    const go = pill(
      'Show these days',
      () => {
        if (!f.value || !t.value || f.value > t.value) return (said.textContent = 'Choose a first day that is not after the last day.');
        handle.close();
        apply(f.value, t.value);
      },
      'on',
    );
    body.append(row, said, go);
  });
  return handle;
}

const TABS = ['What is recorded', 'Likely bots', 'Is the count arriving?', 'Export'];

function kv(rows) {
  const table = el('table', 'v-kv wide');
  for (const [k, v] of rows) {
    const tr = el('tr');
    tr.append(el('th', null, k), el('td', null, v));
    table.append(tr);
  }
  return table;
}

export function aboutData(data, ctx) {
  const r = data.record;
  const handle = dialog(
    'About this data',
    r.fromDay ? `kept on the board since ${r.fromLabel} ${r.fromClock.slice(0, 5)} · ${plural(r.rows, 'row')}` : 'nothing kept yet',
    body => {
      const tabs = el('div', 'v-dtabs');
      tabs.setAttribute('role', 'tablist');
      const panel = el('div', 'v-dpanel');
      const show = i => {
        [...tabs.children].forEach((b, j) => {
          b.setAttribute('aria-selected', String(i === j));
          b.className = `v-dtab${i === j ? ' on' : ''}`;
        });
        panel.replaceChildren(...[recorded, bots, arriving, exportTab][i](data, ctx));
      };
      TABS.forEach((name, i) => {
        const b = btn('v-dtab');
        b.setAttribute('role', 'tab');
        b.textContent = name;
        b.onclick = () => show(i);
        tabs.append(b);
      });
      body.append(tabs, panel);
      show(0);
    },
    { wide: true },
  );
  return handle;
}

const recorded = (data, ctx) => {
  const r = { ...data.record, theirs: data.totals.goatcounter };
  return [
    kv([
      [
        'Since when',
        r.fromDay
          ? `${r.fromLabel} ${r.fromClock.slice(0, 5)} Bangkok time, when the board started keeping visit times. Nothing earlier exists.`
          : 'Nothing is kept yet.',
      ],
      [
        'For each page view',
        'the time to the second, the page, which site (Website or Studio, from the address), country and sometimes region, ' +
          'browser and system, screen width, where they came from. No town, no IP address, no name.',
      ],
      [
        'A visit',
        'one browser’s pages in one go, as GoatCounter groups them (its session number). It counts once on a day however many pages it ' +
          'opens; a browser left open can stay one visit for over a day and counts on each day it is used. A page view is one page opened.',
      ],
      [
        'Times',
        'Bangkok time, 24 hours. GoatCounter lets the board fetch visit times once an hour, so the newest can be up to an hour ' +
          `behind.${r.readAt ? ` Last read ${ctx.clock(r.readAt)}.` : ''}`,
      ],
      ['How long it is kept', 'for good: nothing is ever deleted, so “All” reaches back to the first visit.'],
      [
        'New or returning',
        'not recorded. GoatCounter marks the first page of every visit as “first”, so it cannot say who has been before.',
      ],
      [
        'Why the numbers differ from GoatCounter’s own page',
        'GoatCounter counts every hit it marks as the first of a page in a session, stay marks included, and keeps likely bots in: ' +
          `${r.theirs} for this period. Here the same period is ${data.totals.visits} visits and ${data.totals.views} page views, ` +
          'with the likely bots left out unless shown. The board reproduced GoatCounter’s own daily figure exactly on every finished day ' +
          '(checked 11 Dec, for 5 to 10 Dec).',
      ],
    ]),
    goatcounterLink(ctx),
  ];
};

function goatcounterLink(ctx) {
  const acts = el('div', 'v-acts');
  if (isWebLink(ctx.dashboard)) {
    const a = el('a', 'v-pill link', 'Open GoatCounter’s own page ↗');
    Object.assign(a, { href: ctx.dashboard, target: '_blank', rel: 'noopener noreferrer' });
    acts.append(a);
  }
  acts.append(pill('Export CSV of this period', ctx.csv), pill('Print', ctx.print));
  return acts;
}

const bots = data => [
  note(data.rule, 'v-note says'),
  el('h3', 'v-h', 'What else is pointed out under “Worth a look”'),
  kv(data.rules.filter(rule => !['bots', 'unsure'].includes(rule.key)).map(rule => [rule.name, rule.about])),
  note('Your own call on a visit or a group (“Treat it as a likely bot”, “Count them as people”) is kept and wins over every rule.'),
];

const arriving = (data, ctx) => {
  const r = data.record;
  const parts = [
    kv([
      ['Last read', r.readAt ? ctx.clock(r.readAt) : 'not yet'],
      ['Rows kept', String(r.rows)],
      ['Last visit kept', r.last ? ctx.clock(r.last) : 'none'],
    ]),
  ];
  if (r.said) parts.push(note(`The export said: ${r.said}`, 'v-note warn'));
  parts.push(note('GoatCounter lets one export be started an hour. The board starts one each hour and keeps every row it gets.'));
  return parts;
};

const exportTab = (data, ctx) => [
  note('One line for each visit of the period on screen, with the filters on. Times are Bangkok time.'),
  goatcounterLinkless(ctx),
];

function goatcounterLinkless(ctx) {
  const acts = el('div', 'v-acts');
  acts.append(pill('Export CSV of this period', ctx.csv), pill('Print', ctx.print));
  return acts;
}
