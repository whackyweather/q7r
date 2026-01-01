import { $, el } from './dom.js';
import { drawRing } from './ring.js';
import { openStatus } from './status-sheet.js';
import { SHOWN, drawWaiting } from './waiting.js';
import { drawStrip } from './strip.js';
import { drawHours } from './hours.js';
import { drawVisitors, keepVisitors } from './visitors.js';
import { ROWS_SHOWN, anyOpen, drawNow } from './right-now.js';
import { drawDesk } from './top.js';
import { drawBroken } from './health-strip.js';
import { drawLive } from './live.js';
import { drawFoot } from './foot.js';
import { setUpMore } from './more.js';
import { drawPokes } from './voice.js';
import { setUpSheet, sheetOpen } from './sheet.js';
import { isNewBuild, onReturn } from './fresh.js';
import { proofOf, truthOf, truthsOf } from './truth.js';

let timer = 0;
let shown = '';
let asked = 0;
let getState = null;
let build = null;
let fetchedAt = 0;

const view = {
  state: null,
  may: { answer: false, edit: false, visitors: false },
  itemOf: id => view.state.items.find(i => i.id === id),
  projectName: id => view.state.projects.find(p => p.id === id)?.name ?? (id === 'all' ? 'All' : id),
  reload: () => load(),

  nowMs: () => (view.state.away ? Date.now() : Date.parse(view.state.at) + (Date.now() - fetchedAt)),

  truths: () => truthsOf(view.state.items, proofOf(view.state), view.nowMs(), view.state.zone),
  truthOf: item => truthOf(item, proofOf(view.state), view.nowMs(), view.state.zone),
};

const wide = window.matchMedia('(min-width: 760px)');

const over = box => box.scrollHeight > box.clientHeight + 1;

function fitScreen() {
  if (!wide.matches) {
    drawWaiting(view);
    return drawNow(view, ROWS_SHOWN, true);
  }
  const right = $('right');

  const rowsThatFit = tight => {
    right.classList.toggle('tight', tight);
    for (let n = SHOWN; n >= 1; n--) {
      drawWaiting(view, n);
      if (!over(right)) return true;
    }
    return false;
  };
  if (!rowsThatFit(false)) rowsThatFit(true);
  const panel = $('now').closest('.panel');
  for (let cap = ROWS_SHOWN; cap >= 1; cap--) {
    drawNow(view, cap, true);
    if (anyOpen() || !over(panel)) break;
  }
}

function feedBar() {
  const { at, zone, previews, bar_previews: away } = view.state;

  document.dispatchEvent(new CustomEvent('topbar:feed', { detail: { at, zone, previews: previews ?? away ?? [] } }));
}

function showNote(complaint = null) {
  const note = complaint ?? view.state.note ?? (view.may.answer ? null : 'View only on this device.');
  $('note').replaceChildren(...(note ? [el('div', 'note', note)] : []));
}

function draw() {
  drawRing($('pie'), view.state.items, status => openStatus(status, view));
  drawDesk(view);
  feedBar();
  showNote();
  drawHours(view);
  drawVisitors(view);
  drawBroken(view);
  drawLive(view);
  drawFoot(view);
  drawStrip(view);
  fitScreen();
  drawPokes(view);
}

async function load() {
  const mine = ++asked;
  try {
    const state = await getState();
    if (mine !== asked) return;

    if (isNewBuild(build, state.build) && !sheetOpen()) return location.reload();
    build ??= state.build;
    view.state = state;
    fetchedAt = Date.now();
    view.may = state.may;

    const now = JSON.stringify({ ...state, at: null });
    if (now !== shown && !sheetOpen()) {
      shown = now;
      draw();
    } else {

      feedBar();
      showNote();
      if (!sheetOpen()) {
        drawDesk(view);
        drawBroken(view);
        drawFoot(view);
        drawNow(view);
        drawPokes(view);
      }
    }
  } catch (error) {
    if (mine !== asked) return;
    showNote(error.message);
  }

  keepVisitors(view).then(drew => drew && view.state && !sheetOpen() && fitScreen());
  clearTimeout(timer);
  if (!document.hidden) timer = setTimeout(load, (view.state?.refresh ?? 30) * 1000);
}

export function start(source) {
  if (getState) return;
  getState = source;
  setUpSheet();
  setUpMore();

  let room = '';
  let frame = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const now = `${$('now').clientWidth}x${document.querySelector('main').clientHeight}`;
      if (!view.state || now === room) return;
      room = now;
      if (!sheetOpen()) fitScreen();
    });
  }).observe(document.querySelector('main'));
  document.addEventListener('visibilitychange', () => document.hidden && clearTimeout(timer));
  onReturn(load);
  document.addEventListener('fullscreenchange', () => view.state && drawStrip(view));
  load();
}
