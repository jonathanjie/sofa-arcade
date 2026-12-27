import { voidDeckCats as game } from './rules.mjs';
import { mountPhone, icon } from '../../../ui/party/games/void-deck-cats/phone.mjs';
import { audio } from '../../../ui/audio.js';
import { cue, foley, themes } from '../../../ui/party/games/void-deck-cats/music.mjs';
import { collectStamps, keepsakes } from '../../../ui/party/games/void-deck-cats/festival.mjs';
import { drawStamps, illustrate } from '../../../ui/party/games/void-deck-cats/pictures.mjs';
import { portrait } from '../../../ui/party/games/void-deck-cats/cat.mjs';
import { count } from '../../../ui/party/games/void-deck-cats/districts.mjs';
import { TRICKS } from '../../../ui/party/games/void-deck-cats/block.mjs';
import { mountWardrobe, rememberedStyle, rememberCat } from '../../../ui/party/games/void-deck-cats/dressing.mjs';
import { BREEDS, catStyle, outfitName, withBreed } from '../../../ui/party/games/void-deck-cats/wardrobe.mjs';
import { LOOKS } from '../../../ui/party/looks.mjs';

/** Solo distribution. This entry point and the simulation are deliberately
 * excluded from the LAN browser route list. The LAN host runs the rules. */
const $ = (q) => document.querySelector(q);
const root = $('[data-solo]'),
  curtain = $('.solo-curtain');
const who = 'solo';

function soloSound() {
  const effects = foley(audio);
  audio.setScore(game.id, themes.lobby);
  audio.setContext({ role: 'host', partyGame: game.id, view: 'game' });
  let stopped = false,
    ready = false,
    theme;
  void audio.unlock().then((ok) => {
    if (!ok || stopped) return;
    effects.warm();
    ready = true;
  });
  return {
    update(view) {
      const next = cue(view);
      if (ready && next !== theme) {
        audio.setScore(game.id, themes[next]);
        theme = next;
      }
      effects.update(view, false, controls?.camera());
    },
    pause(value) {
      if (value) effects.update({ events: [] }, true);
    },
    set(music, fx) {
      void audio.unlock();
      audio.setMusic(music);
      audio.setEffects(fx);
    },
    dispose() {
      stopped = true;
      effects.dispose();
      audio.setContext({ view: 'collection', partyGame: null });
    },
  };
}
let saved,
  look = 0,
  style = rememberedStyle(look),
  maker,
  session,
  controls,
  sound,
  state,
  paused = true,
  timer,
  round = 0,
  lag = 0,
  last = 0,
  queue = [];
const saveKey = 'angsana-v' + game.resumeVersion;
const face = $('[data-model]');
function drawLook() {
  portrait(face, look, style);
  face.style.setProperty('--colour', LOOKS[look].colour);
  const label = outfitName(style);
  face.setAttribute('aria-label', label);
  face.dataset.style = style;
  $('[data-dress]').title = label;
}
// A deliberate gesture on the title card can start the lobby band.
function titleMusic() {
  audio.setScore(game.id, themes.lobby);
  audio.setContext({ role: 'host', partyGame: game.id, view: 'lobby' });
  void audio.unlock();
}
function wardrobe(step) {
  titleMusic();
  const { breed } = catStyle(look, style);
  style = withBreed(style, (breed + step + BREEDS.length) % BREEDS.length);
  rememberCat(style);
  drawLook();
}
$('[data-dress]').addEventListener('click', () => {
  if (maker) return;
  titleMusic();
  maker = mountWardrobe(document.body, {
    self: { look, style },
    dress(choice) {
      style = choice.style;
      drawLook();
    },
    close() {
      maker.dispose();
      maker = null;
    },
  });
});
function readSave() {
  try {
    const data = JSON.parse(localStorage.getItem(saveKey));
    if (
      data &&
      data.cats?.length === 1 &&
      data.cats[0].id === who &&
      !data.won &&
      data.t > 0 &&
      data.t < game.durationMs
    ) {
      game.projectForPhone(game.step(data, []), who);
      saved = data;
    }
  } catch {
    /* Storage is optional for a downloaded file. */
  }
}
function save() {
  if (!state) return;
  try {
    if (state.won) localStorage.removeItem(saveKey);
    else localStorage.setItem(saveKey, JSON.stringify(state));
  } catch {
    /* File URLs and private tabs may not have a storage area. */
  }
}

function mute(v) {
  paused = v;
  last = performance.now();
  if (v) {
    queue = [];
    save();
  }
  sound?.pause(v);
}
function input(msg) {
  if (paused || state.won || queue.length > 16) return;
  const input = game.normalizeInput(msg);
  if (input) queue.push({ playerId: who, input });
}
function update() {
  const view = game.projectForPhone(state, who);
  controls.update(view, true, { round });
  sound.update(view);
}
function tick() {
  const now = performance.now();
  lag += paused ? 0 : Math.min(now - last, 220);
  last = now;
  if (paused || lag < 50) return;
  while (lag >= 50) {
    state = game.step(state, queue);
    queue = [];
    lag -= 50;
  }
  update();
  if (session !== Math.floor(state.t / 3800)) {
    session = Math.floor(state.t / 3800);
    save();
  }
  if (game.isRoundOver(state)) finale();
}
function finale() {
  save();
  mute(true);
  clearInterval(timer);
  controls.dispose();
  controls = null;
  sound.dispose();
  sound = null;
  curtain.hidden = false;
  curtain.dataset.over = 'yes';
  const album = collectStamps(state.night);
  const ribbon = $('.solo-intro');
  ribbon.hidden = !album;
  if (album) illustrate(ribbon, keepsakes(album), count(album) + ' of 5 night stamps');
  $('h1').innerHTML = 'Kaya’s <em>parade</em>';
  const reward = album ? count(album) + '/5 stamps · ' : 'Kaya’s home! ';
  $('[data-line]').textContent = reward + count(state.tricks) + '/' + TRICKS.length + ' tricks';
  $('[data-play]').innerHTML = icon('play') + 'Another afternoon';
  $('[data-resume]').hidden = true;
  saved = null;
}
function start(resume = false) {
  if (curtain.hidden) return;
  curtain.hidden = true;
  round++;
  lag = 0;
  queue = [];
  last = performance.now();
  session = -1;
  const previous = state ?? saved;
  state = resume && saved
    ? saved
    : game.createRound([{ id: who, name: 'Pip', look, style }], Date.now(), previous ? 2 : 1, {
        rematch: previous && game.rematch(previous),
      });
  look = state.cats[0].look;
  style = state.cats[0].style ?? style;
  drawLook();
  sound = soloSound();
  controls = mountPhone(root, {
    input,
    solo: {
      settings: audio.getSettings(),
      pause: mute,
      volume: (a, b) => sound.set(a, b),
      reset() {
        clearInterval(timer);
        controls.dispose();
        sound.dispose();
        curtain.hidden = false;
        start();
      },
    },
  });
  paused = false;
  update();
  last = performance.now();
  timer = setInterval(tick, 16);
}
$('[data-prev]').addEventListener('click', () => wardrobe(-1));
$('[data-next]').addEventListener('click', () => wardrobe(1));
$('[data-play]').addEventListener('click', () => start());
$('[data-resume]').addEventListener('click', () => start(true));
window.addEventListener('pagehide', save);
window.addEventListener('keydown', (e) => {
  if (maker || curtain.hidden || e.target?.matches?.('button') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Enter') {
    e.preventDefault();
    start(!!saved);
  }
  if (e.key === 'ArrowLeft') wardrobe(-1);
  if (e.key === 'ArrowRight') wardrobe(1);
});
readSave();
drawStamps(curtain);
drawLook();
$('[data-resume]').hidden = !saved;
if (saved) {
  const progress = saved.parade ? 'Kaya’s parade'
    : saved.night?.at ? saved.night.stamps.length + '/3 stamps'
    : count(saved.lights) + '/5 lanterns';
  $('[data-resume]').textContent = 'Continue · ' + progress;
}
