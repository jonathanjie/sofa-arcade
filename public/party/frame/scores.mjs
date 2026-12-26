/** Short rounds. Each group of four bars states a call, answers it, and leaves
 * the last beat open for the game. The first number in a voicing is the bass. */
const chords = {
  G: [43,55,59,62,67], D: [50,54,57,62,66], C: [48,55,60,64,67],
  e: [40,55,59,64,67], a: [45,57,60,64,69], b: [47,54,59,62,66],
  F: [41,53,57,60,65], A: [45,57,61,64,69],
};

// Tempo, lead colour, chords, melody (scale degrees in the written chord),
// offbeat plucks, frame drum. No metrical attacks against the tug caller.
const parts = {
  'tap-race': [146,'lute','GCDGGeaD','1342',[.5,1.5,2.5,3.5],[0,2,2.75]],
  'dont-wake-lala': [78,'felt','eaeDbCeD','3121',[1.5,3],[]],
  'dust-bunny-sumo': [107,'bass','aFCGaFea','2131',[.75,2.5],[0,1.5,2,3.5]],
  'wall-of-paddles': [132,'bell','eCbDeGaD','2413',[.5,1.75,2.5,3.75],[0,1,2,3]],
  'tug-of-yarn': [82,'viol','GCGeCaDG','1232',[],[]],
  'snack-stack': [113,'woodwind','CFGCaFDC','3214',[1,2.5,3],[0,2]],
  'whiteout-drift': [138,'lute','beGDbGAD','4212',[.75,1.5,2.75],[0,.75,2.5]],
  'balloon-bop': [101,'flute','GaeCGCDG','1432',[1,2.75],[0,3]],
  'timber-rush': [124,'pizzicato','DCGDGaDG','2312',[.5,1,2.5,3],[0,1.75,2]],
  'head-hop': [127,'felt','CaFGCeFG','3142',[.75,1.5,3.25],[0,1.5,3]],
  'paper-skies': [95,'flute','DGeAbeAD','2134',[.5,2,3.5],[]],
};
const call = [[0,.7],[.75,.23],[1.5,.86],[2.75,.8]];
const answer = [[.5,.42],[1,.46],[2,1.35]];
const glide = [[0,1.38],[1.5,.48],[2.5,1.34]];

export function roundScore(id) {
  if (!Object.hasOwn(parts, id)) return null;
  const [bpm, voice, changes, shape, offbeats, drum] = parts[id];
  const bars = Array.from(changes.repeat(2), (key, bar) => {
    const chord = chords[key];
    const notes = [];
    const add = (instrument, pitch, beat, duration, level) => notes.push({ instrument, pitch, beat, duration, level });
    const cadence = bar % 4 === 3;
    const quiet = id === 'dont-wake-lala';
    const pad = id === 'paper-skies' || id === 'tug-of-yarn';
    if (pad || quiet) {
      add('viol', chord[0], 0, 3.76, .046);
      add('viol', chord[2], .17, 3.55, .027);
      if (voice === 'viol') {
        add('viol', chord[3], .32, 3.47, .025);
        return notes;
      }
    } else {
      add('bass', chord[0], 0, .9, .086);
      if (!cadence) add('bass', chord[0] + 7, 2, .54, .056);
    }
    for (const beat of drum) if (!cadence || beat < 2) add('frame', 36, beat, .45, beat ? .046 : .083);
    offbeats.forEach((beat, i) => {
      if (!cadence || beat < 2) add('pizzicato', chord[1 + (i + bar) % 3], beat, Math.min(.46, 4 - beat), quiet ? .022 : .04);
    });
    // Leave room for the rest of the band to answer in the second half.
    if (bar >= 8 && !cadence && !quiet && !pad) {
      add('viol', chord[2], .12, 3.32, .027);
      add('lute', chord[3], 3.5, .44, .039);
    }
    const line = pad || quiet ? glide : bar % 2 ? answer : call;
    line.forEach(([beat, duration], i) => {
      if (cadence && i > 0) return;
      const degree = cadence ? 1 : Number(shape[((bar >= 8 ? 3 - i : i) + bar % 2) % 4]);
      const pitch = chord[degree] + (voice === 'bass' ? 0 : 12);
      const lead = bar >= 8 && bar % 2 && !quiet ? (voice === 'felt' ? 'flute' : 'felt') : voice;
      add(lead, pitch, beat, cadence ? 1.8 : duration, (quiet ? .047 : .081) * (i === 0 ? 1 : .82));
    });
    return notes.sort((a,b) => a.beat - b.beat);
  });
  return { SCORE: { title: id.split('-').join(' '), bpm, bars, beatsPerBar: 4 }, eventsForBar: index => bars[index % bars.length] };
}

/** Four games whose TV snapshots carry the impact rather than a sound hook. */
export function contact(view, prior) {
  const now = view.scene, old = prior?.scene;
  if (!now || !old || prior.round !== view.round || prior.gameId !== view.gameId || view.phase !== 'playing') return;
  switch (view.gameId) {
    case 'head-hop': return now.players?.some(p => p.hits > old.players?.find(q => q.id === p.id)?.hits) ? 'hop' : null;
    case 'timber-rush': return now.trees?.some(p => p.logs > old.trees?.find(q => q.id === p.id)?.logs) ? 'chop' : null;
    case 'balloon-bop': return now.event && now.event.id !== old.event?.id ? 'bop' : null;
    case 'paper-skies': {
      const event = now.events?.at(-1);
      if (event && event.id > (old.events?.at(-1)?.id ?? 0)) return ['sun','crown','pop'].includes(event.kind) ? 'collect' : 'wind';
      break;
    }
  }
}
