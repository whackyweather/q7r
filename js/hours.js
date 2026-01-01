import { $, dayOf, el } from './dom.js';
import { openSheet } from './sheet.js';
import { bars } from './bars.js';

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const HOW =
  'An estimate from your messages to Claude on your Mac (records start on 24 Nov). A gap of more than 30 minutes is a ' +
  'break; each stretch counts from your first message to your last, plus 10 minutes.';

const iso = date => date.toISOString().slice(0, 10);

export function weekOf(day) {
  const noon = new Date(`${day}T12:00:00Z`);
  const monday = new Date(noon - ((noon.getUTCDay() + 6) % 7) * 86_400_000);
  return Array.from({ length: 7 }, (_, i) => iso(new Date(monday.getTime() + i * 86_400_000)));
}

export const scaleTop = values => Math.max(12, Math.ceil(Math.max(0, ...values)));

function hoursBars(days, { width, values }) {
  const top = scaleTop(days.map(d => d.hours));
  return bars(
    days.map(d => ({ value: d.hours, letter: d.letter, today: d.today, said: `${d.label} ${d.hours} hours` })),
    { width, top, values },
  );
}

const today = state => dayOf(state.at, state.zone);

export function drawHours(view) {
  const box = $('hours');
  const list = view.state.hours ?? [];
  box.hidden = !list.length;
  if (!list.length) return;
  const byDay = Object.fromEntries(list.map(d => [d.day, d.hours]));
  const now = today(view.state);
  const week = weekOf(now).map((day, i) => ({ day, hours: byDay[day] ?? 0, letter: LETTERS[i], label: day, today: day === now }));
  const total = Math.round(week.reduce((sum, d) => sum + d.hours, 0));
  const words = el('span', 'words');
  words.append(el('span', 'small', 'Your hours this week'), el('span', 'big', `${total} h`));
  box.replaceChildren(words, hoursBars(week, { width: 140, values: false }));
  box.setAttribute('aria-label', `Your hours this week: about ${total}. Show the last two weeks.`);
  box.onclick = () =>
    openSheet('⏱️', 'Your hours', sheet => {
      const fortnight = [...weekOf(iso(new Date(Date.parse(`${now}T12:00:00Z`) - 7 * 86_400_000))), ...weekOf(now)];
      const days = fortnight.map((day, i) => ({ day, hours: byDay[day] ?? 0, letter: LETTERS[i % 7], label: day, today: day === now }));
      const last = Math.round(days.slice(0, 7).reduce((sum, d) => sum + d.hours, 0));
      sheet.append(
        el('p', 'd', `This week about ${total} hours; last week about ${last}.`),
        hoursBars(days, { width: 280, values: true }),
        el('p', 'meta', HOW),
      );
    });
}
