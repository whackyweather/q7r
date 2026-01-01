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

export const answer = (id, said, sha) => post('/api/answer', { id, answer: said, ...(sha ? { sha } : {}) });
export const move = (id, to) => post('/api/move', { id, to });

export const yes = (id, sha) => post('/api/yes', { id, sha });
export const poke = (target, label, words) => post('/api/poke', { target, label, words });
export const toGod = words => post('/api/togod', { words });
export const ask = words => post('/api/question', { words });
export const instruction = id => post('/api/instruction', { id });

export async function getQuestions() {
  const r = await read('/api/questions');
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.said ?? 'The questions could not be read.');
  return body.questions;
}

export async function getVisits(params) {
  const r = await read(`/api/visitors/visits?${params}`);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.said ?? 'The visitors could not be read.');
  return body;
}

export async function getPosts() {
  const r = await read('/api/visitors/posts');
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.said ?? 'The post figures could not be read.');
  return body;
}

export async function getLanguages(from, to) {
  const r = await read(`/api/visitors/languages?${new URLSearchParams({ from, to })}`);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.said ?? 'The languages could not be read.');
  return body;
}

export const callVisits = (ids, call) => post('/api/visitors/call', { ids, call });

export async function getLocks() {
  const r = await read('/api/locks');
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.said ?? 'The rules could not be read.');
  return body;
}
