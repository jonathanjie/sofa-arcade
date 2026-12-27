import { getGame } from '/games/catalog.mjs?v=6';
import { createLookArt, LOOKS } from '../looks.mjs';
import { loadGameStyles, loadPartyGame, partyGameView } from '../games/registry.mjs';
import { cleanCode, inUse, lastParty, newRequestId, openParties, partyRequest, partySession } from '../client.mjs';

const STATUS = {
  connecting: 'Connecting…', reconnecting: 'Reconnecting…', 'seat-lost': 'Your seat has closed.',
  replaced: 'Your controller is open in another tab.',
};

/** A dropped connection is usually back sooner than this, so the screen stays as it was. */
const BLIP_MS = 1500;
/** After this many failed updates in a row, about two seconds' worth, the controls are built again. */
const REBUILD_AFTER = 40;
const PORTRAIT_RETRY_MS = 3000;

function setText(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

export function mountPhoneJoin(root, initialCode, onJoin) {
  root.innerHTML = `<main class="party party-phone">
    <header class="party-bar"><button type="button" class="party-change" data-different hidden>Change room code</button></header>
    <section class="party-phone-card">
      <h1>Join the party</h1>
      <p class="party-error" role="alert" hidden></p>
      <form data-code-form>
        <label for="party-code">Room code</label>
        <input id="party-code" name="code" maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false" required>
        <button class="party-primary" type="submit">Find party</button>
      </form>
      <div class="party-open" data-open-parties hidden></div>
      <form data-join-form hidden>
        <label for="party-name">Your name</label>
        <input id="party-name" name="name" maxlength="24" autocomplete="nickname" required>
        <fieldset><legend>Pick your look</legend><div class="party-looks"></div></fieldset>
        <div data-maker hidden></div>
        <button class="party-primary" type="submit">Ready</button>
      </form>
    </section>
  </main>`;
  const find = selector => root.querySelector(selector);
  const document = root.ownerDocument;
  const art = createLookArt(document);
  const error = find('.party-error');
  const codeForm = find('[data-code-form]');
  const joinForm = find('[data-join-form]');
  const codeInput = find('#party-code');
  const nameInput = find('#party-name');
  const joinButton = joinForm.querySelector('button');
  const title = find('h1');
  const choices = find('.party-looks');
  let code;
  let receipt;
  let busy = false;
  let watching;
  let maker;
  let style;

  const radios = LOOKS.map((look, index) => {
    const label = document.createElement('label');
    label.className = 'party-look';
    label.style.setProperty('--look', look.colour);
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'look';
    input.value = index;
    input.setAttribute('aria-label', look.name);
    const badge = document.createElement('canvas');
    badge.width = badge.height = 28;
    badge.setAttribute('aria-hidden', 'true');
    art.badge(badge.getContext('2d'), index, 0, 0, 4);
    label.append(input, badge);
    choices.append(label);
    return input;
  });

  function showError(message) {
    setText(error, message);
    error.hidden = !message;
  }

  function closeMaker() {
    maker?.dispose();
    maker = style = undefined;
    find('[data-maker]').hidden = true;
    find('fieldset').hidden = false;
  }

  /** Games with a wardrobe let players build one character here. The hidden radios still hold the colour. */
  function openMaker(gameId) {
    const mount = partyGameView(gameId)?.mountWardrobe;
    const place = find('[data-maker]');
    if (!mount) return false;
    try {
      maker = mount(place, {
        self: { look: Math.max(0, radios.findIndex(radio => radio.checked)) },
        dress: choice => { radios[choice.look].checked = true; style = choice.style; },
        taken: async () => (await partyRequest('/' + code)).occupiedLooks,
      });
    } catch { return false; } // Without 3D, the plain looks still work.
    place.hidden = false;
    find('fieldset').hidden = true;
    return true;
  }

  /** A game can show its own characters instead of the arcade's badges. */
  function dressLooks(gameId) {
    closeMaker();
    find('.party-phone').dataset.game = gameId;
    loadGameStyles(document, gameId);
    if (openMaker(gameId)) return;
    const draw = partyGameView(gameId)?.portrait;
    // Portraits need 3D. A phone without it keeps the badges and can still join.
    if (!draw) return;
    // One at a time, so the form is ready to use while they appear.
    const next = look => {
      if (look >= radios.length || find('.party-phone')?.dataset.game !== gameId) return;
      try { draw(radios[look].nextElementSibling, look); } catch { return; }
      setTimeout(next, 0, look + 1);
    };
    setTimeout(next, 0, 0);
  }

  function updateLooks(occupied) {
    for (const [look, radio] of radios.entries()) radio.disabled = occupied.includes(look);
    if (!radios.some(radio => radio.checked && !radio.disabled)) {
      const next = radios.find(radio => !radio.disabled);
      if (next) next.checked = true;
    }
    maker?.update({ look: radios.findIndex(radio => radio.checked) });
    const full = occupied.length >= LOOKS.length;
    joinButton.disabled = full;
    if (full) showError('This party is full.');
  }

  /** This phone is already on the host's network, so it can see which TVs are open. */
  async function watchParties(pickOnlyOne) {
    clearTimeout(watching);
    if (!root.contains(codeForm) || codeForm.hidden) return;
    const rooms = (await openParties().catch(() => [])).filter(room => room.tv);
    if (!root.contains(codeForm) || codeForm.hidden || busy) return;
    const typing = codeInput.value && !rooms.some(room => room.code === codeInput.value);
    if (rooms.length === 1 && !typing && pickOnlyOne) {
      const last = lastParty('player');
      codeInput.value = rooms[0].code;
      if (last?.code === rooms[0].code && !inUse(last)) { location.replace(`/?party=join&code=${last.code}`); return; }
      await lookup(rooms[0].code);
      if (codeForm.hidden) return;
    }
    const list = find('[data-open-parties]');
    const key = rooms.map(room => room.code).join();
    if (list.dataset.key !== key) {
      list.dataset.key = key;
      list.hidden = !rooms.length;
      list.replaceChildren(...rooms.map(room => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'party-secondary';
        button.textContent = `${getGame(room.gameId)?.title ?? 'Party'} · ${room.code}`;
        button.addEventListener('click', () => { codeInput.value = room.code; void lookup(room.code); });
        return button;
      }));
    }
    watching = setTimeout(watchParties, 2500, pickOnlyOne);
  }

  async function lookup(value) {
    const requested = cleanCode(value);
    if (!requested) { showError('Enter the six-character room code.'); return; }
    if (busy) return;
    busy = true;
    const button = codeForm.querySelector('button');
    button.disabled = true;
    showError('');
    try {
      const room = await partyRequest('/' + requested);
      await loadPartyGame(room.gameId);
      if (!root.contains(codeForm)) return;
      code = requested;
      updateLooks(room.occupiedLooks);
      history.replaceState({}, '', `/?party=join&code=${code}`);
      setText(title, getGame(room.gameId)?.title ?? 'Join the party');
      dressLooks(room.gameId);
      codeForm.hidden = true;
      joinForm.hidden = find('[data-different]').hidden = false;
      nameInput.value ||= lastParty('player')?.name ?? '';
      nameInput.focus();
    } catch (failure) {
      showError(failure.status ? failure.message : 'Could not reach the host. Try again.');
    } finally {
      busy = false;
      button.disabled = false;
    }
  }

  codeForm.addEventListener('submit', event => { event.preventDefault(); void lookup(codeInput.value); });
  joinForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    maker?.flush();
    const name = nameInput.value.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').trim();
    const selected = radios.find(radio => radio.checked && !radio.disabled);
    if (!name || [...name].length > 12 || !selected) {
      showError('Enter a name up to 12 characters and choose a look.');
      return;
    }
    const look = Number(selected.value);
    if (!receipt || receipt.name !== name || receipt.look !== look) receipt = { name, look, requestId: newRequestId() };
    busy = true;
    joinButton.disabled = true;
    showError('');
    try {
      const credential = await partyRequest(`/${code}/join`, receipt);
      const session = { ...credential, name, style, autoReady: true };
      closeMaker();
      partySession('player', code, session);
      onJoin(session);
    } catch (failure) {
      showError(failure.status ? failure.message : 'Could not reach the host. Tap Ready to retry.');
      if (failure.code === 'seat_lost') receipt = null;
      if (['look_taken', 'party_full', 'seat_lost'].includes(failure.code)) {
        const room = await partyRequest('/' + code).catch(() => null);
        if (room) updateLooks(room.occupiedLooks);
      }
    } finally {
      busy = false;
      joinButton.disabled = radios.every(radio => radio.disabled);
    }
  });
  find('[data-different]').addEventListener('click', () => {
    if (busy) return;
    closeMaker();
    receipt = null;
    code = null;
    history.replaceState({}, '', '/?party=join');
    codeForm.hidden = false;
    joinForm.hidden = find('[data-different]').hidden = true;
    showError('');
    setText(title, 'Join the party');
    codeInput.focus();
    // They asked for another room, so list what is open and let them choose.
    void watchParties(false);
  });
  if (initialCode) {
    codeInput.value = initialCode;
    void lookup(initialCode).then(() => watchParties(false));
  } else {
    codeInput.focus();
    void watchParties(true);
  }
}

function screenWakeLock(document) {
  const api = document.defaultView.navigator.wakeLock;
  let playing = false;
  let pending = false;
  let lock;
  const wanted = () => playing && !document.hidden;

  async function update() {
    if (!wanted()) {
      const held = lock;
      lock = undefined;
      if (held && !held.released) await held.release().catch(() => {});
      return;
    }
    if (!api || pending || lock) return;
    pending = true;
    try {
      const acquired = await api.request('screen');
      if (!wanted()) await acquired.release();
      else if (!acquired.released) {
        lock = acquired;
        acquired.addEventListener('release', () => {
          if (lock === acquired) lock = undefined;
        }, { once: true });
      }
    } catch { /* Play can continue when the device declines a wake lock. */ }
    finally { pending = false; }
  }

  const visibilityChanged = () => { void update(); };
  document.addEventListener('visibilitychange', visibilityChanged);
  return {
    setPlaying(value) {
      if (playing === value) return;
      playing = value;
      void update();
    },
    dispose() {
      playing = false;
      document.removeEventListener('visibilitychange', visibilityChanged);
      void update();
    },
  };
}

export function mountPartyPhone(root, { credential, actions }) {
  root.innerHTML = `<main class="party party-phone">
    <header class="party-bar"><span data-room></span></header>
    <section class="party-phone-card party-handset">
      <div class="party-phone-identity"><canvas width="64" height="64" aria-hidden="true"></canvas>
        <div><h1 data-game>Party</h1><p data-you></p></div>
      </div>
      <p data-status role="status"></p>
      <p class="party-error" role="alert" hidden></p>
      <button class="party-primary" type="button" data-dress hidden>Change your character</button>
      <button class="party-secondary" type="button" data-ready hidden></button>
      <div data-controls hidden></div>
      <a class="party-secondary" data-rejoin hidden>Choose a seat</a>
    </section>
    <p class="party-lost" role="status" hidden>Reconnecting…</p>
  </main>`;
  const find = selector => root.querySelector(selector);
  const statusLabel = find('[data-status]');
  const errorLabel = find('.party-error');
  const readyButton = find('[data-ready]');
  const dressButton = find('[data-dress]');
  const controls = find('[data-controls]');
  const lost = find('.party-lost');
  let wardrobe;
  const art = createLookArt(root.ownerDocument);
  const phone = find('.party-phone');
  const wakeLock = screenWakeLock(root.ownerDocument);
  find('[data-room]').textContent = credential.code;
  let connection = 'connecting';
  let previous;
  let renderer;
  let autoReady = credential.autoReady ? 'pending' : null;
  let blip;
  let failures = 0;
  let complaint;
  /** When to draw the player's own character next, or null once it is there. */
  let portraitAt = null;

  function report(error) {
    if (complaint !== String(error)) console.error('The controls could not be drawn.', error);
    complaint = String(error);
  }
  function mountControls(gameId) {
    const old = renderer;
    renderer = null;
    failures = 0;
    try { old?.dispose(); } catch (error) { report(error); }
    try { renderer = partyGameView(gameId).mountPhone(controls, { input: actions.input, serverNow: actions.serverNow }); } catch (error) { report(error); }
  }
  /** A game that fails to draw one packet gets the next one, and in the end a fresh start. The rest of the page never notices. */
  function tell(...update) {
    try {
      renderer?.update(...update);
      if (renderer) { failures = 0; return; }
    } catch (error) { report(error); }
    if (++failures >= REBUILD_AFTER && previous) mountControls(previous.gameId);
  }

  function showError(message) {
    setText(errorLabel, message);
    errorLabel.hidden = !message;
  }

  function paint() {
    if (blip && previous) { tell(previous.state, false, { round: previous.round, paused: true }); return; }
    const active = connection === 'connected' && previous?.phase === 'playing' && !previous.waiting;
    wakeLock.setPlaying(active);
    if (connection !== 'connected' || !previous) {
      setText(statusLabel, STATUS[connection] ?? 'Connecting…');
      readyButton.hidden = dressButton.hidden = true;
      // A longer break leaves the game where it was too, with a small note over it.
      const wait = connection === 'reconnecting' && phone.hasAttribute('data-playing');
      lost.hidden = !wait;
      controls.hidden = !wait;
      phone.toggleAttribute('data-playing', wait);
      if (wait && previous) tell(previous.state, false, { round: previous.round, paused: true });
      else tell(previous?.state, false);
      return;
    }
    lost.hidden = true;
    const view = previous;
    const lobby = view.phase === 'lobby' || view.phase === 'results';
    const practice = view.waiting && renderer?.practiceWhileWaiting === true;
    const roundName = partyGameView(view.gameId)?.roundName ?? 'round';
    const status = view.waiting ? `You’re in the next ${roundName}`
      : view.phase === 'countdown' ? `Get ready · ${Math.ceil(view.ms / 1000)}`
      : active ? 'Go!'
      : view.phase === 'results' ? (view.place && !partyGameView(view.gameId)?.describeResult ? `Place #${view.place}` : `${roundName[0].toUpperCase()}${roundName.slice(1)} complete`)
      : view.self.ready ? 'Ready for the TV' : 'Tap Ready when you’re set';
    setText(statusLabel, status);
    readyButton.hidden = !lobby || Boolean(autoReady);
    const game = partyGameView(view.gameId);
    dressButton.hidden = !lobby || !game?.mountWardrobe;
    if (!dressButton.hidden) setText(dressButton, game.dressLabel ?? 'Change your character');
    if (wardrobe && (dressButton.hidden || wardrobe.gameId !== view.gameId)) closeWardrobe();
    try { wardrobe?.view.update(view.self); } catch (error) { report(error); }
    setText(readyButton, view.self.ready ? 'Not ready' : 'Ready');
    controls.hidden = !practice && (view.waiting || (!active && view.phase !== 'countdown'));
    // The countdown and practice use the same screen as play, so the controls never move or hang off the edge.
    phone.toggleAttribute('data-playing', !controls.hidden);
    tell(view.state, active, { practice, self: view.self, round: view.round, paused: Boolean(view.paused) });
  }

  readyButton.addEventListener('click', () => {
    if (previous) actions.send({ type: 'ready', value: !previous.self.ready });
  });
  function closeWardrobe() {
    const open = wardrobe;
    wardrobe = null;
    try { open?.view.dispose(); } catch (error) { report(error); }
  }
  /** Clothes the host has not shown yet. A connection that died without a word may have lost them. */
  let wanted = null;
  const dress = choice => { wanted = choice; actions.send({ type: 'dress', ...choice }); };
  function dressAgain() {
    if (!wanted) return;
    // Nobody changes clothes in the middle of a round.
    if (previous?.phase === 'lobby' || previous?.phase === 'results' || previous?.waiting) dress(wanted);
    else wanted = null;
  }
  dressButton.addEventListener('click', () => {
    if (!previous) return;
    const { gameId, self } = previous;
    closeWardrobe();
    showError('');
    try {
      wardrobe = {
        gameId,
        view: partyGameView(gameId).mountWardrobe(phone, {
          self, dress, close: closeWardrobe,
          taken: async () => (await partyRequest('/' + credential.code)).occupiedLooks,
        }),
      };
    } catch (error) {
      report(error);
      showError('The wardrobe did not open. Try again.');
    }
  });
  find('[data-rejoin]').href = `/?party=join&code=${credential.code}`;

  return {
    update(view) {
      if (!previous || previous.self.look !== view.self.look || previous.self.style !== view.self.style || previous.gameId !== view.gameId) {
        phone.dataset.game = view.gameId;
        loadGameStyles(root.ownerDocument, view.gameId);
        const picture = find('.party-phone-identity canvas');
        picture.width = picture.height = 64;
        picture.className = '';
        art.portrait(picture, view.self.look);
        portraitAt = 0;
        phone.style.setProperty('--phone-look', LOOKS[view.self.look].colour);
      }
      // A phone with no 3D to spare may have some later. Trying again would make a running clerk stutter, so it waits for the round to end.
      if (portraitAt !== null && performance.now() >= portraitAt && (portraitAt === 0 || view.phase !== 'playing')) {
        const draw = partyGameView(view.gameId)?.portrait;
        try { draw?.(find('.party-phone-identity canvas'), view.self.look, view.self.style); portraitAt = null; } catch { portraitAt = performance.now() + PORTRAIT_RETRY_MS; }
      }
      if (!previous || previous.gameId !== view.gameId) {
        mountControls(view.gameId);
        setText(find('h1[data-game]'), getGame(view.gameId)?.title ?? 'Party');
      }
      setText(find('[data-you]'), view.self.name);
      // A room can switch between wardrobes with different style codes.
      // Restore the current game's choice before readying a drop-in player.
      if (!previous || previous.gameId !== view.gameId) {
        wanted = null;
        const { mountWardrobe, rememberedStyle, isStyle } = partyGameView(view.gameId);
        const editable = view.waiting || ['lobby', 'results'].includes(view.phase);
        if (mountWardrobe && editable && !view.self.style) {
          const style = !previous && isStyle?.(credential.style) ? credential.style : rememberedStyle?.(view.self.look);
          if (style) dress({ look: view.self.look, style });
        }
      }
      if (autoReady && view.self.ready) {
        autoReady = null;
        partySession('player', credential.code, { ...credential, autoReady: false });
      } else if (autoReady === 'pending' && actions.send({ type: 'ready', value: true })) autoReady = 'sent';
      if (wanted && wanted.look === view.self.look && wanted.style === view.self.style) wanted = null;
      previous = view;
      paint();
    },
    /** Who sits here now, to sit down again after a long sleep. */
    person: () => ({ look: wanted?.look ?? previous?.self.look, style: wanted?.style ?? previous?.self.style ?? credential.style }),
    status(value) {
      // The next try may fail too. The same pause goes on.
      if (value !== 'reconnecting') { clearTimeout(blip); blip = null; }
      else if (connection === 'connected' && previous) blip = setTimeout(() => { blip = null; paint(); }, BLIP_MS);
      connection = value;
      if (value === 'reconnecting' && autoReady === 'sent') autoReady = 'pending';
      if (value === 'seat-lost') {
        partySession('player', credential.code, null);
        find('[data-rejoin]').hidden = false;
        controls.hidden = true;
      }
      if (value === 'connected') dressAgain();
      paint();
    },
    error(message) {
      // The host has said no, so don't ask again.
      wanted = null;
      showError(message);
    },
    dispose() {
      clearTimeout(blip);
      wakeLock.dispose();
      closeWardrobe();
      try { renderer?.dispose(); } catch (error) { report(error); }
    },
  };
}
