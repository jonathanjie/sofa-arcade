/** Bold one-colour icons, shared by both screens. Always pair them with words on a phone. */
const paths = {
  desk: '<path d="M4 20c6-1 12-6 16-16-7 1-13 6-14 13l-2 3Zm4-5 6-6" />',
  scales: '<path d="M12 3v17M7 20h10M4 7h16M4 7l-3 7h6L4 7Zm16 0-3 7h6l-3-7Z" />',
  lamp: '<path d="M3 13h13l5-3c0 6-4 9-9 9s-8-2-9-6Zm5 6v2h8v-2M11 9c-2-2 0-4 1-6 2 2 3 4 1 6Z" />',
  archive: '<path d="M6 4h12v16H6zM4 4h16M4 20h16M9 9h6M9 13h6" />',
  dial: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v5M20 16l-4.500-2.500M4 16l4.500-2.500"/>',
  window: '<path d="M5 21V10a7 7 0 0 1 14 0v11ZM12 3v18M5 13h14"/>',
  abacus: '<path d="M4 3v18M20 3v18M4 7h16M4 12h16M4 17h16"/><path d="M8 5v4M11 5v4M15 10v4M8 15v4M16 15v4" stroke-width="3.400"/>',
  lookout: '<path d="M2 12c5-8 15-8 20 0-5 8-15 8-20 0Z"/><circle cx="12" cy="12" r="3"/>',
  press: '<path d="M12 2v6M7 4h10M5 8h14v4H5zM7 12v5M17 12v5M3 17h18v4H3z"/>',
  study: '<path d="M4 18V8l4 4 4-7 4 7 4-4v10ZM4 21h16"/>',
  key: '<circle cx="7" cy="12" r="4"/><path d="M11 12h10M17 12v4M21 12v3"/>',
  great: '<circle cx="7" cy="12" r="4"/><path d="M11 12h10M17 12v4M21 12v3"/>',
  heave: '<path d="M12 2v13M7 10l5 5 5-5M5 21h14"/>',
  door: '<path d="M6 11V8a6 6 0 0 1 12 0v3M4 11h16v10H4zM12 15v3" />',
  open: '<path d="M6 11V8a6 6 0 0 1 11-3M4 11h16v10H4zM12 15v3" />',
  help: '<path d="M7 21v-8L4 9l2-1 3 3V4h2v6-7h2v7-6h2v7-5h2v9l-2 6Z" />',
  caught: '<path d="M12 3v11M12 18v2.500" />',
  letter: '<path d="M3 6h18v13H3zM3 6l9 8 9-8" />',
  bag: '<path d="M9 8 7 4h10l-2 4M9 8h6c4 4 6 13 0 13H9C3 21 5 12 9 8Z" />',
  scroll: '<path d="M6 4h12v16H6zM4 4h16M4 20h16" />',
  boots: '<path d="M8 3h7v10l6 4v4H8zM8 17h7" />',
  aim: '<path d="M5 3l14 9-14 9 4-9Z" fill="currentColor"/>',
  put: '<path d="M12 4v12M6 11l6 6 6-6M4 21h16" />',
  sun: '<circle cx="12" cy="12" r="5"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2"/>',
  moon: '<path d="M16 3a9 9 0 1 0 5 13A8 8 0 0 1 16 3Z"/>',
  star: '<path d="m12 2 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z"/>',
  fish: '<path d="M2 12c4-7 11-7 15 0-4 7-11 7-15 0Zm15 0 5-5v10ZM7 11v.500"/>',
  jar: '<path d="M8 3h8M9 3v4c-6 4-5 11-1 14h8c4-3 5-10-1-14V3M5 13h14"/>',
  box: '<path d="M3 8l9-4 9 4v9l-9 4-9-4ZM3 8l9 4 9-4M12 12v9"/>',
  shaft: '<path d="M3 14h18v7H3zM6 14V4M18 14V4M4 4h16M12 4v5a2 2 0 1 1-2 2"/>',
  crank: '<circle cx="10" cy="14" r="7"/><path d="M3 14h14M10 7v14M10 14l7-9M14 3l6 4"/>',
  mould: '<path d="M4 21V11a8 8 0 0 1 16 0v10ZM9 21v-5a3 3 0 0 1 6 0v5M2 21h20"/>',
  shard: '<path d="M3 6l13-2 5 8-7 8-9-2 2-5Z"/>',
  stone: '<path d="M7 10h10l3 11H4ZM9 10a3.500 3.500 0 1 1 6 0"/>',
  thread: '<path d="M6 3h12M6 21h12M8 3v18M16 3v18M8 8l8 3M8 12l8 3M8 16l8 2"/>',
  knock: '<path d="M5 21V9a7 7 0 0 1 14 0v12M3 21h18M12 7v3"/><circle cx="12" cy="13" r="3"/>',
  hills: '<path d="M1 21 8 11l5 7 3-4 7 7ZM17 2c3 3 2 6 0 6s-3-3 0-6Z"/>',
  bell: '<path d="M4 18c3-2 2-5 3-9a5 5 0 0 1 10 0c1 4 0 7 3 9ZM12 4V2M10 21h4"/>',
  torch: '<path d="M9 12h6l-2 10h-2ZM12 1c5 5 4 8 2 11h-4C7 9 9 6 12 1Z"/>',
  hay: '<path d="M2 21C4 8 20 8 22 21ZM8 20l2-7M12 20v-9M16 20l-2-7"/>',
  fold: '<path d="M9 22V8a4 4 0 1 1 8 0v3"/>',
  lamb: '<path d="M8 17v4M15 17v4M5 13a4 4 0 0 1 3-6 4 4 0 0 1 7 0 4 4 0 0 1 2 7 4 4 0 0 1-4 3H8a4 4 0 0 1-3-4ZM18 8l4 1v4h-4"/>',
  lantern: '<path d="M7 9h10l1 11H6ZM5 20h14M9 9a3 3 0 0 1 6 0M12 12c3 3 1 5 0 5s-3-2 0-5"/>',
  spear: '<path d="M3 21 15 9M12 6l9-3-3 9Z"/>',
  horse: '<path d="M6 21c0-7 3-8 2-11l-4 2-2-4 7-6 3-1 1 3c6 2 7 9 6 17Z"/>',
};
paths.pull = paths.press;
export const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${paths[name] ?? ''}</svg>`;

/** The round marks that show how far a phase has come, from `marksOf`. A long row becomes a count. */
export function paintMarks(list, marks) {
  const key = marks.join();
  if (list.dataset.key === key) return;
  list.dataset.key = key;
  const done = marks.filter(([, state]) => state === 2).length;
  list.setAttribute('aria-label', `${done} of ${marks.length} done`);
  list.innerHTML = marks.length > 5 ? `<li data-done>${icon(marks[0][0])}</li><li data-count>${done}/${marks.length}</li>`
    : marks.map(([name, state]) => `<li${['', ' data-near', ' data-done'][state]}>${icon(name)}</li>`).join('');
}

/** Signs carved on the press rings, the weighing stones and Herod's box, drawn round the middle of a 40 by 40 square. */
export const MARKS = [
  ['star', 'm0-17 5 11 12 1-9 8 3 12-11-7-11 7 3-12-9-8 12-1Z'],
  ['moon', 'M6-16a17 17 0 1 0 9 26A14 14 0 0 1 6-16Z'],
  ['fish', 'M-18 0c8-13 20-13 27 0C2 13-10 13-18 0ZM9 0l9-9V9ZM-9-2v1'],
  ['jar', 'M-8-16H8M-5-16v7c-11 6-9 20-2 25H7c7-5 9-19-2-25v-7M-11 2h22'],
  ['sun', 'M-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0M0-18v5M0 13v5M-18 0h5M13 0h5M-13-13l4 4M9 9l4 4M-13 13l4-4M9-9l4-4'],
  ['eye', 'M-19 0C-10-14 10-14 19 0 10 12-10 12-19 0ZM-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0'],
  ['palm', 'M0 17C2 6 1 0 0-6M0-7c-5-9-13-7-16-1M0-7c5-9 13-7 16-1M0-7c-9-1-13 4-13 10M0-7c9-1 13 4 13 10M0-7v-9'],
  ['wave', 'M-18-6c6-9 11-9 13-2s7 6 11 0 9-5 12-1M-18 8c6-9 11-9 13-2s7 6 11 0 9-5 12-1'],
  ['crown', 'M-15 13h30M-15 8-17-10l10 8L0-15 7-2l10-8-2 18Z'],
  ['wheel', 'M-16 0a16 16 0 1 0 32 0a16 16 0 1 0-32 0M0-16v32M-14-8l28 16M-14 8 14-8'],
];
export const markPath = name => MARKS.find(([mark]) => mark === name)[1];
export const sign = name => `<svg viewBox="-21 -21 42 42" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="${markPath(name)}"/></svg>`;
