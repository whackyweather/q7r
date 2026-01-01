import { btn, clock, el, toast } from './dom.js';
import { arm, disarm, isArmed } from './sure.js';
import * as api from './api.js';
import { openSheet } from './sheet.js';
import { pokeButton, pokedWords } from './voice.js';

const short = sha => sha.slice(0, 7);
const named = p => `${p.repo} ${p.version}, commit ${short(p.sha)}`;

export function checksWords(p) {
  const behind = p.note ? ` (${p.note})` : '';
  if (p.checks === 'red') return { words: `Checks failed${p.red.length ? `: ${p.red.join(', ')}` : ''}`, state: 'bad' };
  if (p.checks === 'running') return { words: `Checks still running${behind}`, state: 'wait' };
  if (p.checks === 'none') return { words: 'No checks have run', state: 'wait' };
  if (p.checks === 'local') return { words: 'Checks run on the Mac, not on GitHub', state: 'ok' };
  return { words: 'Checks passed', state: 'ok' };
}

export const yesOf = (p, state) => (state.yeses ?? []).find(y => y.preview === p.id && y.sha === p.sha && !y.ended_at) ?? null;

const endedOf = (p, state) => [...(state.yeses ?? [])].reverse().find(y => y.preview === p.id && y.ended_at && y.sha !== p.sha) ?? null;

export const mayYes = (p, view) => view.may.answer && !p.look_only && ['green', 'local'].includes(p.checks) && !yesOf(p, view.state);

function yesButton(p, view) {
  const b = btn('todo-yes publish', `Yes, publish ${named(p)}: ${p.title}`);
  b.textContent = 'Yes, publish';
  b.onclick = async () => {
    if (!isArmed(b))
      return arm(b, {
        text: `Sure? Yes, publish\n${p.version} · ${short(p.sha)}`,
        label: `Sure? Press again to say yes, publish ${named(p)}: ${p.title}`,
        toast: `Sure? Press again to say yes to ${named(p)}.`,
      });
    disarm();
    b.disabled = true;
    try {
      await api.yes(p.id, p.sha);
      toast(`Yes saved for ${named(p)}. God sees it at the top of his next look and publishes.`);
    } catch (error) {
      b.disabled = false;
      return toast(error.message);
    }
    await view.reload();
  };
  return b;
}

function yesLine(p, view) {
  const zone = view.state.zone;
  const yes = yesOf(p, view.state);
  if (yes) return `Yes pressed ${clock(yes.at, zone)} for ${p.version} (${short(yes.sha)}). God publishes it.`;
  const ended = endedOf(p, view.state);
  return ended ? `Your Yes for ${ended.version} (${short(ended.sha)}) ended: ${ended.ended_why}.` : '';
}

function openLink(p) {
  const a = el('a', 'todo-open', 'Open');
  a.href = p.link;
  a.target = '_blank';
  a.rel = 'noopener';
  a.setAttribute('aria-label', `Open the preview of ${named(p)}`);
  return a;
}

function previewSheet(p, view) {
  const checks = checksWords(p);
  openSheet('👀', `${p.repo} ${p.version}`, list => {
    list.append(el('p', 'd', p.title), el('div', 'meta', `Pull request ${p.number} · commit ${short(p.sha)} · ${checks.words}`));
    const line = yesLine(p, view);
    if (line) list.append(el('p', 'ask', line));
    if (p.look_only) list.append(el('p', 'meta', 'Only to look at: there is nothing to publish.'));
    else if (!view.may.answer)
      list.append(el('p', 'meta', view.state.cannot ?? 'This device can look but not press. Open it on one of your own devices.'));
    else if (!mayYes(p, view) && !yesOf(p, view.state))
      list.append(el('p', 'meta', 'No Yes yet: it needs the checks to have passed. Look at it, then come back.'));
    const row = el('div', 'acts');
    row.append(openLink(p));
    const poke = pokeButton(view, { target: `preview:${p.id}`, label: `${named(p)}: ${p.title}` }, 'Poke God');
    if (poke) row.append(poke);
    list.append(row);
  });
}

export function previewRow(p, view) {
  const checks = checksWords(p);
  const li = el('li', `todo-row preview-row ${checks.state}`);
  li.dataset.id = p.id;
  const line = yesLine(p, view);
  const main = btn('todo-main', `${p.repo} ${p.version}: ${p.title}. ${checks.words}. Commit ${short(p.sha)}. ${line}`.trim());
  const icon = el('span', 'ic', '👀');
  icon.setAttribute('aria-hidden', 'true');
  const text = el('span', 'todo-words');

  const facts = el('span', 'pj');
  facts.append(`${p.repo} ${p.version} · ${short(p.sha)} · `, el('span', `checks ${checks.state}`, checks.words));
  text.append(el('span', 'ask', p.title), facts);
  if (line) text.append(el('span', 'waited yesline', line));
  const poked = pokedWords(view, `preview:${p.id}`);
  if (poked) text.append(el('span', 'waited poked', poked));
  main.append(icon, text);
  main.onclick = () => previewSheet(p, view);
  li.append(main, openLink(p));
  if (mayYes(p, view)) li.append(yesButton(p, view));
  return li;
}
