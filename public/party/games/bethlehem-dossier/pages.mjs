/**
 * The TV's own buttons for the comics. Whoever holds the TV turns a page, or holds a button for two seconds to skip the rest.
 * They work by mouse, by touch and by keyboard. Phones have no such buttons, and the host refuses pages from them.
 */
const HOLD_MS = 2_000;
/** A page has to be up this long before a press counts, so a double click turns only one. */
const SETTLE_MS = 700;
/** The host takes nothing during the countdown or while the connection is away, so a press is sent again until the page has turned. */
const RETRY_MS = 200;
const PRESSES = [' ', 'Enter'];
const MOVES = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];

export function mountPages(root, { input }) {
  const document = root.ownerDocument;
  const view = document.defaultView;
  const node = document.createElement('nav');
  node.className = 'nc-pages';
  node.setAttribute('aria-label', 'Story pages');
  node.hidden = true;
  node.style.setProperty('--hold', `${HOLD_MS}ms`);
  node.innerHTML = '<button type="button" data-next>Next page</button><button type="button" data-skip><i aria-hidden="true"></i><span>Hold to skip</span></button>';
  root.append(node);
  const [next, skip] = node.children;
  let page = null;
  let shownAt = 0;
  /** What the TV asked for and has not seen happen yet: `next` or `skip`. */
  let wanted = null;
  let sentAt = -Infinity;
  let holding = null;
  const label = (button, text) => { const at = button.querySelector('span') ?? button; if (at.textContent !== text) at.textContent = text; };

  function ask() {
    const now = performance.now();
    if (!wanted || now - sentAt < RETRY_MS) return;
    sentAt = now;
    input({ kind: 'page', n: page, skip: wanted === 'skip' });
  }
  function want(what) {
    wanted = what;
    sentAt = -Infinity;
    ask();
  }
  function turn() { if (page !== null && !wanted && performance.now() - shownAt >= SETTLE_MS) want('next'); }
  function release() {
    view.clearTimeout(holding);
    holding = null;
    skip.removeAttribute('data-held');
  }
  function hold() {
    if (page === null || holding !== null || wanted === 'skip' || skip.hidden) return;
    skip.toggleAttribute('data-held', true);
    holding = view.setTimeout(() => { release(); label(skip, 'Skipping…'); want('skip'); }, HOLD_MS);
  }
  function put(what) { wanted = what; label(skip, 'Hold to skip'); }

  next.addEventListener('click', turn);
  skip.addEventListener('pointerdown', event => { if (event.button) return; skip.setPointerCapture(event.pointerId); hold(); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) skip.addEventListener(type, release);
  skip.addEventListener('contextmenu', event => event.preventDefault());
  /** The keys belong to the comic unless something else on the TV has the focus, such as the menu. */
  function keys(event) {
    const { activeElement: at } = document;
    if (page === null || !(at === document.body || !at || node.contains(at)) || event.altKey || event.ctrlKey || event.metaKey) return;
    const pressing = PRESSES.includes(event.key);
    if (!pressing && !MOVES.includes(event.key)) return;
    event.preventDefault();
    if (event.type === 'keyup') { if (pressing) release(); return; }
    if (event.repeat) return;
    if (!pressing) (at === next && !skip.hidden ? skip : next).focus();
    else if (at === skip) hold();
    else { next.focus(); turn(); }
  }
  document.addEventListener('keydown', keys);
  document.addEventListener('keyup', keys);
  view.addEventListener('blur', release);

  return {
    /** `n` counts the pages, or is null when no comic is up. The `last` page of all waits for the TV. */
    update(n, last) {
      const fresh = n !== page;
      const opened = page === null && n !== null;
      page = n;
      node.hidden = n === null;
      if (n === null) { release(); put(null); return; }
      if (fresh) shownAt = performance.now();
      if (last) release();
      // Any new page answers a press for the next one. A skip is only done once the comic is over.
      if (last && wanted === 'skip') put(null);
      if (fresh && wanted === 'next') put(null);
      skip.hidden = Boolean(last);
      label(next, last ? 'Finish' : 'Next page');
      if (opened && [document.body, null].includes(document.activeElement)) next.focus({ preventScroll: true });
      ask();
    },
    dispose() {
      release();
      document.removeEventListener('keydown', keys);
      document.removeEventListener('keyup', keys);
      view.removeEventListener('blur', release);
      node.remove();
    },
  };
}
