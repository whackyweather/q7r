export const COVERS = ['building', 'publishing', 'installing'];

export function coversOf(text) {
  const named = String(text ?? '')
    .split(',')
    .map(w => w.trim().toLowerCase())
    .filter(Boolean);
  if (named.some(w => !COVERS.includes(w))) return null;
  return COVERS.filter(c => named.includes(c));
}

export const coversListed = () => `${COVERS.slice(0, -1).join(', ')} or ${COVERS.at(-1)}`;

const joined = list => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]);

export function coversLine(text) {
  const list = coversOf(text) ?? [];
  return list.length ? `Your yes covers ${joined(list)}.` : '';
}

export const changedLine = text => (String(text ?? '').trim() ? `Changed since you were last asked: ${String(text).trim()}` : '');
