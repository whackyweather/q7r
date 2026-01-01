import { btn, el } from './dom.js';
import { LENSES, VIEWS } from './vs-state.js';
import { plural } from './vs-parts.js';

const CUT = { countries: 8, pages: 5 };

function plain(name, count, { press, on = false, struck = false, glyph = '', label, selects = false }) {
  const b = btn(`v-rrow${on ? ' sel' : ''}${struck ? ' struck' : ''}`, label ?? `${name}, ${count}. Open.`);
  if (glyph) b.append(el('span', 'mk', glyph));
  b.append(el('span', 'nm', name), el('span', 'n', String(count)));
  if (selects) b.setAttribute('aria-pressed', String(on));
  b.onclick = press;
  return b;
}

function heading(words) {
  return el('h2', 'v-rh', words);
}

function sitesBlock(data, state, ctx) {
  const box = el('div');
  box.append(heading('Sites'));
  for (const [key, name, glyph] of [
    ['website', 'Website', '●'],
    ['studio', 'Studio', '◆'],
  ]) {
    const found = data.facets.sites.find(s => s.key === key);
    const shown = data.period.beforeRecord ? '–' : (found?.visits ?? 0);
    const on = state.f.site === 'both' || state.f.site === key;
    const said = state.f.site === key ? 'Selected. Press to show both again.' : `Press to show only the ${name.toLowerCase()}.`;
    const b = plain(name, shown, { press: () => ctx.setSite(key), struck: !on, glyph, label: `${name}, ${shown} visits. ${said}` });
    b.setAttribute('aria-pressed', String(state.f.site === key));
    box.append(b);
  }
  return box;
}

function listBlock(words, kind, items, state, ctx, { cut, all = null }) {
  if (!items.length) return null;
  const box = el('div');
  box.append(heading(words));
  const chosen = state.f[kind] ?? [];
  const draw = list =>
    list.map(i =>
      plain(i.name, i.visits, {
        press: () => ctx.select(kind, i.key),
        on: chosen.includes(i.key),
        struck: chosen.length > 0 && !chosen.includes(i.key),
        selects: true,
        label: `${i.name}, ${i.visits}. ${chosen.includes(i.key) ? 'Selected. Press to clear it.' : 'Press to show only these visits.'}`,
      }),
    );
  box.append(...draw(items.slice(0, cut)));
  if (items.length > cut) {
    const more = btn('v-rmore');
    more.textContent = all ?? `+ ${items.length - cut} more`;
    more.onclick = all ? () => ctx.openCard('allpages') : () => more.replaceWith(...draw(items.slice(cut)));
    box.append(more);
  }
  return box;
}

export function rail(data, state, ctx) {
  const box = el('nav', 'v-rail');
  box.setAttribute('aria-label', 'Views and filters');
  box.append(heading('Views'));
  for (const v of VIEWS) {
    const b = btn(`v-rrow${state.view === v.key ? ' sel' : ''}`);
    b.textContent = v.name;
    b.setAttribute('aria-current', String(state.view === v.key));
    b.onclick = () => ctx.setView(v.key);
    box.append(b);
  }
  if (state.view === 'timeline') {
    box.append(heading('Show as'));
    const lenses = el('div', 'v-lenses');
    for (const l of LENSES) {
      const b = btn(`v-lens${state.lens === l.key ? ' on' : ''}`);
      b.textContent = l.name;
      b.setAttribute('aria-pressed', String(state.lens === l.key));
      b.onclick = () => ctx.setLens(l.key);
      lenses.append(b);
    }
    box.append(lenses);
  }
  box.append(sitesBlock(data, state, ctx));
  const f = data.facets;
  const parts = [
    listBlock(
      'Countries',
      'country',
      f.countries.filter(c => c.key),
      state,
      ctx,
      { cut: CUT.countries },
    ),
    listBlock('Regions', 'region', f.regions, state, ctx, { cut: CUT.countries }),
    listBlock('Pages', 'page', f.pages, state, ctx, { cut: CUT.pages, all: `All ${plural(f.pages.length, 'page')}` }),
    listBlock('Devices', 'device', f.devices, state, ctx, { cut: 4 }),
    listBlock('Came from', 'came', f.came, state, ctx, { cut: CUT.pages }),
  ];
  box.append(...parts.filter(Boolean));
  const worth = el('div');
  worth.append(heading('Worth a look'));
  worth.append(
    data.findings.length
      ? plain('△ Need a look', data.findings.length, {
          press: () => ctx.openCard('findings'),
          on: state.card === 'findings',
          label: `Need a look, ${data.findings.length}. Open.`,
        })
      : el('p', 'v-rnote', 'Nothing stands out.'),
  );
  box.append(worth);
  const hidden = data.totals.bots.visits;
  const sw = btn('v-switch-row');
  sw.setAttribute('role', 'switch');
  sw.setAttribute('aria-checked', String(state.f.bots !== 'hide'));
  const knob = el('span', `v-switch${state.f.bots !== 'hide' ? ' on' : ''}`);
  knob.append(el('span', 'knob'));
  const words = el('span', 'what');
  words.append(
    el('b', null, 'Show likely bots'),
    el(
      'small',
      null,
      data.period.beforeRecord ? 'not kept' : state.f.bots === 'hide' ? `${hidden} hidden` : `${hidden} shown, not counted`,
    ),
  );
  sw.append(knob, words);
  sw.onclick = () => ctx.setBots(state.f.bots === 'hide' ? 'show' : 'hide');
  box.append(sw);
  return box;
}
