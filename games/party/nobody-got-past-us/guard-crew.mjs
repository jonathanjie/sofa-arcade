/** Test crew only. Turn through the slips using the same actions as a phone. */
import { project } from './guardroom.mjs';

// Solve from the three entries on the TV and the five claims on a phone.
export function challenge(ledger, lines) {
  const slip = watch => ledger.find(row => row.words[0] === watch);
  const first = slip('First watch'), second = slip('Second watch'), last = slip('Last watch');
  const pair = first.letter + ' and ' + second.letter;
  const [, name, job, post] = first.words;
  const [, name2, job2, post2] = second.words;
  const trueLines = [
    ...ledger.map(({ letter, words }) => letter + ' was the ' + words[0].toLowerCase() + '.'),
    ...[first, second].map(({ letter }) => letter + ' came before ' + last.letter + '.'),
    pair + (name === name2 ? ' bear the same name.' : ' bear different names.'),
    pair + (post === post2 ? ' name the same post.' : ' name different posts.'),
    job === job2 ? 'Both early watches show the same job.' : 'We ' + job + ' before we ' + job2 + '.',
  ];
  const wrong = lines.map((_, i) => i).filter(i => !trueLines.includes(lines[i]));
  if (wrong.length !== 2) throw Error('Expected two false claims');
  return { kind: 'guardAlibi', a: wrong[0], b: wrong[1] };
}

export function guardInputs(state) {
  if (state.stage !== 'play' || state.part !== 2) return [];
  const { p2, phase } = state;
  if (p2.pause) return [];
  const inputs = [];
  for (const player of state.players) {
    const { guard } = project(state, player);
    let input;
    const { hand } = guard;
    if (phase === 'alibi') {
      if (!guard.vote) input = challenge(project(state).guard.ledger, guard.lines);
    } else if (phase === 'witness') {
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
