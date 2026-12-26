/** Test crew only. Turn through the slips using the same actions as a phone. */
import { project } from './guardroom.mjs';

export function guardInputs(state) {
  if (state.stage !== 'play' || state.part !== 2) return [];
  const { p2, phase } = state;
  if (p2.pause) return [];
  const inputs = [];
  for (const player of state.players) {
    const { guard } = project(state, player);
    let input;
    const { hand } = guard;
    if (phase === 'witness') {
      if (!guard.vote) input = { kind: 'guardVote', a: guard.lines.findIndex(s => s.includes('slept')), b: guard.lines.findIndex(s => s.includes('faces')) };
    } else if (phase === 'shards') {
      const choices = guard.free.filter(n => (n < 8) !== (hand < 8));
      if (guard.peek && String(guard.piece.cuts) === String(guard.peek.cuts)) input = { kind: 'guardJoin', hand, other: guard.other };
      else input = { kind: 'guardTurn', hand, other: choices[(choices.indexOf(guard.other) + 1) % choices.length] };
    } else {
      const i = guard.piece.words.findIndex((word, index) => word !== guard.copy[(hand < 8 ? 0 : 2) + index]);
      input = i < 0 ? { kind: 'guardTurn', hand: guard.mate, other: 16 } : { kind: 'guardInk', hand, word: i + (hand < 8 ? 0 : 2) };
    }
    if (input) inputs.push({ playerId: player.id, input });
  }
  return inputs;
}
