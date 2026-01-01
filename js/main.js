import { $, clock, el } from './dom.js';
import { drawRing } from './ring.js';
import { openStatus } from './status-sheet.js';
import { drawOrder } from './panels.js';
import { drawWaiting } from './waiting.js';
import { drawFeed } from './feed.js';
import { drawStrip } from './strip.js';
import { drawHours } from './hours.js';
import { drawVisitors, keepVisitors } from './visitors.js';
import { fitGrid } from './fit.js';
import { setUpSheet, sheetOpen } from './sheet.js';
import { isNewBuild, onReturn } from './fresh.js';

const wide = window.matchMedia('(min-width: 900px)');
let timer = 0;
let shown = '';
let asked = 0;
let getState = null;
let build = null;

const view = {
  state: null,
  may: { answer: false, edit: false, visitors: false },
  itemOf: id => view.state.items.find(i => i.id === id),
  projectName: id => view.state.projects.find(p => p.id === id)?.name ?? (id === 'all' ? 'All' : id),
  reload: () => load(),
};

function fitAll() {
  fitGrid($('rest'), 1.1, wide.matches);
}

function draw() {
  drawRing($('pie'), view.state.items, status => openStatus(status, view));
  $('stamp').textContent = `at ${clock(view.state.at, view.state.zone)}`;
  const note = view.state.note ?? (view.may.answer ? null : 'View only on this device.');
  $('note').replaceChildren(...(note ? [el('div', 'note', note)] : []));
  drawHours(view);
  drawVisitors(view);
  drawFeed(view);
  drawWaiting(view);
  drawOrder(view);
  drawStrip(view);
  fitAll();
}

async function load() {
  const mine = ++asked;
  try {
    const state = await getState();
    if (mine !== asked) return;

    if (isNewBuild(build, state.build) && !sheetOpen()) return location.reload();
    build ??= state.build;
    view.state = state;
    view.may = state.may;

    const now = JSON.stringify({ ...state, at: null });
    if (now !== shown && !sheetOpen()) {
      shown = now;
      draw();
    } else $('stamp').textContent = `at ${clock(state.at, state.zone)}`;
  } catch (error) {
    if (mine !== asked) return;
    $('stamp').textContent = error.message;
  }
  keepVisitors(view);
  clearTimeout(timer);
  if (!document.hidden) timer = setTimeout(load, (view.state?.refresh ?? 30) * 1000);
}

export function start(source) {
  if (getState) return;
  getState = source;
  setUpSheet();
  let frame = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(fitAll);
  }).observe(document.querySelector('main'));
  document.addEventListener('visibilitychange', () => document.hidden && clearTimeout(timer));
  onReturn(load);
  document.addEventListener('fullscreenchange', () => view.state && drawStrip(view));
  load();
}
