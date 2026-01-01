import { btn, el } from './dom.js';

let made = 0;

export function tabs(label, list) {
  const id = `tabs${++made}`;
  const row = el('div', 'tabs');
  row.setAttribute('role', 'tablist');
  row.setAttribute('aria-label', label);
  const buttons = [];
  const panels = [];
  const choose = (n, focus) => {
    buttons.forEach((b, i) => {
      b.setAttribute('aria-selected', String(i === n));
      b.tabIndex = i === n ? 0 : -1;
      panels[i].hidden = i !== n;
    });
    if (focus) buttons[n].focus();
  };
  list.forEach(({ name, parts }, i) => {
    const b = btn('tab');
    b.textContent = name;
    b.id = `${id}-tab${i}`;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', `${id}-panel${i}`);
    b.onclick = () => choose(i, false);
    b.onkeydown = e => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: list.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      choose((to + list.length) % list.length, true);
    };
    const panel = el('div', 'tabpanel');
    panel.id = `${id}-panel${i}`;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', b.id);
    panel.append(...parts);
    buttons.push(b);
    panels.push(panel);
    row.append(b);
  });
  choose(0, false);
  return [row, ...panels];
}
