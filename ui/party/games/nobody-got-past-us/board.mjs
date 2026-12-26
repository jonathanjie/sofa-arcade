/** The SHUT board, the wax marks beside it, the crew's silver and the watch log. All of it is only for the TV. */
import { LOOKS } from '../../looks.mjs';
import { LOCK_NAMES, gardenCounts } from './copy.mjs';
import { lockIcon, makerMark, purse, waxMark } from './crew-marks.mjs';
import { LOCKS } from './maps.mjs';

const colourOf = look => LOOKS[look]?.colour ?? '#f4e7ce';
/** Draw only when something changed. */
function fill(node, key, make) {
  if (node.dataset.key === key) return;
  node.dataset.key = key;
  node.replaceChildren(...make());
}
const el = (document, tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

/** A name with its mark in front, in that player's colour. */
export function signature(document, { name, look }) {
  const node = el(document, 'span', 'gp-sign');
  node.style.setProperty('--look', colourOf(look));
  node.innerHTML = makerMark(look);
  node.append(name);
  return node;
}

/**
 * One flag over a crowd of guards. Keep each group close to its centre, so a
 * chain of people across the garden never turns into a single flag.
 */
export function groupCrew(positions, height) {
  const groups = [];
  const pending = new Set(positions);
  const near = (a, b) => (a.x - b.x) ** 2 + 3 * (a.y - b.y) ** 2 <= (height * 0.125) ** 2;
  while (pending.size) {
    let best = [];
    for (const anchor of pending) {
      const neighbours = [...pending].filter(other => near(anchor, other));
      if (neighbours.length > best.length) best = neighbours;
      if (best.length === pending.size) break;
    }
    if (best.length < 3) break;
    const x = best.reduce((sum, anchor) => sum + anchor.x, 0) / best.length;
    const y = Math.min(...best.map(anchor => anchor.y));
    groups.push({ x, y, players: best.map(anchor => anchor.player) });
    for (const anchor of best) pending.delete(anchor);
  }
  for (const { x, y, player } of pending) groups.push({ x, y, players: [player] });
  return groups;
}

/** The five locks under the goal, their live progress, a chalk tick when ready and SHUT once shut. */
export function paintBoard(list, view) {
  const { ownerDocument: document } = list;
  const { part, locks, ready = '', names } = view;
  const counts = gardenCounts(view);
  fill(list, JSON.stringify([part, locks, ready, names, counts]), () => LOCKS[part].map((lock, n) => {
    const node = el(document, 'li');
    const shut = locks[n] === '1';
    node.dataset.state = shut ? 'shut' : ready[n] === '1' ? 'ready' : 'open';
    node.innerHTML = lockIcon(lock);
    const words = el(document, 'div');
    const by = el(document, 'small');
    by.append(...names[lock].map(name => signature(document, name)));
    words.append(el(document, 'b', '', LOCK_NAMES[lock]), by);
    node.append(words, el(document, 'em', '', shut ? 'SHUT' : ready[n] === '1' ? 'Ready' : counts[lock] ?? ''));
    return node;
  }));
}

/** The five locks in a row along the top of a phone. */
export function paintLocks(list, { part, locks, ready = '' }) {
  fill(list, part + locks + ready, () => LOCKS[part].map((lock, n) => {
    const node = list.ownerDocument.createElement('li');
    const shut = locks[n] === '1';
    node.toggleAttribute('data-done', shut);
    node.toggleAttribute('data-near', !shut && ready[n] === '1');
    node.title = LOCK_NAMES[lock];
    node.innerHTML = lockIcon(lock);
    return node;
  }));
}

/** The same screen twice: once in the garden before the ground shakes, and once in the house. */
export function paintFinal(node, { part, names }, [title, line]) {
  const { ownerDocument: document } = node;
  fill(node, JSON.stringify([part, names, title]), () => {
    const row = el(document, 'ol');
    row.append(...LOCKS[part].map(lock => {
      const item = el(document, 'li');
      item.dataset.lock = lock;
      const by = el(document, 'small');
      by.append(...names[lock].map(name => signature(document, name)));
      item.append(el(document, 'b', '', LOCK_NAMES[lock]), stamp(document), by);
      return item;
    }));
    return [el(document, 'h2', '', title), el(document, 'p', '', line), row];
  });
}
/** Two halves, so the quake can crack it. */
export function stamp(document) {
  const node = el(document, 'span', 'gp-stamped');
  node.innerHTML = '<em>SHUT</em><em aria-hidden="true">SHUT</em>';
  return node;
}

/** Everyone in a row: their wax mark, and the silver on their belt. `taken` lists the ids that pressed. */
export function paintCrew(node, { players, job, page, stage }) {
  const { ownerDocument: document } = node;
  const paid = page === 'paid';
  const key = JSON.stringify([stage, page, players.map(({ id, name, pouch }) => [id, name, pouch]), job?.by, job && job.t !== null]);
  fill(node, key, () => players.map(({ id, name, look, pouch }) => {
    const pressed = !job || job.t !== null || job.by?.includes(id);
    const item = el(document, 'li');
    item.style.setProperty('--look', colourOf(look));
    item.innerHTML = `${waxMark(look, pressed ? '' : 'empty')}${purse(paid ? 'gone' : pouch)}`;
    item.append(el(document, 'b', '', name));
    return item;
  }));
  node.toggleAttribute('data-many', players.length > 8);
}

/** The broken seal's page: whoever shut the tomb, in cracked wax. */
export function paintBroken(node, kept) {
  const { ownerDocument: document } = node;
  const makers = new Map(Object.values(kept ?? {}).flat().map(one => [`${one.look}${one.name}`, one]));
  fill(node, [...makers.keys()].join(), () => [...makers.values()].map(({ name, look }) => {
    const item = el(document, 'li');
    item.style.setProperty('--look', colourOf(look));
    item.innerHTML = waxMark(look, 'cracked');
    item.append(el(document, 'b', '', name));
    return item;
  }));
  node.toggleAttribute('data-many', makers.size > 8);
}

const WATCH = { watch1: 'First watch', watch2: 'Second watch' };
/** What each person did in the night, as it happens. Only this TV remembers it, so it starts again if the page is reloaded. */
export function createLog(node) {
  const { ownerDocument: document } = node;
  let lines = [];
  let turn;
  return {
    update({ part, phase, news }, fresh) {
      if (phase === 'locks' || part !== 1) lines = [];
      const watch = WATCH[phase];
      if (watch && turn !== phase) lines.push([watch]);
      turn = phase;
      if (fresh && news.kind === 'done' && news.text) lines.push([null, news.text]);
      node.hidden = !watch;
      if (!watch) return;
      fill(node, JSON.stringify(lines), () => {
        const [head] = lines.findLast(([title]) => title) ?? [''];
        const since = lines.slice(lines.findLastIndex(([title]) => title) + 1).slice(-5);
        const list = el(document, 'ol');
        list.append(...(since.length ? since : [[null, 'Nobody has got past.']]).map(([, words]) => el(document, 'li', '', words)));
        return [el(document, 'h3', '', `Night log. ${head}`), list];
      });
    },
  };
}
