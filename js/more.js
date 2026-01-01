import { $ } from './dom.js';
import { moreOpen } from './sheet.js';

let back = null;

export function openMore() {
  back = document.activeElement;
  $('more').hidden = false;
  $('more-close').focus();
}

export function closeMore() {
  $('more').hidden = true;
  if (back && document.contains(back)) back.focus();
  back = null;
}

export function setUpMore() {
  $('more-close').addEventListener('click', closeMore);
  $('more').addEventListener('click', e => e.target === $('more') && closeMore());
  document.addEventListener('keydown', e => e.key === 'Escape' && !e.defaultPrevented && moreOpen() && closeMore());
}
