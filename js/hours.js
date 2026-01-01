import { $, dayOf, el } from './dom.js';
import { openSheet } from './sheet.js';
import { bars, pairBars } from './bars.js';

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const TWO = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const HOW =
  'An estimate from your messages (records start on 24 Nov). It counts what you type to Claude on your Mac, your commands and, from ' +
  '21 Dec, your messages in the project chat; earlier days count the Mac only. A gap of more than 30 minutes is a break; each stretch ' +
  'counts from your first message to your last, plus 10 minutes. “Not complete” means the project-chat times for that day may be ' +
  'missing.';

const iso = date => date.toISOString().slice(0, 10);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const dayMonth = day => `${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;

export function weekOf(day) {
  const noon = new Date(`${day}T12:00:00Z`);
  const monday = new Date(noon - ((noon.getUTCDay() + 6) % 7) * 86_400_000);
  return Array.from({ length: 7 }, (_, i) => iso(new Date(monday.getTime() + i * 86_400_000)));
}

export function weeksSince(firstDay, today) {
  const weeks = [];
  for (let monday = weekOf(today)[0]; monday >= weekOf(firstDay)[0];) {
    weeks.push(weekOf(monday));
    monday = iso(new Date(Date.parse(`${monday}T12:00:00Z`) - 7 * 86_400_000));
  }
  return weeks;
}

export const scaleTop = values => Math.max(12, Math.ceil(Math.max(0, ...values)));

function hoursBars(days, { width, values, top = scaleTop(days.map(d => d.hours)) }) {
  return bars(
    days.map(d => ({ value: d.hours, letter: d.letter, today: d.today, said: `${d.label} ${d.hours} hours` })),
    { width, top, values },
  );
}

const today = state => dayOf(state.at, state.zone);

export const hoursText = h => String(Math.round(h * 10) / 10);

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAY = day => DAY_NAMES[new Date(`${day}T12:00:00Z`).getUTCDay()];

export function weekCompare(byDay, now) {
  const week = weekOf(now);
  const before = weekOf(iso(new Date(Date.parse(`${week[0]}T12:00:00Z`) - 7 * 86_400_000)));
  const at = week.indexOf(now);
  const days = week.map((day, i) => ({
    day,
    letter: TWO[i],
    hours: day > now ? 0 : (byDay[day] ?? 0),
    last: byDay[before[i]] ?? 0,
    today: day === now,
    future: day > now,
  }));
  const sum = list => list.reduce((acc, d) => acc + (byDay[d] ?? 0), 0);
  return { total: sum(week), lastSoFar: sum(before.slice(0, at + 1)), lastAll: sum(before), weekday: WEEKDAY(now), days };
}

export function drawHours(view) {
  const box = $('hours');
  const list = view.state.hours ?? [];
  box.hidden = !list.length;
  box.closest('.panel').hidden = !list.length;
  if (!list.length) return;
  const byDay = Object.fromEntries(list.map(d => [d.day, d.hours]));
  const now = today(view.state);
  const w = weekCompare(byDay, now);
  const nums = el('span', 'hnums');
  const compare = el('span', 'cmp');
  compare.append(
    'this week so far',
    el('br'),
    `last week by ${w.weekday}: ${hoursText(w.lastSoFar)} h`,
    el('br'),
    `(all last week ${hoursText(w.lastAll)} h)`,
  );
  nums.append(el('span', 'big-n', `${hoursText(w.total)} h`), compare);
  const key = el('span', 'key');
  key.append(el('i', 'k-now'), 'this week', el('i', 'k-last'), 'last week');
  const chart = el('span', 'hchart');
  chart.append(pairBars(w.days, scaleTop([...w.days.map(d => d.hours), ...w.days.map(d => d.last)])), key);
  const how = el('span', 'last', `Press for every day since ${dayMonth(list[0].day)} and how hours are counted`);
  box.replaceChildren(el('span', 'hrow'), how);
  box.firstChild.append(nums, chart);
  box.setAttribute(
    'aria-label',
    `Your hours: about ${hoursText(w.total)} this week so far; last week by ${w.weekday} ${hoursText(w.lastSoFar)}, ` +
      `all last week ${hoursText(w.lastAll)}. ` +
      `${w.days
        .filter(d => !d.future)
        .map(d => `${d.letter} ${hoursText(d.hours)}`)
        .join(', ')}. Show every week.`,
  );
  box.onclick = () =>
    openSheet('⏱️', 'Your hours', sheet =>
      hoursSheet(sheet, {
        byDay,
        now,
        total: Math.round(w.total),
        first: list[0].day,
        partial: list.filter(d => d.state === 'partial').map(d => d.day),
      }),
    );
}

function hoursSheet(sheet, { byDay, now, total, first, partial }) {
  const weeks = weeksSince(first, now);
  const top = scaleTop(Object.values(byDay));
  const all = Object.values(byDay).reduce((sum, h) => sum + h, 0);
  const lastWeek = weeks[1]?.reduce((sum, d) => sum + (byDay[d] ?? 0), 0) ?? 0;
  sheet.append(
    el(
      'p',
      'd hours-sum',
      `Since ${first}: about ${Math.round(all)} hours in ${Object.keys(byDay).length} days. ` +
        `This week about ${total}; last week about ${Math.round(lastWeek)}.`,
    ),
  );
  for (const week of weeks) {
    const sum = week.reduce((acc, d) => acc + (byDay[d] ?? 0), 0);
    sheet.append(el('h3', null, `Week of ${week[0]} · ${Math.round(sum * 10) / 10} hours`));
    const days = week.map((day, i) => ({
      day,
      hours: day > now ? 0 : (byDay[day] ?? 0),
      letter: LETTERS[i],
      label: day,
      today: day === now,
    }));
    sheet.append(hoursBars(days, { width: 280, values: true, top }));
    const short = week.filter(d => partial.includes(d));
    if (short.length) sheet.append(el('p', 'meta', `${short.map(dayMonth).join(', ')}: not complete`));
  }
  sheet.append(el('p', 'meta', HOW));
}
