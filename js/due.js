import { clock, dayOf } from './dom.js';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const WORDS = /^(?:([a-z]{3}) )?(\d{1,2}) ([a-z]{3})(?: (\d{4}))?(?: (\d{1,2}):(\d{2}))?$/i;
const pad = n => String(n).padStart(2, '0');

function dayIn(year, month, d, weekday) {
  const at = new Date(Date.UTC(year, month, d));
  return at.getUTCMonth() === month && at.getUTCDate() === d && (weekday < 0 || at.getUTCDay() === weekday) ? at : null;
}

export function readDue(due, year) {
  const iso = /^(\d{4}-\d{2}-\d{2})$/.exec(due?.trim() ?? '');
  if (iso) return { day: iso[1], time: null };
  const m = WORDS.exec(due?.trim() ?? '');
  if (!m) return null;
  const [, name, d, mon, given, hh, mm] = m;
  const month = MONTHS.indexOf(mon.toLowerCase());
  const weekday = name ? DAYS.indexOf(name.toLowerCase()) : -1;
  if (month < 0 || (name && weekday < 0) || (!given && weekday < 0)) return null;
  const years = given ? [Number(given)] : [year, year - 1, year + 1];
  const at = years.map(y => dayIn(y, month, Number(d), weekday)).find(Boolean);
  if (!at) return null;
  if (hh !== undefined && (Number(hh) > 23 || Number(mm) > 59)) return null;
  return { day: at.toISOString().slice(0, 10), time: hh === undefined ? null : `${pad(hh)}:${mm}` };
}

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function dueShown(due, nowMs, zone) {
  const read = readDue(due, Number(dayOf(new Date(nowMs).toISOString(), zone).slice(0, 4)));
  if (!read) return due;
  const [year, month, day] = read.day.split('-').map(Number);
  const weekday = SHORT_DAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${weekday} ${day} ${MONTHS[month - 1][0].toUpperCase()}${MONTHS[month - 1].slice(1)}${read.time ? ` ${read.time}` : ''}`;
}

export function isPast(due, nowMs, zone) {
  const now = new Date(nowMs).toISOString();
  const today = dayOf(now, zone);
  const read = readDue(due, Number(today.slice(0, 4)));
  if (!read) return false;
  if (read.day !== today) return read.day < today;
  return read.time !== null && read.time < clock(now, zone);
}

export function markLate(span, nowMs, zone) {
  span.classList.toggle('late', isPast(span.dataset.due, nowMs, zone));
}
