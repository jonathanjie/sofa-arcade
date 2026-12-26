/** The friends in the house. Nobody has a name or a face, and no screen counts them. */
import * as THREE from '../../vendor/three.module.min.js';
import { LOOKS } from '../../looks.mjs';
import { createClerk } from '../bethlehem-dossier/people.mjs';
import { smooth } from '../bethlehem-dossier/kit.mjs';
import { FRIEND_SPOTS, STAIR, UPSTAIRS } from './maps.mjs';
import { SITTING, TABLE } from './house-build.mjs';
import { ENDING_AT } from './timeline.mjs';

/** Figure, skin, hair, hair colour, beard, headwear, clothes, extra, as in wardrobe.mjs. The last two are Cleopas and the one who walked with him. */
export const STYLES = ['31541410', '12103300', '03310314', '13101100', '32543400', '02200310', '10212204', '34102300', '01310314', '11103410', '22540324', '14101300', '03400004', '12214200', '31603410', '02310310'];
/** Undyed wool: the crew keep the bright colours to themselves. */
const WOOL = [[0.42, 0.3, 0.19], [0.36, 0.33, 0.27], [0.3, 0.24, 0.2], [0.46, 0.38, 0.25], [0.27, 0.27, 0.28], [0.4, 0.27, 0.2]];
const TURN = (from, to, amount) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * amount;
const MIDDLE = [(TABLE.x0 + TABLE.x1) / 2, (TABLE.z0 + TABLE.z1) / 2];
const DOORWAY = [(STAIR.x0 + STAIR.x1) / 2, STAIR.z0];

/** Take most of the dye out of somebody's clothes. */
export function weather(group, n) {
  const [r, g, b] = WOOL[n % WOOL.length];
  group.traverse(({ isSkinnedMesh, geometry }) => {
    const colour = isSkinnedMesh && geometry.attributes.color;
    if (!colour) return;
    for (let i = 0; i < colour.count; i++) {
      const [x, y, z] = [colour.getX(i), colour.getY(i), colour.getZ(i)];
      const [high, low] = [Math.max(x, y, z), Math.min(x, y, z)];
      // Skin, hair and leather are brown already, and keep their colour. Everything else becomes wool.
      const tone = high ? (y - z) / Math.max(1e-4, x - z) : 0;
      const brown = x > y && y > z && tone > 0.18 && tone < 0.62 && high - low > high * 0.35 && high - low < high * 0.93;
      const bright = x * 0.3 + y * 0.55 + z * 0.15;
      const light = bright / (0.55 + bright * 1.1);
      const much = brown ? 0 : 0.88;
      colour.setXYZ(i, x + (r * light - x) * much, y + (g * light - y) * much, z + (b * light - z) * much);
    }
    colour.needsUpdate = true;
  });
}

/** `scale` is as large as the crew are drawn. `light` is where the light comes from at the end. */
export function createFriends(scene, { close, scale, light }) {
  const people = new Map();
  const halo = new THREE.RingGeometry(0.38, 0.49, 24).rotateX(-Math.PI / 2);
  // A pale circle marks an arrival. Walk beside them and it takes your colour.
  function guideRing(friend, look, time) {
    if (!friend.ring) {
      friend.ring = new THREE.Mesh(halo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
      friend.ring.position.y = 0.046;
      friend.group.add(friend.ring);
    }
    const { ring } = friend;
    ring.visible = true;
    ring.material.color.set(look >= 0 ? LOOKS[look].colour : '#fae9cb');
    ring.material.opacity = look >= 0 ? 1 : 0.48 + 0.14 * Math.sin(time * 4);
    ring.scale.setScalar(look >= 0 ? 1.15 : 0.9);
  }
  function remove(friend) {
    scene.remove(friend.group);
    friend.ring?.material.dispose();
    friend.dispose();
  }
  function person(n) {
    let friend = people.get(n);
    if (!friend) {
      const clerk = createClerk((n * 5 + 3) % 16, { close, style: STYLES[n % STYLES.length] });
      weather(clerk.group, n);
      clerk.group.scale.setScalar(scale);
      scene.add(clerk.group);
      friend = { ...clerk, n, turn: null };
      people.set(n, friend);
    }
    friend.seen = true;
    return friend;
  }
  function pose(friend, x, y, z, turn, seconds, rate) {
    friend.turn = friend.turn === null || !rate ? turn : TURN(friend.turn, turn, smooth(rate, seconds));
    friend.group.position.set(x, y, z);
    friend.group.rotation.y = friend.turn;
  }
  return {
    /** `heightAt` is the map's own. */
    update({ inside = 0, friends = [], knocking, stage, t, phase }, heightAt, seconds, clock, still) {
      for (const friend of people.values()) friend.seen = false;
      const startled = stage === 'ending' ? t - ENDING_AT.light : -1;
      const later = phase === 'home' && stage === 'play';
      const walking = new Set(friends.map(([, , , seat]) => seat));
      for (let n = 0, seated = 0; seated < inside && n < FRIEND_SPOTS.length; n++) {
        if (walking.has(n)) continue;
        seated++;
        const [x, z] = FRIEND_SPOTS[n];
        const friend = person(n);
        if (friend.ring) friend.ring.visible = false;
        const sits = SITTING.includes(n);
        // They sit round the table and look at each other. A knock turns every head to the door, and the light turns them for good.
        const [tx, tz] = startled > n * 45 ? light : knocking ? DOORWAY : n % 3 === 1 && !sits ? DOORWAY : MIDDLE;
        const turn = Math.atan2(tx - x, tz - z);
        const jumps = startled > 250 + n * 60;
        const back = jumps && !still ? Math.min(1, (startled - 250 - n * 60) / 500) * 0.16 : 0;
        pose(friend, x - Math.sin(turn) * back, UPSTAIRS, z - Math.cos(turn) * back, turn, still ? 9 : seconds, sits && startled < 0 ? 2.2 : 5);
        const badge = jumps ? 'caught' : sits ? (later && n % 2 ? 'scales' : 'desk') : later && n % 2 ? 'help' : null;
        friend.update({ walking: false, badge: badge === 'scales' ? 'desk' : badge, item: null }, seconds, clock + (later ? n : 0), still);
      }
      friends.forEach(([x, z, d, seat, guide]) => {
        const friend = person(seat);
        guideRing(friend, guide, still ? 0 : clock);
        if (friend.at && Math.hypot(friend.at[0] - x, friend.at[1] - z) < 1.5) { const ease = smooth(14, seconds); friend.at[0] += (x - friend.at[0]) * ease; friend.at[1] += (z - friend.at[1]) * ease; } else friend.at = [x, z];
        pose(friend, friend.at[0], heightAt(...friend.at), friend.at[1], d, seconds, 12);
        friend.update({ walking: true, badge: null, item: null }, seconds, clock, still);
      });
      for (const [key, friend] of people) if (!friend.seen) { remove(friend); people.delete(key); }
    },
    dispose() { for (const friend of people.values()) remove(friend); people.clear(); halo.dispose(); },
  };
}
