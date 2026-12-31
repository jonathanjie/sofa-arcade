/**
 * The Captain's desk. This close-up replaces walking for one chapter.
 * The TV has no buttons and no private halves. All decisions happen on
 * a phone, including the option to inspect another guard's half in solo.
 */
import { waxMark } from './crew-marks.mjs';

const label = i => i < 8 ? 'ABCDEFGH'[i] : String(i - 7);
const adjacent = (list, item, step) => list[(list.indexOf(item) + step + list.length) % list.length];
const sameSide = (a, b) => (a < 8) === (b < 8);
const titles = {
  shards: 'Whose half fits yours?',
  oath: 'Where did the Captain change our words?',
  alibi: 'Which two claims does our log disprove?',
  witness: 'Which two lines can’t both be true?',
};
const question = (phase, g) => phase === 'shards' && g.solo ? 'Which half fits yours?' : titles[phase];

function element(parent, className, text, tag = 'div') {
  const node = parent.ownerDocument.createElement(tag);
  node.className = 'gr-' + className;
  if (text != null) node.textContent = text;
  parent.append(node);
  return node;
}
function button(parent, code, text, title) {
  const node = element(parent, code.split('-')[0], text, 'button');
  node.type = 'button';
  node.dataset.guard = code;
  if (title) node.setAttribute('aria-label', title);
  return node;
}

// Artwork contains only local constants. All strings from the host, names
// included, are inserted with textContent above.
function desk(root) {
  const art = element(root, 'table');
  art.setAttribute('aria-hidden', 'true');
  const wood = Array.from({ length: 11 }, (_, i) => {
    const x = i * 138 - 90;
    return `<g transform="translate(${x} 0)">
      <path fill="${['#7d4020', '#964e24', '#824122', '#93532a'][i % 4]}" d="M1 0h135v900H1Z"/>
      <path d="M3 0v900" stroke="#c4783a" stroke-width="3"/>
      <g fill="none" stroke="#472310" opacity=".35">
        <path d="M18 0C26 82 17 115 16 156Q13 200 33 254C59 330 38 435 38 512S9 680 21 770 M123 61V504L114 552L119 624L101 700 M83 0Q96 100 92 143L76 300Q75 350 90 373T101 600"/>
        <path stroke-width="3" d="M72 155Q45 225 61 244T83 181Q78 141 72 155Z M9 415V540 M110 310Q101 182 119 102"/>
        <path d="M45 0C45 85 30 113 44 174S33 338 51 359Q71 387 60 506T68 820 M107 0Q84 97 109 274 M39 620Q44 725 28 797 M80 443V528 M58 610V640 M127 0V800"/>
      </g>
    </g>`;
  }).join('');
  const coins = [[1190, 599], [1276, 617], [1184, 688], [1242, 673], [1288, 705], [1244, 661], [1217, 637]].map(([x, y], i) =>
    `<g transform="translate(${x} ${y}) rotate(${i * 33})">
    <circle r="44" fill="#291927" opacity=".52" transform="translate(6 7)"/>
    <circle r="41" fill="#5b6074"/><circle r="38" fill="#baccdb" stroke="#e8f0ef" stroke-width="2"/>
    <circle r="33" fill="none" stroke="#778699" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 7"/>
    <path fill="#73809a" d="M-17 18L-21 12L-10 7Q-19 -6 -13 -17Q0 -29 12 -17L16 -10L24 -2L18 0L18 8L8 11L14 18Z"/>
    <path fill="#dbe2e8" d="M-21 14L-7 6L-13 -13L8 -18L14 -12L20 -3H13L13 5L2 8L9 14Z"/>
    </g>`).join('');
  art.innerHTML = `<svg viewBox="0 0 1400 800" preserveAspectRatio="xMidYMid slice">
    <rect width="1400" height="800" fill="#391c15"/>
    <g transform="translate(-40 -6) skewX(5)">${wood}</g>
    <path fill="#301628" opacity=".55" d="M0 0H394L532 76L282 345L0 231Z"/>
    <path fill="#421c2a" d="M0 0H390L455 67L266 304L0 195Z"/>
    <path fill="#6c1f2c" d="M0 0H363L415 56L247 269L0 175Z"/>
    <path fill="none" stroke="#d88535" stroke-width="7" d="M0 143L229 232L374 56L316 0 M0 124L220 209L350 55L289 0"/>
    <g transform="translate(34 532) rotate(24)">
    <path d="M0 0h220v295H0Z" fill="#321b1e" opacity=".6"/>
    <path d="M-6 -12H210V280H-6Z" fill="#bb7641"/><path d="M3 -5H199V268H3Z" fill="#552221"/>
    <path d="M12 4H188V260H12Z" fill="#6f3026"/>
    <path d="M24 39H176 M24 51H176 M24 80H176 M24 95H176 M24 132H142 M24 148H176" stroke="#ba7851" stroke-width="3"/>
    </g>
    <g transform="translate(1220 202) rotate(21)">
    <path d="M-92 -73L122 -61L115 156L57 131L46 145L31 138L6 150L-87 131Z" fill="#291a1b" opacity=".5"/>
    <path d="M-102 -91L113 -73L115 135L47 121L36 135L15 128L-6 137L-100 118Z" fill="#e6c785"/>
    <path d="M-84 -50H87 M-84 -44H87 M-84 0H87 M-84 28H30 M-84 56H77" stroke="#872922" stroke-width="4"/>
    </g>
    <g transform="translate(1219 438) rotate(-26)">
    <path d="M-27 -14L-30 -354L-1 -385L15 -359L17 -48L0 78Z" fill="#271b22" opacity=".58"/>
    <path d="M-25 -60L-24 -370L-12 -390L0 -382L3 -48L-7 36L-16 5Z" fill="#c68b42"/>
    <path d="M-24 -370L-12 -390L-14 -50L-9 21L-16 5L-25 -60Z" fill="#ffe0a0"/>
    <path d="M-24 -72L3 -73L0 -47L-25 -48Z" fill="#4a191b"/>
    <path d="M-19 -65H5M-19 -58H5" stroke="#efad54" stroke-width="3"/>
    <path d="M-12 -14L-6 7L-7 36L-16 5Z" fill="#2a1b21"/>
    </g>
    ${coins}
    <path d="M0 0H345L1400 690V800H736L0 286Z" fill="#ffdb83" opacity=".17"/>
  </svg>`;
}

// A broken red seal, with three rows of dimples either side of the tear.
// Dots have visible relief as well as an accessible spoken equivalent.
function wax(parent, which, cuts) {
  const node = element(parent, 'wax');
  node.dataset.edge = which;
  node.setAttribute('role', 'img');
  node.setAttribute('aria-label', 'Wax marks, top to bottom. ' + cuts.join(', '));
  const dots = cuts.map((count, i) => Array.from({ length: count }, (_, j) =>
    `<circle cx="${69 + j * 16}" cy="${31 + i * 21}" r="6.8" fill="#f39a65"/>
    <circle cx="${69 + j * 16}" cy="${29 + i * 21}" r="6.8" fill="#531520"/>`).join('')).join('');
  node.innerHTML = `<svg viewBox="0 0 104 104" aria-hidden="true">
    <circle cx="52" cy="52" r="51" fill="#6a1823"/>
    <circle cx="51" cy="49" r="49" fill="#c43832"/>
    <path d="M6 54Q15 -9 76 12Q22 8 6 54" fill="#f37955"/>
    <circle cx="52" cy="52" r="41" fill="#7e1720"/>
    <circle cx="52" cy="55" r="40" fill="#a52626"/>
    <g${which === 'left' ? ' transform="translate(104) scale(-1 1)"' : ''}>${dots}</g>
    </svg>`;
}

function scrap(parent, n, piece) {
  const panel = element(parent, 'scrap');
  panel.dataset.side = n < 8 ? 'left' : 'right';
  element(panel, 'initial', label(n));
  const letters = element(panel, 'letters');
  element(letters, 'script', piece.words[0]);
  element(letters, 'script', piece.words[1]);
  wax(panel, panel.dataset.side, piece.cuts);
}

function present(parent, code, text) {
  const node = button(parent, code, text);
  node.classList.add('gr-bronze');
  return node;
}

function shards(parent, g) {
  const paper = element(parent, 'scraps');
  paper.toggleAttribute('data-pair', Boolean(g.peek));
  const left = g.hand < 8;
  const held = () => scrap(paper, g.hand, g.piece);
  if (left) held();
  if (g.peek) scrap(paper, g.other, g.peek);
  else {
    element(paper, 'blank', 'The marks survived the tear.');
  }
  if (!left) held();
  const rail = element(parent, 'picks');
  for (const n of g.free.filter(i => !sameSide(i, g.hand))) {
    const pick = button(rail, 'peek-' + n, label(n), 'Look at ' + label(n));
    pick.setAttribute('aria-pressed', String(g.other === n));
  }
  if (g.peek) present(rail, 'join', 'Join');
}

function oath(parent, g) {
  const text = element(parent, 'correction');
  const paper = element(text, 'whole');
  element(paper, 'initial', label(g.hand));
  const ink = element(paper, 'letters');
  for (const word of g.piece.words) element(ink, 'script', word);
  button(paper, 'turn', 'Turn over');
  const copy = element(text, 'copy');
  element(copy, 'head', 'The Captain’s copy');
  const line = element(copy, 'forged');
  for (const [n, word] of g.copy.entries()) button(line, 'ink-' + n, word, 'Strike out “' + word + '”');
}

function witness(parent, g, selected) {
  const sheet = element(parent, 'deposition');
  sheet.inert = Boolean(g.vote);
  for (const [i, text] of g.lines.entries()) {
    const row = button(sheet, 'line-' + i, '');
    row.setAttribute('aria-pressed', String(selected.includes(i)));
    element(row, 'lineNo', String(i + 1));
    element(row, 'clause', text);
  }
  const sidebar = element(parent, 'aside');
  if (g.vote) {
    element(sidebar, 'sub', 'Your two lines');
    element(sidebar, 'chosen', g.vote.map(i => i + 1).join(' & '));
    element(sidebar, 'wait', `${g.count} of ${g.of} ready`);
  } else {
    element(sidebar, 'sub', g.retry ? 'Read it again, together.' : 'The Captain’s account');
    const submit = present(sidebar, 'vote', selected.length === 2 ? 'Speak up' : selected.length ? 'One more' : 'Pick two');
    submit.disabled = selected.length !== 2;
  }
}

function centre(parent, g, phase, phone) {
  const panel = element(parent, 'reveal');
  if (g.reveal) {
    if (phone) element(panel, 'lift', 'Look up.');
    else if (phase === 'alibi') {
      for (const text of g.reveal) element(panel, 'claim', text);
      element(panel, 'lift', 'Tirzah  ·  What did he write about the last watch?');
    } else {
      element(panel, 'claim', '“' + g.reveal[0] + '”');
      element(panel, 'claim', '“' + g.reveal[1] + '”');
      element(panel, 'lift', 'Tirzah  ·  In our sleep?');
    }
  } else {
    element(panel, 'lift', phase === 'shards' ? 'Our night log. Whole again.' : 'That’s what we did.');
  }
}

export function mountGuardPhone(root, send, readStory) {
  const base = element(root, 'phone');
  desk(base);
  const bar = element(base, 'bar');
  const task = element(base, 'task');
  const title = element(bar, 'title');
  const count = element(bar, 'progress');
  const story = button(bar, 'story', 'Story');
  story.hidden = !readStory;
  const hint = button(bar, 'hint', '?', 'Hint');
  const scrap = button(base, 'dismiss', '');
  const toast = element(bar, 'note');
  toast.setAttribute('role', 'status');
  let phase, g, key, screen, gesture;
  let selected = [];
  let showing = false;
  function draw() {
    const next = JSON.stringify([phase, g, selected, showing]);
    if (key === next) return;
    key = next;
    const witnessNow = phase === 'witness' || phase === 'alibi';
    base.dataset.phase = phase;
    title.textContent = g.pause || g.reveal ? '' : question(phase, g);
    title.hidden = Boolean(g.note);
    count.textContent = g.pause || g.reveal ? '' : `${witnessNow ? g.count : g.done}/${g.of}`;
    hint.hidden = !g.hint;
    hint.setAttribute('aria-expanded', String(showing));
    hint.textContent = showing ? '×' : '?';
    task.inert = showing;
    scrap.hidden = !showing;
    scrap.textContent = showing ? g.hint : '';
    toast.hidden = !g.note;
    if (toast.textContent !== (g.note || '')) toast.textContent = g.note || '';

    // Another person's vote, a countdown or a hint must never remove the
    // button under a thumb. Rebuild only when this phone changes slips.
    const page = JSON.stringify([phase, g.hand, g.other, g.free, g.pause, g.vote, g.retry, g.reveal, selected]);
    if (page === screen) {
      const status = task.querySelector('.gr-wait');
      if (status) status.textContent = `${g.count} of ${g.of} ready`;
      return;
    }
    screen = page;
    const active = task.ownerDocument.activeElement?.dataset?.guard;
    gesture = null;
    task.replaceChildren();
    if (g.pause || g.reveal) { centre(task, g, phase, true); return; }
    if (witnessNow) witness(task, g, g.vote ?? selected);
    else {
      const nav = element(task, 'nav');
      const more = g.free.length > 2;
      button(nav, 'prev', '‹', 'Previous slip').hidden = !more;
      element(nav, 'held', label(g.hand));
      button(nav, 'next', '›', 'Next slip').hidden = !more;
      if (phase === 'shards') shards(task, g);
      else oath(task, g);
    }
    if (active && !showing && !bar.contains(task.ownerDocument.activeElement)) {
      const buttons = [...task.querySelectorAll('button:not([hidden]):not([disabled])')];
      const focus = buttons.find(b => b.dataset.guard === active) ?? buttons[0];
      focus?.focus({ preventScroll: true });
    }
  }

  // Optional shortcuts, with the same actions available as native buttons.
  // A phone held upright has the whole desk rotated clockwise.
  function grasp(event) {
    if (!event.isPrimary || event.button || event.target.closest('button')) return;
    const paper = event.target.closest('.gr-whole, .gr-scraps[data-pair] .gr-scrap');
    if (!paper || showing) return;
    const axis = base.closest('[data-turned]') ? 'clientY' : 'clientX';
    gesture = { paper, id: event.pointerId, axis, start: event[axis], wax: !!event.target.closest('.gr-wax') };
    paper.setPointerCapture(event.pointerId);
  }
  function slide(event) {
    if (gesture?.id !== event.pointerId) return;
    const { paper, axis, start, wax } = gesture;
    const side = paper.dataset.side;
    const inward = side === 'left' ? 1 : -1;
    const distance = (event[axis] - start) * inward;
    if (event.type === 'pointermove') {
      const shift = Math.max(side ? 0 : -26, Math.min(distance, side ? 13 : 26));
      paper.style.translate = shift * inward + 'px 0';
      return;
    }
    gesture = null;
    paper.style.translate = '';
    if (event.type !== 'pointerup') return;
    if (!side) send({ kind: 'guardTurn', hand: g.mate, other: 16 });
    else if (distance > 22 || wax && Math.abs(distance) < 9) send({ kind: 'guardJoin', hand: g.hand, other: g.other });
  }
  function choose(event) {
    const hit = event.target.closest('button[data-guard]');
    if (!hit || !g || hit.disabled) return;
    const [op, n] = hit.dataset.guard.split('-');
    if (op === 'story') { readStory?.(); return; }
    if (op === 'hint' || op === 'dismiss') {
      showing = op === 'hint' && !showing;
      if (showing) send({ kind: 'hint' });
      draw();
      (showing ? scrap : hint).focus({ preventScroll: true });
      return;
    }
    if (g.pause || g.reveal || showing) return;
    if (phase === 'witness' || phase === 'alibi') {
      if (g.vote) return;
      if (op === 'line') {
        const index = Number(n);
        selected = selected.includes(index) ? selected.filter(i => i !== index) : [...selected.slice(-1), index];
        draw();
      } else if (op === 'vote' && selected.length === 2) send({ kind: phase === 'alibi' ? 'guardAlibi' : 'guardVote', a: selected[0], b: selected[1] });
      return;
    }
    const hand = g.hand;
    if (op === 'prev' || op === 'next') {
      const choices = g.free.filter(i => sameSide(i, hand));
      const next = adjacent(choices, hand, op === 'next' ? 1 : -1);
      send({ kind: 'guardTurn', hand: next, other: 16 });
    } else if (op === 'peek') send({ kind: 'guardTurn', hand, other: Number(n) });
    else if (op === 'join') send({ kind: 'guardJoin', hand, other: g.other });
    else if (op === 'turn') send({ kind: 'guardTurn', hand: g.mate, other: 16 });
    else if (op === 'ink') send({ kind: 'guardInk', hand, word: Number(n) });
  }
  base.addEventListener('click', choose);
  task.addEventListener('pointerdown', grasp);
  for (const type of ['pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']) task.addEventListener(type, slide);
  return {
    update(view) {
      if (view.phase !== phase || g?.retry !== view.guard.retry) selected = [];
      if (view.guard.hint !== g?.hint || view.guard.hand !== g?.hand || view.phase !== phase) showing = false;
      phase = view.phase;
      g = view.guard;
      draw();
    },
    dispose() {
      base.removeEventListener('click', choose);
      task.removeEventListener('pointerdown', grasp);
      for (const type of ['pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']) task.removeEventListener(type, slide);
      base.remove();
    },
  };
}

// Everyone can tell who has each scrap, but only the holders can compare
// marks. Until a join the numbers are in numerical order, not answer order.
function writers(line, players, hand, side) {
  const group = element(line, 'writers');
  group.dataset.side = side;
  const crew = players.filter(player => player.hand === hand);
  if (crew.length) {
    const stamp = element(group, 'seal');
    stamp.innerHTML = waxMark(crew[0].look);
    element(group, 'holder', crew[0].name);
    if (crew.length > 1) element(group, 'others', '+' + (crew.length - 1));
  }
}

function ledger(surface, g, players) {
  const book = element(surface, 'book');
  book.dataset.rows = String(g.ledger.length);
  const numbers = g.ledger.map((_, i) => i + 8).filter(n => !g.ledger.some(row => row.right === n));
  for (const [n, row] of g.ledger.entries()) {
    const line = element(book, 'entry');
    element(line, 'folio', row.letter ?? label(n));
    const right = row.right ?? numbers.shift();
    if (row.words) {
      for (const word of row.words) element(line, 'word', word);
    } else {
      line.dataset.open = row.right ? 'whole' : 'torn';
      writers(line, players, n, 'left');
      element(line, 'rip');
      writers(line, players, right, 'right');
    }
    element(line, 'folio', label(right));
    if (row.fixed) line.dataset.fixed = '';
  }
}

export function mountGuardTv(root) {
  const base = element(root, 'tv');
  desk(base);
  const title = element(base, 'question');
  const surface = element(base, 'surface');
  const end = element(base, 'caption');
  let key, caption;
  return {
    update({ guard: g, phase, title: opening, players }) {
      end.hidden = Boolean(opening);
      const summary = phase === 'witness' || phase === 'alibi'
        ? (g.reveal ? '' : `${g.count} of ${g.of} ready` + (g.left ? '   ·   ' + g.left + 's' : ''))
        : g.pause ? '' : g.done + ' of ' + g.of + (phase === 'shards' ? ' joined' : ' corrected');
      if (summary !== caption) { end.textContent = summary; caption = summary; }
      const crew = g.hands && players.map(({ name, look }, i) => ({ name, look, hand: g.hands[i] }));
      const next = JSON.stringify([phase, g.ledger, crew, g.retry, g.reveal]);
      if (key === next) return;
      key = next;
      base.dataset.phase = phase;
      title.textContent = g.reveal ? '' : g.pause ? (phase === 'shards' ? 'Our night log. Whole again.' : 'That’s what we did.') : question(phase, g);
      surface.replaceChildren();
      if (g.reveal) { centre(surface, g, phase, false); return; }
      if (phase === 'witness') {
        const note = element(surface, 'oath');
        element(note, 'quote', g.retry ? '“Let’s hear it again. Which two lines give him away?”' : '“Read his account aloud.”');
        element(note, 'by', 'Tirzah');
        return;
      }
      ledger(surface, g, crew);
    },
    dispose() { base.remove(); },
  };
}
