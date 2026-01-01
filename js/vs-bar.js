import { btn, el } from './dom.js';
import { PRESETS, SELECTS, filterCount } from './vs-state.js';

const STAY_WORDS = { '10s': '10 seconds', '30s': '30 seconds', '2m': '2 minutes', '10m': '10 minutes' };

function chipWords(kind, value, data) {
  if (kind === 'country') return data.labels.country[value] ?? value;
  if (kind === 'region') return data.labels.region[value] ?? value;
  if (kind === 'page') return value === '/' ? 'Front page /' : value;
  if (kind === 'depth') return data.labels.depth[value] ?? value;
  if (kind === 'came') return `from ${value}`;
  return value;
}

export function chipsOf(state, data, without) {
  const chips = [];
  for (const kind of ['country', 'region', 'device', 'browser', 'system', 'came', 'page', 'depth']) {
    for (const value of state.f[kind]) chips.push({ label: chipWords(kind, value, data), kind, value, remove: () => without(kind, value) });
  }
  const f = state.f;
  if (f.ids.length)
    chips.push({ label: `${f.ids.length} chosen ${f.ids.length === 1 ? 'visit' : 'visits'}`, remove: () => without('ids') });
  if (f.hours) {
    const [a, b] = f.hours.split('-').map(Number);
    const two = n => String(n % 24 || (n === 24 ? 0 : n)).padStart(2, '0');
    chips.push({ label: `${two(a)}:00–${two(b)}:00`, remove: () => without('hours') });
  }
  if (f.site !== 'both') chips.push({ label: f.site === 'studio' ? 'Studio only' : 'Website only', remove: () => without('site') });
  if (f.bots !== 'hide') chips.push({ label: f.bots === 'only' ? 'Only likely bots' : 'Likely bots shown', remove: () => without('bots') });
  if (f.q) chips.push({ label: `Search: ${f.q}`, remove: () => without('q') });
  if (f.brief)
    chips.push({
      label: `AI brief: ${f.brief === 'any' ? 'copied or opened' : f.brief === 'copy' ? 'copied' : 'opened'}`,
      remove: () => without('brief'),
    });
  if (f.order) chips.push({ label: `Pages: ${f.order.split(' ').join(' → ')}`, remove: () => without('order') });
  if (f.first) chips.push({ label: `Started on ${f.first}`, remove: () => without('first') });
  if (f.last) chips.push({ label: `Ended on ${f.last}`, remove: () => without('last') });
  if (f.stay)
    chips.push({
      label: `Stayed ${STAY_WORDS[f.stay]} or more`,
      remove: () => without('stay'),
    });
  return chips;
}

const pillBtn = (words, press, cls = '', label) => {
  const b = btn(`v-pill ${cls}`.trim(), label);
  b.textContent = words;
  b.onclick = press;
  return b;
};

export function bar(data, state, ctx) {
  const box = el('div', 'v-bar');
  const segs = el('div', 'v-segs');
  segs.setAttribute('role', 'group');
  segs.setAttribute('aria-label', 'How much to show');
  for (const p of PRESETS) {
    const b = btn(`v-seg${state.preset === p.key ? ' on' : ''}`);
    b.textContent = p.name;
    b.setAttribute('aria-pressed', String(state.preset === p.key));
    b.onclick = () => ctx.setPreset(p.key);
    segs.append(b);
  }
  box.append(segs);
  const prev = btn('v-sq dash', 'The period before');
  prev.textContent = '‹';
  prev.disabled = !ctx.canGo(-1);
  prev.onclick = () => ctx.shift(-1);
  const next = btn('v-sq dash', 'The period after');
  next.textContent = '›';
  next.disabled = !ctx.canGo(1);
  next.onclick = () => ctx.shift(1);
  const label = el('span', 'v-range', ctx.rangeWords);
  box.append(prev, label, next, pillBtn('Pick dates', ctx.pickDates));
  for (const chip of chipsOf(state, data, ctx.without)) {
    const c = el('span', 'v-chip');
    if (chip.kind && SELECTS.includes(chip.kind)) {
      const body = btn('body', `${chip.label}: open its details`);
      body.append(el('b', null, chip.label), el('span', 'go', ' ›'));
      body.onclick = () => ctx.openDetail(chip.kind, chip.value);
      c.append(body);
    } else c.append(el('b', null, chip.label));
    const x = btn('x', `Take off the filter ${chip.label}`);
    x.textContent = '✕';
    x.onclick = chip.remove;
    c.append(x);
    box.append(c);
  }
  if (filterCount(state)) box.append(pillBtn('Clear all', ctx.clearAll));
  box.append(el('span', 'sp'));
  const n = filterCount(state);
  box.append(
    pillBtn(n ? `Filters · ${n}` : 'Filters', ctx.filters, state.card === 'filters' ? 'on' : ''),
    pillBtn('Jump', ctx.jump, '', 'Jump to a day, country or page'),
    pillBtn('Compare', ctx.compare, state.compare ? 'on' : ''),
    pillBtn('About this data', ctx.about),
  );
  box.lastChild.previousSibling.setAttribute('aria-pressed', String(state.compare));
  return box;
}
