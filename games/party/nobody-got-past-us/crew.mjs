/**
 * A crew for the tests, who really play: they walk with the stick, press the button and work the panels, and nothing else.
 * Each goes where their own gold arrow points. They know the answers from the host, as if everyone shouted well.
 * Nothing here ships with the game.
 */
import { BEAM, GARDEN, handleSpot, handles, houseMap } from '../../../ui/party/games/nobody-got-past-us/maps.mjs';
import { atOnce } from './watch.mjs';
import { numberOf, stationsOf, wayTo } from './core.mjs';
import * as garden from './garden.mjs';
import * as house from './house.mjs';
import { guardInputs } from './guard-crew.mjs';
import { firstMove } from './house-puzzles.mjs';
import { beamRoute, fillGaps, flat, stepsApart } from './puzzles.mjs';
import { nobodyGotPastUs as game } from './rules.mjs';

const TICK = 50;
const REST = { kind: 'move', x: 0, y: 0 };
/** The stick that walks along the map's own axes. */
const stickFor = (dx, dz) => ({ kind: 'move', x: (dx - dz) * 0.707, y: (dx + dz) * 0.707 });
const sum = list => list.reduce((total, n) => total + n, 0);

export function createPerson(room, id) {
  /** Where this one stands in the list now, because people come and go. */
  let n = 0;
  let route = null;
  let bound = null;
  let sat = 0;
  let seat = null;
  let beamWay = null;
  let looseUntil = 0;
  /** The end of the beam that turned out to be the wrong one. */
  let noWay = null;
  /** The next post to listen at. */
  let tryPost = null;
  const me = () => room.state.players.find(player => player.id === id);
  const map = () => (room.state.part === 1 ? GARDEN : houseMap(room.state.p3.room));

  /** One tick of walking to a spot. Plans once, and again when stuck or sent elsewhere. */
  function walkTo(spot, reach = 0.3) {
    const at = me();
    const key = `${spot.x.toFixed(1)},${spot.z.toFixed(1)}`;
    if (Math.hypot(spot.x - at.x, spot.z - at.z) < reach) { route = null; return REST; }
    if (!route || bound !== key || room.ticks % 100 === n * 5) { route = wayTo(map(), at, spot); bound = key; }
    if (!route) return stickFor(...unit(spot.x - at.x, spot.z - at.z));
    while (route.length > 1 && Math.hypot(route[0][0] - at.x, route[0][1] - at.z) < 0.25) route.shift();
    return stickFor(...unit(route[0][0] - at.x, route[0][1] - at.z));
  }
  const unit = (x, z, most = 1) => { const long = Math.hypot(x, z); return long < 1e-6 ? [0, 0] : [x / long * most, z / long * most]; };

  function panel(view) {
    const { state } = room;
    const { act } = view;
    const first = act.kind !== 'tally' && state.players.find(({ at }) => at === me().at).id === id;
    switch (act.kind) {
      case 'ropes': {
        if (!act.ends.flat().includes(null)) return act.on ? null : { kind: 'hold', on: true };
        if (!first || room.ticks % 6) return null;
        const { answer } = state.p1.ropes;
        for (const pair of answer) {
          const half = act.ends.findIndex((ends, rope) => act.knots[rope] === stepsApart(...pair, act.rings) && pair.includes(ends[0]) && ends[1] === null);
          if (half >= 0) return { kind: 'tie', n: half, end: 1, ring: pair.find(ring => ring !== act.ends[half][0]) };
          if (act.ends.some(ends => ends[0] === pair[0] && ends[1] === pair[1])) continue;
          return { kind: 'tie', n: act.ends.findIndex((ends, rope) => ends[0] === null && act.knots[rope] === stepsApart(...pair, act.rings)), end: 0, ring: pair[0] };
        }
        return null;
      }
      case 'seal': {
        // "The ropes are ready! One more to pull."
        if (state.p1.ropes.shortMs !== undefined && !state.p1.locks.ropes.shut && state.players.length < 4) return { kind: 'leave' };
        const read = new Set(state.players.flatMap(({ rub }) => Object.keys(rub)));
        if (read.size < 4) return state.players.length === 1 ? { kind: 'leave' } : null;
        const { answer } = state.p1.seal;
        const corner = act.cut.findIndex(([hook, dots], i) => hook !== answer[i].hook || dots !== answer[i].dots);
        return corner < 0 ? { kind: 'print' } : { kind: 'cut', corner, ...answer[corner] };
      }
      case 'post':
        if (view.bell !== undefined) return act.note === view.bell && act.tested !== 1 ? { kind: 'hang' } : { kind: 'leave' };
        return sat > 40 ? { kind: 'leave' } : null;
      case 'watch': {
        if (state.p1.night.list.some(({ seen, place }) => !seen && place === act.place) && sat > 20) return { kind: 'alarm' };
        // Too few to stand at every post, so they try another.
        if (state.players.length < 7 && sat > 100 && state.p1.night.list.some(({ seen }) => !seen)) { tryPost = state.p1.night.list.find(({ seen }) => !seen).place; return { kind: 'leave' }; }
        // The first few hurry to trouble, and the rest go on watching.
        return n < 2 * atOnce(state.players.length, state.p1.night.n) && view.trouble.length && sat > 20 ? { kind: 'leave' } : null;
      }
      case 'haul': { const { rope } = state.p1.night.list.find(({ kind }) => kind === 'rope'); return act.haul === rope ? null : { kind: 'haul', n: rope }; }
      // In a small group, one of them lets go and runs to the door.
      case 'beam': return n === 0 && state.p3.knock && state.players.length < 4 ? { kind: 'act' } : carry(act);
      case 'door': {
        const { knock, visits, next } = state.p3;
        const say = knock && knock.ms > 2_500 ? (visits[next].friend === null ? 'still' : 'open') : 'none';
        if (say === 'none' && state.players.length < 4 && !knock && sat > 20) return { kind: 'leave' };
        return say === (act.say ?? 'none') ? null : { kind: 'answer', say };
      }
      case 'wall': return sat > 40 && (state.players.length <= 2 || !state.p3.knock) ? { kind: 'leave' } : null;
      case 'jar': return first && room.ticks % 12 === 0 ? { kind: 'jar', ...firstMove(act.jars) } : null;
      case 'lookout': return sat > 45 ? { kind: 'leave' } : null;
      case 'pin':
        if (act.roof >= 2 && state.p3.lane[act.done] === act.n && sat > 10) return { kind: 'pin', n: act.n };
        return sat > 30 ? { kind: 'leave' } : null;
      case 'ready': return room.ticks % 15 ? null : { kind: 'drag' };
      case 'shut': return room.ticks % 15 || act.wait ? null : { kind: 'drag' };
      case 'tally': return act.shown === null && act.mine === null && room.ticks % 40 === n ? { kind: 'count', n: state.p3.tally - Number(n === 1) } : null;
      default: return null;
    }
  }

  /** Carry one end of the beam along a route that has room for shaking hands. */
  function carry(act) {
    const { beam, room: things } = state3();
    const mine = numberOf(me().at);
    const reach = (BEAM.length - 1) / 2;
    // Alone, Tirzah's end is the hinge.
    const hinge = act.alone ? (mine ? -reach : reach) : null;
    // Wedged: everyone backs off the same way for a second, then looks again.
    if (beamWay?.stuck > 40 && !act.alone) { looseUntil = room.state.elapsedMs + 1_000; beamWay = null; }
    if (room.state.elapsedMs < looseUntil) { const way = Math.floor(room.state.elapsedMs / 1_500) * 2.4; return stickFor(Math.cos(way), Math.sin(way)); }
    if (!beamWay || beamWay.mine !== mine || beamWay.stuck > 60) {
      const way = [0.16, 0.08, 0.03].map(spare => beamRoute(beam, things, spare, hinge)).find(Boolean);
      if (!way && !act.alone) { looseUntil = room.state.elapsedMs + 1_000; return REST; }
      if (!way) { noWay = mine; return { kind: 'leave' }; }
      beamWay = { mine, way, stuck: 0, last: { ...beam } };
    }
    const gap = target => Math.hypot(target.x - beam.x, target.z - beam.z) + Math.abs(flat(target.a - beam.a)) * 2;
    while (beamWay.way.length > 1 && gap(beamWay.way[0]) < 0.14) beamWay.way.shift();
    beamWay.stuck = gap(beamWay.last) < 0.01 ? beamWay.stuck + 1 : 0;
    beamWay.last = { ...beam };
    const [target] = beamWay.way;
    const turn = flat(target.a - beam.a);
    if (act.alone) {
      const still = Math.abs(turn) > 0.05;
      if (Boolean(act.still) !== still) return { kind: 'tirzah', still };
      if (!still) return stickFor(...unit(target.x - beam.x, target.z - beam.z, Math.min(1, gap(target) * 3)));
    }
    const along = act.alone ? (mine ? reach : -reach) : handles(state3().count)[mine];
    const from = handleSpot(beam, along);
    const to = act.alone ? handleSpot({ ...beam, x: beam.x + hinge * (Math.sin(beam.a) - Math.sin(beam.a + turn)), z: beam.z + hinge * (Math.cos(beam.a) - Math.cos(beam.a + turn)), a: beam.a + turn }, along)
      : handleSpot({ ...target, a: beam.a + turn }, along);
    // Thumbs are never quite right.
    const [dx, dz] = [(to.x - from.x) * 4, (to.z - from.z) * 4];
    const slip = Math.sin(room.ticks / 9 + n * 2) * 0.2;
    const long = Math.max(1, Math.hypot(dx, dz));
    return stickFor((dx * Math.cos(slip) - dz * Math.sin(slip)) / long, (dx * Math.sin(slip) + dz * Math.cos(slip)) / long);
  }
  const state3 = () => room.state.p3;

  return function act() {
    const { state } = room;
    const view = room.view(id);
    n = state.players.findIndex(player => player.id === id);
    if (state.stage === 'job') return view.job.mine ? null : { kind: 'take' };
    if (state.stage !== 'play' || view.you.out || view.you.auto) return null;
    // A thumb that was down when somebody sat must lift before it walks again.
    if (view.you.at !== seat) { seat = view.you.at; sat = 0; if (!seat) beamWay = null; return REST; }
    sat++;
    if (!seat && me().release) return REST;
    if (view.act) return panel(view);
    if (seat) {
      // A lamp follows its fox. At a low fire, breathe when it is your turn, and not faster than a person can.
      if (view.you.b === 'lamp') return { kind: 'move', x: Math.max(-1, Math.min(1, view.trouble.find(({ id: own }) => seat.endsWith(`-${own}`))?.fox ?? 0)), y: 0 };
      return view.prompt?.label === 'Blow!' && room.ticks % 8 === 0 ? { kind: 'act' } : null;
    }
    // Trees that lean mean stop. The TV shows them first.
    if (view.you.i === 'torch' && game.projectForTv(state).wind) return REST;
    let goal = view.aim;
    // The lookout can name the whole route out loud before climbing down.
    if (view.aim?.startsWith?.('win') && state.p3.seen) goal = `win${state.p3.lane[state.p3.pinned]}`;
    if (view.aim?.startsWith?.('beam') && noWay !== null) goal = `beam${1 - noWay}`;
    if (view.you.i?.startsWith('rock')) {
      // Everyone agrees aloud which gap this one is for.
      const { needs, filled } = state.p1.gaps;
      const ids = [view.you.item, ...(state.p1.tirzah.task?.lock === 'gaps' ? state.p1.tirzah.task.items : []), ...state.players.filter(({ item }) => item?.startsWith('rock') && item !== view.you.item).map(({ item }) => item), ...state.floor.filter(({ id: item }) => item.startsWith('rock')).map(({ id: item }) => item)];
      const places = Object.keys(needs);
      const fit = fillGaps(ids.map(item => Number(item.at(-1))), places.map(place => needs[place] - sum(filled[place].map(item => Number(item.at(-1))))));
      if (fit) goal = `gap-${places[fit[0]]}`;
    }
    if (tryPost) { const free = !state.players.some(({ at }) => at === `post-${tryPost}`); if (free && state.phase.startsWith('watch') && state.p1.night.list.some(({ seen, place }) => !seen && place === tryPost)) goal = `post-${tryPost}`; else tryPost = null; }
    if (!goal && view.you.i && !view.prompt?.busy && room.ticks % 20 === 0) return { kind: 'act' };
    if (!goal) return REST;
    const spot = Array.isArray(goal) ? { x: goal[0], z: goal[1] } : stationsOf(state, state.part === 1 ? garden : house).find(station => station.id === goal);
    if (!spot) return REST;
    const loose = Array.isArray(goal) && state.floor.find(item => Math.hypot(item.x - spot.x, item.z - spot.z) < 0.02);
    const wanted = loose ? loose.id : spot.id;
    if (wanted && view.prompt?.id === wanted && !view.prompt.busy && room.ticks % 4 === 0) return { kind: 'act' };
    return walkTo(spot);
  };
}

/** Everyone in one game. `packets` holds the largest phone packet seen. */
export function createCrew(count, seed) {
  const roster = Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `Name number ${i + 1}`.slice(0, 16), look: i, style: '12103101' }));
  const room = { state: game.createRound(roster, seed), ticks: 0, packets: 0, log: [], times: {} };
  room.view = id => game.projectForPhone(room.state, id);
  const people = new Map(roster.map(({ id }) => [id, createPerson(room, id)]));
  room.join = player => { room.state = game.addPlayer(room.state, player); people.set(player.id, createPerson(room, player.id)); };
  room.step = (extra = []) => {
    const { state } = room;
    const inputs = [];
    const moves = state.part === 2 ? guardInputs(state)
      : state.players.map(({ id }) => ({ playerId: id, input: people.get(id)?.() }));
    for (const { playerId, input } of moves) {
      if (!input) continue;
      const clean = game.normalizeInput(input);
      if (!clean) throw new Error(`Refused ${JSON.stringify(input)}`);
      inputs.push({ playerId, input: clean });
    }
    // Whoever holds the TV reads each page for a second.
    if (state.stage === 'story' && state.pageMs > 1_000) inputs.push({ host: true, playerId: null, input: game.normalizeHostInput({ kind: 'page', n: state.turn, skip: false }) });
    const before = `${state.stage} ${state.part} ${state.phase}`;
    const { n } = state.news;
    room.state = game.step(state, [...inputs, ...extra], TICK);
    room.ticks++;
    const now = `${room.state.stage} ${room.state.part} ${room.state.phase}`;
    if (now !== before) room.times[now] ??= room.ticks * TICK / 1000;
    if (room.state.news.n !== n) room.log.push([Math.round(room.ticks / 20), room.state.news.kind, room.state.news.text]);
    const { players } = room.state;
    if (players.length) {
      const view = room.view(players[room.ticks % players.length].id);
      room.packets = Math.max(room.packets, Buffer.byteLength(JSON.stringify(view)));
      game.projectForTv(room.state);
    }
    // Now and then the host restarts, because a saved game carries on from anywhere.
    if (room.ticks % 200 === 0) room.state = JSON.parse(JSON.stringify(room.state));
  };
  /** Play until `done`, or give up after `ms` of the host's time. */
  room.play = (done = state => state.over, ms = 40 * 60_000) => {
    for (let t = 0; t < ms && !done(room.state); t += TICK) room.step();
    return done(room.state);
  };
  return room;
}
