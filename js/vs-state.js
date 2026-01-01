export const PRESETS = [
  { key: 'day', name: 'Day', days: 1 },
  { key: 'week', name: 'Week', days: 7 },
  { key: 'month', name: 'Month', days: 30 },
  { key: 'all', name: 'All', days: 0 },
];
export const VIEWS = [
  { key: 'overview', name: 'Overview' },
  { key: 'timeline', name: 'Timeline' },
  { key: 'list', name: 'Visits list' },
];
export const LENSES = [
  { key: 'site', name: 'By site' },
  { key: 'country', name: 'By country' },
  { key: 'clock', name: 'Time of day' },
];

export const LISTS = ['country', 'region', 'device', 'browser', 'system', 'came', 'page', 'depth', 'ids'];
const SINGLES = { site: 'both', hours: '', bots: 'hide', q: '', brief: '', order: '', first: '', last: '', stay: '' };

export const blank = () => ({
  preset: 'week',
  anchor: '',
  from: '',
  to: '',
  view: 'overview',
  lens: 'site',
  zoom: 0,
  compare: false,
  card: '',
  f: { ...Object.fromEntries(LISTS.map(k => [k, []])), ...SINGLES },
});

export function readState(search) {
  const p = new URLSearchParams(search);
  const state = blank();
  const pick = (name, allowed, fallback) => (allowed.includes(p.get(name)) ? p.get(name) : fallback);
  state.preset =
    p.get('from') && p.get('to')
      ? 'custom'
      : pick(
          'p',
          PRESETS.map(x => x.key),
          'week',
        );
  state.anchor = /^\d{4}-\d{2}-\d{2}$/.test(p.get('a') ?? '') ? p.get('a') : '';
  state.from = /^\d{4}-\d{2}-\d{2}$/.test(p.get('from') ?? '') ? p.get('from') : '';
  state.to = /^\d{4}-\d{2}-\d{2}$/.test(p.get('to') ?? '') ? p.get('to') : '';
  state.view = pick(
    'view',
    VIEWS.map(x => x.key),
    'overview',
  );
  state.lens = pick(
    'lens',
    LENSES.map(x => x.key),
    'site',
  );
  state.zoom = Math.min(3, Math.max(0, Number(p.get('zoom')) || 0));
  state.compare = p.get('compare') === '1';
  state.card = (p.get('card') ?? '').slice(0, 300);
  for (const k of LISTS) state.f[k] = [...new Set(p.getAll(k))].filter(Boolean);
  for (const [k, fallback] of Object.entries(SINGLES)) state.f[k] = p.get(k) ?? fallback;
  if (!['both', 'website', 'studio'].includes(state.f.site)) state.f.site = 'both';
  if (!['hide', 'show', 'only'].includes(state.f.bots)) state.f.bots = 'hide';
  return state;
}

export function writeState(state) {
  const p = new URLSearchParams();
  const plain = blank();
  if (state.preset === 'custom') (p.set('from', state.from), p.set('to', state.to));
  else if (state.preset !== plain.preset) p.set('p', state.preset);
  if (state.anchor) p.set('a', state.anchor);
  if (state.view !== plain.view) p.set('view', state.view);
  if (state.lens !== plain.lens) p.set('lens', state.lens);
  if (state.zoom) p.set('zoom', String(state.zoom));
  if (state.compare) p.set('compare', '1');
  if (state.card) p.set('card', state.card);
  for (const k of LISTS) for (const v of state.f[k]) p.append(k, v);
  for (const [k, fallback] of Object.entries(SINGLES)) if (state.f[k] !== fallback) p.set(k, state.f[k]);
  const text = p.toString();
  return text ? `?${text}` : '';
}

export function askOf(state, { list = false, extra = {}, drop = [] } = {}) {
  const p = new URLSearchParams();
  const preset = PRESETS.find(x => x.key === state.preset);
  if (state.preset === 'custom') (p.set('from', state.from), p.set('to', state.to));
  else if (state.preset === 'all') p.set('range', 'all');
  else {
    p.set('days', String(preset.days));
    if (state.anchor) p.set('to', state.anchor);
  }
  for (const k of LISTS.filter(x => !drop.includes(x))) for (const v of state.f[k]) p.append(k, v);
  for (const [k, fallback] of Object.entries(SINGLES)) if (state.f[k] !== fallback && !drop.includes(k)) p.set(k, state.f[k]);
  if (state.compare) p.set('compare', '1');
  if (list) p.set('list', '1');
  for (const [k, v] of Object.entries(extra)) for (const one of [].concat(v)) p.append(k, one);
  return p;
}

export const filterCount = state =>
  LISTS.filter(k => state.f[k].length).length +
  ['hours', 'q', 'brief', 'order', 'first', 'last', 'stay'].filter(k => state.f[k]).length +
  Number(state.f.site !== 'both') +
  Number(state.f.bots !== 'hide');

export function cardOf(state) {
  const at = state.card.indexOf(':');
  return at < 0 ? (state.card ? { kind: state.card, key: '' } : null) : { kind: state.card.slice(0, at), key: state.card.slice(at + 1) };
}

export function toggled(state, name, key) {
  const next = structuredClone(state);
  const has = next.f[name].includes(key);
  next.f[name] = has ? next.f[name].filter(v => v !== key) : [...next.f[name], key];
  return next;
}

export const SELECTS = ['country', 'region', 'page', 'device', 'browser', 'system', 'came'];

export function swapped(state, kind, key) {
  const next = structuredClone(state);
  const only = next.f[kind].length === 1 && next.f[kind][0] === key;
  next.f[kind] = only ? [] : [key];
  if (kind === 'country') next.f.region = next.f.region.filter(r => next.f.country.includes(r.slice(0, 2)));
  if (kind === 'region' && !only && !next.f.country.includes(key.slice(0, 2))) next.f.country = [key.slice(0, 2)];
  next.card = '';
  return next;
}

export const isSelecting = state =>
  LISTS.some(k => state.f[k].length) ||
  state.f.site !== 'both' ||
  ['hours', 'q', 'brief', 'order', 'first', 'last', 'stay'].some(k => state.f[k]);
