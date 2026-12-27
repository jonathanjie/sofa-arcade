import assert from 'node:assert/strict';
import test from 'node:test';
import { BREEDS, catStyle, isStyle, outfitName, surprise, togglePiece, withBreed, writeStyle } from './wardrobe.mjs';

test('every breed can wear any mix of the three pieces and keep it on a different collar', () => {
  const accepted = new Set();
  for (let breed = 0; breed < BREEDS.length; breed++)
    for (const neck of [0, 1, 2, 3])
      for (const head of [0, 4, 5, 6])
        for (const glasses of [false, true]) {
          const style = writeStyle(breed, neck, head, glasses);
          assert.ok(isStyle(style));
          accepted.add(style);
          // Players can dress in any order. Replacing a breed also keeps the outfit.
          let picked = writeStyle((breed + 1) % BREEDS.length);
          for (const item of [glasses && 7, head, neck]) if (item) picked = togglePiece(picked, item);
          assert.equal(withBreed(picked, breed), style);
          const outfit = catStyle(0, style);
          assert.deepEqual(outfit, { breed, coat: outfit.coat, neck, head, glasses, custom: true });
          for (let look = 1; look < 16; look++) assert.deepEqual(catStyle(look, style), outfit);
          assert.equal(togglePiece(style, 0), writeStyle(breed));
          assert.equal(outfitName(style).split(' · ').length, 1 + !!head + !!neck + glasses);
        }
  assert.equal(accepted.size, 256);
  const rolls = new Set();
  const current = '6257';
  for (let i = 0; i < 255; i++) rolls.add(surprise(current, () => (i + 0.5) / 255));
  accepted.delete(current);
  assert.deepEqual(rolls, accepted);
});

test('styles cannot stack duplicate items, borrow a clerk, or overwrite a legacy coat', () => {
  for (const value of [
    null,
    {},
    1234,
    undefined,
    '01234567',
    '0',
    '42 ',
    '42\n',
    '28',
    '00x',
    '123',
    '7155',
    '12477',
    '207',
    '675',
    '40a',
  ]) {
    assert.equal(isStyle(value), false);
    for (let look = 0; look < 16; look++) {
      const outfit = catStyle(look, value);
      assert.equal(outfit.coat, look);
      assert.equal(outfit.custom, false);
    }
  }
  assert.equal(togglePiece('7157', 3), '7357');
  assert.equal(togglePiece('7357', 5), '737');
  assert.equal(togglePiece('737', 3), '77');
  assert.equal(togglePiece('77', 7), '70');
});
