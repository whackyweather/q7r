import { $, el } from './dom.js';

let back = null;
let backPanel = null;

export function openSheet(icon, title, fill, { wide = false } = {}) {
  if ($('shade').hidden) {
    back = document.activeElement;
    backPanel = back?.closest('.panel, .strip, .top, .health') ?? null;
    if (backPanel && !backPanel.hasAttribute('tabindex')) backPanel.setAttribute('tabindex', '-1');
  }
  const head = $('sheet-title');
  head.replaceChildren();
  if (icon) head.append(el('span', 'ic', icon));
  head.append(title);
  const list = $('sheet-list');
  list.replaceChildren();
  fill(list);
  list.parentElement.classList.toggle('wide', wide);
  $('shade').hidden = false;
  $('sheet-close').focus();
}

export function closeSheet() {
  $('shade').hidden = true;

  if (back && document.contains(back)) back.focus();
  else if (backPanel && document.contains(backPanel)) backPanel.focus();
  back = null;
  backPanel = null;
}

function trapTab(e) {
  const layer = sheetOpen() ? $('shade') : moreOpen() ? $('more') : null;
  if (e.key !== 'Tab' || !layer) return;
  const stops = [...layer.querySelectorAll('button:not([disabled]), a[href]')].filter(s => s.offsetParent && s.tabIndex >= 0);
  if (!stops.length) return;
  const [first, last] = [stops[0], stops.at(-1)];
  if (e.shiftKey && document.activeElement === first) (e.preventDefault(), last.focus());
  else if (!e.shiftKey && document.activeElement === last) (e.preventDefault(), first.focus());
}

export const sheetOpen = () => !$('shade').hidden;

export const moreOpen = () => !$('more').hidden;

export function setUpSheet() {
  $('sheet-close').addEventListener('click', closeSheet);
  $('shade').addEventListener('click', e => e.target === $('shade') && closeSheet());
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !sheetOpen()) return;
    e.preventDefault();
    closeSheet();
  });
  document.addEventListener('keydown', trapTab);
}
