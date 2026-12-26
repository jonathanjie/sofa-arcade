/** Every hint: two that nudge, and a last one worked out from this game's own answers. Only somebody who opens the “?” reads one. */
import { firstMove } from './house-puzzles.mjs';
import { LOCKS, PLACES, SIGNS } from '../../../ui/party/games/nobody-got-past-us/maps.mjs';
import { flat, beamRoute, stepsApart } from './puzzles.mjs';

export const HINTS = Object.freeze({
  ropes: ['Start with the longest rope.', 'Count the good rings on each side. An odd number can’t pair up.'],
  seal: ['Look at your test print. What moved?', 'Cut everything the other way round, corners too.'],
  bells: ['Tap a post. Then shake a bell. Same or different?', 'A slow swing is a low bell. Walk under a bell to test it.'],
  fires: ['Watch the trees on the TV. When they lean, stop.', 'Light a torch at the hut. Stand still until the wind drops.'],
  gaps: ['Every rock is used, so big rocks need big gaps.', 'Rocks lift out again. Start with the biggest rock.'],
  watch: ['Stand at a post. Is that the bell on the TV?', 'Most troubles need two people. Shout for one more.'],
  last: ['Follow your gold arrow.', 'Everyone needs a hand on their own lock.'],
  beam: ['The shortest way is not the way.', 'Lift it clear of the pillar before you swing.'],
  knock: ['The wall upstairs knows these knocks.', 'Find the same three numbers. A crossed-out knock is never a friend.'],
  lane: ['Who can see the patrol?', 'Call from the roof. Each window hides its pin under the sound of boots.'],
  jar: ['What’s painted under each shelf?', 'Stack two of each kind. The bar needs the last space.'],
  ready: ['Follow your gold arrow.', 'Shut both halves of a window fast. Never stop on the ladder.'],
  count: ['Think back: who came in, and how many?', 'Say any number. The chalk people will tell you.'],
  shut: ['Your phone names your lock.', 'The bolt goes last.'],
  home: ['Your phone names your lock.', 'Open it, then go out by the street door.'],
});

const CORNERS = ['Top left', 'Top right', 'Bottom left', 'Bottom right'];
const place = id => PLACES[id].name.toLowerCase();
/** The route to the street door, said as a few moves. */
export function beamMoves(route) {
  const moves = [];
  for (let n = 1; n < route.length; n++) {
    const [from, to] = [route[n - 1], route[n]];
    const move = Math.abs(flat(to.a - from.a)) > 0.01 ? 'swing it' : to.x < from.x - 0.01 ? 'towards the street door' : to.x > from.x + 0.01 ? 'away from the street door' : to.z < from.z ? 'towards the back wall' : 'away from the back wall';
    if (moves.at(-1) !== move) moves.push(move);
  }
  return moves;
}

export const FULL_HINT = Object.freeze({
  ropes({ p1: { ropes: { answer, ends, rings } } }) {
    const has = pair => ends.some(([a, b]) => pair.includes(a) && pair.includes(b) && a !== b);
    const next = answer.find(pair => !has(pair));
    return next ? `Tie the ${stepsApart(...next, rings)}-knot rope from ${next[0] + 1} to ${next[1] + 1}.` : 'Every rope is right. Hold Pull together.';
  },
  seal({ p1: { seal: { answer, cut, done } } }) {
    if (done) return 'Take the seal to the stone and press it.';
    const corner = answer.findIndex(({ hook, dots }, n) => hook !== cut[n].hook || dots !== cut[n].dots);
    if (corner < 0) return 'Your cut is right. Print it.';
    const { hook, dots } = answer[corner];
    return `${CORNERS[corner]}: hook ${hook ? 'right' : 'left'}, ${dots || 'no'} ${dots === 1 ? 'dot' : 'dots'}.`;
  },
  bells({ p1: { bells: { posts, bells, hung } } }) {
    const wrong = Object.keys(posts).find(id => hung[id] === null || bells[hung[id]] !== posts[id]);
    if (!wrong) return 'Every bell is right. Walk under each one.';
    const used = Object.entries(hung).filter(([id, n]) => n !== null && bells[n] === posts[id]).map(([, n]) => n);
    const n = bells.findIndex((note, bell) => note === posts[wrong] && !used.includes(bell));
    return `Bell ${'ABCDE'[n]} goes to the ${place(wrong)} post.`;
  },
  fires: () => 'Take a torch from the hut to a dark fire. Stop walking each time the trees lean.',
  gaps: ({ p1: { gaps: { needs } } }) => `The gaps need ${Object.entries(needs).map(([id, need]) => `${place(id)} ${need}`).join(', ')}. Fill the smallest first.`,
  watch({ p1: { night } }) {
    const [trouble] = night.list;
    if (!trouble) return 'Wait at the posts. The next one is coming.';
    const at = place(trouble.place);
    if (!trouble.seen) return `Go to the ${at} post and press.`;
    return { goat: `At the ${at} path, one person blocks. Another walks behind the goat.`, fox: `At the ${at} path, one keeps the lamp on the fox. One opens the gap.`,
      fire: `At the ${at} fire, two people take turns to blow.`, rope: 'At the stone, one listens and one hauls the rope they name.' }[trouble.kind];
  },
  last: () => `The locks are: ${LOCKS[1].join(', ')}. Stand at yours and press.`,
  beam({ p3: { beam, room } }) {
    const route = beamRoute(beam, room, 0.05);
    const moves = route ? beamMoves(route).slice(0, 4) : ['back the way it came'];
    return `Move it ${moves.join(', then ')}.`;
  },
  knock({ p3: { knock, visits, next, wall, used } }) {
    if (!knock) return 'Wait at the door. Somebody will knock.';
    const { groups, friend } = visits[next];
    const said = `This one is ${groups.join('-')}.`;
    if (friend !== null) return `${said} It is on the wall. Open.`;
    return `${said} It is ${used.some(n => String(wall[n]) === String(groups)) ? 'crossed out' : 'not on the wall'}. Keep still.`;
  },
  lane({ p3 }) {
    if (!p3.seen) return 'Haul the ladder all the way up. Watch the patrol from the roof.';
    const next = p3.lane[p3.pinned];
    if (next === undefined) return 'All four pins are in.';
    return `Window ${next + 1} from the left. Close both halves, then slide the ${SIGNS[next]} pin.`;
  },
  jar({ p3: { jars } }) {
    const move = jars && firstMove(jars);
    return move ? `From the left, move the top pot on shelf ${move.from + 1} to shelf ${move.to + 1}.` : 'Pull the bar to the right.';
  },
  ready: () => 'Go where the gold rings are, press, and pull.',
  count: () => 'Say your best guess. A wrong one costs nothing.',
  shut: () => 'Follow your arrow, press, and pull once.',
  home: () => 'Open your lock, then walk to the street door.',
});
