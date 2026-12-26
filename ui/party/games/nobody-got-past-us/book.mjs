/** Every phone can read back independently. The chapter is the bookmark.
 * No saved cursor, network inputs or private clues travel between players. */
import { AFTER_GUARD, AFTER_PEACE, AFTER_QUAKE, OPENING, PAGES } from './copy.mjs';

const table = [...OPENING, ...AFTER_QUAKE];
const evening = [...table, ...AFTER_GUARD];
const home = [...evening, ...AFTER_PEACE];
export function seenPages({ part, phase }) {
  if (part === 1) return OPENING;
  if (part === 2) return table;
  return phase === 'home' ? home : evening;
}

/** Reusing an img for a new URL can leave the previous picture under a new
 * caption until the download finishes. Keep one element per illustration. */
export function storyPictures(document) {
  const pictures = new Map();
  return src => {
    const cached = pictures.get(src);
    if (cached && !(cached.complete && !cached.naturalWidth)) return cached;
    const image = document.createElement('img');
    image.alt = '';
    image.decoding = 'sync';
    image.src = src;
    pictures.set(src, image);
    return image;
  };
}

export function mountBook(phone, stopWalking) {
  const document = phone.ownerDocument;
  const illustration = storyPictures(document);
  const button = phone.querySelector('[data-book]');
  const book = document.createElement('section');
  book.className = 'gp-book';
  book.hidden = true;
  book.setAttribute('role', 'dialog');
  book.setAttribute('aria-modal', 'true');
  book.setAttribute('aria-label', 'Story so far');
  book.innerHTML = `<figure></figure>
    <article aria-live="polite"></article>
    <nav><button type="button" aria-label="Previous picture">←</button>
    <span></span><button type="button" aria-label="Next picture">→</button>
    <button type="button" data-close>Return</button></nav>`;
  phone.append(book);
  const [back, next, close] = book.querySelectorAll('button');
  const paper = book.querySelector('article');
  let bookmark;
  let cursor;
  let opener;
  let available = false;

  function draw() {
    const picture = bookmark[cursor];
    const page = PAGES[picture];
    book.dataset.picture = picture;
    book.querySelector('figure').replaceChildren(illustration(page.image));
    // Only fetch neighbours a reader can actually turn to.
    for (const id of [bookmark[cursor - 1], bookmark[cursor + 1]]) if (id) illustration(PAGES[id].image);
    const line = (tag, words) => Object.assign(document.createElement(tag), { textContent: words });
    paper.replaceChildren();
    if (page.text) paper.append(line('p', page.text));
    for (const [name, words] of page.lines ?? []) {
      const speech = line('p', words);
      speech.prepend(line('b', name + ' '));
      paper.append(speech);
    }
    if (page.verse) paper.append(line('q', page.verse));
    if (page.also) paper.append(line('q', page.also));
    if (page.from) paper.append(line('cite', page.from));
    if (page.then) paper.append(line('p', page.then));
    if (page.small) paper.append(line('p', page.small));
    back.disabled = cursor === 0;
    next.disabled = cursor === bookmark.length - 1;
    book.querySelector('nav span').textContent = `${cursor + 1} / ${bookmark.length}`;
  }
  function turn(step) {
    if (cursor + step < 0 || cursor + step >= bookmark.length) return;
    cursor += step;
    draw();
    if (step < 0 && back.disabled) next.focus();
    if (step > 0 && next.disabled) back.focus();
  }
  function open() {
    if (!available || !book.hidden) return;
    opener = document.activeElement;
    stopWalking();
    book.hidden = false;
    phone.toggleAttribute('data-reading', true);
    draw();
    close.focus({ preventScroll: true });
  }
  function shut() {
    if (book.hidden) return;
    book.hidden = true;
    phone.removeAttribute('data-reading');
    if (opener?.isConnected && phone.contains(opener)) opener.focus({ preventScroll: true });
  }
  button.addEventListener('click', open);
  back.addEventListener('click', () => turn(-1));
  next.addEventListener('click', () => turn(1));
  close.addEventListener('click', shut);
  book.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') turn(-1);
    else if (event.key === 'ArrowRight') turn(1);
    else if (event.key === 'Escape') shut();
    else if (event.key === 'Tab') {
      const first = back.disabled ? next : back;
      if (event.shiftKey && document.activeElement === first) close.focus();
      else if (!event.shiftKey && document.activeElement === close) first.focus();
      else return;
    } else return;
    event.preventDefault();
    event.stopPropagation();
  });
  return {
    open,
    reading: () => !book.hidden,
    update(view) {
      const { stage, you, act, part } = view;
      const pages = seenPages(view);
      available = stage === 'play' && !you.out && !act && !you.at && !you.auto;
      if (bookmark !== pages || !available) shut();
      if (bookmark !== pages) {
        bookmark = pages;
        cursor = pages.length - 1;
      }
      button.hidden = !available || part === 2;
    },
  };
}
