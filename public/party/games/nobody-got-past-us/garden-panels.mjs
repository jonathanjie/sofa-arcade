/** The garden's puzzles on a phone. Plain for now, and every one of them works. Each is `(body, send) => ({ update(act, view), dispose })`. */
import { heldButton, onTap, swinging } from './panel-kit.mjs';
import { chime } from './sounds.mjs';

const CORNERS = ['top left', 'top right', 'bottom left', 'bottom right'];
const spot = (ring, rings, r = 40) => { const turn = ring / rings * Math.PI * 2 - Math.PI / 2; return [50 + Math.cos(turn) * r, 50 + Math.sin(turn) * r]; };
const ropeLines = ({ ends, rings, knots }, picked = -1) => ends.map(([a, b], n) => {
  if (a === null || b === null) return '';
  const [[x0, y0], [x1, y1]] = [spot(a, rings, 36), spot(b, rings, 36)];
  return `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" class="gp-rope" ${picked === n ? 'data-on' : ''}/><text x="${(x0 + x1) / 2}" y="${(y0 + y1) / 2 - 1.5}">${knots[n]}</text>`;
}).join('');
const steps = (a, b, rings) => Math.min(Math.abs(a - b), rings - Math.abs(a - b));

/** Tap a rope, then a ring for each end. Only this phone shows which rings a rope can reach. */
function ropes(body, send) {
  let picked = 0;
  let act;
  let key;
  const pull = heldButton('Pull!', on => send({ kind: 'hold', on }));
  function draw() {
    const { rings, rusted, knots, ends } = act;
    const [a, b] = ends[picked];
    const taken = ends.flat();
    const near = ring => {
      if (rusted.includes(ring) || taken.includes(ring)) return false;
      const held = a ?? b;
      return held === null ? [knots[picked], -knots[picked]].some(by => { const to = (ring + by + rings) % rings; return !rusted.includes(to) && !taken.includes(to); }) : (a === null || b === null) && steps(ring, held, rings) === knots[picked];
    };
    body.innerHTML = `<svg class="gp-square" viewBox="0 0 100 100">${ropeLines(act, picked)}${Array.from({ length: rings }, (_, ring) => {
      const [x, y] = spot(ring, rings);
      return `<g data-ring="${ring}" class="gp-ring" ${rusted.includes(ring) ? 'data-rust' : ''} ${near(ring) ? 'data-near' : ''} ${taken.includes(ring) ? 'data-taken' : ''}><circle cx="${x}" cy="${y}" r="6"/><text x="${x}" y="${y + 1.8}">${rusted.includes(ring) ? '×' : ring + 1}</text></g>`;
    }).join('')}</svg><div class="gp-side"><p>${taken.includes(null) ? 'Knots are length. Tap a rope, then two rings.' : `Hold together. ${act.need} ${act.need === 1 ? 'person' : 'people'}.`}</p><div class="gp-row">${knots.map((count, n) => `<button type="button" data-rope="${n}" ${n === picked ? 'data-on' : ''}>${'●'.repeat(count)}</button>`).join('')}</div></div>`;
    if (!taken.includes(null)) body.querySelector('.gp-side').append(pull.node);
  }
  const off = onTap(body, '[data-ring], [data-rope]', node => {
    if (node.dataset.rope) {
      const n = Number(node.dataset.rope);
      // A second tap on a tied rope unties it.
      if (n === picked && act.ends[n].some(ring => ring !== null)) for (const end of [0, 1]) send({ kind: 'tie', n, end, ring: -1 });
      picked = n;
      draw();
      return;
    }
    const ends = act.ends[picked];
    const end = ends[0] === null ? 0 : 1;
    if (ends[end] === null) send({ kind: 'tie', n: picked, end, ring: Number(node.dataset.ring) });
  });
  return {
    update(next) {
      act = next;
      if (act.ends[picked].every(ring => ring !== null)) picked = Math.max(0, act.ends.findIndex(pair => pair.includes(null)));
      const now = JSON.stringify([act.ends, act.need, picked]);
      if (now !== key) { key = now; draw(); }
      pull.node.style.setProperty('--done', act.pull);
    },
    dispose() { off(); pull.dispose(); },
  };
}

const hookPath = hook => (hook ? 'M-7 9V-6H6V1' : 'M7 9V-6H-6V1');
const dotRow = dots => Array.from({ length: dots }, (_, n) => `<circle cx="${(n - (dots - 1) / 2) * 5}" cy="14" r="1.8"/>`).join('');
const quarter = (corner, hook, dots, scale = 1) => `<g transform="translate(${corner % 2 ? 75 : 25} ${corner > 1 ? 75 : 25}) scale(${scale})">${hook === undefined ? '' : `<path d="${hookPath(hook)}"/>`}${dots === undefined ? '' : dotRow(dots)}</g>`;
/** One hook or a row of dots, for a button. No dots is a dash. */
const small = (hook, dots) => `<svg class="gp-cut" viewBox="-12 -12 24 24" aria-hidden="true">${hook === undefined ? (dots ? `<g transform="translate(0 -14)">${dotRow(dots)}</g>` : '<path d="M-5 0H5"/>') : `<path d="${hookPath(hook)}"/>`}</svg>`;
const stampFrame = '<rect x="2" y="2" width="96" height="96" rx="48"/><path d="M50 2v96M2 50h96"/>';

/** Set each quarter, then press a test print. The print comes out the other way round. */
function seal(body, send) {
  let act;
  let key;
  const off = onTap(body, '[data-hook], [data-dots], [data-print]', node => {
    if (node.dataset.print !== undefined) { send({ kind: 'print' }); return; }
    const corner = Number(node.dataset.corner);
    const [hook, dots] = act.cut[corner];
    send({ kind: 'cut', corner, hook: node.dataset.hook !== undefined ? 1 - hook : hook, dots: node.dataset.dots !== undefined ? (dots + 1) % 4 : dots });
  });
  return {
    update(next) {
      act = next;
      const now = JSON.stringify(act);
      if (now === key) return;
      key = now;
      const { cut, said, rub } = act;
      body.innerHTML = `<svg class="gp-stamp" viewBox="0 0 100 100">${stampFrame}${cut.map(([hook, dots], n) => quarter(n, hook, dots)).join('')}</svg>
        <div class="gp-side"><div class="gp-cuts">${cut.map(([hook, dots], n) => `<span>${CORNERS[n]}<button type="button" data-corner="${n}" data-hook aria-label="Hook ${hook ? 'right' : 'left'}">${small(hook)}</button><button type="button" data-corner="${n}" data-dots aria-label="${dots} dots">${small(undefined, dots)}</button></span>`).join('')}</div>
        <button type="button" class="nc-go" data-print>Test print${said === null ? '' : `<br>${said} of 4 match`}</button></div>
        ${said === null && !rub ? '' : `<svg class="gp-stamp" data-print-out viewBox="0 0 100 100">${stampFrame}${said === null ? rub.map(([, corner, hook, dots]) => quarter(corner, hook, dots)).join('') : cut.map(([hook, dots], n) => quarter(n ^ 1, 1 - hook, dots)).join('')}</svg>`}`;
    },
    dispose: off,
  };
}

/** A carved post. Tap it for its note, shake the bell in your hand, and hang it if they match. */
function post(body, send) {
  let act;
  let view;
  let key;
  const off = onTap(body, '[data-do]', node => {
    const what = node.dataset.do;
    if (what === 'tap') { chime(act.note); swinging(body.querySelector('[data-post]'), act.note); }
    if (what === 'shake') { chime(view.bell); swinging(body.querySelector('[data-bell]'), view.bell); }
    if (what === 'hung') { chime(act.hung); swinging(body.querySelector('[data-bell]'), act.hung); }
    if (what === 'hang' || what === 'round') send({ kind: what });
  });
  return {
    update(next, whole) {
      act = next;
      view = whole;
      const { carving, note, hung, sides } = act;
      const now = JSON.stringify([act, view.bell]);
      if (now === key) return;
      key = now;
      const holding = view.bell !== undefined;
      body.innerHTML = `<svg class="gp-stamp" data-post viewBox="0 0 100 100">${stampFrame}${carving ? `<rect class="gp-lit" x="${carving.corner % 2 ? 50 : 0}" y="${carving.corner > 1 ? 50 : 0}" width="50" height="50"/>${quarter(carving.corner, carving.hook, carving.dots)}` : ''}</svg>
        <div class="gp-side">${carving ? `<p>${CORNERS[carving.corner]}${carving.hook === undefined ? '' : `, hook ${carving.hook ? 'right' : 'left'}`}${carving.dots === undefined ? '' : `, ${carving.dots} dots`}</p>` : ''}
        ${sides ? '<button type="button" data-do="round">Go round</button>' : ''}${note === undefined ? '' : '<button type="button" data-do="tap">Tap the post</button>'}
        ${holding ? '<b class="gp-bell" data-bell>♪</b><button type="button" data-do="shake">Shake your bell</button><button type="button" class="nc-go" data-do="hang">Hang it here</button>' : ''}
        ${!holding && hung !== null && hung !== undefined ? '<b class="gp-bell" data-bell>♪</b><button type="button" data-do="hung">Ring this bell</button><button type="button" data-do="hang">Take it down</button>' : ''}</div>`;
    },
    dispose: off,
  };
}

/** Standing guard at a post in the first watch. */
function watch(body, send) {
  let act;
  body.innerHTML = '<div class="gp-side gp-middle"><p>Is this the bell on the TV?</p><b class="gp-bell" data-bell>♪</b><button type="button" data-do="tap">Tap for its note</button><button type="button" class="nc-go" data-do="alarm">It’s here!</button><p data-said></p></div>';
  const off = onTap(body, '[data-do]', node => { if (node.dataset.do === 'tap') { chime(act.note); swinging(body.querySelector('[data-bell]'), act.note); } else send({ kind: 'alarm' }); });
  return { update(next) { act = next; body.querySelector('[data-said]').textContent = act.wrong ? 'Nothing here.' : ''; }, dispose: off };
}

/** One listens and one hauls. `creak` knows which rope, and `haul` has the hands. */
function loose(body, send) {
  let key;
  const off = onTap(body, '[data-rope]', node => send({ kind: 'haul', n: Number(node.dataset.rope) }));
  return {
    update(act) {
      const now = JSON.stringify([act.rope, act.haul, act.left]);
      if (now !== key) {
        key = now;
        const name = n => act.ends[n].map(ring => ring + 1).sort((a, b) => a - b).join(' to ');
        body.innerHTML = `<svg class="gp-square" viewBox="0 0 100 100">${ropeLines(act, act.kind === 'creak' ? act.rope : act.haul)}${Array.from({ length: act.rings }, (_, ring) => { const [x, y] = spot(ring, act.rings); return `<g class="gp-ring"><circle cx="${x}" cy="${y}" r="6"/><text x="${x}" y="${y + 1.8}">${ring + 1}</text></g>`; }).join('')}</svg>
          <div class="gp-side">${act.rope === undefined ? '' : `<p>It creaks: ${name(act.rope)}</p>`}${act.kind === 'haul' ? `<p>Haul which rope?</p><div class="gp-row">${act.knots.map((_, n) => `<button type="button" data-rope="${n}" ${act.haul === n ? 'data-on' : ''}>${name(n)}</button>`).join('')}</div><i class="gp-bar"></i>` : ''}</div>`;
      }
      body.querySelector('.gp-bar')?.style.setProperty('--done', act.done);
    },
    dispose: off,
  };
}

export const GARDEN_PANELS = { ropes, seal, post, watch, creak: loose, haul: loose };
