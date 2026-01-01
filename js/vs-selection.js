import { el } from './dom.js';
import { note, plural, title } from './vs-parts.js';
import { isSelecting } from './vs-state.js';
import { clockTimeline, daysFrom, laneTimeline } from './vs-timeline.js';
import { visitsTable } from './vs-visits.js';

const SHOWN = 5;

export function selectionBlock(data, state, ctx) {
  if (!isSelecting(state)) return null;
  const box = el('section', 'v-card selection');
  const list = data.visits ?? [];

  const again = list.length - data.totals.visits;
  box.append(title('When they came', plural(data.totals.visits, 'visit') + (again > 0 ? `, ${again} drawn again on a second day` : '')));
  if (!list.length) {
    box.append(note('No visits in this period match what is selected. Take a chip off, or choose another period.', 'v-empty'));
    return box;
  }
  const days = daysFrom(data.period.from, data.period.to);
  const width = ctx.width - 60;
  box.append(
    days.length > 1
      ? clockTimeline({ visits: list, days, width, onPick: ctx.openVisit })
      : laneTimeline({ visits: list, days, lens: 'site', width, zoom: 0, pan: 0, bots: state.f.bots !== 'hide', onPick: ctx.openVisit }),
  );
  box.append(title('The visits', days.length > 1 ? 'newest first' : data.period.name));
  box.append(
    visitsTable({
      list,
      withDay: days.length > 1,
      limit: SHOWN,
      open: ctx.openVisit,
      sort: { newest: true },
      onMore: () => ctx.showList({}),
    }),
  );
  return box;
}
