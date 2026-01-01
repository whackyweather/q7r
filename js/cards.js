import { btn, el } from './dom.js';
import { isWebLink } from './links.js';
import { NO_LINK } from './link-words.js';
import { showItem } from './detail.js';
import { quietDays } from './lanes.js';
import { proofLines } from './truth.js';

export const lacksLink = item => (item.status === 'you' || item.status === 'preview') && !isWebLink(item.link) && item.link !== NO_LINK;

export function linkPart(item) {
  if (isWebLink(item.link)) {
    const a = el('a', 'card-open', 'Open ↗');
    a.href = item.link;
    a.target = '_blank';
    a.rel = 'noopener';
    a.setAttribute('aria-label', `Open ${item.short}`);
    return a;
  }
  if (item.link === NO_LINK) return el('span', 'card-nolink calm', 'Nothing to open');
  const wrong = lacksLink(item);
  return el('span', wrong ? 'card-nolink wrong' : 'card-nolink calm', wrong ? 'no link yet' : 'No link');
}

export const truthChip = truth => el('span', `st truth-${truth.key}`, truth.word);

export const truthLines = truth => proofLines(truth).map(line => el('span', line === truth.proof ? 'card-proof' : 'card-said', line));

export function card(item, view, { when = null, big = false, now = Date.now() } = {}) {
  const truth = view.truthOf(item);
  const box = el('div', `card${big ? ' big' : ''}`);
  box.dataset.id = item.id;
  const main = btn('card-main', `${item.title}. ${truth.word}.${item.next ? ` Next: ${item.next}.` : ''}`);
  const top = el('span', 'card-top');
  if (when) top.append(el('span', 'card-when', when.words));
  top.append(el('span', 'ic', item.icon), el('span', 'card-short', item.short), truthChip(truth));
  const days = truth.working ? quietDays(truth.at, now) : 0;
  const meta = [item.chat, days >= 1 ? `quiet ${days} ${days === 1 ? 'day' : 'days'}` : null];
  main.append(top, el('span', 'card-title', item.title), ...truthLines(truth));
  if (item.next) main.append(el('span', 'card-next', item.next));
  main.append(el('span', 'card-meta', meta.filter(Boolean).join(' · ')));
  main.onclick = () => showItem(item, view);
  box.append(main, linkPart(item));
  return box;
}
