export const STATUSES = [
  { id: 'doing', label: 'Doing now', colour: '--doing' },
  { id: 'you', label: 'Your call', colour: '--you' },
  { id: 'blocked', label: 'Blocked', colour: '--blocked' },
  { id: 'preview', label: 'On preview', colour: '--preview' },
  { id: 'next', label: 'Not started', colour: '--next' },
  { id: 'parked', label: 'Parked', colour: '--parked' },
  { id: 'done', label: 'Done this week', colour: '--done' },
  { id: 'dropped', label: 'Dropped this week', colour: '--parked' },
];

export const STATUS_IDS = STATUSES.map(s => s.id);
export const statusOf = id => STATUSES.find(s => s.id === id);

export const FINISHED = new Set(['done', 'dropped']);

export const IN_HAND = new Set(['doing', 'you', 'blocked', 'preview']);

export const FOR_YOU = new Set(['you']);

export const NOW = new Set(['doing', 'preview', 'blocked']);

export const PICK_CAPS = { now: 3, next: 10 };
