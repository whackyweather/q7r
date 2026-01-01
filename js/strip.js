import { $, btn, el, toast } from './dom.js';
import { STATUSES } from './statuses.js';
import { openSheet } from './sheet.js';
import { showItem } from './detail.js';

const open = i => i.status !== 'done' && i.status !== 'dropped';

function bar(items) {
  const b = el('div', 'bar');
  const shown = items.filter(i => i.status !== 'dropped');
  for (const s of STATUSES) {
    const n = shown.filter(i => i.status === s.id).length;
    if (!n) continue;
    const part = el('span');
    part.style.width = `${(100 * n) / shown.length}%`;
    part.style.background = `var(${s.colour})`;
    b.append(part);
  }
  return b;
}

function projectSheet(project, items, view) {
  openSheet('', project.line ? `${project.name} · ${project.line}` : project.name, list => {
    if (!items.length) list.append(el('p', 'd', 'Nothing here.'));
    for (const s of STATUSES) {
      const these = items.filter(i => i.status === s.id);
      if (!these.length) continue;
      list.append(el('h3', null, `${s.label} (${these.length})`));
      const grid = el('div', 'grid');
      for (const item of these) {
        const card = btn('card', item.title);
        card.style.borderTopColor = `var(${s.colour})`;
        card.append(el('span', 'ic', item.icon), el('span', 'lbl', item.short));
        card.onclick = () => showItem(item, view);
        grid.append(card);
      }
      list.append(grid);
    }
  });
}

function checksTile(checks) {
  const wrong = checks.filter(c => !c.ok);
  const t = btn('tile warn', "Things that don't add up. Show them.");
  t.append(
    el('div', 'name', "Doesn't add up"),
    el('div', 'big', String(wrong.length)),
    el('div', 'ver', 'Found by checking the code and GitHub'),
  );
  t.onclick = () =>
    openSheet('', "Checked, and what doesn't add up", list => {
      const ul = el('ul', 'truth');
      for (const c of checks) ul.append(el('li', c.ok ? 'ok' : '', c.owner ? `${c.text} (for the ${c.owner} chat)` : c.text));
      list.append(checks.length ? ul : el('p', 'd', 'Nothing checked yet.'));
    });
  return t;
}

function controlsTile(view) {
  const t = el('div', 'tile ctrl');
  t.append(el('div', 'ver', view.may.answer ? 'Your device: you can answer and reorder.' : 'View only on this device.'));
  const row = el('div', 'row2');
  if (document.fullscreenEnabled) {
    const fs = btn('pill');
    fs.textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen';
    fs.onclick = () =>
      (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() =>
        toast("This browser won't go full screen here."),
      );
    row.append(fs);
  }
  t.append(row);
  return t;
}

export function drawStrip(view) {
  const strip = $('strip');
  const visitors = $('visitors');
  strip.replaceChildren();
  for (const project of view.state.projects) {
    const items = view.state.items.filter(i => i.project === project.id);
    const tile = btn('tile', `${project.name}: ${items.filter(open).length} open. Show them.`);
    const name = el('div', 'name');
    name.append(project.name, el('span', null, `${items.filter(open).length} open`));
    tile.append(name, bar(items), el('div', 'ver', project.line || ' '));
    tile.onclick = () => projectSheet(project, items, view);
    strip.append(tile);
  }
  strip.append(checksTile(view.state.checks), controlsTile(view), visitors);
}
