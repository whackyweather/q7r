import { clock, dayOf } from './dom.js';
import { dueShown } from './due.js';

export const BOARD_JOB = 'board';

export const staleAfter = line => Math.round(line.every_minutes * 1.5);

export function healthNow(table, checks, nowMs) {
  return table.map(line => {
    const raw = checks.find(c => c.id === line.id);
    const base = {
      id: line.id,
      project: line.project,
      name: line.name,
      every_minutes: line.every_minutes,
      job: line.job,
      about: line.about,
    };
    if (!raw)
      return {
        ...base,
        ok: false,
        text: line.never ?? 'The Mac job has not reported yet.',
        at: null,
        stale: true,
        state: 'never',
        unable: '',
      };
    const check = readOld(raw);
    const stale = nowMs - Date.parse(check.at) > staleAfter(line) * 60_000;
    return {
      ...base,
      ok: check.ok,
      text: check.text,
      at: check.at,
      stale,
      state: stale ? 'stale' : check.ok ? 'ok' : 'failed',
      unable: check.unable,
      unable_since: check.unable_since,
      since: check.since ?? null,
    };
  });
}

const COULD_NOT = /\s*Could not look at: ([^.]+)\./;

export function readOld(check) {
  const asked = { unable: '', unable_since: null, ...check };
  if (asked.unable) return asked;
  const found = COULD_NOT.exec(asked.text);
  if (!found) return asked;
  const rest = asked.text.replace(COULD_NOT, '');
  const passed = /^Nothing (leaking|found)\./.test(rest);
  return { ...asked, text: rest, ok: asked.ok || passed, unable: found[1], unable_since: asked.at };
}

export function projectHealth(projects, lines) {
  const worst = ['failed', 'stale', 'never', 'ok'];
  return projects.map(p => {
    const mine = lines.filter(l => l.project === p.id);
    if (!mine.length) return { project: p, lines: mine, state: 'none', oldest: null };
    const state = worst.find(w => mine.some(l => l.state === w));
    const times = mine
      .map(l => l.at)
      .filter(Boolean)
      .sort();
    return { project: p, lines: mine, state, oldest: times[0] ?? null };
  });
}

export function agoWords(iso, nowMs) {
  const minutes = Math.max(0, Math.round((nowMs - Date.parse(iso)) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 90) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `${hours} h ago` : `${Math.round(hours / 24)} days ago`;
}

const DAY_MS = 86_400_000;

export const dayWords = (iso, nowMs, zone) => dueShown(dayOf(iso, zone), nowMs, zone);

export function whoIsOn(id, items = []) {
  const card = items.find(
    i => !['done', 'dropped'].includes(i.status) && new RegExp(`(^|[\\s;,])check:${id}($|[\\s;,])`).test(i.ref ?? ''),
  );
  return card ? { chat: card.chat, status: card.status, short: card.short } : null;
}

export function foundOnly(text, hasAge) {
  const found = text.replace(/;\s*no [^.]*\./, '.');
  return hasAge ? found.replace(/\s*Unchanged and unread for \d+ h, for God\./, '') : found;
}

export function brokenLines(lines, zone, nowMs = Date.now(), items = []) {
  const red = [];
  const grey = [];
  for (const l of lines) {
    if (l.state === 'stale') {
      red.push({ name: l.name, text: `Out of date: last ran ${clock(l.at, zone)}, its job has stopped.`, small: '' });
      continue;
    }
    if (l.state === 'failed') {
      const who = whoIsOn(l.id, items);
      const small = [
        `run ${dayWords(l.at, nowMs, zone)}`,
        l.since && `since ${dayWords(l.since, nowMs, zone)}`,
        who && (who.status === 'you' ? 'waits for you' : `${who.chat} is on it`),
      ];
      red.push({ name: l.name, text: foundOnly(l.text, Boolean(l.since)), small: small.filter(Boolean).join(' · ') });
    }
    if (l.unable && (l.state === 'ok' || l.state === 'failed')) {
      const long = nowMs - Date.parse(l.unable_since ?? l.at) > DAY_MS;
      const line = { name: l.name, text: `${l.name} could not look at ${l.unable}` };
      if (long)
        red.push({
          name: l.name,
          text: `could not look at ${l.unable}, for over a day`,
          small: `since ${dayWords(l.unable_since ?? l.at, nowMs, zone)}`,
        });
      else grey.push(line);
    }
  }
  return { red, grey };
}

export function uncovered(projects, entries) {
  const none = entries.filter(e => e.state === 'none' && projects.find(p => p.id === e.project.id)?.live_site);
  if (!none.length) return null;
  const one = none.length === 1;
  return `The ${one ? '' : 'two '}live site${one ? '' : 's'}: nothing checks ${one ? 'it' : 'them'} yet`;
}

export const everyWords = minutes =>
  minutes % 1440 === 0
    ? `every ${minutes / 1440 === 1 ? 'day' : `${minutes / 1440} days`}`
    : minutes % 60 === 0
      ? `every ${minutes / 60} h`
      : `every ${minutes} min`;
