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
    days.map(d => ({
      value: d.hours,
      letter: d.letter,
      today: d.today,
      missing: d.missing,
      said: `${d.label} ${d.said ?? `${d.hours} hours`}`,
    })),
    { width, top, values },
  );
}

const today = state => dayOf(state.at, state.zone);

export const hoursText = h => String(Math.round(h * 10) / 10);

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAY = day => DAY_NAMES[new Date(`${day}T12:00:00Z`).getUTCDay()];

const SHORT = day => WEEKDAY(day).slice(0, 3);
const back = (day, n) => iso(new Date(Date.parse(`${day}T12:00:00Z`) - n * 86_400_000));
const without = days => (days.length ? `without ${days.map(SHORT).join(', ')}` : '');
const add = (byDay, list) => list.reduce((acc, d) => acc + (byDay[d] ?? 0), 0);

export function gapsOf(rows) {
  const byRow = new Map(rows.map(r => [r.day, r]));
  const since = rows.find(r => r.state)?.day;
  return day => (byRow.has(day) ? byRow.get(day).state === 'partial' : Boolean(since) && day >= since);
}

export function weekCompare(byDay, now, { missing = () => false, todayIn = true } = {}) {
  const week = weekOf(now);
  const before = week.map(d => back(d, 7));
  const days = week.map((day, i) => {
    const gap = day < now && missing(day);
    const pending = day === now && !todayIn;
    return {
      day,
      letter: TWO[i],
      hours: day > now || gap || pending ? 0 : (byDay[day] ?? 0),
      last: missing(before[i]) ? 0 : (byDay[before[i]] ?? 0),
      today: day === now,
      future: day > now,
      ...(gap && { missing: true }),
      ...(missing(before[i]) && { lastMissing: true }),
      ...(pending && { pending: true }),
    };
  });
  const known = days.map((d, i) => (d.future || d.missing || d.pending ? -1 : i)).filter(i => i >= 0);
  const same = known.map(i => before[i]);
  return {
    total: add(
      byDay,
      known.map(i => week[i]),
    ),
    lastSoFar: add(
      byDay,
      same.filter(d => !missing(d)),
    ),
    lastAll: add(
      byDay,
      before.filter(d => !missing(d)),
    ),
    weekday: WEEKDAY(week[known.at(-1) ?? week.indexOf(now)]),
    days,
    gone: days.filter(d => d.missing).map(d => d.day),
    known: known.length,
    compared: same.filter(d => !missing(d)).length,
    soFarOut: same.filter(missing),
    allOut: before.filter(missing),
  };
}

function bigOf(w) {
  if (w.known) return { big: `${hoursText(w.total)} h`, without: without(w.gone), unknown: false };
  return { big: w.gone.length ? 'Not known yet' : 'New week, comes tonight', without: '', unknown: true };
}

function linesOf(w) {
  const lines = [];
  const todayIn = !w.days.some(d => d.pending);
  if (w.gone.length) lines.push({ text: `Chat times missing: ${w.gone.map(SHORT).join(', ')}`, warn: true });
  if (todayIn) lines.push({ text: 'this week so far' });
  else if (w.gone.length) lines.push({ text: 'Today comes tonight' });
  else if (w.known) lines.push({ text: 'this week until last night' });
  const tail = days => (days.length ? ` ${without(days)}` : '');
  if (w.compared) lines.push({ text: `last week by ${w.weekday}: ${hoursText(w.lastSoFar)} h${tail(w.soFarOut)}` });
  if (w.allOut.length < 7) lines.push({ text: `(all last week ${hoursText(w.lastAll)} h${tail(w.allOut)})` });
  return lines;
}

function weekOfRows(rows, chat, now) {
  const byDay = Object.fromEntries(rows.map(d => [d.day, d.hours]));
  const missing = gapsOf(rows);
  const todayIn = Boolean(chat?.today);
  return { byDay, missing, todayIn, w: weekCompare(byDay, now, { missing, todayIn }) };
}

export function hoursPicture(rows, chat, now) {
  const { w } = weekOfRows(rows, chat, now);
  const { big, without: left, unknown } = bigOf(w);
  const lines = linesOf(w);
  const value = d => (d.missing ? 'Chat times missing' : d.pending ? 'comes tonight' : hoursText(d.hours));
  const each = w.days.filter(d => !d.future).map(d => `${d.letter} ${value(d)}`);
  const said = [`Your hours: ${[big, left].filter(Boolean).join(' ')}`, ...lines.map(l => l.text), each.join(', '), 'Show every week.'];
  return { week: w, big, without: left, unknown, lines, said: said.join('. ').replaceAll('..', '.') };
}

export function drawHours(view) {
  const box = $('hours');
  const list = view.state.hours ?? [];
  box.hidden = !list.length;
  box.closest('.panel').hidden = !list.length;
  if (!list.length) return;
  const now = today(view.state);
  const chat = view.state.hours_chat;
  const p = hoursPicture(list, chat, now);
  const nums = el('span', 'hnums');
  const big = el('span', p.unknown ? 'big-n words' : 'big-n', p.big);
  if (p.without) big.append(' ', el('small', null, p.without));
  const compare = el('span', 'cmp');
  p.lines.forEach((line, i) => compare.append(...(i ? [el('br')] : []), line.warn ? el('span', 'warn', line.text) : line.text));
  nums.append(big, compare);
  const key = el('span', 'key');
  key.append(el('i', 'k-now'), 'this week', el('i', 'k-last'), 'last week');
  const chart = el('span', 'hchart');
  chart.append(pairBars(p.week.days, scaleTop([...p.week.days.map(d => d.hours), ...p.week.days.map(d => d.last)])), key);
  const how = el('span', 'last', `Press for every day since ${dayMonth(list[0].day)} and how hours are counted`);
  box.replaceChildren(el('span', 'hrow'), how);
  box.firstChild.append(nums, chart);
  box.setAttribute('aria-label', p.said);
  box.onclick = () => openSheet('⏱️', 'Your hours', sheet => hoursSheet(sheet, hoursSheetData(list, chat, now)));
}

function weekSum(byDay, days, gone, known, unit) {
  if (!known) return gone.length ? 'Not known yet' : 'New week, comes tonight';
  return [`${Math.round(add(byDay, days) * 10) / 10}${unit}`, without(gone)].filter(Boolean).join(' ');
}

export function hoursSheetData(rows, chat, now) {
  const { byDay, missing, todayIn, w } = weekOfRows(rows, chat, now);
  const unknown = d => (d < now && missing(d)) || (d === now && !todayIn);
  const shown = Object.fromEntries(Object.entries(byDay).filter(([d]) => !unknown(d)));
  const first = rows[0].day;
  const weeks = weeksSince(first, now).map((week, n) => {
    const past = week.filter(d => d >= first && d <= now);
    const gone = week.filter(d => d >= first && d < now && missing(d));
    const known = past.filter(d => !unknown(d));
    const short = week.filter(d => gone.includes(d) || (!unknown(d) && missing(d) && d <= now));
    const days = week.map((day, i) => ({
      day,
      hours: day > now || unknown(day) ? 0 : (byDay[day] ?? 0),
      letter: LETTERS[i],
      label: day,
      today: day === now,
      missing: gone.includes(day),
      pending: day === now && !todayIn,
      future: day > now,
    }));
    const sum = unit => weekSum(shown, known, gone, known.length, unit);
    const note = short.length ? `${short.map(dayMonth).join(', ')}: not complete` : '';
    return { n, days, sum, note, title: `Week of ${week[0]} · ${sum(' hours')}` };
  });
  const total = Object.values(shown).reduce((sum, h) => sum + h, 0);
  const about = entry => {
    const said = entry ? entry.sum('') : '0';
    const number = /^([\d.]+)(.*)$/.exec(said);
    if (!number) return `: ${said}`;
    const until = entry?.n === 0 && !todayIn && !w.gone.length ? ' until last night' : '';
    return ` about ${Math.round(Number(number[1]))}${number[2]}${until}`;
  };
  return {
    summary:
      `Since ${first}: about ${Math.round(total)} hours in ${Object.keys(shown).length} days. ` +
      `This week${about(weeks[0])}; last week${about(weeks[1])}.`,
    top: scaleTop(Object.values(shown)),
    weeks: weeks.map(({ days, title, note }) => ({ days, title, note })),
  };
}

function saidOf(d) {
  if (d.missing) return 'Chat times missing';
  if (d.pending) return 'comes tonight';
  return d.future ? 'not yet' : null;
}

function hoursSheet(sheet, { summary, top, weeks }) {
  sheet.append(el('p', 'd hours-sum', summary));
  for (const week of weeks) {
    sheet.append(el('h3', null, week.title));
    const days = week.days.map(d => ({ ...d, said: saidOf(d) }));
    sheet.append(hoursBars(days, { width: 280, values: true, top }));
    if (week.note) sheet.append(el('p', 'meta', week.note));
  }
  sheet.append(el('p', 'meta', HOW));
}
