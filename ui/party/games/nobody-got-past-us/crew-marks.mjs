/** Each player's maker's mark, one for each look. It is pressed into wax wherever that player shut something. Nothing here stands for God: no cross, fish, star, nail, crown, lamb or cup. */
const MAKERS = [
  ['Ring', 'M12 8a7 7 0 1 0 .01 0M9 5.500 12 2l3 3.500-3 2.500Z'],
  ['Key', 'M3 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M11 12h10M17 12v4M21 12v3.500'],
  ['Jug', 'M8 3h7M9 3v4c-6 4-5 11-1 14h7c4-3 5-10-1-14V3M16 8c5 0 5 7 1 7'],
  ['Leaf', 'M5 21C5 10 10 4 20 3c0 10-5 16-13 15M7 18l8-9'],
  ['Wheel', 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 3v18M4.200 7.500l15.600 9M4.200 16.500l15.600-9'],
  ['Ladder', 'M7 2v20M17 2v20M7 6h10M7 11h10M7 16h10M7 20h10'],
  ['Arch', 'M4 21V11a8 8 0 0 1 16 0v10M9 21V12a3 3 0 0 1 6 0v9M2 21h7M15 21h7'],
  ['Comb', 'M4 5h16v5H4ZM5 10v10M9.500 10v8M14.500 10v8M19 10v10'],
  ['Arrow', 'M4 20 20 4M12 4h8v8M4 14v6h6'],
  ['Wave', 'M2 9c3-5 5-5 7-1s4 4 6 0 4-4 7 0M2 17c3-5 5-5 7-1s4 4 6 0 4-4 7 0'],
  ['Bird', 'M3 13c4 0 5-6 10-6 1-3 5-3 6 0l3 1-3 2c0 6-5 9-10 8L4 21l2-5M11 11c0 3-2 4-4 4'],
  ['Horn', 'M21 4c0 9-5 15-15 15-3 0-4-4-1-5 7 0 11-3 12-10ZM16 4h6'],
  ['Hill', 'M1 20 9 7l5 8 3-4 6 9Z'],
  ['Boot', 'M8 3h7v10l6 4v4H8ZM8 17h7M8 7h7'],
  ['Basket', 'M3 10h18l-3 11H6ZM6 10a6 6 0 0 1 12 0M9 10l1 11M15 10l-1 11M4 15h16'],
  ['Saw', 'M2 7h16l4 4v3H2ZM2 14l2.500 3 2.500-3 2.500 3 2.500-3 2.500 3 2.500-3 2.500 3 2.500-3'],
];
/** Tirzah's own mark, a knot. The host sends her with no look. */
const TIRZAH = ['Knot', 'M3 8c8-6 18 2 9 8S1 14 9 8s18 0 12 8'];
/** One icon for each lock, the same on the TV and the phones. */
const LOCK_ICONS = {
  ropes: 'M3 8c6-3 12-3 18 0M3 13c6-3 12-3 18 0M3 18c6-3 12-3 18 0M8 6l2 11M15 6l-1 11', seal: 'M12 3c5 0 9 3 8 8 2 5-3 10-8 9-5 1-10-3-8-8-1-5 3-9 8-9ZM12 8v8M9 10v4M15 10v4', bells: 'M6 17c2-2 1-5 2-8a4 4 0 0 1 8 0c1 3 0 6 2 8ZM11 20h2M12 3v2',
  fires: 'M12 21c-5 0-7-4-5-8 1-2 3-3 3-7 4 2 4 5 4 7l2-2c3 5 1 10-4 10ZM5 22h14', gaps: 'M3 20h9v-6H4ZM12 20h9l-1-6h-8M7 14l1-6h8l1 6', beam: 'M5 21V3h14v18M2 10h20v4H2Z', back: 'M6 21V3h12v18ZM14 12h.01',
  shutters: 'M3 4h8v16H3ZM13 4h8v16h-8ZM5 9h4M5 14h4M15 9h4M15 14h4', hatch: 'M3 9h18M6 9l3-6h11l-3 6M9 9v12M15 9v12M9 13h6M9 17h6', bolt: 'M2 9h13v6H2ZM15 12h4M19 6h3v12h-3ZM7 9V5',
};
export const lockIcon = lock => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="${LOCK_ICONS[lock]}"/></svg>`;
/** A purse: full and tied, or slumped open with nothing in it. Both are drawn, so one can fade into the other. */
export const purse = state => `<i class="gp-purse" data-pouch="${state}"><svg viewBox="0 0 48 52" aria-hidden="true">
<g class="gp-full"><path fill="#8a5230" d="M17 15C6 22 2 32 4 41c2 8 9 10 20 10s18-2 20-10c2-9-2-19-13-26Z"/><path fill="#b97a45" d="M17 15C6 22 2 32 4 41c1 3 3 6 6 7 0-12 3-24 12-33Z"/><path fill="#5b3423" d="M31 15c11 7 15 17 13 26-1 4-3 6-7 8 2-14-2-26-9-34Z"/><path fill="#a9683b" d="M17 13 11 3l7 3 5-5 5 4 8-3-5 11Z"/><path fill="none" stroke="#ecca94" stroke-width="3" stroke-linecap="round" d="M16 14h16M30 15l5 7"/><g fill="#dfe5ee" stroke="#6f7c94" stroke-width="1.500"><circle cx="17" cy="36" r="5"/><circle cx="29" cy="34" r="5"/><circle cx="23" cy="43" r="5"/></g></g>
<g class="gp-flat"><path fill="#8a5230" d="M6 30C1 40 2 47 6 50h36c4-3 5-10 0-20Z"/><path fill="#b97a45" d="M6 30C1 40 2 47 6 50h7c-2-6-1-13 1-18Z"/><path fill="#5b3423" d="M34 32c3 6 3 12 2 18h6c4-3 5-10 0-20Z"/><ellipse cx="24" cy="29" rx="20" ry="7.500" fill="#c08850"/><ellipse cx="24" cy="29.500" rx="16" ry="5" fill="#1a1018"/><path fill="none" stroke="#ecca94" stroke-width="2.500" stroke-linecap="round" d="M43 32c4 4-1 7 2 11"/></g></svg></i>`;
export const makerOf = look => MAKERS[look] ?? TIRZAH;
export const makerMark = look => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${makerOf(look)[1]}"/></svg>`;
/** The mark in red wax. `state` is '' or 'cracked', or 'empty' for wax still to be pressed. */
export const waxMark = (look, state = '') => `<i class="gp-wax"${state ? ` data-${state}` : ''}>${makerMark(look)}</i>`;
/** Press the mark into the corner of a square portrait, so everyone meets their own mark in the lobby. */
export function stampPortrait(canvas, look) {
  const pen = canvas.getContext('2d');
  const size = canvas.width;
  const r = size * 0.15;
  pen.save();
  pen.translate(size - r * 1.25, size - r * 1.25);
  const wax = pen.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
  for (const [at, colour] of [[0, '#e2584a'], [0.5, '#b8282e'], [1, '#6c1925']]) wax.addColorStop(at, colour);
  pen.fillStyle = wax;
  pen.shadowColor = '#000a';
  pen.shadowBlur = r * 0.3;
  pen.beginPath();
  for (let n = 0; n <= 40; n++) { const a = n / 40 * Math.PI * 2, k = r * (1 + 0.045 * Math.sin(a * 5 + look) + 0.03 * Math.sin(a * 3)); pen.lineTo(Math.cos(a) * k, Math.sin(a) * k); }
  pen.fill();
  pen.shadowBlur = 0;
  pen.scale(r / 17, r / 17);
  pen.translate(-12, -12);
  pen.lineWidth = 2.4;
  pen.lineCap = pen.lineJoin = 'round';
  pen.strokeStyle = '#ffe2a3';
  pen.stroke(new Path2D(makerOf(look)[1]));
  pen.restore();
}
