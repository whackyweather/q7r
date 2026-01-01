import { LIMIT_MS, limited } from './fresh.js';

async function read(path) {
  try {
    return await fetch(path, limited());
  } catch (error) {
    if (error.name === 'AbortError') throw new Error(`No answer in ${LIMIT_MS / 1000} seconds; trying again.`, { cause: error });
    throw error;
  }
}

export async function getState() {
  const r = await read('/api/state');
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).said ?? 'The control centre is not answering.');
  return r.json();
}

async function post(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const answer = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(answer.said ?? 'That did not go through.');
  return answer.result;
}

export const answer = (id, said) => post('/api/answer', { id, answer: said });
export const move = (id, to) => post('/api/move', { id, to });

export async function getVisitors(kind, view = 'both') {
  const base = kind === 'details' ? '/api/visitors/details' : '/api/visitors';
  const r = await read(`${base}?view=${encodeURIComponent(view)}`);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.said ?? 'The visitors could not be read.');
  return body;
}
