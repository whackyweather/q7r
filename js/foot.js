import { $, btn, el } from './dom.js';
import { lanesOf, openLater, openNext } from './board.js';
import { openToday } from './feed.js';
import { quietPast } from './lanes.js';
import { staleCount, staleOf } from './stale.js';
import { openQuiet } from './top.js';
import { openMore } from './more.js';
import { openPlan } from './plan-sheet.js';
import { plansOf, summaryOf } from './plans.js';
import { openLocks, LOCKS_LINK } from './locks-sheet.js';
import { tellGodButton } from './voice.js';

function entry(words, count, onclick, after = '') {
  const b = btn('foot-link', `${words}${count === null ? '' : ` ${count}`}${after}. Open.`);
  b.append(words);
  if (count !== null) b.append(' ', el('b', null, String(count)));
  if (after) b.append(after);
  b.onclick = onclick;
  return b;
}

export function drawFoot(view) {
  const nowMs = view.nowMs();
  const nowIso = new Date(nowMs).toISOString();
  const { picked, later } = lanesOf(view);
  const found = staleOf(view.state, nowMs);
  const past = quietPast([...found.quiet, ...found.undated], nowIso, view.state.zone);
  $('foot').replaceChildren(
    el('span', 'foot-lead', 'Also on the board:'),
    entry('Next, picked', picked.length, () => openNext(view)),
    entry('Later', later.rest.length, () => openLater(view)),
    entry('Gone quiet', staleCount(found), () => openQuiet(view), past ? ` (${past} past their date)` : ''),
    entry("Today's log", view.state.today.length, () => openToday(view)),
    ...plansOf(view.state.items, found.truths).map(plan =>
      entry(plan.title, plan.total, () => openPlan(plan, view), `: ${summaryOf(plan).words}`),
    ),
    entry(LOCKS_LINK, null, () => openLocks(view)),
    entry("God's desk", null, openMore),
  );

  $('tell').replaceChildren(...[tellGodButton(view)].filter(Boolean));
}
