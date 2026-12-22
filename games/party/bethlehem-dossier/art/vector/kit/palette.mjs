// Every colour in every picture comes from here. Change a value, re-render, all pictures follow.
export const C = {
  ink: '#07101f',      // near-black, deepest shapes
  navy: '#0b1830',     // the main dark
  navyMid: '#17294a',  // night hills, shaded walls
  slate: '#3c4663',    // dim facets in moonlight
  slateLit: '#6d7489',
  crimson: '#a22328', crimsonLit: '#ba302e', crimsonDeep: '#6c1925',
  amber: '#f29a17', amberLit: '#ffbe45', amberDeep: '#b8630f', rust: '#7a3d1a',
  cream: '#fbdfaa', creamLit: '#fff1cf', sand: '#d9ab6c', stone: '#a98f73', stoneDark: '#5a4a4c',
  skin: '#b8703c', skinLit: '#efb06a', skinDark: '#47303a', // skinDark: faces in shadow, the default
  hair: '#120f18',
  white: '#fffaea',
};

// A role ("robe", "robeLit"...) is looked up in the figure's own tones, then in the light set, then here.
export const ROLES = {
  base: C.navy, fold: C.navy, line: C.ink, skin: C.skinDark, skinLit: C.sand, hair: C.hair,
  cloth: C.cream, clothShade: C.sand, rim: C.cream, gold: C.amber, goldLit: C.amberLit, wood: C.amberDeep,
};

// Light sets: spread one into a figure's `tones` to relight it.
export const LIGHT = {
  // lit by a fire, lamp or the manger
  warm: { skin: '#5f352c', skinLit: '#b8673a', rim: C.amberLit },
  // moon or star
  moon: { skin: C.skinDark, skinLit: C.cream, rim: C.cream },
  // the angel: hard white light on the lit side
  glory: { skin: '#8a5230', skinLit: C.creamLit, rim: C.creamLit, cloth: C.creamLit },
  // everything dark; use with a rim
  silhouette: Object.fromEntries(['base','fold','line','skin','skinLit','hair','cloth','clothShade','robe','robeLit','robeDark',
    'cloak','cloakLit','cloakDark','coat','coatLit','coatDark','gold','goldLit','wood','blanket','blanketTrim','wool','woolShade','woolDark','band'].map(k => [k, C.ink])),
};
