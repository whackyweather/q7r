export function bestGrid(n, w, h, shape) {
  if (n <= 0 || w <= 0 || h <= 0) return { cols: 1, rows: 0, spans: [] };
  let best = null;
  for (let c = 1; c <= n; c++) {
    const r = Math.ceil(n / c);
    const score = Math.abs(Math.log(w / c / (h / r) / shape)) + 0.15 * (r * c - n);
    if (!best || score < best.score) best = { c, r, score };
  }
  const { c, r } = best;
  const last = n - (r - 1) * c;
  const cols = last < c ? c * last : c;
  const spans = Array.from({ length: n }, (_, i) => (i >= (r - 1) * c ? cols / last : cols / c));
  return { cols, rows: r, spans };
}

export function fitGrid(grid, shape, wide) {
  const kids = [...grid.children];
  kids.forEach(k => (k.style.gridColumn = ''));
  if (!wide || !kids.length) {
    grid.style.gridTemplateColumns = '';
    grid.style.gridTemplateRows = '';
    return;
  }
  const { cols, rows, spans } = bestGrid(kids.length, grid.clientWidth, grid.clientHeight, shape);
  if (!rows) return;
  grid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
  grid.style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`;
  kids.forEach((k, i) => (k.style.gridColumn = `span ${spans[i]}`));
}
