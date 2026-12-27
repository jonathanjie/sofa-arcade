// A chorus of cats mustn't interrupt the phone animation or drown out
// Mei's latest beat or the festival bell between snapshots. Keep
// sequence order so the TV still plays each sound once.
export function latest(events, limit) {
  if (events.length <= limit) return events;
  const receiver = events.find((e) => e.kind === 'receiver');
  const beat = events.findLast((e) => e.kind === 'gong' || e.kind.startsWith('drum'));
  const bell = events.findLast((e) => e.kind === 'parade' || e.kind === 'light');
  let spare = events.length - limit;
  return events.filter((e) => {
    if (!spare || e === receiver || e === beat || (limit >= 3 && e === bell)) return true;
    spare--;
    return false;
  });
}

export function noise(s, where, kind, word = '', ms = 1250, who = null) {
  const x = Math.round(where.x),
    z = Math.round(where.z);
  s.events.push({ n: ++s.next, t: s.t, x, z, kind, word, ms, who: who ?? where.id ?? null });
  s.events = latest(s.events, 12);
}
export function say(s, p, words, length = 2300) {
  p.say = words;
  p.until = s.t + length;
}
export function trick(s, c, bit, label, where = c) {
  if (s.tricks & bit) return;
  s.tricks |= bit;
  // A toy in flight can still finish a shared trick after its cat has left.
  if (c) c.pranks++;
  noise(s, where, 'trick', label, 2300, c?.id);
}

export function removeItem(s, item, point, where = 'ground') {
  const cat = s.cats.find((c) => c.item === item.key);
  if (cat) cat.item = '';
  for (const p of s.people) if (p.carry === item.key) p.carry = '';
  Object.assign(item, { where, by: '', x: point.x, z: point.z, at: s.t });
}
