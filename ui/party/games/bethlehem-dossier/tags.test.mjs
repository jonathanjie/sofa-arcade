import assert from 'node:assert/strict';
import test from 'node:test';
import { createTags } from './tags.mjs';

/** Every label is 80 by 20 pixels. */
function board(goal) {
  const nodes = [];
  const ownerDocument = { createElement: () => ({ style: {}, offsetWidth: 80, offsetHeight: 20, remove() { nodes.splice(nodes.indexOf(this), 1); } }) };
  const tags = createTags({ clientWidth: 1280, ownerDocument, append: node => nodes.push(node) });
  const draw = (list, frames = 40) => {
    for (let n = 0; n < frames; n++) {
      tags.begin();
      for (const [key, x, y, fixed] of list) tags.place(key, { x, y }, key, '', node => { node.name = key; }, fixed);
      tags.end(goal);
    }
    return Object.fromEntries(nodes.map(node => [node.name, Number(node.style.transform.match(/, (-?[\d.]+)px/)[1])]));
  };
  return Object.assign(draw, { nodes });
}

test('the Road sign and clerks clear even a wrapped objective on a small TV', () => {
  const draw = board({ offsetLeft: 20, offsetWidth: 160, scrollWidth: 160, offsetTop: 10, offsetHeight: 160 });
  draw([['road', 150, 122, true], ['jon', 140, 127], ['below', 140, 200]]);
  assert.deepEqual(draw.nodes.map(node => Number(node.style.transform.match(/translate\(([\d.]+)/)[1])), [228, 228, 140]);
});

test('labels in each other’s way stack, and the names of places stay put', () => {
  const feet = board()([['ana', 100, 200], ['well', 120, 205, true], ['ben', 110, 190], ['far', 400, 200]]);
  assert.deepEqual([feet.well, feet.far], [205, 200]);
  const stack = [feet.well, feet.ana, feet.ben].sort((a, b) => b - a);
  for (const n of [1, 2]) assert.ok(stack[n - 1] - stack[n] >= 20, `${stack}`);
  assert.ok(stack[2] > 140, 'and no higher than they must');
});

test('two clerks passing each other keep their places in the stack', () => {
  const draw = board();
  const before = draw([['ana', 100, 200], ['ben', 100, 198]]);
  const after = draw([['ana', 100, 198], ['ben', 100, 199]]);
  assert.equal(before.ana > before.ben, after.ana > after.ben);
  assert.deepEqual(Object.keys(draw([['ana', 100, 200]])), ['ana'], 'whoever leaves takes the label along');
});
