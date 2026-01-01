export const LIMIT_MS = 15_000;
const ONCE_MS = 1000;

export function limited(ms = LIMIT_MS) {
  const stop = new AbortController();
  setTimeout(() => stop.abort(), ms);
  return { cache: 'no-store', signal: stop.signal };
}

export function onReturn(run) {
  let last = Date.now();
  const back = () => {
    if (document.hidden || Date.now() - last < ONCE_MS) return;
    last = Date.now();
    run();
  };
  document.addEventListener('visibilitychange', back);
  window.addEventListener('pageshow', e => e.persisted && back());
  window.addEventListener('focus', back);
}

export const isNewBuild = (seen, build) => Boolean(seen && build && build !== seen);
