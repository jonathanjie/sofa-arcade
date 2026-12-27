// Import only the game in the room. Every path stays literal so the
// desktop build can check that all the games work without a network.
async function clerks() {
  const [clothes, { STYLE }] = await Promise.all([
    import('./bethlehem-dossier/dressing.mjs'), import('./bethlehem-dossier/wardrobe.mjs'),
  ]);
  return {
    mountWardrobe: clothes.mountWardrobe, rememberedStyle: clothes.rememberedStyle,
    isStyle: value => typeof value === 'string' && STYLE.test(value),
  };
}

function pair(tv, phone, details = {}) {
  return async () => {
    const [screen, controls] = await Promise.all([tv(), phone()]);
    return { mountTv: screen, mountPhone: controls, ...details };
  };
}

const loaders = new Map([
  ['bethlehem-dossier', async () => {
    const [tv, { mountPhone }, { mountLobby }, { drawPortrait }, wardrobe] = await Promise.all([
      import('./bethlehem-dossier/tv.mjs'), import('./bethlehem-dossier/phone.mjs'),
      import('./bethlehem-dossier/lobby.mjs'), import('./bethlehem-dossier/portraits.mjs'), clerks(),
    ]);
    return {
      ...tv, ...wardrobe, mountPhone, mountLobby, portrait: drawPortrait, describeResult: tv.describeClerk,
      roundName: 'night', showRoundTimer: false,
      stylesheet: new URL('./bethlehem-dossier/dossier.css', import.meta.url).href,
    };
  }],
  ['nobody-got-past-us', async () => {
    const [tv, { mountPhone }, lobby, { music }, wardrobe] = await Promise.all([
      import('./nobody-got-past-us/tv.mjs'), import('./nobody-got-past-us/phone.mjs'),
      import('./nobody-got-past-us/lobby.mjs'), import('./nobody-got-past-us/music.mjs'), clerks(),
    ]);
    return {
      ...tv, ...wardrobe, mountPhone, mountLobby: lobby.mountLobby, portrait: lobby.portrait,
      get mountWardrobe() {
        return typeof document === 'undefined' || lobby.canDrawLobby(document) ? wardrobe.mountWardrobe : undefined;
      },
      roundName: 'game', showRoundTimer: false, lobbyScore: won => won ? music.peace : music.opening,
      stylesheet: new URL('./nobody-got-past-us/past.css', import.meta.url).href,
    };
  }],
  ['void-deck-cats', async () => {
    const [tv, { mountPhone }] = await Promise.all([
      import('./void-deck-cats/tv.mjs'), import('./void-deck-cats/phone.mjs'),
    ]);
    return {
      ...tv, mountPhone, roundName: 'afternoon', showRoundTimer: false,
      stylesheet: new URL('./void-deck-cats/play.css', import.meta.url).href,
    };
  }],
  ['head-hop', async () => {
    const [tv, { mountPhone }] = await Promise.all([import('./head-hop/tv.mjs'), import('./head-hop/phone.mjs')]);
    return { mountTv: tv.mountTv, mountPhone, playHint: tv.instruction };
  }],
  ['timber-rush', pair(
    async () => (await import('./timber-rush/tv.mjs')).mountTimberTv,
    async () => (await import('./timber-rush/phone.mjs')).mountTimberPhone,
    { playHint: 'Tap the side clear of the lowest branch.' },
  )],
  ['balloon-bop', async () => {
    const [tv, { mountPhone }] = await Promise.all([import('./balloon-bop/tv.mjs'), import('./balloon-bop/phone.mjs')]);
    return { ...tv, mountPhone, playHint: 'Tap a spot to hop there and bop the balloon.' };
  }],
  ['dont-wake-lala', pair(
    async () => (await import('./dont-wake-lala/tv.mjs')).mountDontWakeLalaTv,
    async () => (await import('./dont-wake-lala/phone.mjs')).mountDontWakeLalaPhone,
  )],
  ['dust-bunny-sumo', pair(
    async () => (await import('./dust-bunny-sumo/tv.mjs')).mountDustBunnyTv,
    async () => (await import('./dust-bunny-sumo/phone.mjs')).mountDustBunnyPhone,
  )],
  ['tap-race', pair(
    async () => (await import('./tap-race/tv.mjs')).mountTapRaceTv,
    async () => (await import('./tap-race/phone.mjs')).mountTapRacePhone,
  )],
  ['wall-of-paddles', pair(
    async () => (await import('./wall-of-paddles/tv.mjs')).mountWallOfPaddlesTv,
    async () => (await import('./wall-of-paddles/phone.mjs')).mountWallOfPaddlesPhone,
  )],
  ['tug-of-yarn', async () => {
    const [tv, phone] = await Promise.all([import('./tug-of-yarn/tv.mjs'), import('./tug-of-yarn/phone.mjs')]);
    return {
      mountTv: tv.mountTugOfYarnTv, mountPhone: phone.mountTugOfYarnPhone, roundName: 'match', showRoundTimer: false,
      playHint: 'Tap on the beat. Pull the knot past your line.', resultSummary: tv.tugResultSummary,
    };
  }],
  ['snack-stack', pair(
    async () => (await import('./snack-stack/tv.mjs')).mountSnackStackTv,
    async () => (await import('./snack-stack/phone.mjs')).mountSnackStackPhone,
  )],
  ['whiteout-drift', async () => {
    const [tv, phone] = await Promise.all([import('./whiteout-drift/tv.mjs'), import('./whiteout-drift/phone.mjs')]);
    return {
      mountTv: tv.mountWhiteoutTv, mountPhone: phone.mountWhiteoutPhone, playHint: tv.whiteoutPlayHintForMode('getaway'),
      playHintForMode: tv.whiteoutPlayHintForMode, resultSummary: tv.whiteoutResultSummary,
    };
  }],
  ['paper-skies', async () => {
    const [tv, phone] = await Promise.all([import('./paper-skies/tv.mjs'), import('./paper-skies/phone.mjs')]);
    return {
      mountTv: tv.mountPaperSkiesTv, mountPhone: phone.mountPaperSkiesPhone,
      playHint: tv.paperSkiesPlayHintForMode('ring-rally'), playHintForMode: tv.paperSkiesPlayHintForMode,
      resultSummary: view => ({ label: tv.paperSkiesResultSummary(view), colour: '#ffd477' }),
    };
  }],
]);

const views = new Map();
const pending = new Map();
export const hasPartyGame = id => loaders.has(id);
export const partyGameView = id => views.get(id);

export async function loadPartyGame(id) {
  if (views.has(id)) return views.get(id);
  if (!loaders.has(id)) throw new Error('Unknown party game.');
  if (!pending.has(id)) {
    pending.set(id, loaders.get(id)().then(view => {
      views.set(id, view);
      return view;
    }).finally(() => pending.delete(id)));
  }
  return pending.get(id);
}

/** Load a game's own styles once, for its lobby and join pages as well as its play screens. */
export function loadGameStyles(document, id) {
  const href = views.get(id)?.stylesheet;
  if (!href || [...document.styleSheets].some(sheet => sheet.href === href) || document.querySelector(`link[href="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.append(link);
}
