import { FINISHED } from './statuses.js';
import { proofOf, truthsOf } from './truth.js';

export const QUIET_MS = 24 * 3_600_000;

const DAYS = '(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*';
const MONTHS = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';

const WHEN = new RegExp(
  `\\b${DAYS}\\b|\\b\\d{1,2}\\s+${MONTHS}\\b|\\b${MONTHS}\\s+\\d{1,2}\\b|\\b\\d{1,2}[:.]\\d{2}\\b|\\btoday\\b|\\btomorrow\\b|not before`,
  'i',
);

export const saysWhen = text => WHEN.test(text ?? '');

export const isRepeat = item => /\bREPEAT\b/.test(`${item.title ?? ''} ${item.risk ?? ''}`);

export function staleCards(items, nowMs, truths) {
  const movedAt = i => Date.parse(truths.get(i.id)?.at ?? '');
  const quiet = items.filter(i => truths.get(i.id)?.working && nowMs - movedAt(i) >= QUIET_MS).sort((a, b) => movedAt(a) - movedAt(b));
  const undated = items.filter(
    i => isRepeat(i) && !FINISHED.has(i.status) && !truths.get(i.id)?.finished && i.status !== 'parked' && !i.due && !saysWhen(i.next),
  );
  return { quiet, undated, truths };
}

export const staleOf = (state, nowMs) => staleCards(state.items, nowMs, truthsOf(state.items, proofOf(state), nowMs, state.zone ?? 'UTC'));

export const staleCount = found => found.quiet.length + found.undated.length;

export function quietWords(ms) {
  const hours = Math.floor(ms / 3_600_000);
  return hours > 48 ? `${Math.floor(hours / 24)} days` : `${hours} h`;
}

export function staleLines(found, nowMs) {
  const word = i => found.truths.get(i.id)?.word ?? i.status;
  const line = (i, why) => `${i.icon} ${i.id} [${i.project}, ${word(i)}] ${i.short}: ${why}`;
  const quiet = i => {
    const t = found.truths.get(i.id);
    return `${t.proof}; no change for ${quietWords(nowMs - Date.parse(t.at))}; move it on or end the job`;
  };
  return [
    ...found.quiet.map(i => line(i, quiet(i))),
    ...found.undated.map(i =>
      line(i, `raised again (REPEAT) and next has no date, time or "not before": next=${i.next ? `"${i.next}"` : '(empty)'}`),
    ),
  ];
}
