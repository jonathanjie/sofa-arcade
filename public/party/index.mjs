import { GAME_CATALOG } from '/games/catalog.mjs?v=6';
import { cleanCode, connectParty, inUse, keepParty, lastParty, newRequestId, partyRequest, partySession } from './client.mjs';
import { mountPartyTv } from './frame/tv.mjs';
import { mountPartyPhone, mountPhoneJoin } from './frame/phone.mjs';
import { LOOKS } from './looks.mjs';
import { loadPartyGame, partyGameView } from './games/registry.mjs';

// A returning phone can be several games behind the TV. Keep only the newest
// snapshot while its game arrives, and discard it on a switch or disconnect.
function roomScreen(presentation) {
  let pending = null;
  function update(view) {
    if (partyGameView(view.gameId)) {
      const switching = Boolean(pending);
      pending = null;
      presentation.update(view);
      if (switching) presentation.status('connected');
      return;
    }
    if (pending?.view.gameId === view.gameId) {
      pending.view = view;
      return;
    }
    const request = { view };
    pending = request;
    presentation.status('connecting');
    loadPartyGame(view.gameId).then(() => {
      if (pending !== request) return;
      presentation.update(request.view);
      pending = null;
      presentation.status('connected');
    }).catch(error => {
      if (pending !== request) return;
      console.error('Could not open the game.', error);
      presentation.error('Could not open this game. Reload the page to try again.');
    });
  }
  function status(value) {
    if (value === 'connected' && pending) return;
    pending = null;
    presentation.status(value);
  }
  return { update, status, cancel() { pending = null; } };
}

export function mountParty(root, { params, joinOrigin, getSecureOrigin, sound, motionPreference }) {
  const role = params.get('party') === 'host' ? 'host' : 'player';
  const code = cleanCode(params.get('code') ?? '');
  document.title = role === 'host' ? 'Party TV — Sofa Arcade' : 'Party controller — Sofa Arcade';
  sound?.setScore('sofa-menu');
  sound?.setContext({ role, view: role === 'host' ? 'lobby' : 'join' });

  // A page that was put away has let go of everything. If it is shown again, it starts again from the same private session.
  let away = false;
  const back = () => { if (away && !document.hidden) location.reload(); };
  window.addEventListener('pagehide', () => { away = true; });
  window.addEventListener('pageshow', back);
  document.addEventListener('visibilitychange', back);

  function connect(credential) {
    let client;
    let seated = false;
    let gone = false;
    let live = false;
    const kept = keepParty(role, credential);
    const actions = {
      send: command => client?.send(command),
      input: input => client?.input(input),
      serverNow: () => client?.serverNow() ?? null,
    };
    const joinUrl = new URL(`/?party=join&code=${credential.code}`, joinOrigin).href;
    const presentation = role === 'host'
      ? mountPartyTv(root, { actions, sound, motionPreference, joinUrl, code: credential.code })
      : mountPartyPhone(root, { credential, actions });
    if (role === 'host' && getSecureOrigin && new URL(joinUrl).protocol === 'http:') {
      void getSecureOrigin().then(origin => {
        if (origin) presentation.setSecureJoinUrl(new URL(`/?party=join&code=${credential.code}`, origin).href);
      }).catch(() => {});
    }
    const screen = roomScreen(presentation);
    const onStatus = value => {
      if (value === 'connected') seated = live = true;
      else if (value === 'reconnecting') live = false;
      if (value === 'seat-lost') {
        screen.cancel();
        kept.forget();
        partySession(role, credential.code, null);
        // This phone came back too late for its old seat, so offer a new one.
        if (role === 'player' && !seated) { location.replace(`/?party=join&code=${credential.code}`); return; }
        // It slept past the time its seat is held, so sit down again as the same person. Someone the TV sent away was live.
        if (role === 'player' && !live) { void sitDownAgain(); return; }
      }
      screen.status(value);
    };
    async function sitDownAgain() {
      presentation.status('reconnecting');
      const { code, name } = credential;
      let { look, style } = presentation.person();
      const requestId = newRequestId();
      for (let tries = 0; tries < 5 && !gone; tries++) {
        try {
          // Somebody else may be wearing the old colour by now.
          if (look === undefined) {
            const taken = (await partyRequest('/' + code)).occupiedLooks;
            look = LOOKS.findIndex((_, n) => !taken.includes(n));
          }
          const seat = await partyRequest(`/${code}/join`, { name, look, requestId });
          if (gone) return;
          leave();
          const session = { ...seat, name, style, autoReady: true };
          partySession('player', code, session);
          connect(session);
          return;
        } catch (failure) {
          if (failure.code === 'look_taken') { look = undefined; continue; }
          if (failure.status) break;
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }
      if (!gone) presentation.status('seat-lost');
    }
    client = connectParty({ credential, onView: screen.update, onStatus, onError: presentation.error });
    function leave() {
      gone = true;
      window.removeEventListener('pagehide', leave);
      screen.cancel();
      kept.leave();
      client.dispose();
      presentation.dispose();
    }
    window.addEventListener('pagehide', leave);
  }

  const last = lastParty(role);
  const returning = code && last?.code === code && (role === 'host' || !inUse(last)) ? last : null;
  const credential = code && (partySession(role, code) ?? returning);
  if (credential && credential === returning) partySession(role, code, credential);
  if (credential?.token) { connect(credential); return; }
  if (role === 'player') { mountPhoneJoin(root, code, connect); return; }

  const requestedGame = params.get('game');
  const game = GAME_CATALOG.find(entry => entry.category === 'party' && entry.id === requestedGame);
  if (!game) {
    root.innerHTML = `<main class="party party-phone"><section class="party-phone-card">
      <a class="party-back" href="/?shelf=1#party">‹ Game shelf</a><h1>Choose a party game</h1></section></main>`;
    return;
  }
  root.innerHTML = `<main class="party party-phone"><section class="party-phone-card">
    <a class="party-back" href="/?shelf=1#party">‹ Game shelf</a><h1>Opening the party…</h1>
    <p class="party-error" role="alert" hidden></p>
    <button type="button" class="party-primary" hidden>Try again</button></section></main>`;
  const retry = root.querySelector('button');
  const error = root.querySelector('.party-error');
  const requestId = newRequestId();
  async function create() {
    retry.hidden = true;
    error.hidden = true;
    try {
      await loadPartyGame(game.id);
      const session = await partyRequest('', { gameId: game.id, requestId });
      partySession('host', session.code, session);
      history.replaceState({}, '', `/?party=host&code=${session.code}`);
      connect(session);
    } catch (failure) {
      error.textContent = failure.status ? failure.message : 'Could not open the party. Try again.';
      error.hidden = false;
      retry.hidden = false;
    }
  }
  retry.addEventListener('click', create);
  void create();
}
