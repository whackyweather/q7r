export const KINDS = [
  { id: 'yes', heading: 'Just say yes or no', means: 'a yes or no is enough' },
  { id: 'look', heading: 'Look, then say', means: 'open something, then say' },
  { id: 'do', heading: 'Only you can do', means: 'only he can do it, by hand' },
  { id: 'choose', heading: 'Choose', means: 'pick between options' },
];

export const KIND_IDS = KINDS.map(k => k.id);
export const kindOf = id => KINDS.find(k => k.id === id) ?? null;

export const UNSORTED = { id: '', heading: 'Not sorted yet' };

export const ASK_MEANS = 'what he does, a short plain sentence starting with a verb ("Say yes to close five old pull requests")';

export const kindsInWords = () => KINDS.map(k => `${k.id} (${k.means})`).join(', ');
