import { btn, el } from './dom.js';
import { svg } from './bars.js';

const MARK_SIZE = 5.5;
const LANE = 64;
const NIGHT = [
  [0, 6],
  [18, 24],
];

export function daysFrom(from, to) {
  const out = [];
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`) && out.length < 400; t += 86_400_000)
    out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

export const hoursAt = (v, days) =>
  days.indexOf(v.day) * 24 + Number(v.clock.slice(0, 2)) + Number(v.clock.slice(3, 5)) / 60 + Number(v.clock.slice(6, 8)) / 3600;

export function lanesOf(lens, visits, bots, hidden = false) {
  if (lens === 'country') {
    const counts = new Map();
    for (const v of visits.filter(x => !x.bot)) {
      const c = counts.get(v.country) ?? { n: 0, name: v.countryName };
      c.n++;
      counts.set(v.country, c);
    }
    const top = [...counts.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 6);
    const lanes = top.map(([key, c]) => ({ key, name: c.name, n: c.n, glyph: '●', test: v => !v.bot && v.country === key }));
    const shown = new Set(top.map(([key]) => key));
    const rest = visits.filter(v => !v.bot && !shown.has(v.country)).length;
    if (rest) lanes.push({ key: 'other', name: 'Other countries', n: rest, glyph: '●', test: v => !v.bot && !shown.has(v.country) });
    return lanes.concat(
      bots ? [{ key: 'bots', name: 'Likely bots', n: visits.filter(v => v.bot).length, glyph: '✕', test: v => v.bot }] : [],
    );
  }
  const count = test => visits.filter(test).length;
  const botLane = bots
    ? [{ key: 'bots', name: 'Likely bots', n: count(v => v.bot), glyph: '✕', test: v => v.bot }]
    : hidden
      ? [{ key: 'bots', name: 'Likely bots', n: 0, glyph: '✕', hidden: true, test: () => false }]
      : [];
  return [
    {
      key: 'website',
      name: 'Website',
      n: count(v => !v.bot && v.sites.includes('Website')),
      glyph: '●',
      test: v => !v.bot && v.sites.includes('Website'),
    },
    {
      key: 'studio',
      name: 'Studio',
      n: count(v => !v.bot && v.sites.includes('Studio') && !v.sites.includes('Website')),
      glyph: '◆',
      test: v => !v.bot && v.sites.includes('Studio') && !v.sites.includes('Website'),
    },
    ...botLane,
  ];
}

export function windowOf(total, zoom, pan) {
  const size = total / 2 ** zoom;
  const at = Math.min(2 ** zoom - 1, Math.max(0, pan)) * size;
  return { from: at, to: at + size };
}

function mark(kind, x, y, tone) {
  if (kind === 'bot')
    return svg('path', { d: `M${x - 5},${y - 5}L${x + 5},${y + 5}M${x + 5},${y - 5}L${x - 5},${y + 5}`, class: 'v-cross' });
  if (kind === 'studio') return svg('path', { d: `M${x},${y - 6}L${x + 6},${y}L${x},${y + 6}L${x - 6},${y}Z`, class: `v-mark ${tone}` });
  return svg('circle', { cx: x, cy: y, r: MARK_SIZE, class: `v-mark ${tone}` });
}

const markKind = v => (v.bot ? 'bot' : v.sites.includes('Website') ? 'website' : 'studio');

function place(list, xOf, y0) {
  const placed = [];
  const lastAt = [];
  for (const v of list) {
    const x = xOf(v);
    let level = 0;
    while (lastAt[level] !== undefined && x - lastAt[level] < 13) level++;
    lastAt[level] = x;
    placed.push({ v, x, y: y0 - Math.min(level, 3) * 12 - (level > 3 ? (level - 3) * 3 : 0) });
  }
  return placed;
}

export function laneTimeline({ visits, days, lens, width, zoom, pan, bots, hot = [], onPick, hiddenNote = '' }) {
  const total = days.length * 24;
  const win = windowOf(total, zoom, pan);
  const label = 150;
  const inner = width - label - 20;
  const xOf = h => label + ((h - win.from) / (win.to - win.from)) * inner;
  const lanes = lanesOf(lens, visits, bots, Boolean(hiddenNote));
  const height = 44 + lanes.length * LANE + 8;
  const picture = svg('svg', {
    viewBox: `0 0 ${width} ${height}`,
    width,
    height,
    class: 'v-timeline',
    role: 'img',
    'aria-label': `Timeline of ${visits.length} visits`,
  });
  days.forEach((day, d) => {
    for (const [a, b] of NIGHT) {
      const [x0, x1] = [Math.max(xOf(d * 24 + a), label), Math.min(xOf(d * 24 + b), label + inner)];
      if (x1 > x0) picture.append(svg('rect', { x: x0, y: 30, width: x1 - x0, height: lanes.length * LANE, class: 'v-night' }));
    }
  });
  const step = (win.to - win.from) / inner > 0.12 ? 24 : (win.to - win.from) / inner > 0.045 ? 6 : 3;
  for (let h = Math.ceil(win.from / step) * step; h <= win.to; h += step) {
    const day = days[Math.min(days.length - 1, Math.floor(h / 24))];
    const at = h % 24 === 0 && step >= 24 ? `${day.slice(8)}/${day.slice(5, 7)}` : `${String(h % 24).padStart(2, '0')}:00`;
    picture.append(
      svg('line', { x1: xOf(h), x2: xOf(h), y1: 30, y2: 30 + lanes.length * LANE, class: 'v-grid' }),
      svg('text', { x: xOf(h), y: 20, 'text-anchor': 'middle', class: 'v-ax' }, at),
    );
  }
  const overlay = el('div', 'v-marks');
  lanes.forEach((lane, i) => {
    const y0 = 30 + i * LANE + LANE / 2 + 14;
    picture.append(svg('line', { x1: label, x2: label + inner, y1: y0 - 14, y2: y0 - 14, class: `v-lane ${lane.key}` }));
    picture.append(
      svg('rect', { x: 8, y: y0 - 38, width: 3, height: 36, class: `v-bar ${lane.key}` }),
      svg('text', { x: 18, y: y0 - 22, class: 'v-lane-name' }, lane.name),
      svg(
        'text',
        { x: 18, y: y0 - 6, class: 'v-ax' },
        lane.hidden ? '✕ hidden' : `${lane.glyph} ${lane.n} ${lane.n === 1 ? 'visit' : 'visits'}`,
      ),
    );
    if (lane.hidden) picture.append(svg('text', { x: label + 12, y: y0 - 10, class: 'v-ax' }, hiddenNote));
    const inWin = visits.filter(lane.test).filter(v => hoursAt(v, days) >= win.from && hoursAt(v, days) <= win.to);
    for (const p of place(inWin, v => xOf(hoursAt(v, days)), y0 - 14)) {
      const tone = lane.key === 'studio' ? 'studio' : 'website';
      if (hot.includes(p.v.id)) picture.append(svg('circle', { cx: p.x, cy: p.y, r: 11, class: 'v-ring' }));
      picture.append(mark(markKind(p.v), p.x, p.y, tone));
      const b = btn('v-markbtn', `${p.v.time} ${p.v.day}, ${p.v.place}, ${p.v.device}: open this visit`);
      Object.assign(b.style, { left: `${p.x - 22}px`, top: `${p.y - 22}px` });
      b.onclick = () => onPick(p.v.id);
      overlay.append(b);
    }
  });
  const wrap = el('div', 'v-timeline-wrap');
  wrap.append(picture, overlay);
  return wrap;
}

export function clockTimeline({ visits, days, width, hot = [], onPick }) {
  const left = 60;
  const colW = Math.max(46, Math.floor((width - left - 10) / days.length));
  const room = left + colW * days.length + 10;
  const row = 20;
  const height = 30 + row * 24 + 8;
  const picture = svg('svg', {
    viewBox: `0 0 ${room} ${height}`,
    width: room,
    height,
    class: 'v-timeline',
    role: 'img',
    'aria-label': `Visits by day and hour: ${visits.length}`,
  });
  for (const [a, b] of NIGHT)
    picture.append(svg('rect', { x: left, y: 24 + a * row, width: colW * days.length, height: (b - a) * row, class: 'v-night' }));
  for (let h = 0; h <= 24; h += 3)
    picture.append(
      svg('line', { x1: left, x2: left + colW * days.length, y1: 24 + h * row, y2: 24 + h * row, class: 'v-grid' }),
      svg('text', { x: left - 8, y: 28 + h * row, 'text-anchor': 'end', class: 'v-ax' }, `${String(h).padStart(2, '0')}:00`),
    );
  days.forEach((day, d) => {
    picture.append(
      svg('line', { x1: left + d * colW, x2: left + d * colW, y1: 24, y2: 24 + 24 * row, class: 'v-grid' }),
      svg('text', { x: left + d * colW + colW / 2, y: 16, 'text-anchor': 'middle', class: 'v-ax' }, day.slice(8) + '/' + day.slice(5, 7)),
    );
  });
  const overlay = el('div', 'v-marks');
  const seen = new Map();
  for (const v of visits) {
    const d = days.indexOf(v.day);
    if (d < 0) continue;
    const hour = Number(v.clock.slice(0, 2)) + Number(v.clock.slice(3, 5)) / 60;
    const key = `${d}|${Math.floor(hour * 3)}`;
    const nth = seen.get(key) ?? 0;
    seen.set(key, nth + 1);
    const x = left + d * colW + 12 + (nth % 4) * 13 + (nth > 3 ? 0 : 0);
    const y = 24 + hour * row;
    if (hot.includes(v.id)) picture.append(svg('circle', { cx: x, cy: y, r: 11, class: 'v-ring' }));
    picture.append(mark(markKind(v), x, y, v.sites.includes('Studio') && !v.sites.includes('Website') ? 'studio' : 'website'));
    const b = btn('v-markbtn', `${v.time} ${v.day}, ${v.place}, ${v.device}: open this visit`);
    Object.assign(b.style, { left: `${x - 22}px`, top: `${y - 22}px` });
    b.onclick = () => onPick(v.id);
    overlay.append(b);
  }
  const wrap = el('div', 'v-timeline-wrap');
  wrap.style.width = `${room}px`;
  wrap.append(picture, overlay);
  return wrap;
}
