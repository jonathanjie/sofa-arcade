/**
 * On devices without usable WebGL the scenery and figures are rendered ahead
 * of time by art/render-sets.mjs. All movement, clues and shots stay live.
 * Project in CSS pixels, like the 3D scenes, so tags and touch arrows agree.
 */
import { LOOKS } from '../../looks.mjs';
import { VIEW, phoneTall } from '../bethlehem-dossier/view.mjs';
import { readStyle, writeStyle } from '../bethlehem-dossier/wardrobe.mjs';
import { BOARD, STAMPS, roleSpot } from './garden-scene.mjs';
import { stampFace } from './garden-signs.mjs';
import { BELL_AT, BELL_HIGH, COURSE, DISC, gapAt } from './garden-world.mjs';
import { drawSign } from './house-art.mjs';
import { CHALK, WINDOWS, chalkPeople } from './house-build.mjs';
import { houseShot, SIGNS, shotAt } from './house-scene.mjs';
import { canDrawLobby, standing } from './lobby.mjs';
import { BEAM, FIRES, FRIEND_SPOTS, GARDEN, LOCKS, SETS, UPSTAIRS, mapOf } from './maps.mjs';
import { ENDING_AT, firstLight, QUAKE_AT, recoil } from './timeline.mjs';

const { cos, sin, PI, SQRT1_2, SQRT2, max, min, abs } = Math;
const down = VIEW[1] * SQRT1_2;
const up = VIEW[0] * SQRT2;
const clamp = x => min(1, max(0, x));
const GOLD = '#ffdb81';
const coats = LOOKS.map((_, look) => writeStyle(readStyle(look)));

export function createIllustrated(canvas, part, { follow = false } = {}) {
  const document = canvas.ownerDocument;
  const pen = canvas.getContext('2d', { alpha: false });
  const garden = part === 1;
  const set = garden ? 'garden' : 'house';
  const images = {};
  const crew = new Map();
  const dressed = new Map();
  let portraitFrame, disposed = false;
  // Reuse the TV lineup for custom clothes. An arriving phone might have to
  // take a new portrait, so never ask for sixteen in a single frame.
  function costume(look, style) {
    if (!style || style === coats[look]) return;
    const entry = dressed.get(look);
    if (entry?.style === style) return entry.picture;
    if (portraitFrame || !canDrawLobby(document)) return;
    portraitFrame = requestAnimationFrame(() => {
      portraitFrame = null;
      if (disposed) return;
      let picture;
      try { picture = standing(document, look, style); } catch { /* Keep the standard coat. */ }
      dressed.set(look, { style, picture });
    });
  }
  let width = 1, height = 1, unit = 1, clock = 0, still = false, focus;
  let map = mapOf(part);
  let side = 0, shake = 0, ending = false;
  let tally;
  const sheet = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
  const stamp = sheet(384, 192);
  const chalk = garden ? null : sheet(1024, 400);
  stampFace(stamp.getContext('2d'), 384, 192);
  const load = name => {
    const image = images[name] ??= Object.assign(document.createElement('img'), { src: `/assets/party/nobody-got-past-us/set-${name}.webp` });
    return image.complete && image.naturalWidth ? image : null;
  };
  function prepare() { load(set); load('crew'); load(garden ? 'tirzah' : 'friends'); if (!garden) load('barred'); }
  prepare();

  function point(x, y, z) {
    const [cx, cy, cz] = focus;
    return {
      x: width * (0.5 + side) + ((x - cx - z + cz) * SQRT1_2 + shake) * unit,
      y: height / 2 + ((x - cx + z - cz) * down - (y - cy) * up) * unit,
    };
  }
  const project = (x, z, lift = 0) => point(x, map.heightAt(x, z) + lift, z);

  function frame(view, seconds, self, zoom) {
    const aspect = width / height;
    const name = garden || follow ? null : shotAt(view);
    let next;
    if (follow && self) {
      const [x, z] = map.lookAt(self.x, self.z);
      next = [x, map.heightAt(self.x, self.z) + (garden ? 0.7 : 0.6), z, phoneTall(aspect) / zoom];
    } else if (garden) next = [...GARDEN.centre, max(20.6, 35 / aspect)];
    else if (name) {
      next = [...houseShot(name, view, still)];
      if (LOCKS[3].includes(name)) next[1] -= next[3] * 0.17;
      next[3] *= max(1, 1.6 / aspect);
    } else next = view.stage === 'play' ? [4.3, 2, 10.6, max(17.4, 30.6 / aspect)] : [...SETS.house.centre, max(17.2, 24 / aspect)];
    const tracking = follow && focus && Math.hypot(focus[0] - next[0], focus[2] - next[2]) < 6;
    const glide = ending && view.stage === 'ending' && view.t < ENDING_AT.here;
    const ease = !still && (tracking || glide) ? 1 - Math.exp(-9 * seconds) : 1;
    ending = view.stage === 'ending';
    focus = ease === 1 ? next : next.map((value, i) => focus[i] + (value - focus[i]) * ease);
    unit = height / focus[3];
    side = garden && !follow && view.stage === 'play' ? BOARD : 0;
    shake = view.stage === 'quake' && view.t > QUAKE_AT.shake && !still ? sin(clock * 72) * 0.17 : 0;
  }

  function scenery(name, t) {
    const image = load(name);
    if (!image) return false;
    if (name === 'tomb' || name === 'lane') {
      const scale = max(width / image.naturalWidth, height / image.naturalHeight);
      const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
      pen.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
      if (name === 'tomb') {
        // Follow the two cloths in the cropped painting, even on wide screens.
        const pass = firstLight(t, still);
        const x = width / 2 + (pass * 0.2 - 0.06) * w;
        const y = height / 2;
        pen.save();
        pen.globalCompositeOperation = 'screen';
        light({ x, y }, h * 0.34 / unit, '#ffe4a065');
        pen.restore();
      }
    } else {
      const { centre, tall } = SETS[set];
      const { x, y } = point(...centre);
      const h = tall * unit, w = h * image.naturalWidth / image.naturalHeight;
      pen.drawImage(image, x - w / 2, y - h / 2, w, h);
      // The garden continues into night beyond the torches. On wide TVs
      // the camera offset can bring the edge of the painting into view.
      if (garden) for (const hand of [-1, 1]) {
        const edge = x + hand * w / 2;
        if (edge < -1 || edge > width + 1) continue;
        const fade = pen.createLinearGradient(edge, 0, edge - hand * unit * 2, 0);
        fade.addColorStop(0, '#05080f'); fade.addColorStop(1, '#05080f00');
        pen.fillStyle = fade;
        pen.fillRect(edge + hand, 0, -hand * (unit * 2 + 1), height);
      }
    }
    return true;
  }
  function stroke(a, b, colour, weight) {
    pen.strokeStyle = colour;
    pen.lineWidth = max(1, weight * unit);
    pen.beginPath(); pen.moveTo(a.x, a.y); pen.lineTo(b.x, b.y); pen.stroke();
  }
  function disc({ x, y }, r, colour, ratio = 1) {
    pen.fillStyle = colour; pen.beginPath();
    pen.ellipse(x, y, unit * r, unit * r * ratio, 0, 0, PI * 2); pen.fill();
  }
  function ring(at, r, colour, done = 1) {
    pen.strokeStyle = colour;
    pen.lineWidth = max(1.5, unit * 0.078);
    pen.beginPath(); pen.ellipse(at.x, at.y, unit * r, unit * r * VIEW[1], 0, -PI / 2, PI * (2 * done - 0.5)); pen.stroke();
  }
  function lettering(at, text, size = 0.46, colour = '#ffedc1') {
    Object.assign(pen, { font: `bold ${max(10, size * unit)}px Georgia`, textAlign: 'center', textBaseline: 'middle', lineJoin: 'round', strokeStyle: '#150f0d', lineWidth: max(2, unit * 0.09), fillStyle: colour });
    pen.strokeText(text, at.x, at.y); pen.fillText(text, at.x, at.y);
  }
  function light(at, radius, colour) {
    const glow = pen.createRadialGradient(at.x, at.y, 0, at.x, at.y, unit * radius);
    glow.addColorStop(0, colour); glow.addColorStop(1, '#ff901100');
    disc(at, radius, glow);
  }
  function fire(at, scale) {
    const flicker = scale * (0.92 + sin(clock * 13 + at.x) * 0.08);
    light(at, flicker * 2.5, '#ff902a9c');
    disc(at, 0.26 * flicker, '#ff8a24', 1.8);
    disc(at, 0.16 * flicker, '#ffffb1', 1.7);
  }
  function item(id, at, carried = false) {
    if (id.startsWith('rock')) {
      const size = Number(id.at(-1)) || 1;
      const r = 0.2 + size * 0.055;
      disc(at, r, '#272836', 0.85);
      disc({ ...at, y: at.y - unit * 0.08 }, r, '#818595', 0.8);
      lettering(at, size, 0.39);
    } else if (id.startsWith('bell')) {
      disc(at, 0.26, '#351d10', 1.2);
      lettering(at, 'ABCDE'[Number(id.slice(4))] ?? '•', 0.43, GOLD);
    } else if (id.startsWith('torch')) fire(at, 0.62);
    else disc(at, carried ? 0.22 : 0.3, '#dc3932');
  }

  function actor({ x, z, look, style, w, d, i, friend, guide }, self) {
    const at = project(x, z);
    const hue = LOOKS[look].colour;
    const direction = sin(d) - cos(d) < 0 ? -1 : 1;
    const pace = w && !still ? sin(clock * 15 + look) : 0;
    const size = unit * (follow ? 2.04 : 2.22);
    disc(at, 0.53, '#04051385', 0.48);
    if (!ending && (!friend || guide >= 0)) ring(at, self ? 0.65 : 0.52, guide >= 0 ? LOOKS[guide].colour : hue);
    if (self) {
      light(project(x, z, 0.8), 1.55, '#ffdfa242');
      ring(at, 0.76, '#ffffdb');
    }
    const custom = !friend && costume(look, style);
    const sprite = custom || load(friend ? garden ? 'tirzah' : 'friends' : 'crew');
    if (sprite) {
      pen.save();
      pen.translate(at.x, at.y - abs(pace) * size * 0.035);
      pen.scale(direction, 1);
      pen.rotate(pace * 0.055);
      const solo = custom || (garden && friend);
      const sw = sprite.width / (solo ? 1 : 8), sh = sprite.height / (solo ? 1 : 2);
      pen.drawImage(sprite, solo ? 0 : sw * (look % 8), solo ? 0 : sh * Math.floor(look / 8), sw, sh, -size * 150 / 560, -size * 543 / 560, size * 300 / 560, size);
      pen.restore();
    } else {
      disc(project(x, z, 0.74), 0.38, hue, 1.65);
      disc(project(x, z, 1.48), 0.32, '#d49869');
    }
    if (i) item(i, { x: at.x + direction * 0.37 * unit, y: at.y - 0.86 * unit }, true);
  }

  function people(view, seconds, self) {
    const active = new Set();
    const list = view.people.map(data => {
      active.add(data.look);
      const last = crew.get(data.look);
      const ease = !last || still || self?.look === data.look || Math.hypot(data.x - last.x, data.z - last.z) > 2 ? 1 : 1 - Math.exp(-14 * seconds);
      const shown = ease === 1 ? data : { ...data, x: last.x + (data.x - last.x) * ease, z: last.z + (data.z - last.z) * ease };
      crew.set(data.look, shown);
      return shown;
    });
    for (const look of crew.keys()) if (!active.has(look)) crew.delete(look);
    if (garden && view.tirzah) {
      const [x, z, d] = view.tirzah;
      list.push({ x, z, d, look: 4, friend: true });
    } else if (!garden) {
      const walking = new Set();
      for (const [x, z, d, seat, guide] of view.friends ?? []) {
        walking.add(seat);
        list.push({ x, z, d, look: seat, friend: true, guide, w: true });
      }
      for (let n = 0, k = 0; n < FRIEND_SPOTS.length && k < view.inside; n++) {
        if (walking.has(n)) continue;
        const [x, z] = FRIEND_SPOTS[n];
        const startled = view.stage === 'ending' && view.t > ENDING_AT.light + n * 45;
        const back = startled && !still ? recoil(view.t, n) * 0.16 : 0;
        list.push({ x: x - back, z, d: startled || x <= 6 ? 2 : -1, look: n, friend: true });
        k++;
      }
    }
    const depth = p => p.x + p.z + (self?.look === p.look && !p.friend ? 100 : 0);
    for (const p of list.sort((a, b) => depth(a) - depth(b))) actor(p, !p.friend && self?.look === p.look);
  }

  function rings(view, prompt) {
    if (view.stage !== 'play') return;
    const marked = new Set();
    for (const id of [...view.places, ...(prompt ? [prompt] : [])]) {
      if (marked.has(id)) continue;
      marked.add(id);
      let at;
      if (id.startsWith('beam') && view.beam) {
        const [x, z, a] = view.beam;
        const d = id === 'beam0' ? -2.3 : 2.3;
        at = project(x + d * sin(a), z + d * cos(a));
      } else {
        const spot = roleSpot(id, view.trouble ?? []) ?? map.stations.find(spot => spot.id === id) ?? view.items?.find(spot => spot.id === id);
        if (spot) at = project(spot.x, spot.z);
      }
      if (at) ring(at, id === prompt ? 1.04 + sin(clock * 5) * 0.08 : 0.76, id === prompt ? '#fffdef' : '#ffc447cf');
    }
  }

  function night(view) {
    const { wind, trouble = [], ropes } = view;
    for (const [n, { x, z }] of FIRES.entries()) {
      if (view.fires?.[n] === '1') fire(project(x, z, 0.56), 1);
    }
    if (wind) for (let n = 0; n < 40; n++) {
      const k = (clock * (wind === 1 ? 0.25 : 0.7) + n * 0.309) % 1;
      const at = project(3 + (n * 7.7 % 23) - k * 3, 1 + (n * 3.96 % 14) + k * 2, 0.65 + sin(PI * k) * 0.35);
      stroke(at, { x: at.x + unit * (wind === 1 ? 0.17 : 0.64), y: at.y + 0.07 * unit }, wind === 1 ? '#eecc7baa' : '#fff7cabb', 0.047);
    }
    const peg = (n, count) => {
      const a = n * PI * 2 / count;
      return point(DISC.x + sin(a) * 1.27, DISC.y + cos(a) * 1.08, DISC.z + 0.16);
    };
    if (ropes) {
      for (const [a, b] of ropes.ends) if (a != null && b != null) stroke(peg(a, ropes.rings), peg(b, ropes.rings), '#e9bd7a', 0.075);
      if (view.locks[0] !== '1') {
        for (let n = 0; n < ropes.rings; n++) disc(peg(n, ropes.rings), 0.085, ropes.rusted?.includes(n) ? '#b04432' : GOLD);
      }
    }
    if (view.sealed || view.locks[1] === '1') disc(project(DISC.x, DISC.z + 0.25, DISC.y), 0.24, '#c23123');
    for (const [id, , sizes] of view.gaps ?? []) {
      const [x, z] = gapAt(id);
      let count = 0;
      for (const size of sizes) {
        const at = project(x, z, (count + size / 2) * COURSE);
        disc(at, 0.58, '#414253', size * 0.25);
        disc({ ...at, y: at.y - 0.06 * unit }, 0.52, '#818190', size * 0.2);
        count += size;
      }
    }
    for (const [id, bell, tested] of view.hung ?? []) {
      if (bell === null) continue;
      const at = project(...BELL_AT[id], BELL_HIGH);
      item('bell' + bell, at);
      if (tested != null) lettering({ ...at, x: at.x + 0.41 * unit }, tested ? '✓' : '×', 0.5, tested ? GOLD : '#ff8076');
    }
    for (const { id, x, z } of view.items ?? []) item(id, project(x, z, 0.34));
    for (const { x, z, k, done, lit, fox = 0 } of trouble) {
      const at = project(x, z);
      ring(at, 0.95, '#ef563b'); ring(at, 0.95, GOLD, done);
      if (k === 'goat' || k === 'fox') {
        const goat = k === 'goat';
        const hue = goat ? '#ede1c8' : '#e6793e';
        // The horns and pointed ears are visible even on a small screen.
        const body = project(x, z, goat ? 0.52 : 0.34);
        body.x += unit * fox * 0.65;
        const head = { x: body.x - unit * 0.36, y: body.y - unit * 0.22 };
        for (const s of [-1, 1]) {
          const leg = { x: body.x + unit * 0.24 * s, y: body.y };
          stroke(leg, { x: leg.x + sin(clock * 8) * 0.05 * unit * s, y: at.y }, '#ac8666', 0.1);
          stroke(head, { x: head.x + unit * 0.15 * s, y: head.y - unit * (goat ? 0.45 : 0.31) }, goat ? '#bbaa87' : hue, 0.095);
        }
        if (!goat) stroke(body, { x: body.x + 0.8 * unit, y: body.y - 0.22 * unit }, hue, 0.18);
        disc(body, 0.46, hue, 0.55); disc(head, 0.22, hue);
        disc({ x: head.x - 0.08 * unit, y: head.y - 0.05 * unit }, 0.035, '#24160b');
        if (lit) light(at, 1.5, '#ffd16b8c');
      }
    }
  }

  /** Paint a plane in the world by projecting its corners. */
  function face(points, colour) {
    pen.fillStyle = colour;
    pen.beginPath();
    points.forEach(({ x, y }, n) => pen[n ? 'lineTo' : 'moveTo'](x, y));
    pen.closePath(); pen.fill();
  }
  /** The table can be behind the pillar on one floor plan and in front on another. */
  function furniture(room) {
    const blocks = room.map(([x, z, w, d], n) => ({ x, z, w, d, table: n === 1 }));
    for (const { x, z, w, d, table } of blocks.sort((a, b) => (a.x + a.z) - (b.x + b.z))) {
      const corners = (h, halfX, halfZ, dx, dz) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => point(x + dx + a * halfX, h, z + dz + b * halfZ));
      const block = (lo, hi, wide, deep, top, right, left, dx = 0, dz = 0) => {
        const low = corners(lo, wide / 2, deep / 2, dx, dz);
        const high = corners(hi, wide / 2, deep / 2, dx, dz);
        face([low[1], low[2], high[2], high[1]], right);
        face([low[2], low[3], high[3], high[2]], left);
        face(high, top);
      };
      face(corners(0, w * 0.56, d * 0.56, 0.12, 0.12), '#33130361');
      if (table) {
        const across = w > d;
        for (const a of [-1, 1]) for (const b of [-1, 1]) {
          const leg = h => point(x + a * (w / 2 - 0.12), h, z + b * (d / 2 - 0.12));
          stroke(leg(0), leg(0.65), '#572811', 0.1);
        }
        for (let n = -1; n <= 1; n++) block(0.61, 0.7, across ? w : w / 3, across ? d / 3 : d, n ? '#b16b37' : '#d5904b', '#5b2c19', '#794225', across ? 0 : n * w / 3, across ? n * d / 3 : 0);
        const dish = (offset, h) => point(x + (across ? offset : 0), h, z + (across ? 0 : offset));
        disc(dish(-0.5, 0.82), 0.21, '#6b3821', 0.6);
        disc(dish(-0.5, 0.91), 0.16, '#a5994f', 0.5);
        disc(dish(0, 0.9), 0.13, '#783715', 1.5);
        disc(dish(0, 1.09), 0.09, '#dc955a', 0.5);
        disc(dish(0.48, 0.8), 0.15, '#e3ac77', 0.55);
      } else {
        block(0, 0.23, w, d, '#ca965e', '#69462e', '#976841');
        for (let n = 0; n < 5; n++) block(0.24 + n * 0.36, 0.58 + n * 0.36, w - 0.12, d - 0.12, '#583b28', n % 2 ? '#775434' : '#71482c', n % 2 ? '#bd8654' : '#cf9c67');
        block(2.04, 2.19, w, d, '#edc68e', '#765133', '#bf8751');
        ring(point(x + w / 2, 1.13, z), 0.13, '#724427');
      }
    }
  }
  function house(view, barred) {
    const { room = [], shades = '', locks, pins, beam, ready, phase } = view;
    furniture(room);
    if (beam) {
      const [x, z, a, up] = beam;
      const level = up ? (barred || locks[0] === '1' ? 1.02 : phase === 'count' ? 3.15 : 2.36) : view.people.some(p => p.b === 'beam') ? 0.86 : 0.2;
      const end = s => point((up ? 0.27 : x) + s * sin(up ? 0 : a), level, z + s * cos(up ? 0 : a));
      const start = end(-BEAM.length / 2), finish = end(BEAM.length / 2);
      stroke(start, finish, '#432512', 0.47); stroke(start, finish, '#b67236', 0.3);
      for (const s of [-1, 1]) stroke(end(s * 2.12), end(s * 2.32), '#39262a', 0.44);
    }
    WINDOWS.forEach((x, n) => {
      const closed = shades[n] === '1' || locks[2] === '1';
      if (!barred && (closed || shades[n] === '2')) {
        const right = closed ? x + 0.63 : x;
        face([[x - 0.63, 0.65], [right, 0.65], [right, 1.94], [x - 0.63, 1.94]].map(([u, h]) => point(u, UPSTAIRS + h, 0.09)), '#482619');
        stroke(project(x, 0.12, 0.65), project(x, 0.12, 1.93), '#170d09', 0.065);
      }
      if (!barred && (pins?.[n] === '1' || locks[2] === '1')) stroke(project(x - 0.42, 0.14, 1.22), project(x + 0.42, 0.14, 1.22), '#ddac5b', 0.085);
      const at = project(x, 0.2, 2.12);
      disc(at, 0.44, '#bb8648'); disc(at, 0.39, '#281308');
      drawSign(pen, n, at.x, at.y, unit * 0.31);
    });
    if (!barred && (ready?.[1] === '1' || locks[1] === '1')) {
      const tilt = locks[1] === '1' ? 0 : 0.13;
      stroke(project(7.9, 8.16, 1.02 + tilt), project(8.92, 8.16, 1.02 - tilt), '#e19950', 0.19);
    }
    if (view.knocking) light(project(0.18, 12.5, 0.15), 1.1, '#e2dbffb0');
    if (!barred && locks[4] === '1') {
      const door = (x, h) => point(x, UPSTAIRS + h, 7.15);
      for (let x = 10; x < 12; x += 0.25) {
        face([door(x, 0), door(x + 0.25, 0), door(x + 0.25, 1.73), door(x, 1.73)], x % 0.5 ? '#51331d' : '#6f4424');
      }
      for (const h of [0.31, 1.37]) stroke(door(10, h), door(12, h), '#311a13', 0.13);
      stroke(door(11, 0), door(11, 1.73), '#150c09', 0.05);
      stroke(door(10.48, 0.86), door(11.52, 0.86), '#daa460', 0.16);
    }
    if (view.tally > 0 || phase === 'count' || view.stage === 'ending') {
      if (tally !== view.tally) {
        tally = view.tally;
        chalkPeople(chalk.getContext('2d'), chalk.width, chalk.height, tally);
      }
      const { z0, z1, high, low } = CHALK;
      const a = point(0.1, high, z1), b = point(0.1, high, z0), c = point(0.1, low, z1);
      pen.save();
      pen.transform((b.x - a.x) / chalk.width, (b.y - a.y) / chalk.width, 0, (c.y - a.y) / chalk.height, a.x, a.y);
      pen.fillStyle = '#29170f'; pen.fillRect(0, 0, chalk.width, chalk.height);
      pen.drawImage(chalk, 0, 0); pen.restore();
    }
  }

  function stamps(view) {
    if (view.stage !== 'play' || view.phase === 'home' || view.phase === 'count') return;
    LOCKS[part].forEach((lock, n) => {
      const at = point(...(garden ? STAMPS[lock] : SIGNS[n]));
      if (view.locks[n] === '1') {
        const r = unit * (follow ? 0.56 : 0.77);
        pen.drawImage(stamp, at.x - r, at.y - r / 2, r * 2, r);
      } else if (view.ready?.[n] === '1') lettering(at, '✓', 0.62, '#fff8ea');
    });
  }
  return {
    prepare,
    resize(w, h, ratio) {
      width = max(1, w); height = max(1, h);
      const dpi = min(2, ratio || 1);
      canvas.width = Math.round(width * dpi); canvas.height = Math.round(height * dpi);
      pen.setTransform(dpi, 0, 0, dpi, 0, 0);
    },
    setStill(value) { still = value; },
    clerkAt: look => crew.get(look),
    project,
    draw(view, seconds, { self, prompt, zoom = 1 } = {}) {
      if (!still) clock += seconds;
      const { stage, t } = view;
      const quake = stage === 'quake';
      if (quake) load('tomb');
      if (stage === 'ending') load('lane');
      map = mapOf(part, view.room);
      frame(view, seconds, self, zoom);
      pen.fillStyle = '#05080f'; pen.fillRect(0, 0, width, height);
      const tomb = quake && t >= QUAKE_AT.still;
      if (tomb || stage === 'past') {
        crew.clear();
        if (!scenery(tomb ? 'tomb' : 'lane', t)) return false;
      } else {
        const barred = !garden && (stage === 'ending' || view.locks === '11111') && scenery('barred');
        if (!barred && !scenery(set)) return false;
        if (garden) night(view); else house(view, barred);
        rings(view, prompt);
        people(view, seconds, self);
        stamps(view);
      }
      if (quake) {
        const amount = tomb ? 1 - clamp((t - QUAKE_AT.still) / 1750) : clamp((t - QUAKE_AT.shake - 500) / 2200);
        pen.fillStyle = `rgba(255,249,219,${amount})`; pen.fillRect(0, 0, width, height);
      } else if (stage === 'ending' && t >= ENDING_AT.light) {
        const amount = clamp((t - ENDING_AT.light) / 2200);
        // Keep the faces legible after the first rush of light.
        const settle = clamp((t - ENDING_AT.peace) / 3500);
        light({ x: width, y: height * 0.3 }, width / unit * 1.4, `rgba(255,250,222,${amount * (1 - settle * 0.56)})`);
      }
      return true;
    },
    dispose() {
      disposed = true;
      if (portraitFrame) cancelAnimationFrame(portraitFrame);
      crew.clear(); dressed.clear();
      canvas.width = canvas.height = 1;
    },
  };
}
