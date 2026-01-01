const NS = 'http://www.w3.org/2000/svg';

export function svg(tag, attributes, text) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, String(v));
  if (text !== undefined) e.textContent = text;
  return e;
}

export function bars(days, { width, top, values = false }) {
  const step = width / days.length;
  const picture = svg('svg', { viewBox: `0 0 ${width} 60`, role: 'img', 'aria-label': days.map(d => d.said).join(', ') });
  days.forEach((d, i) => {
    const h = (40 * d.value) / top;
    const x = i * step + step * 0.18;
    picture.append(
      svg('rect', { x, y: 46 - h, width: step * 0.64, height: Math.max(h, 0.5), rx: 1.5, class: d.today ? 'bar today' : 'bar' }),
    );
    if (d.letter) {
      const anchor = d.anchor ?? 'middle';
      const at = { start: x, middle: i * step + step / 2, end: x + step * 0.64 }[anchor];
      picture.append(svg('text', { x: at, y: 57, 'text-anchor': anchor, class: 'day' }, d.letter));
    }
    if (values && d.value)
      picture.append(svg('text', { x: i * step + step / 2, y: 43 - h, 'text-anchor': 'middle', class: 'val' }, d.value));
  });
  return picture;
}
