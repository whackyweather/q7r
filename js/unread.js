import { clock, dayOf } from './dom.js';

const ONE_LINE = 220;
const LONG_LINE = 900;

export const isGod = by =>
  String(by ?? '')
    .trim()
    .toLowerCase() === 'god';

const flat = (text, most) =>
  String(text ?? '')
    .replace(/\s+/g, ' ')
    .slice(0, most);

export function unreadNotes({ items, log, checks, answers }, since, machine = new Set()) {
  const after = at => Date.parse(at ?? '') > Date.parse(since);
  return {
    items: items.filter(i => after(i.updated) && !isGod(i.written_by) && i.written_by),
    log: log.filter(l => after(l.at) && !isGod(l.written_by) && l.written_by),
    checks: checks.filter(c => after(c.at) && (!c.owner || isGod(c.owner)) && !(machine.has(c.id) && c.ok)),
    answers: answers.filter(a => after(a.at)),
  };
}

export const unreadCount = notes => notes.items.length + notes.log.length + notes.checks.length + notes.answers.length;

export function unreadLines(notes, zone, now = new Date()) {
  const stamp = at => {
    const time = clock(at, zone);
    return dayOf(at, zone) === dayOf(now.toISOString(), zone) ? time : `${dayOf(at, zone).slice(5)} ${time}`;
  };
  const lines = [
    ...notes.answers.map(a => [a.at, `BOARD ${stamp(a.at)} MUN ANSWERED ${a.answer.toUpperCase()} ${a.item}: ${flat(a.title, ONE_LINE)}`]),
    ...notes.items.map(i => {
      const head = `${i.id} [${i.project}, ${i.status}] by ${i.written_by}`;
      return [i.updated, `BOARD ${stamp(i.updated)} ${head}: ${flat(i.short, ONE_LINE)} | ${flat(i.next || i.title, ONE_LINE)}`];
    }),
    ...notes.log.map(l => [l.at, `BOARD ${stamp(l.at)} log [${l.project}] by ${l.written_by}: ${flat(l.text, LONG_LINE)}`]),
    ...notes.checks.map(c => [c.at, `BOARD ${stamp(c.at)} check ${c.id} ${c.ok ? 'ok' : 'BAD'} for God: ${flat(c.text, LONG_LINE)}`]),
  ];
  return lines.sort((a, b) => Date.parse(a[0]) - Date.parse(b[0])).map(l => l[1]);
}
