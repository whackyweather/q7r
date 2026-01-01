import { clock, dayOf, weekday } from './dom.js';

export const TRUTHS = {
  done: { word: 'Done', finished: true, working: false },
  merged: { word: 'Merged, not installed', finished: false, working: true },
  preview: { word: 'On preview', finished: false, working: true },
  built: { word: 'Being built', finished: false, working: true },
  closed: { word: 'Closed', finished: true, working: false },
  mun: { word: 'Your words', finished: false, working: false },
  asks: { word: 'Waiting for you', finished: false, working: false },
  none: { word: 'Not started', finished: false, working: false },
};

const LIVE_JOB = new Set(['started', 'finished']);
const isGod = name => /^god\b/i.test(name ?? '');
const byHim = name => /^mun$/i.test(name ?? '');

export function whenWords(iso, nowMs, zone) {
  if (!iso || Number.isNaN(Date.parse(iso))) return 'no time';
  if (dayOf(iso, zone) === dayOf(new Date(nowMs).toISOString(), zone)) return clock(iso, zone);
  const [, month, day] = dayOf(iso, zone).split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${weekday(iso, zone)} ${Number(day)} ${months[Number(month) - 1]}`;
}

export function compareVersions(a, b) {
  const parts = v => (/^\d+(\.\d+)*$/.test(String(v ?? '')) ? String(v).split('.').map(Number) : null);
  const [x, y] = [parts(a), parts(b)];
  if (!x || !y) return null;
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return Math.sign(d);
  }
  return 0;
}

export function holdsMerge(pr, running, prs = []) {
  const named = p => p.merge_sha?.startsWith(running.commit) || p.head_sha?.startsWith(running.commit);
  const installed = running?.commit && prs.find(p => p.repo === pr.repo && p.state === 'MERGED' && named(p));
  if (installed) return Date.parse(pr.merged_at) <= Date.parse(installed.merged_at);
  const order = compareVersions(running?.version, pr.version);
  return order === 1 || (order === 0 && pr.bumped === true);
}

export function sourcesOf(item, proof) {
  const job = (proof.jobs ?? []).find(j => j.card === item.id) ?? null;
  if (!job?.repo || !job.branch) return { job, pr: null };
  const since = Date.parse(job.started_at ?? '') || 0;
  const pr =
    (proof.prs ?? [])
      .filter(p => p.repo === job.repo && p.branch === job.branch && Date.parse(p.updated_at) >= since)
      .sort((a, b) => b.number - a.number)[0] ?? null;
  return { job, pr };
}

const saidBy = item => ({ by: item.status_by ?? item.written_by ?? item.chat ?? 'a chat', at: item.status_at ?? item.updated });

const own = repo => String(repo).split('/').pop();

export const repoOf = (proof, repo) =>
  (proof.repos ?? []).find(r => r.repo === repo) ?? { repo, key: own(repo), name: own(repo), project: null, installs: false };

function mergedTruth(job, pr, proof, nowMs, zone) {
  const repo = repoOf(proof, job.repo);
  const merged = pr
    ? `${repo.name} PR ${pr.number} merged ${whenWords(pr.merged_at, nowMs, zone)}`
    : `door: published ${whenWords(job.updated, nowMs, zone)} · ${repo.name} branch ${job.branch}`;
  const at = pr?.merged_at ?? job.updated;
  if (!repo.installs) return { key: 'done', proof: `${merged} · live on merge`, at };
  const running = proof.installed?.[repo.project];
  const runs = running?.version ? `laptop runs ${running.version}` : 'laptop version not read';
  return { key: pr && holdsMerge(pr, running, proof.prs) ? 'done' : 'merged', proof: `${merged} · ${runs}`, at };
}

function typedTruth(item, nowMs, zone) {
  const { by, at } = saidBy(item);
  const when = whenWords(at, nowMs, zone);
  if (item.status === 'dropped' && (isGod(by) || byHim(by)))
    return { key: 'closed', proof: `dropped by ${byHim(by) ? 'you' : 'God'}, ${when}`, at };
  if (byHim(by) && ['next', 'parked'].includes(item.status))
    return { key: 'mun', proof: `${item.status === 'parked' ? 'you said not now' : 'you said yes'}, ${when}`, at };
  if (item.status === 'you') return { key: 'asks', proof: null, at };
  const said = item.status === 'next' ? null : `said ${item.status} by ${by}, ${when}`;
  return { key: 'none', proof: null, said, at: null };
}

export function truthOf(item, proof, nowMs, zone) {
  const { job, pr } = sourcesOf(item, proof);
  const repo = job ? repoOf(proof, job.repo) : null;
  const branch = job ? `${repo.name} branch ${job.branch}` : '';
  let found;
  if (pr?.state === 'MERGED' || (job?.state === 'published' && !pr)) found = mergedTruth(job, pr, proof, nowMs, zone);
  else if (pr?.state === 'OPEN' && (proof.previews ?? []).some(p => p.id === `${repo.key}#${pr.number}`))
    found = { key: 'preview', proof: `${repo.name} PR ${pr.number} on preview`, at: pr.updated_at };
  else if (job && LIVE_JOB.has(job.state))
    found = { key: 'built', proof: `door: being built since ${whenWords(job.started_at, nowMs, zone)} · ${branch}`, at: job.updated };
  else found = typedTruth(item, nowMs, zone);

  return { said: null, ...found, ...TRUTHS[found.key] };
}

export const proofLines = truth => [truth.proof, truth.said ? `${truth.said} · no branch or pull request since` : null].filter(Boolean);

export const proofOf = state => ({ ...(state.proof ?? {}), previews: state.previews ?? [] });

export const truthsOf = (items, proof, nowMs, zone) => new Map(items.map(i => [i.id, truthOf(i, proof, nowMs, zone)]));

const TYPED_LIVE = /^\s*live\s+v?\d[\w.-]*\s*(?:[·,;:-]\s*)?/i;

export function projectLineOf(project, state, nowMs, zone) {
  const proof = state.proof ?? {};
  const running = proof.installed?.[project.id];
  if (!running?.version) return { live: null, read: null, merged: null, rest: project.line ?? '' };
  const repos = new Set((proof.repos ?? []).filter(r => r.project === project.id && r.installs).map(r => r.repo));
  const waiting = (proof.prs ?? [])

    .filter(p => repos.has(p.repo) && p.state === 'MERGED' && compareVersions(p.version, running.version) === 1)
    .filter(p => !holdsMerge(p, running, proof.prs))
    .sort((a, b) => compareVersions(b.version, a.version) || b.number - a.number)[0];
  return {
    live: running.version,
    read: whenWords(running.own ? state.at : running.at, nowMs, zone),
    merged: waiting ? `${waiting.version} merged, not installed` : null,
    rest: (project.line ?? '').replace(TYPED_LIVE, ''),
  };
}
