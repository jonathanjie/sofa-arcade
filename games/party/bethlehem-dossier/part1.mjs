/** Part one: Serve Herod. A stub until its jobs move here from part2.mjs. */
import { stationOf } from './core.mjs';

export function create(state) {
  Object.assign(state, { phase: 'jobs', p1: {} });
}
export const carryOver = ({ phase }) => ({ phase });
export const step = () => false;
export const operate = () => {};
export const stationOpen = (_state, { kind }) => kind === 'desk';
export const goals = ({ phase }) => ({ [phase]: false });
export const goalOf = ({ phase }) => [phase];
export const places = () => [];
export const aim = () => null;
export const project = (_state, player) => (player ? { act: player.at ? { kind: stationOf(player.at).kind } : null } : {});
