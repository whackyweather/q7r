import { clock, dayOf, weekday } from './dom.js';
import { markLate } from './due.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const part = (n, unit) => (n ? ` ${n} ${unit}` : '');

export function waitedWords(since, nowMs, zone) {
  const gone = Math.max(0, nowMs - Date.parse(since));
  const days = Math.floor(gone / DAY);
  const hours = Math.floor((gone % DAY) / HOUR);
  const minutes = Math.floor((gone % HOUR) / MINUTE);
  let length;
  if (days) length = `${days} ${days === 1 ? 'day' : 'days'}${part(hours, 'h')}`;
  else if (hours) length = `${hours} h${part(minutes, 'min')}`;
  else length = minutes ? `${minutes} min` : 'now';
  return `${began(since, nowMs, zone)} · ${length}`;
}

export function began(since, nowMs, zone) {
  const other = dayOf(since, zone) !== dayOf(new Date(nowMs).toISOString(), zone);
  return `${other ? `${weekday(since, zone)} ` : ''}${clock(since, zone)}`;
}

export function counter(span, since, zone) {
  span.dataset.since = since;
  span.dataset.zone = zone;
  span.setAttribute('aria-hidden', 'true');
  span.textContent = waitedWords(since, Date.now(), zone);
}

let timer = 0;

function tick() {
  for (const span of document.querySelectorAll('[data-since]'))
    span.textContent = waitedWords(span.dataset.since, Date.now(), span.dataset.zone);
  for (const span of document.querySelectorAll('[data-due]')) markLate(span, Date.now(), span.dataset.zone);
}

export function keepCounting() {
  if (timer) return;
  const next = () => {
    timer = setTimeout(
      () => {
        tick();
        next();
      },
      MINUTE - (Date.now() % MINUTE) + 100,
    );
  };
  next();
  document.addEventListener('visibilitychange', () => !document.hidden && tick());
}
