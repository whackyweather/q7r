import { clock, dayOf } from './dom.js';
import { readDue } from './due.js';
import { QUIET_MS } from './stale.js';

const DAY_MS = 86_400_000;
const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';
const DATE = new RegExp(`(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]* )?\\d{1,2} ${MONTH}(?: \\d{4})?(?: \\d{1,2}:\\d{2})?`, 'i');

const LEAD = /^(?:\s*|\s*(?:by|until|live|due|before|on)\s+)$/i;
const CLOCK = /\b(?:by|until|at|due)\s+(\d{1,2}):(\d{2})\b/i;
const SHORT_MONTH = text =>
  text.replace(new RegExp(`(\\d{1,2}) (${MONTH.slice(3, -4)})[a-z]*`, 'i'), (m, d, mon) => `${d} ${mon.slice(0, 3)}`);

export function whenOf(item, today) {
  const year = Number(today.slice(0, 4));
  const due = item.due?.trim();
  if (due) {
    const lower = due.toLowerCase();
    const read = readDue(due, year) ?? (lower === 'tonight' || lower === 'today' ? { day: today, time: null } : null);
    return read ? { ...read, words: due, from: 'due' } : null;
  }
  const next = item.next ?? '';
  const phrase = DATE.exec(next);
  if (phrase && LEAD.test(next.slice(0, phrase.index))) {
    const read = readDue(SHORT_MONTH(phrase[0]), year);
    if (read) return { ...read, words: phrase[0], from: 'next' };
  }
  const at = CLOCK.exec(next);
  if (at) return { day: today, time: `${at[1].padStart(2, '0')}:${at[2]}`, words: `${at[1]}:${at[2]}`, from: 'next' };
  return null;
}

export function passed(when, today, nowClock) {
  if (when.day !== today) return when.day < today;
  return when.time !== null && when.time < nowClock;
}

export const quietDays = (at, nowMs) => Math.floor((nowMs - Date.parse(at)) / DAY_MS);

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const dayShort = day => `${WEEKDAYS[new Date(`${day}T12:00:00Z`).getUTCDay()]} ${Number(day.slice(8, 10))}`;

export function whenShown(when, today, nowClock) {
  if (!when) return { kind: 'none', words: '', note: '' };
  if (passed(when, today, nowClock))
    return { kind: 'was', words: `was ${when.day === today && when.time ? when.time : dayShort(when.day)}`, note: 'no new time' };
  if (when.day === today) return { kind: 'today', words: when.time ?? 'today', note: '' };
  return { kind: 'day', words: `${dayShort(when.day)}${when.time ? ` ${when.time}` : ''}`, note: '' };
}

export const cutWords = (text, max) => ((text ?? '').length <= max ? (text ?? '') : `${text.slice(0, max).replace(/\s+\S*$/, '')}…`);

export const firstClause = (text, max = 110) => cutWords((text ?? '').split(/(?<=[.;])\s/)[0].replace(/;$/, ''), max);

function rowOf(cards, truths, today, nowClock) {
  const lead = cards[0];
  const truth = truths.get(lead.id);
  const names = cards.map(i => i.short).join(' · ');
  const when = cards.map(i => whenOf(i, today)).find(Boolean) ?? null;
  return {
    ids: cards.map(i => i.id),
    items: cards,
    icon: lead.icon,
    name: cards.length === 1 ? lead.short : truth.key === 'preview' ? `${cards.length} changes on preview` : names,
    title: cards.length === 1 ? lead.title : names,
    line: firstClause(truth.proof ?? lead.title),
    state: truth.word,
    key: truth.key,
    n: cards.length,
    when: whenShown(when, today, nowClock),
    soon: Boolean(when && when.day === today && when.time && !passed(when, today, nowClock)),
    updated: Math.max(...cards.map(i => Date.parse(truths.get(i.id).at))),
  };
}

export function projectRows(cards, truths, today, nowClock) {
  const groups = new Map();
  const moved = i => Date.parse(truths.get(i.id).at);
  for (const item of [...cards].sort((a, b) => moved(b) - moved(a))) {
    const key = item.next?.trim() ? `${truths.get(item.id).key} ${item.next.trim()}` : item.id;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  const rows = [...groups.values()].map(group => rowOf(group, truths, today, nowClock));
  const at = r => r.when.words;
  return rows.sort((a, b) => Number(b.soon) - Number(a.soon) || (a.soon && b.soon ? at(a).localeCompare(at(b)) : b.updated - a.updated));
}

export const liveAt = (entries, project) => entries.find(e => e.project === project)?.at ?? null;

export function rightNow(state, nowIso, zone, truths) {
  const nowMs = Date.parse(nowIso);
  const today = dayOf(nowIso, zone);
  const nowClock = clock(nowIso, zone);
  const work = state.items.filter(i => truths.get(i.id)?.working);
  const recent = i => nowMs - Date.parse(truths.get(i.id).at) < QUIET_MS;
  const active = work.filter(recent);
  const blocks = state.projects.map(project => {
    const mine = active.filter(i => i.project === project.id);
    return {
      project,
      rows: projectRows(mine, truths, today, nowClock),
      quiet: work.filter(i => i.project === project.id && !recent(i)).length,
      live: liveAt(state.live ?? [], project.id),
    };
  });
  const rank = b => b.project.rank ?? 99;
  blocks.sort((a, b) => Number(!a.rows.length) - Number(!b.rows.length) || rank(a) - rank(b));
  const count = key => active.filter(i => truths.get(i.id).key === key).length;
  return { blocks, building: count('built'), preview: count('preview'), merged: count('merged') };
}

const LIVE_LINE = /\bis LIVE\b|^LIVE\b|^Live (?:at )?\d{1,2}[:.]\d{2}\b|\binstalled (?:on the laptop )?(?:at )?\d{1,2}:\d{2}\b/;
export const isLiveLine = text => LIVE_LINE.test(text ?? '');

export const wentLive = (log, nowMs) =>
  log.filter(e => nowMs - Date.parse(e.at) < QUIET_MS && isLiveLine(e.text)).sort((a, b) => b.at.localeCompare(a.at));

export function quietPast(quiet, nowIso, zone) {
  const today = dayOf(nowIso, zone);
  const here = clock(nowIso, zone);
  return quiet.filter(i => {
    const when = whenOf(i, today);
    return when && passed(when, today, here);
  }).length;
}

export function nextLane(state, nowIso, zone, truths) {
  const today = dayOf(nowIso, zone);
  const notStarted = state.items.filter(i => ['none', 'mun'].includes(truths.get(i.id)?.key));
  const parked = i => i.status === 'parked';
  const waiting = notStarted.filter(i => !parked(i)).map(item => ({ item, when: whenOf(item, today) }));
  const place = id => (state.order.includes(id) ? state.order.indexOf(id) : Infinity);
  const picked = waiting.filter(c => c.when || state.order.includes(c.item.id));
  picked.sort((a, b) => (a.when?.day ?? '9999').localeCompare(b.when?.day ?? '9999') || place(a.item.id) - place(b.item.id));
  const rest = [...waiting.filter(c => !picked.includes(c)).map(c => c.item), ...notStarted.filter(parked)];
  rest.sort((a, b) => b.updated.localeCompare(a.updated));
  return {
    picked,
    later: { rest, ideas: waiting.length - picked.length, parked: rest.length - (waiting.length - picked.length), newest: rest[0] ?? null },
  };
}
