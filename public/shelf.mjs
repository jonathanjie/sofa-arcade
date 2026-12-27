export const SHELF_MODES = ['two-player', 'party'];
export const HERO_INTERVAL_MS = 7000;

export function shelfModeFromHash(hash) {
  return hash === '#party' ? 'party' : 'two-player';
}

export function shelfTabForKey(mode, key) {
  if (key === 'Home') return SHELF_MODES[0];
  if (key === 'End') return SHELF_MODES.at(-1);
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const direction = key === 'ArrowRight' ? 1 : -1;
    return SHELF_MODES[nextHeroIndex(SHELF_MODES.indexOf(mode), SHELF_MODES.length, direction)];
  }
  return null;
}

// A shelf groups games by audience. The escape room uses persistent rooms,
// so it must never enter the realtime party registry or its Next game menu.
export function shelfForGame(game) {
  return game.category === 'party' || game.category === 'escape-room' ? 'party' : 'two-player';
}

export function featuredGames(catalog, mode) {
  return catalog.filter((game) => shelfForGame(game) === mode && game.status !== 'planned');
}

export function nextHeroIndex(index, count, direction = 1) {
  return (index + direction + count) % count;
}

export function canAdvanceHero({ count, hovered, focused, hidden, reducedMotion, paused, modalOpen }) {
  return count > 1 && !hovered && !focused && !hidden && !reducedMotion && !paused && !modalOpen;
}

// The shelf can be replaced by a modal or a different screen. Scope all
// listeners and the timer to this mount, and dispose before replacing its DOM.
export function mountShelfCarousel(root, { index, paused, motionPreference, modalOpen, onChange, onPause }) {
  const slides = [...root.querySelectorAll('.featured-game')];
  const dots = [...root.querySelectorAll('.carousel-dot')];
  const home = root.closest('.arcade-home');
  const rail = root.querySelector('.game-shelf');
  const cards = [...rail.querySelectorAll('.game-card')];
  const all = root.querySelector('.shelf-all');
  const hero = root.querySelector('.featured-slides');
  const rotation = root.querySelector('.carousel-rotation');
  const announcement = root.querySelector('.carousel-announcement');
  const { ownerDocument: doc } = root;
  const listeners = new AbortController();
  const { signal } = listeners;
  let timer, hoverTimer;
  let expanded = false;
  let hovered = root.matches(':hover') && matchMedia('(hover: hover)').matches;
  let focused = root.contains(doc.activeElement);
  let touchStart = null;

  function mayRotate() {
    return canAdvanceHero({
      count: slides.length,
      hovered,
      focused,
      hidden: doc.hidden || expanded,
      reducedMotion: motionPreference.matches,
      paused,
      modalOpen,
    });
  }

  function schedule() {
    clearTimeout(timer);
    if (mayRotate()) {
      timer = setTimeout(() => {
        // The visibility or media query value can change before its event runs.
        if (mayRotate()) show(nextHeroIndex(index, slides.length), false);
      }, HERO_INTERVAL_MS);
    }
  }

  function updateRotation() {
    rotation.hidden = motionPreference.matches || slides.length < 2;
    rotation.querySelector('path').setAttribute('d', paused ? 'M6 4L20 12 6 20Z' : 'M6 4h4v16H6zm8 0h4v16h-4z');
    rotation.setAttribute('aria-label', paused ? 'Start slideshow' : 'Pause slideshow');
  }

  function reveal(i, animate = true) {
    const card = cards[i];
    if (!card || expanded) return;
    const bounds = card.getBoundingClientRect();
    const frame = rail.getBoundingClientRect();
    if (bounds.left >= frame.left - 1 && bounds.right < frame.right + 1) return;
    const left = rail.scrollLeft + bounds.left - frame.left - (frame.width - bounds.width) / 2;
    rail.scrollTo({ left, behavior: animate && !motionPreference.matches ? 'smooth' : 'instant' });
  }

  function show(next, manual, keepPosition = false) {
    clearTimeout(hoverTimer);
    if (next !== index) {
      // A swipe can change the slide while a link in that slide has focus.
      if (slides[index].contains(doc.activeElement)) dots[next].focus({ preventScroll: true });
      index = next;
      slides.forEach((slide, i) => {
        slide.setAttribute('aria-hidden', String(i !== index));
        slide.inert = i !== index;
        dots[i].setAttribute('aria-current', String(i === index));
        cards[i].setAttribute('aria-current', String(i === index));
      });
      for (const name of ['--night', '--glow', '--sun']) {
        const value = slides[index].style.getPropertyValue(name);
        home.style.setProperty(name, value);
        root.style.setProperty(name, value);
      }
      announcement.setAttribute('aria-live', manual ? 'polite' : 'off');
      announcement.textContent = manual
        ? `${slides[index].dataset.slideTitle}, slide ${index + 1} of ${slides.length}`
        : '';
      onChange(index);
    }
    if (!keepPosition) reveal(index);
    schedule();
  }

  function grid(value) {
    expanded = value;
    root.classList.toggle('is-open', expanded);
    all.setAttribute('aria-expanded', String(value));
    all.querySelector('span').textContent = value ? 'Back' : 'View all';
    hero.inert = expanded;
    rail.scrollTo({ left: 0, top: 0, behavior: 'instant' });
    if (!expanded) reveal(index, false);
    schedule();
  }
  function change(direction) {
    show(nextHeroIndex(index, slides.length, direction), true);
  }
  all.addEventListener('click', () => grid(!expanded), { signal });
  root.querySelector('.shelf-next').addEventListener('click', () => change(1), { signal });
  root.querySelector('.shelf-prev').addEventListener('click', () => change(-1), { signal });
  cards.forEach((card, i) => {
    if (i >= slides.length) return;
    card.addEventListener(
      'focus',
      () => {
        if (card.matches(':focus-visible')) show(i, true, true);
      },
      { signal },
    );
    card.addEventListener(
      'pointerenter',
      (event) => {
        if (event.pointerType !== 'mouse' || expanded || hero.contains(doc.activeElement)) return;
        clearTimeout(hoverTimer);
        hoverTimer = setTimeout(() => show(i, false, true), 130);
      },
      { signal },
    );
    card.addEventListener('pointerleave', () => clearTimeout(hoverTimer), { signal });
  });

  home.addEventListener(
    'keydown',
    (event) => {
      if (modalOpen || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      const { key, target } = event;
      if (key === 'Escape' && expanded) {
        grid(false);
        all.focus();
        event.preventDefault();
        return;
      }
      if (target.closest('.shelf-intro')) {
        if (key === 'ArrowDown') {
          event.preventDefault();
          (expanded ? cards[index] : slides[index].querySelector('.shelf-start')).focus();
        }
        return;
      }
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(key)) return;
      event.preventDefault();
      const current = cards.indexOf(target);
      const vertical = key === 'ArrowUp' || key === 'ArrowDown';
      const direction = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1;
      if (vertical && (expanded || current >= 0)) {
        const cols = expanded ? Number.parseInt(getComputedStyle(rail).getPropertyValue('--cols'), 10) : cards.length;
        const i = current + direction * cols;
        if (i < 0) (expanded ? all : slides[index].querySelector('.shelf-start')).focus();
        else cards[Math.min(i, cards.length - 1)].focus();
        return;
      }
      if (vertical) {
        if (direction < 0) home.querySelector('[role=tab][aria-selected=true]').focus();
        else cards[index].focus();
        return;
      }
      if (current >= 0 || expanded) {
        const next =
          key === 'Home'
            ? 0
            : key === 'End'
              ? cards.length - 1
              : nextHeroIndex(current < 0 ? index : current, cards.length, direction);
        cards[next].focus();
        reveal(next);
      } else {
        const next =
          key === 'Home' ? 0 : key === 'End' ? slides.length - 1 : nextHeroIndex(index, slides.length, direction);
        show(next, true);
        const destination = target.closest('.carousel-controls')
          ? dots[next]
          : slides[next].querySelector('.shelf-start');
        destination.focus({ preventScroll: true });
      }
    },
    { signal },
  );

  dots.forEach((dot, i) => dot.addEventListener('click', () => show(i, true), { signal }));
  rotation.addEventListener(
    'click',
    () => {
      paused = !paused;
      onPause(paused);
      updateRotation();
      schedule();
    },
    { signal },
  );
  root.addEventListener(
    'pointerenter',
    (event) => {
      if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
        hovered = true;
        schedule();
      }
    },
    { signal },
  );
  root.addEventListener(
    'pointerleave',
    () => {
      hovered = false;
      schedule();
    },
    { signal },
  );
  root.addEventListener(
    'focusin',
    () => {
      focused = true;
      schedule();
    },
    { signal },
  );
  root.addEventListener(
    'focusout',
    (event) => {
      focused = root.contains(event.relatedTarget);
      schedule();
    },
    { signal },
  );
  hero.addEventListener(
    'touchstart',
    (event) => {
      touchStart = event.touches.length === 1 ? event.touches[0] : null;
    },
    { passive: true, signal },
  );
  hero.addEventListener(
    'touchend',
    (event) => {
      if (!touchStart) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - touchStart.clientX;
      const dy = touch.clientY - touchStart.clientY;
      touchStart = null;
      // A horizontal swipe must be deliberate; leave vertical page scrolling alone.
      if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        if (event.cancelable) event.preventDefault();
        show(nextHeroIndex(index, slides.length, dx < 0 ? 1 : -1), true);
      }
    },
    { signal },
  );
  hero.addEventListener(
    'touchcancel',
    () => {
      touchStart = null;
    },
    { signal },
  );
  doc.addEventListener('visibilitychange', schedule, { signal });
  motionPreference.addEventListener(
    'change',
    () => {
      updateRotation();
      schedule();
    },
    { signal },
  );
  updateRotation();
  reveal(index, false);
  schedule();
  return () => {
    clearTimeout(timer);
    clearTimeout(hoverTimer);
    listeners.abort();
  };
}
