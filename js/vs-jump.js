import { btn, el } from './dom.js';
import { dayWords } from './dom.js';
import { plural } from './vs-parts.js';

const list = names => (names.length < 2 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export function parsePeriod(text, today) {
  const t = text.trim().toLowerCase();
  const at = key => Date.parse(`${key}T00:00:00Z`);
  const iso = ms => new Date(ms).toISOString().slice(0, 10);
  if (t === 'today') return today;
  if (t === 'yesterday') return iso(at(today) - 86_400_000);
  const month = t.match(/^(\d{1,2})\s*([a-z]{3})[a-z]*$/) ?? t.match(/^([a-z]{3})[a-z]*\s*(\d{1,2})$/);
  if (month) {
    const [name, day] = /\d/.test(month[1]) ? [month[2], month[1]] : [month[1], month[2]];
    const m = MONTHS.indexOf(name);
    if (m >= 0 && Number(day) >= 1 && Number(day) <= 31) {
      const year = Number(today.slice(0, 4));
      const found = `${year}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return found > today ? `${year - 1}${found.slice(4)}` : found;
    }
  }
  const w = WEEKDAYS.indexOf(t.slice(0, 3));
  if (w >= 0 && t.length >= 3 && WEEKDAYS.some(x => x.startsWith(t.slice(0, 3)) && t.length <= 9)) {
    for (let back = 0; back < 7; back++)
      if (new Date(at(today) - back * 86_400_000).getUTCDay() === w) return iso(at(today) - back * 86_400_000);
  }
  return null;
}

export function findings(text, data, today, go) {
  const t = text.trim().toLowerCase();
  if (!t) return { results: [], miss: '' };
  const has = name => String(name).toLowerCase().includes(t);
  const results = [];
  const F = data.facets;
  const day = parsePeriod(t, today);
  if (day) results.push({ kind: 'DAY', name: dayWords(day), words: 'open the day ›', go: () => go.day(day) });
  const lists = [
    ['COUNTRY', F.countries.filter(c => c.key), 'country', true],
    ['REGION', F.regions, 'region', true],
    ['PAGE', F.pages, 'page', true],
    ['DEVICE', F.devices, 'device', true],
    ['BROWSER', F.browsers, 'browser', true],
    ['SYSTEM', F.systems, 'system', true],
    ['CAME FROM', F.came, 'came', true],
  ];
  for (const [kind, items, card] of lists) {
    for (const i of items.filter(x => has(x.name) || has(x.key)).slice(0, 4)) {
      results.push({
        kind,
        name: i.name,
        count: i.visits,
        unit: kind === 'PAGE' ? 'page views' : 'visits',
        words: 'open its card ›',
        go: () => go.card(`${card}:${i.key}`),
      });
    }
  }
  for (const s of F.sites.filter(x => has(x.name)))
    results.push({ kind: 'SITE', name: s.name, count: s.visits, unit: 'visits', words: 'show only ›', go: () => go.site(s.key) });
  let miss = '';
  const towns = data.places.filter(p => p.name.toLowerCase().includes(t) || t.includes(p.name.toLowerCase()));
  for (const place of towns.filter((p, i) => towns.findIndex(q => q.region === p.region) === i)) {
    const region = F.regions.find(r => r.key === place.region) ?? null;
    const same = towns.filter(p => p.region === place.region).map(p => p.name);
    miss = `No town is recorded, only the province. ${list(same)} ${same.length > 1 ? 'are' : 'is'} in ${place.regionName}.`;
    results.push({
      kind: 'REGION',
      name: `${place.regionName} (province of ${same[0]})`,
      count: region?.visits ?? null,
      unit: 'visits',
      words: 'open its card ›',
      go: () => go.card(`region:${place.region}`),
    });
  }
  results.push({
    kind: 'FILTER',
    name: `Visits that mention “${text.trim()}”`,
    words: 'filter the screen ›',
    go: () => go.text(text.trim()),
  });
  if (results.length === 1 && !miss) miss = `No day, country, region, page, device, browser, system or site contains “${text.trim()}”.`;
  return { results, miss };
}

export function openJump(data, today, go) {
  const back = document.activeElement;
  const shade = el('div', 'v-shade');
  const close = () => {
    shade.remove();
    document.removeEventListener('keydown', onKey);
    back?.focus();
  };
  const onKey = event => event.key === 'Escape' && close();
  document.addEventListener('keydown', onKey);
  const box = el('div', 'v-dialog jump');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', 'Jump');
  const head = el('div', 'v-jumphead');
  const input = el('input');
  input.type = 'search';
  input.placeholder = 'a day, a country or region, a page, a device, a browser, a system, a site';
  input.setAttribute('aria-label', 'Jump to');
  const x = btn('v-sq', 'Close Jump');
  x.textContent = '✕';
  x.onclick = close;
  head.append(el('span', 'ic', '🔍'), input, x);
  const list = el('div', 'v-results');
  const help = el(
    'p',
    'v-note',
    'Type a day, a country or region, a page, a device, browser or system, or a site. Press a result; the arrow keys and Enter work too.',
  );
  const draw = () => {
    const { results, miss } = findings(input.value, data, today, go);
    list.replaceChildren();
    if (miss) list.append(el('p', 'v-miss', miss));
    for (const r of results) {
      const b = btn(
        'v-result',
        `${r.kind.toLowerCase()}: ${r.name}${r.count ? `, ${plural(r.count, r.unit.replace(/s$/, ''))}` : ''}. ${r.words}`,
      );
      b.append(
        el('span', 'kind', r.kind),
        el('b', 'nm', r.name),
        el('span', 'ct', r.count ? `${r.count} ${r.unit}` : ''),
        el('span', 'wd', r.words),
      );
      b.onclick = () => {
        close();
        r.go();
      };
      list.append(b);
    }
  };
  input.oninput = draw;
  box.addEventListener('keydown', event => {
    const items = [...list.querySelectorAll('button')];
    const at = items.indexOf(document.activeElement);
    if (event.key === 'ArrowDown') (event.preventDefault(), (items[at + 1] ?? items[0])?.focus());
    else if (event.key === 'ArrowUp') (event.preventDefault(), (items[at - 1] ?? input).focus());
    else if (event.key === 'Enter' && document.activeElement === input) items[0]?.click();
  });
  box.append(head, list, help);
  shade.append(box);
  shade.onclick = event => event.target === shade && close();
  document.body.append(shade);
  input.focus();
  return shade;
}
