/** Bold one-colour icons, shared by both screens. Always pair them with words on a phone. */
const paths = {
  desk: '<path d="M4 20c6-1 12-6 16-16-7 1-13 6-14 13l-2 3Zm4-5 6-6" />',
  scales: '<path d="M12 3v17M7 20h10M4 7h16M4 7l-3 7h6L4 7Zm16 0-3 7h6l-3-7Z" />',
  lamp: '<path d="M3 13h13l5-3c0 6-4 9-9 9s-8-2-9-6Zm5 6v2h8v-2M11 9c-2-2 0-4 1-6 2 2 3 4 1 6Z" />',
  archive: '<path d="M6 4h12v16H6zM4 4h16M4 20h16M9 9h6M9 13h6" />',
  rack: '<path d="M2 8h4.5v8H2zM7.5 8H12v8H7.500zM13 8h4v8h-4zM18 8h4v8h-4z" />',
  door: '<path d="M6 11V8a6 6 0 0 1 12 0v3M4 11h16v10H4zM12 15v3" />',
  open: '<path d="M6 11V8a6 6 0 0 1 11-3M4 11h16v10H4zM12 15v3" />',
  help: '<path d="M7 21v-8L4 9l2-1 3 3V4h2v6-7h2v7-6h2v7-5h2v9l-2 6Z" />',
  caught: '<path d="M12 3v11M12 18v2.500" />',
  letter: '<path d="M3 6h18v13H3zM3 6l9 8 9-8" />',
  bag: '<path d="M9 8 7 4h10l-2 4M9 8h6c4 4 6 13 0 13H9C3 21 5 12 9 8Z" />',
  scroll: '<path d="M6 4h12v16H6zM4 4h16M4 20h16" />',
  boots: '<path d="M8 3h7v10l6 4v4H8zM8 17h7" />',
  put: '<path d="M12 4v12M6 11l6 6 6-6M4 21h16" />',
  sun: '<circle cx="12" cy="12" r="5"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2"/>',
  moon: '<path d="M16 3a9 9 0 1 0 5 13A8 8 0 0 1 16 3Z"/>',
  star: '<path d="m12 2 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z"/>',
  fish: '<path d="M2 12c4-7 11-7 15 0-4 7-11 7-15 0Zm15 0 5-5v10ZM7 11v.500"/>',
  jar: '<path d="M8 3h8M9 3v4c-6 4-5 11-1 14h8c4-3 5-10-1-14V3M5 13h14"/>',
};
export const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${paths[name] ?? ''}</svg>`;
