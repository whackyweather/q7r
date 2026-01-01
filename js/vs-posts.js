import { btn, clock, dayOf, dayWords as dayName, el } from './dom.js';
import { pill, plural, title } from './vs-parts.js';

export const FIRST = 20;
const DAY_MS = 86_400_000;
const NO_FIGURES = 'No figures yet.';

const dayWords = (iso, zone) => dayName(dayOf(iso, zone));
const dayMonth = (iso, zone) => dayWords(iso, zone).slice(4);
const sameDay = (a, b, zone) => dayOf(a, zone) === dayOf(b, zone);
const sum = (posts, key) => (posts.some(p => p[key] !== undefined) ? posts.reduce((n, p) => n + (p[key] ?? 0), 0) : null);
const at = p => Date.parse(p.at);

export const facebookOnly = posts => posts.filter(p => p.platform === 'facebook');

const real = iso => typeof iso === 'string' && Number.isFinite(Date.parse(iso));

export const readable = posts => facebookOnly(posts).filter(p => real(p.at));

export function orderPosts(posts, sort) {
  const newest = (a, b) => at(b) - at(a) || (a.id < b.id ? 1 : -1);
  const list = posts.slice();
  if (sort !== 'views') return list.sort(newest);
  return list.sort((a, b) => (b.views ?? -1) - (a.views ?? -1) || newest(a, b));
}

export const totalsOf = posts => ({
  count: posts.length,
  views: sum(posts, 'views'),
  likes: sum(posts, 'likes'),
  comments: sum(posts, 'comments'),
});

export const readWords = (iso, zone, now) => (real(iso) && real(now) ? readWordsOf(iso, zone, now) : '');
const readWordsOf = (iso, zone, now) => `read ${clock(iso, zone)} ${sameDay(iso, now, zone) ? 'today' : dayWords(iso, zone)}`;

export const headingNote = ({ readAt, zone, now }) =>
  readWords(readAt, zone, now) ? `all posts · ${readWords(readAt, zone, now)}` : 'all posts';

export function failureWords({ page, at: failedAt, goodAt }, zone, now) {
  if (!real(failedAt)) return `${page} could not be read.`;
  const first = `${page} could not be read at ${clock(failedAt, zone)}.`;
  if (!real(goodAt)) return first;
  const when = sameDay(goodAt, now, zone) ? clock(goodAt, zone) : `${clock(goodAt, zone)} ${dayWords(goodAt, zone)}`;
  return `${first} Its figures are from ${when}.`;
}

export function panelRows(posts, { sort, all, zone, now }) {
  const ordered = orderPosts(readable(posts), sort);
  const shown = all ? ordered : ordered.slice(0, FIRST);
  const old = iso => Date.parse(now) - Date.parse(iso) > DAY_MS;
  const rows = shown.map(p => ({
    id: p.id,
    place: p.page ?? p.place,
    when: `${dayMonth(p.at, zone)}, ${clock(p.at, zone)}`,
    views: p.views,
    likes: p.likes,
    comments: p.comments,
    readNote: real(p.readAt) && old(p.readAt) ? readWords(p.readAt, zone, now) : null,
  }));
  return { rows, more: ordered.length - shown.length, totals: totalsOf(ordered) };
}

function readOf(listed, readAt, pages) {
  if (!Array.isArray(pages)) return readAt;
  const places = new Set(listed.map(p => p.place));
  const times = pages.filter(p => places.has(p.place) && real(p.goodAt)).map(p => p.goodAt);
  return times.length ? times.reduce((a, b) => (Date.parse(b) < Date.parse(a) ? b : a)) : null;
}

export function frontLines({ posts, readAt, pages, zone, now }) {
  const last = orderPosts(readable(posts), 'newest').slice(0, 5);
  if (!last.length) return null;
  const total = totalsOf(last);
  const one = (n, word) => (n === null ? `– ${word}s` : plural(n, word));
  const readWhen = readWords(readOf(last, readAt, pages), zone, now);
  const read = readWhen ? ` · ${readWhen}` : '';
  return {
    number: total.views === null ? '–' : String(total.views),
    words: `${total.views === 1 ? 'view' : 'views'} on the last ${last.length === 1 ? 'post' : `${last.length} posts`}`,
    detail: `${one(total.likes, 'like')} · ${one(total.comments, 'comment')}${read}`,
  };
}

let sort = 'newest';
let all = false;

const figure = n => (n === undefined || n === null ? '–' : String(n));

function head(answer) {
  const row = el('tr');
  row.append(el('th'));
  const group = el('th', null, 'Facebook');
  group.colSpan = 3;
  group.style.textAlign = 'center';
  row.append(group);
  const second = el('tr');
  const byViews = sort === 'views';
  const post = el('th', null, byViews ? 'Post, most views first' : 'Post, newest first');
  post.setAttribute('aria-sort', byViews ? 'none' : 'descending');
  second.append(post);
  const views = el('th', 'num');
  views.setAttribute('aria-sort', byViews ? 'descending' : 'none');
  const flip = btn('v-sort', 'Views. Press to put the most views on top; press again for newest first.');
  flip.textContent = byViews ? 'Views ▼' : 'Views';
  flip.onclick = () => ((sort = byViews ? 'newest' : 'views'), answer.redraw());
  views.append(flip);
  second.append(views, el('th', 'num', 'Likes'), el('th', 'num', 'Comments'));
  const thead = el('thead');
  thead.append(row, second);
  return thead;
}

function table(answer, shown) {
  const t = el('table', 'v-table days');
  t.append(head(answer));
  const body = el('tbody');
  for (const r of shown.rows) {
    const tr = el('tr');
    const first = el('td');
    first.append(el('b', null, r.place), ' ', el('small', null, r.when));
    if (r.readNote) first.append(' ', el('small', 'sep', '· '), el('small', 'own-read', r.readNote));
    tr.append(first);
    for (const n of [r.views, r.likes, r.comments]) tr.append(el('td', 'num', figure(n)));
    body.append(tr);
  }
  const total = el('tr', 'today');
  const label = el('td');
  label.append(el('b', null, `All ${plural(shown.totals.count, 'post')}`));
  total.append(label);
  for (const n of [shown.totals.views, shown.totals.likes, shown.totals.comments]) total.append(el('td', 'num', figure(n)));
  body.append(total);
  t.append(body);
  return t;
}

let focusPanel = false;

export function postsCard(known, redraw) {
  const box = el('section', 'v-card');
  box.id = 'posts';
  box.tabIndex = -1;
  if (!known) return (box.append(title('Posts on Facebook', 'all posts'), el('p', 'v-note', 'Reading the figures…')), box);
  if (known.said) return (box.append(title('Posts on Facebook', 'all posts'), el('p', 'v-note warn', known.said)), box);
  try {
    const answer = { ...known.answer, redraw };
    const parts = [title('Posts on Facebook', headingNote(answer))];
    for (const f of answer.failures ?? []) parts.push(el('p', 'v-note warn', failureWords(f, answer.zone, answer.now)));
    const mine = readable(answer.posts);
    if (!mine.length) parts.push(el('p', 'v-note', NO_FIGURES));
    else {
      const shown = panelRows(mine, { sort, all, zone: answer.zone, now: answer.now });
      parts.push(table(answer, shown));
      if (shown.more)
        parts.push(
          pill(`Show all ${plural(shown.totals.count, 'post')}`, () => {
            all = true;
            focusPanel = true;
            redraw();
          }),
        );
    }
    box.append(...parts);
  } catch {
    box.replaceChildren(title('Posts on Facebook', 'all posts'), el('p', 'v-note warn', 'The post figures could not be shown.'));
  }
  if (focusPanel) {
    focusPanel = false;
    requestAnimationFrame(() => box.focus({ preventScroll: true }));
  }
  return box;
}
