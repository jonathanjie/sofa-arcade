import { plan } from './plan.mjs';
import { collectStamps, festival, festivalSpotlight, keepsakes, stalls } from './festival.mjs';
import { stage, groupLens } from './scene.mjs';
import { diorama } from './diorama.mjs';
import { count, LIT, STREETS, lit, localTask } from './districts.mjs';
import { WISHES } from './block.mjs';
import { cue, foley, themes } from './music.mjs';
import { illustrate, lampRow, stampRow, taskPictures, shortPlaces, stamp, drawStamps } from './pictures.mjs';
import { blend } from './walk.mjs';

export const playHint = 'Kaya’s lantern walk';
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

function spotlight(s) {
  if (festival(s)) return festivalSpotlight(s, plan(s));
  if (s.rain) return 0;
  if (s.lights === LIT) return 4;
  const open = STREETS.filter((d) => d.index !== 4 && !lit(s, d.index));
  const here = open.filter((d) => s.cats.some((p) => plan(s).district(p).id === d.id));
  const active = here.length ? here : open;
  return active[Math.floor(s.t / 6750) % active.length].index;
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
  const drawings = doc.createElement('div');
  drawings.className = 'vdc-story';
  progress.setAttribute('role', 'img');
  drawings.setAttribute('role', 'img');
  notes.append(progress, caption, drawings);
  canvas.after(notes);
  const f = foley(sound);
  const camera = doc.createElement('button');
  camera.type = 'button';
  camera.className = 'vdc-camera';
  camera.setAttribute('aria-label', 'Show full map');
  function drawSwitch(overview) {
    const label = overview ? 'Follow cats' : 'Show full map';
    camera.setAttribute('aria-label', label);
    camera.title = label;
    camera.setAttribute('aria-pressed', String(overview));
    camera.innerHTML = stamp(overview ? 'walk' : 'map');
    drawStamps(camera);
  }
  drawSwitch(false);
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
    drawSwitch(overview);
    draw(win.performance.now());
  });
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
      f.update(s, !!next.paused, overview || still || !models ? art.coords() : models.coords());
      const hit = s.events.findLast(
        (e) => e.word && ['gift', 'light', 'goal', 'trick', 'parade', 'home', 'rally'].includes(e.kind),
      );
      if (hit && hit.n !== event?.n) {
        event = hit;
        arrival = hit.t + Math.max(1800, hit.ms);
      }
      const name = event?.who && view.roster.find((p) => p.id === event.who)?.name;
      const i = spotlight(s);
      const fresh = s.t < arrival;
      const fair = festival(s);
      const album = s.won && s.night?.stamps.length;
      const task = fair && stalls[i];
      notes.toggleAttribute('data-fair', !!fair);
      const words = fresh
        ? (name ? name + ' · ' : '') + event.word
        : task
          ? shortPlaces[i] + ' · ' + task.title
          : s.won
            ? 'Kaya’s home!'
            : s.parade
              ? 'Kaya · ' + (s.parade - 1) + '/5'
              : s.lights === LIT
                ? 'Lantern square'
                : s.rain
                  ? 'Kaya'
                  : shortPlaces[i];
      if (caption.textContent !== words) caption.textContent = words;
      if (album) {
        if (!prev?.won) {
          const saved = collectStamps(s.night);
          illustrate(progress, keepsakes(saved), count(saved) + ' of 5 night stamps');
        }
      } else if (fair) {
        illustrate(progress, stampRow(s), s.night.stamps.length + ' of 3 stamps');
        for (const j of s.night.order.keys()) {
          progress.children[j].toggleAttribute('data-current', !fresh && i === s.night.order[j]);
        }
      } else illustrate(progress, lampRow(s), count(s.lights) + ' of 5 lanterns');
      drawings.hidden = fresh;
      if (!fresh) {
        const pilot = task && i === 5 && s.cats.find((p) => p.id === s.boat.on);
        illustrate(drawings, taskPictures(s, i, pilot), task ? task.story : localTask(s, i), pilot?.look, pilot?.style);
      }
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

export { playerPortrait as portrait } from './pictures.mjs';
export { isStyle } from './wardrobe.mjs';
export { mountWardrobe, rememberedStyle } from './dressing.mjs';
export const dressLabel = 'Change your cat';
export const lobbyScore = (won) => (won ? themes.walk : themes.lobby);
