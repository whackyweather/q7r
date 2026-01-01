export const FEED_EVENT = 'topbar:feed';
const REFRESH_MS = 60_000;

export function pushedWords(iso, nowMs) {
  const at = Date.parse(iso ?? '');
  if (Number.isNaN(at)) return 'pushed: not known';
  const minutes = Math.max(0, Math.round((nowMs - at) / 60_000));
  if (minutes < 1) return 'pushed just now';
  if (minutes < 90) return `pushed ${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `pushed ${hours} h ago`;
  return `pushed ${Math.round(hours / 24)} days ago`;
}

export function barPreviews(previews) {
  return [...(previews ?? [])]
    .sort((a, b) => Number(b.waits) - Number(a.waits) || Date.parse(b.pushed_at || 0) - Date.parse(a.pushed_at || 0))
    .map(p => ({
      id: p.id,
      short: `${p.repo} ${p.version}`,
      about: p.title,
      link: p.link,
      pushed_at: p.pushed_at,
      waits: Boolean(p.waits),
      live: Boolean(p.live),
    }));
}

export function forAway(config) {
  return {
    ...config,
    away: true,
    screens: [...config.screens.filter(p => !p.home_only), { key: 'at-home', label: 'Other screens', home_only: true }],
    world: config.world.filter(p => !p.home_only),
  };
}

export function awayPreviews(list) {
  const inside = host =>
    host === 'localhost' ||
    host.startsWith('127.') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host);
  return list.filter(p => !inside(new URL(p.link).hostname));
}

export function barModel(config, { here, away = false, base }) {
  const address = place => (place.url ? place.url : place.path ? new URL(place.path.slice(1), base).href : null);
  const one = (place, ext) => {
    const common = { key: place.key, label: place.label, ext };
    if (place.menu) return { ...common, state: 'menu', menu: place.menu, href: null };
    if (place.installed === false) return { ...common, state: 'missing', href: null, note: 'not installed' };
    if (away && place.home_only) return { ...common, state: 'home', href: null, note: 'at home' };
    return { ...common, state: place.key === here ? 'here' : 'link', href: address(place) };
  };
  return {
    title: config.title,
    screens: config.screens.map(p => one(p, false)),
    world: config.world.map(p => one(p, Boolean(p.url))),
  };
}

export const clockIn = (time, zone) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(time));

function make(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function placeElement(p) {
  const live = p.href && p.state !== 'home' && p.state !== 'missing';
  const e = live
    ? make('a', `tb-link${p.state === 'here' ? ' here' : ''}`)
    : make('span', `tb-link ${p.state === 'missing' ? 'missing' : 'homeonly'}`);
  if (live) {
    e.href = p.href;
    if (p.state === 'here') e.setAttribute('aria-current', 'page');
  }
  e.append(p.label);
  if (p.ext && live) e.append(' ', make('span', 'ext', '↗'));
  if (p.note) {
    e.append(' ', make('span', 'tb-note', p.note));
    e.setAttribute('title', p.state === 'missing' ? `${p.label} is not installed yet` : `${p.label} only opens at home`);
  }
  return e;
}

function previewsMenu(place, state) {
  const wrap = make('span', 'tb-pop');
  const button = make('button', 'tb-link tb-button');
  button.type = 'button';
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-haspopup', 'true');
  const menu = make('div', 'tb-menu');
  menu.hidden = true;
  const set = open => {
    menu.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (!open) return;

    const at = button.getBoundingClientRect();
    menu.style.top = `${Math.round(at.bottom + 6)}px`;
    menu.style.left = `${Math.round(Math.max(8, Math.min(at.left, document.documentElement.clientWidth - menu.offsetWidth - 8)))}px`;
  };
  button.onclick = () => set(menu.hidden);
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || menu.hidden) return;
    set(false);
    button.focus();
  });
  wrap.addEventListener('focusout', e => e.relatedTarget && !wrap.contains(e.relatedTarget) && set(false));
  document.addEventListener('pointerdown', e => wrap.contains(e.target) || set(false));
  state.drawPreviews = (list, nowMs = Date.now()) => {

    button.replaceChildren(`${place.label}${list.length ? ` ${list.length}` : ''} `, make('span', 'ext', '▾'));
    button.setAttribute('aria-label', list.length ? `${place.label}: ${list.length} open now` : `${place.label}: none open now`);
    menu.replaceChildren(make('div', 'tb-menu-h', list.length ? 'Previews open now' : 'No preview is open now'));
    for (const p of list) {
      const a = make('a');
      a.href = p.link;
      a.target = '_blank';
      a.rel = 'noopener';
      const age = p.live ? 'already live' : pushedWords(p.pushed_at, nowMs);
      a.append(
        make('b', null, p.short),
        make('span', null, `${p.about ? `${p.about.slice(0, 60)} · ` : ''}${age}${p.waits ? ' · waiting for you' : ''}`),
      );
      menu.append(a);
    }
    if (list.length) menu.append(make('div', 'tb-menu-f', 'Look only: the ones waiting for you are on the board, with their Yes'));
  };
  state.drawPreviews([]);
  wrap.append(button, menu);
  return wrap;
}

function build(model, state) {
  const bar = make('header', 'topbar');
  bar.id = 'topbar';
  const group = (label, list) => {
    const nav = make('nav', 'tb-group');
    nav.setAttribute('aria-label', label);
    nav.append(...list.map(p => (p.state === 'menu' ? previewsMenu(p, state) : placeElement(p))));
    return nav;
  };
  const clock = make('span', 'tb-clock');
  clock.append((state.clockNow = make('b')), ' ', (state.clockRead = make('span', 'tb-fresh')));
  if (state.away) clock.prepend(make('span', 'tb-away', 'away copy · '));
  bar.append(
    make('a', 'tb-home', model.title),
    group('Our screens', model.screens),
    make('span', 'tb-sep'),
    group('Out in the world', model.world),
    clock,
  );
  bar.querySelector('.tb-home').href = model.screens[0].href ?? '#';
  return bar;
}

export async function mount(script) {
  if (document.getElementById('topbar')) return;
  const base = import.meta.url;
  if (!document.querySelector('link[data-topbar-css]')) {
    const css = make('link');
    css.rel = 'stylesheet';
    css.href = new URL('./topbar.css', base).href;
    css.dataset.topbarCss = '';
    document.head.append(css);
  }
  const config = await (await fetch(new URL('./topbar.json', base))).json();
  const here = script.dataset.topbar;
  const away = Boolean(config.away);
  const model = barModel(config, { here, away, base: new URL('../', base).href });
  const state = { here, away, zone: config.zone, read: null, previews: [] };
  const bar = build(model, state);
  document.body.prepend(bar);
  const tick = () => {
    state.clockNow.textContent = clockIn(Date.now(), state.zone);
    state.clockRead.textContent = state.read ? `read ${clockIn(state.read, state.zone)}` : '';
  };
  const feed = ({ at, zone, previews = [] }) => {
    state.zone = zone ?? state.zone;
    state.read = at;
    state.drawPreviews(barPreviews(away ? awayPreviews(previews) : previews), Date.parse(at));
    tick();
  };
  document.addEventListener(FEED_EVENT, e => feed(e.detail));
  tick();
  setInterval(tick, 20_000);
  if (script.dataset.feed === 'page') return;
  const ask = async () => {
    try {
      feed(await (await fetch(new URL('../api/bar', base))).json());
    } catch {
      state.clockRead.textContent = 'not read';
    }
  };
  ask();
  setInterval(ask, REFRESH_MS);
}

if (typeof document !== 'undefined') {
  const script = document.querySelector('script[data-topbar]');
  if (script) mount(script);
}
