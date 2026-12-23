/**
 * A plain drawing of either map on a 2D canvas, from the same corner as the real one. garden-scene.mjs and house-scene.mjs use it until their
 * 3D scenes are built, and its functions are the ones those scenes must have too. See README.md beside the rules.
 */
import { LOOKS } from '../../looks.mjs';
import { VIEW, phoneTall } from '../bethlehem-dossier/view.mjs';
import { mapOf } from './maps.mjs';

const { SQRT1_2, SQRT2 } = Math;
const across = (x, z) => (x - z) * SQRT1_2;
const upward = (x, z, lift) => VIEW[0] * SQRT2 * lift - VIEW[1] * SQRT1_2 * (x + z);

/** `paint(tools, view, map)` draws what belongs to one place, between the ground and the people. */
export function createPlainScene(canvas, { follow = false, ground, line, paint }) {
  const context = canvas.getContext('2d');
  let size = { width: 1, height: 1, ratio: 1 };
  let unit = 1;
  let origin = [0, 0];
  let map = mapOf(1);
  const people = new Map();
  const project = (x, z, lift = 0) => ({
    x: size.width / 2 + (across(x, z) - origin[0]) * unit, y: size.height / 2 - (upward(x, z, lift + map.heightAt(x, z)) - origin[1]) * unit,
  });
  function shape(points, colour, stroke) {
    context.beginPath();
    points.forEach(([x, z, lift], n) => { const at = project(x, z, lift); if (n) context.lineTo(at.x, at.y); else context.moveTo(at.x, at.y); });
    context.closePath();
    if (colour) { context.fillStyle = colour; context.fill(); }
    if (stroke) { context.strokeStyle = stroke; context.lineWidth = 1; context.stroke(); }
  }
  const tools = {
    context, project, shape,
    box([x0, z0, x1, z1], tall, colour) {
      shape([[x1, z0, 0], [x1, z1, 0], [x1, z1, tall], [x1, z0, tall]], colour, line);
      shape([[x0, z1, 0], [x1, z1, 0], [x1, z1, tall], [x0, z1, tall]], colour, line);
      shape([[x0, z0, tall], [x1, z0, tall], [x1, z1, tall], [x0, z1, tall]], colour, line);
    },
    dot(x, z, lift, radius, colour) { const at = project(x, z, lift); context.beginPath(); context.arc(at.x, at.y, radius * unit, 0, Math.PI * 2); context.fillStyle = colour; context.fill(); },
    ring(x, z, radius, colour, width = 3) {
      const at = project(x, z, 0.02);
      context.beginPath();
      context.ellipse(at.x, at.y, radius * unit, radius * unit * VIEW[1], 0, 0, Math.PI * 2);
      Object.assign(context, { strokeStyle: colour, lineWidth: width });
      context.stroke();
    },
    text(x, z, lift, words, colour = '#e8eefc') {
      const at = project(x, z, lift);
      Object.assign(context, { font: `700 ${Math.max(13, unit * 0.5)}px sans-serif`, textAlign: 'center', fillStyle: colour });
      context.fillText(words, at.x, at.y);
    },
  };
  return {
    /** `people` are everyone to draw, and `self` is the one a phone follows. */
    draw(view, seconds, { self, zoom = 1 } = {}) {
      map = mapOf(view.part, view.room);
      const [wide, deep] = map.size;
      const aspect = size.width / size.height;
      if (follow && self) {
        const [x, z] = map.lookAt(self.x, self.z);
        unit = size.height / phoneTall(aspect) * zoom;
        origin = [across(x, z), upward(x, z, 0.8 + map.heightAt(x, z))];
      } else {
        unit = Math.min(size.width / ((wide + deep) * SQRT1_2 + 2), size.height / ((wide + deep) * SQRT1_2 * VIEW[1] + 4));
        origin = [across(wide / 2, deep / 2), upward(wide / 2, deep / 2, 0.6)];
      }
      context.setTransform(size.ratio, 0, 0, size.ratio, 0, 0);
      context.fillStyle = '#05080f';
      context.fillRect(0, 0, size.width, size.height);
      shape([[0, 0, 0], [wide, 0, 0], [wide, deep, 0], [0, deep, 0]].map(([x, z]) => [x, z, -map.heightAt(x, z)]), ground, line);
      for (const id of view.places ?? []) { const station = map.stations.find(place => place.id === id); if (station) tools.ring(station.x, station.z, 0.8, '#f0b03c'); }
      paint(tools, view, map);
      for (const { x, z, id } of view.items ?? []) {
        const tall = id.startsWith('rock') ? Number(id.at(-1)) : 1;
        tools.box([x - 0.25, z - 0.25, x + 0.25, z + 0.25], tall * 0.28, id.startsWith('rock') ? '#8d93a3' : '#c79a3c');
      }
      people.clear();
      for (const person of [...view.people].sort((a, b) => a.x + a.z - b.x - b.z)) {
        people.set(person.look, person);
        const colour = LOOKS[person.look].colour;
        tools.box([person.x - 0.2, person.z - 0.2, person.x + 0.2, person.z + 0.2], 1.1, colour);
        tools.dot(person.x, person.z, 1.35, 0.26, '#c08a60');
        if (person.i) tools.text(person.x, person.z, 1.9, { torch: 'torch', bell: 'bell', stamp: 'seal' }[person.i] ?? person.i.replace('rock', 'rock '), '#ffd98a');
      }
    },
    /** Where a place on the ground is in the picture, `lift` above it. */
    project,
    /** The person as last drawn, or undefined. */
    clerkAt: look => people.get(look),
    resize(width, height, ratio = 1) { size = { width, height, ratio }; Object.assign(canvas, { width: Math.round(width * ratio), height: Math.round(height * ratio) }); },
    prepare() {}, setStill() {}, isLost: () => false, cost: () => ({ calls: 0, triangles: 0 }), dispose() {},
  };
}
