export async function getState() {
  const r = await fetch('/api/state', { cache: 'no-store' });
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

export async function getVisitors(kind) {
  const r = await fetch(kind === 'details' ? '/api/visitors/details' : '/api/visitors', { cache: 'no-store' });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.said ?? 'The visitors could not be read.');
  return body;
}
