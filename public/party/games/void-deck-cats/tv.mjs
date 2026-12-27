import { stage, groupLens } from './scene.mjs';
import { diorama } from './diorama.mjs';
import { count, district, LIT, STREETS, lit, localTask } from './districts.mjs';
import { WISHES } from './block.mjs';
import { cue, foley, themes } from './music.mjs';
import { portrait } from './cat.mjs';
import { blend } from './walk.mjs';

export const playHint = 'Bring Kaya in before the rain. Light five lanterns for the walk.';
export const resultSummary = ({ scene }) => ({
  label: scene?.won
    ? 'Kaya led the lantern walk. ' + count(scene.tricks) + ' bits of mischief along the way.'
    : 'The afternoon ended with ' + count(scene?.lights ?? 0) + ' of 5 lanterns lit.',
  colour: '#ffdd88',
});
export function describeResult(id, { scene }) {
  const cat = scene?.cats.find((p) => p.id === id);
  if (!cat) return 'Neighbour';
  const gifts = WISHES.filter((w) => cat.feats & w.bit).map((w) => w.short.toLowerCase());
  if (gifts.length) return 'Brought ' + gifts.join(' & ');
  if (cat.help) return 'Helped ' + cat.help + (cat.help === 1 ? ' time' : ' times');
  if (cat.pranks) return cat.pranks + (cat.pranks === 1 ? ' prank' : ' pranks');
  if (cat.calls) return cat.calls + (cat.calls === 1 ? ' meow' : ' meows');
  return 'Kept watch';
}

export function mountLobby(layer) {
  const doc = layer.ownerDocument;
  const picture = doc.createElement('div');
  picture.className = 'vdc-wall';
  layer.append(picture);
  return {
    update({ players, results, won }) {
      const host = layer.parentElement;
      host.dataset.crowd = players.length > 8 ? 'many' : players.length ? 'some' : 'none';
      host.dataset.outcome = results ? (won ? 'home' : 'later') : 'lobby';
    },
    setReducedMotion() {},
    dispose() {
      picture.remove();
      delete layer.parentElement.dataset.crowd;
      delete layer.parentElement.dataset.outcome;
    },
  };
}

function line(s) {
  if (s.won) return 'Five lanterns and a new home for Kaya.';
  if (s.parade) return 'Lead Kaya past the glowing lanterns · ' + (s.parade - 1) + '/5';
  if (s.lights === LIT) return 'Five lights! Meet at the big lantern in the square.';
  if (s.rain) return 'Meow to lead Kaya out of the rain and into the lift lobby.';
  const where = STREETS.filter((d) => d.index !== 4 && !lit(s, d.index));
  const here = where.filter((d) => s.cats.some((p) => district(p).id === d.id));
  const remaining = here.length ? here : where;
  const current = remaining[Math.floor(s.t / 6750) % remaining.length];
  if (current.index === 0 && !s.done && s.t < 11500) return 'Kaya wants a cushion, a toy tiger and a fish.';
  if (current.index === 0) return 'Kaya’s box · ' + count(s.done) + '/3 treasures';
  const status = {
    market: count(s.catch) + ' of 3 crabs back in Hock’s blue tub.',
    school: s.band.phase === 'idle' ? 'Mei needs a drummer. Try the gong.' : localTask(s, 2),
    garden: count(s.bloom) + ' of 3 flowerbeds watered.',
    canal: s.boat.on ? count(s.boat.aboard) + ' of 3 otter pups aboard.' : 'The otter pups need a ride home.',
  };
  return current.name + '  ·  ' + status[current.id];
}
export function mountTv(canvas, { sound }) {
  const art = stage(canvas, { overlay: true });
  const doc = canvas.ownerDocument,
    win = doc.defaultView;
  const world = doc.createElement('canvas');
  world.setAttribute('aria-hidden', 'true');
  world.className = 'vdc-world-tv';
  canvas.before(world);
  let models, lens;
  function loseContext(e) {
    e.preventDefault();
    models?.dispose();
    models = null;
    world.remove();
    draw(win.performance.now());
  }
  try {
    models = diorama(world, { shared: true });
    world.addEventListener('webglcontextlost', loseContext, { once: true });
  } catch {
    // Keep the illustrated board playable on older TVs and browsers.
    world.remove();
  }
  const notes = doc.createElement('div');
  notes.className = 'vdc-crawl';
  const progress = doc.createElement('strong'),
    caption = doc.createElement('span');
  notes.append(progress, caption);
  canvas.after(notes);
  const f = foley(sound);
  const camera = doc.createElement('button');
  camera.type = 'button';
  camera.className = 'vdc-camera';
  camera.setAttribute('aria-label', 'Show full map');
  camera.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 5l7-2 6 2 7-2v16l-7 2-6-2-7 2zM9 3v16M15 5v16"/></svg><span>Full map</span>';
  canvas.after(camera);
  let overview = false,
    drawn = 0;
  let prev,
    view,
    still = false,
    frame = 0,
    now = 0,
    recent = 0,
    event,
    arrival = 0,
    track,
    round;
  function draw(t) {
    if (!view?.scene || !art.coords()) return;
    const s = view.scene;
    const elapsed = still || view.paused ? 0 : Math.max(0, Math.min(t - now, 50));
    const dt = view.paused ? 0 : Math.max(0, Math.min(100, t - drawn));
    drawn = t;
    const snapshot = still ? s : blend(s, prev, elapsed);
    const opts = { roster: view.roster, time: s.t + elapsed, still, dt };
    const map = overview || still;
    world.hidden = map;
    const { w, h } = art.coords();
    let k;
    if (models && !map && snapshot.cats.length) {
      lens = groupLens(snapshot, w, h, lens, dt);
      models.render(snapshot, s.won ? opts : { ...opts, ...lens });
      art.overlay(snapshot, models, opts);
      k = models.coords()?.k;
      canvas.dataset.camera = '3d';
    } else {
      lens = null;
      art.render(snapshot, { ...opts, follow: !map });
      k = art.coords()?.k;
      canvas.dataset.camera = map ? 'map' : 'book';
    }
    if (k) canvas.dataset.zoom = k.toFixed(3);
  }
  camera.addEventListener('click', () => {
    overview = !overview;
    camera.setAttribute('aria-label', overview ? 'Follow cats' : 'Show full map');
    camera.setAttribute('aria-pressed', String(overview));
    camera.querySelector('span').textContent = overview ? 'Follow cats' : 'Full map';
    draw(win.performance.now());
  });
  camera.setAttribute('aria-pressed', 'false');
  function loop(t) {
    if (!doc.hidden && t - recent > (still ? 75 : 32) && (overview || still || !models || models.ready())) {
      draw(t);
      recent = t;
    }
    frame = win.requestAnimationFrame(loop);
  }
  return {
    push(next) {
      if (!next?.scene) return;
      if (next.round !== round || next.scene.t < view?.scene?.t) {
        round = next.round;
        arrival = 0;
        event = null;
        prev = null;
        view = null;
        lens = null;
      }
      prev = view?.scene;
      view = next;
      now = win.performance.now();
      const s = next.scene;
      const theme = cue(s);
      if (theme !== track) {
        track = theme;
        sound.setScore('void-deck-cats', themes[theme]);
        sound.setContext({ role: 'host', view: 'game' });
      }
      f.update(s, !!next.paused);
      const hit = s.events.findLast(
        (e) => e.word && ['gift', 'light', 'goal', 'trick', 'parade', 'home', 'rally'].includes(e.kind),
      );
      if (hit && hit.n !== event?.n) {
        event = hit;
        arrival = hit.t + Math.max(1800, hit.ms);
      }
      const name = event?.who && view.roster.find((p) => p.id === event.who)?.name;
      const words = s.t < arrival ? (name ? name + ' · ' : '') + event.word : line(s);
      if (caption.textContent !== words) caption.textContent = words;
      const total = count(s.lights) + ' / 5 lanterns';
      if (progress.textContent !== total) progress.textContent = total;
      if (!frame) {
        draw(now);
        frame = win.requestAnimationFrame(loop);
      }
    },
    resize({ width, height }) {
      if (!width || !height) return;
      art.resize(width, height);
      models?.resize(width, height);
      lens = null;
      draw(win.performance.now());
    },
    setReducedMotion(value) {
      still = value;
      camera.hidden = value;
      draw(win.performance.now());
    },
    dispose() {
      win.cancelAnimationFrame(frame);
      f.dispose();
      notes.remove();
      camera.remove();
      world.removeEventListener('webglcontextlost', loseContext);
      models?.dispose();
      world.remove();
      delete canvas.dataset.zoom;
      delete canvas.dataset.camera;
    },
  };
}

export { portrait };
export const lobbyScore = (won) => (won ? themes.walk : themes.lobby);
