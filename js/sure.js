import { toast } from './dom.js';

const SURE_MS = 5000;
let armed = null;

export const isArmed = button => armed?.button === button;

export function disarm() {
  if (!armed) return;
  const { button, label, text, timer, outside } = armed;
  armed = null;
  clearTimeout(timer);
  document.removeEventListener('pointerdown', outside, true);
  button.removeEventListener('blur', disarm);
  button.classList.remove('sure');
  button.textContent = text;
  button.setAttribute('aria-label', label);
}

export function arm(button, say) {
  disarm();
  const outside = e => button.contains(e.target) || disarm();
  armed = { button, label: button.getAttribute('aria-label'), text: button.textContent, timer: setTimeout(disarm, SURE_MS), outside };
  document.addEventListener('pointerdown', outside, true);
  button.addEventListener('blur', disarm);
  button.classList.add('sure');
  button.textContent = say.text;
  button.setAttribute('aria-label', say.label);
  toast(say.toast);
}
