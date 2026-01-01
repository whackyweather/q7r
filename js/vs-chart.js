import { btn, el } from './dom.js';
import { svg } from './bars.js';

export function monotone(pts) {
  if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : '';
  const n = pts.length;
  const dx = [];
  const m = [];
  const t = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1][0] - pts[i][0];
    m[i] = (pts[i + 1][1] - pts[i][1]) / dx[i];
  }
  t[0] = m[0];
  t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / m[i];
    const b = t[i + 1] / m[i];
    const h = a * a + b * b;
    if (h > 9) {
      const s = 3 / Math.sqrt(h);
      t[i] = s * a * m[i];
      t[i + 1] = s * b * m[i];
    }
  }
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${pts[i][0] + h},${pts[i][1] + t[i] * h} ${pts[i + 1][0] - h},${pts[i + 1][1] - t[i + 1] * h} ${pts[i + 1][0]},${pts[i + 1][1]}`;
  }
  return d;
}

export function scaleFor(max) {
  const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000];
  const step = steps.find(s => max / s <= 4) ?? 10_000;
  return { top: Math.max(step, Math.ceil(max / step) * step), step };
}

const MARK = {
  circle: (x, y, c) => svg('circle', { cx: x, cy: y, r: 4, class: c }),
  diamond: (x, y, c) => svg('path', { d: `M${x},${y - 5.5}L${x + 5.5},${y}L${x},${y + 5.5}L${x - 5.5},${y}Z`, class: c }),
};
const MIN_COLUMN = 44;

export function lineChart({ days, series, width, onPick, unit = 'visits', said, height = 230, narrowest = MIN_COLUMN }) {
  const room = Math.max(width, days.length * narrowest + 140);
  const pad = { l: 44, r: 92, t: 22, b: 30 };
  const inner = { w: room - pad.l - pad.r, h: height - pad.t - pad.b };
  const { top, step } = scaleFor(Math.max(1, ...series.flatMap(s => s.values.filter(v => v !== null))));
  const x = i => pad.l + (days.length === 1 ? inner.w / 2 : (i * inner.w) / (days.length - 1));
  const y = v => pad.t + inner.h - (v / top) * inner.h;
  const picture = svg('svg', { viewBox: `0 0 ${room} ${height}`, width: room, height, class: 'v-line', role: 'img', 'aria-label': said });
  for (let v = 0; v <= top; v += step) {
    picture.append(
      svg('line', { x1: pad.l, x2: room - pad.r, y1: y(v), y2: y(v), class: 'v-grid' }),
      svg('text', { x: pad.l - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'v-ax' }, v),
    );
  }
  picture.append(
    svg(
      'text',
      { x: 12, y: pad.t + inner.h / 2, class: 'v-ax', transform: `rotate(-90 12 ${pad.t + inner.h / 2})`, 'text-anchor': 'middle' },
      unit,
    ),
  );
  days.forEach((d, i) => {
    picture.append(svg('text', { x: x(i), y: height - 8, 'text-anchor': 'middle', class: d.bold ? 'v-ax b' : 'v-ax' }, d.label));
  });
  const hatch = days.map((d, i) => ({ d, i })).filter(({ d }) => d.hatched);
  if (hatch.length) {
    picture.append(svg('rect', { x: pad.l, y: pad.t, width: x(hatch.at(-1).i) - pad.l, height: inner.h, class: 'v-hatch' }));
    picture.append(
      svg(
        'text',
        { x: (pad.l + x(hatch.at(-1).i)) / 2, y: pad.t + inner.h / 2, 'text-anchor': 'middle', class: 'v-ax' },
        'before the record (nothing kept)',
      ),
    );
  }
  for (const s of series) {
    const pts = s.values.map((v, i) => (v === null ? null : [x(i), y(v)])).filter(Boolean);
    picture.append(svg('path', { d: monotone(pts), class: `v-path ${s.tone}${s.dashed ? ' dashed' : ''}` }));
    if (s.dashed) continue;
    s.values.forEach((v, i) => {
      if (v === null) return;
      picture.append(
        MARK[s.mark](x(i), y(v), `v-mark ${s.tone}`),
        svg('text', { x: x(i), y: y(v) - 9, 'text-anchor': 'middle', class: `v-val ${s.tone}` }, v),
      );
    });
    const last = s.values.findLastIndex(v => v !== null);
    if (last >= 0)
      picture.append(
        MARK[s.mark](room - pad.r + 14, y(s.values[last]), `v-mark ${s.tone}`),
        svg('text', { x: room - pad.r + 24, y: y(s.values[last]) + 5, class: `v-end ${s.tone}` }, s.name),
      );
  }
  const wrap = el('div', 'v-chart');
  wrap.append(picture);
  if (onPick) {
    const hits = el('div', 'v-hits');
    hits.style.width = `${room}px`;
    days.forEach((d, i) => {
      if (d.hatched && !d.pick) return;
      const b = btn('v-hit', `Open ${d.said ?? d.label}`);
      const band = Math.max(narrowest, inner.w / Math.max(1, days.length - 1));
      b.style.left = `${x(i) - band / 2}px`;
      b.style.width = `${band}px`;
      b.onclick = () => onPick(d.key);
      hits.append(b);
    });
    wrap.append(hits);
  }
  return wrap;
}

export function columns(list, { name, every = 1, height = 80, bands = null }) {
  const top = Math.max(1, ...list.map(d => d.value));
  const wrap = el('div', 'v-colwrap');
  const box = el('div', 'v-cols');
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', `${name}: ${list.map(d => `${d.label} ${d.value}`).join(', ')}`);
  box.style.setProperty('--n', String(list.length));
  box.style.setProperty('--h', `${height}px`);
  list.forEach((d, i) => {
    const col = el('span', d.hot ? 'vc hot' : 'vc');
    const bar = el('span', 'bar');
    bar.style.height = `${d.value ? Math.max(3, (100 * d.value) / top) : 0}%`;
    col.append(el('span', 'num', d.value ? String(d.value) : ''), bar, el('span', 'lab', i % every === 0 ? d.label : ''));
    box.append(col);
  });
  const inner = el('div', 'v-colinner');
  wrap.append(inner);
  inner.append(box);
  if (bands) {
    inner.style.setProperty('--minw', `${bands.length * 44}px`);
    const over = el('div', 'v-bands');
    over.style.setProperty('--n', String(list.length));
    for (const b of bands) {
      if (!list.slice(b.from, b.to).some(d => d.value > 0)) continue;
      const press = btn('v-band', b.words);
      press.style.gridColumn = `${b.from + 1} / ${b.to + 1}`;
      press.onclick = b.press;
      over.append(press);
    }
    inner.append(over);
  }
  return wrap;
}
