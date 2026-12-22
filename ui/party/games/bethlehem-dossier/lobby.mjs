/** The TV lobby and results: everyone's clerk lines up before the great door. */
import { createStage } from './stage.mjs';

const CENTRE = 17.05;
const ROW = 8;

/** Up to eight stand in front, and the rest stand in the gaps behind them. */
function placeOf(index, count) {
  const back = index >= ROW;
  const inRow = back ? count - ROW : Math.min(count, ROW);
  const gap = Math.min(1.16, 8.2 / inRow);
  const step = count > ROW ? (back ? 0.42 : -0.05) : 0;
  return { x: CENTRE + ((back ? index - ROW : index) - (inRow - 1) / 2) * gap + step, z: back ? 6.05 : 7.15, back };
}

export function mountLobby(layer) {
  const document = layer.ownerDocument;
  const view = document.defaultView;
  const canvas = document.createElement('canvas');
  canvas.className = 'nc-canvas';
  layer.append(canvas);
  const stage = createStage(canvas, { lineup: true });
  const media = view.matchMedia('(prefers-reduced-motion: reduce)');
  let lobby = { players: [], results: false, won: false };
  let last = performance.now();
  let frame;
  let reduced = false;

  function drawFrame(now) {
    frame = view.requestAnimationFrame(drawFrame);
    const seconds = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    const { players, won, results } = lobby;
    stage.draw({
      clerks: players.map(({ look, style, ready }, index) => ({
        look, style, ...placeOf(index, players.length), d: 0.1, w: 0, i: null,
        // Ready clerks wave, and so does everyone who got out.
        b: (results ? won : ready) && (reduced || Math.floor(now / 1000 + look * 1.7) % 6 === 0) ? 'help' : null,
      })),
      items: [], captain: null, locks: won ? [1, 1, 1] : [0, 0, 0], open: Number(won), lit: 1,
    }, seconds);
    players.forEach(({ node }, index) => {
      const place = placeOf(index, players.length);
      const at = stage.project(place.x, place.z, place.back ? 1.95 : -0.08);
      node.toggleAttribute('data-back', place.back);
      node.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, ${place.back ? -100 : 0}%)`;
    });
  }
  const observer = new view.ResizeObserver(() => {
    if (canvas.clientWidth) stage.resize(canvas.clientWidth, canvas.clientHeight, Math.min(1.5, view.devicePixelRatio || 1));
  });
  observer.observe(canvas);
  frame = view.requestAnimationFrame(drawFrame);
  return {
    /** `players` are { look, ready, node }, where `node` is the name card to keep at that clerk's feet. */
    update(next) { lobby = next; },
    setReducedMotion(value) { reduced = value || media.matches; stage.setStill(reduced); },
    dispose() {
      view.cancelAnimationFrame(frame);
      observer.disconnect();
      stage.dispose();
      layer.replaceChildren();
    },
  };
}
