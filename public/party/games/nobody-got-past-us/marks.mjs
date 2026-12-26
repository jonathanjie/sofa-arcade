/** Which of the Dossier's icons stands for each lock, badge and thing to carry. */
import { icon } from '../bethlehem-dossier/icons.mjs';
import { LOCKS } from './maps.mjs';

const ICONS = {
  ropes: 'thread', seal: 'star', bells: 'bell', fires: 'torch', gaps: 'stone', beam: 'heave', back: 'door', shutters: 'window', hatch: 'hills', bolt: 'key',
  post: 'stone', hut: 'torch', fire: 'torch', gap: 'stone', stone: 'star', bell: 'bell', torch: 'torch', rock: 'stone', stamp: 'star', creak: 'thread', haul: 'thread', hand: 'help',
  lookout: 'hills', win: 'window', pin: 'key', jar: 'jar',
  block: 'help', lamp: 'lamp', open: 'help', feed: 'torch', shield: 'help', door: 'knock', wall: 'scroll', tally: 'abacus', ready: 'heave', shut: 'key', well: 'jar', knock: 'knock',
};
/** The icon for a kind, or a plain mark for anything without one. */
export const markFor = kind => icon(ICONS[kind?.match(/^[a-z]+/)?.[0]] ?? 'put');
/** The five locks of this part, for `paintMarks`: 2 once shut and 1 once ready. */
export const lockMarks = ({ part, locks, ready = '' }) => LOCKS[part].map((lock, n) => [ICONS[lock], locks[n] === '1' ? 2 : ready[n] === '1' ? 1 : 0]);
