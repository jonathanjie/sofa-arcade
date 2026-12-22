/** Shared collection metadata. Only games with a registered server engine can create rooms. */
export const SOFA_GAME_ID = 'sofa-kingdoms';
export const ODD_LAWS_GAME_ID = 'odd-laws-society';
export const DOSSIER_GAME_ID = 'bethlehem-dossier';
export const TAP_RACE_GAME_ID = 'tap-race';
export const WHITEOUT_DRIFT_GAME_ID = 'whiteout-drift';
export const PAPER_SKIES_GAME_ID = 'paper-skies';
export const GRAVITY_ORCHARD_GAME_ID = 'gravity-orchard';

export const GAME_CATALOG = Object.freeze([
  { id: SOFA_GAME_ID, title: 'Sofa Kingdoms', tagline: 'Tiny kingdoms. One enormous cat.', description: 'Gather crumbs, race home, and outwit Lala as she rearranges your living-room kingdom.', mode: 'Friendly rivalry', duration: '15–25 min', status: 'playable', accent: '#628b7e', icon: 'paw' },
  { id: 'borrowed-minutes', title: 'Borrowed Minutes', tagline: 'The perfect heist takes a few do-overs.', description: 'Plan a clockwork heist together. Each time loop leaves an echo of your previous moves to help the next attempt.', mode: 'Cooperative heist', duration: '20–30 min', status: 'planned', accent: '#8478a4', icon: 'clock' },
  { id: GRAVITY_ORCHARD_GAME_ID, title: 'Gravity Orchard', tagline: 'Two gardens. One wonderfully wobbly picnic.', description: 'Tilt your garden, pass fruit across the bridge, and fill Lala’s picnic orders together. A real-time cooperative game for two phone controllers.', mode: 'Real-time cooperation', duration: '6–10 min target', status: 'playable', accent: '#a9874d', icon: 'orchard' },
  { id: TAP_RACE_GAME_ID, title: 'Tap Race', tagline: 'Little feet, fast thumbs.', description: 'Tap to race your mouse across the rug. The first runner over the finish line wins.', mode: '2–16 players', duration: '20 sec rounds', status: 'local-only', category: 'party', accent: '#3e7866', icon: 'race' },
  { id: 'dont-wake-lala', title: "Don't Wake Lala", tagline: 'A sleeping cat. A tempting wedge.', description: 'Hold to tiptoe to the cheese. Let go when Lala looks or slide back to the start.', mode: '2–16 players', duration: '60 sec rounds', status: 'local-only', category: 'party', accent: '#915762', icon: 'paw' },
  { id: 'dust-bunny-sumo', title: 'Dust Bunny Sumo', tagline: 'A shrinking rug and a room full of rivals.', description: 'Roll and dash to bump rival dust bunnies off the rug. If you fall, send gusts across the weave.', mode: '2–16 players', duration: 'Up to 90 sec', status: 'local-only', category: 'party', accent: '#a76888', icon: 'paw' },
  { id: 'wall-of-paddles', title: 'Wall of Paddles', tagline: 'Two walls. A storm of balls.', description: 'Slide to guard your team’s wall and turn rebounds into goals. The goal target depends on the number of players.', mode: '2–16 players', duration: 'Up to 90 sec', status: 'local-only', category: 'party', accent: '#176176', icon: 'race' },
  { id: 'tug-of-yarn', title: 'Tug of Yarn', tagline: 'One yarn. One beat.', description: 'Tap on the beat with your team and pull the knot past your line. The first team to win two heats takes the match.', mode: '2–16 players', duration: 'Best of 3 heats', status: 'local-only', category: 'party', accent: '#b64c56', icon: 'race' },
  { id: 'snack-stack', title: 'Snack Stack', tagline: 'Five seconds. One big snack.', description: 'Race through twelve tiny challenges, including double-point rounds with Lala.', mode: '2–16 players', duration: '2 min rounds', status: 'local-only', category: 'party', accent: '#a14459', icon: 'sparkles' },
  { id: WHITEOUT_DRIFT_GAME_ID, title: 'Whiteout Drift', tagline: 'Midnight snow. Frozen traps. Full-couch chase.', description: 'Outdrift the midnight patrol, smash fire hydrants to freeze ice traps, and battle across five modes including Car Soccer.', mode: '1–16 players · 5 modes', duration: '75 sec rounds', status: 'local-only', category: 'party', accent: '#4a7ba7', icon: 'race' },
  { id: 'balloon-bop', title: 'Balloon Bop', tagline: 'One more hop before it pops.', description: 'Hop under drifting balloons and block the dart goon. Save three lives together or send a volley across the net.', mode: '2–16 players · 2 modes', duration: '90 sec rounds', status: 'local-only', category: 'party', accent: '#dfaa41', icon: 'race' },
  { id: 'timber-rush', title: 'Timber Rush', tagline: 'Pick a side. Mind your head.', description: 'Chop through a forest of crooked branches, sling axes at rivals or pool logs with your crew.', mode: '2–16 players · 3 modes', duration: '90 sec rounds', status: 'local-only', category: 'party', accent: '#e6ad38', icon: 'race' },
  { id: 'head-hop', title: 'Head Hop', tagline: 'The floor is spikes. Borrow a head.', description: 'Hop between grey goons and rival jumpers. Outlast the brambles, chain your stomps or crown yourself king.', mode: '2–16 players · 3 modes', duration: '90 sec rounds', status: 'local-only', category: 'party', accent: '#e3ac38', icon: 'race' },
  { id: PAPER_SKIES_GAME_ID, title: 'Paper Skies', tagline: 'Folded wings. Golden rings. Whole-couch dogfight.', description: 'Bank sprite-stacked paper planes across a sunlit sky. Weave through rings, pop drifting balloons, or snatch the Sun Crown.', mode: '1–16 players · 3 modes', duration: '75 sec rounds', status: 'local-only', category: 'party', accent: '#5b8ec9', icon: 'race' },
  { id: 'night-clerks', title: 'The Night Clerks', tagline: 'One palace. Three locks. Look busy.', description: 'Roam Herod’s palace by lamplight on your own phone. Solve its locks together, and get to a desk before the captain walks in.', mode: '1–16 players · co-op', duration: '10–15 min', status: 'local-only', category: 'party', accent: '#b8282e', icon: 'search' },
  {
    id: DOSSIER_GAME_ID, title: 'The Bethlehem Dossier', tagline: 'Four ledgers. One midnight decree.',
    description: 'Gather around the TV, compare clues on your phones and crack a royal cipher. Can you plot a way out of Judea before dawn?',
    mode: '2–6 classic · 1–16 shared', duration: '45–60 min',
    status: 'local-only', category: 'escape-room', accent: '#87532e', icon: 'search',
  },
  { id: 'afterglow-market', title: 'Afterglow Market', tagline: 'A little stall. A big night.', description: 'Build a night-market stall, trade curious goods, and guess what the next wave of customers will crave.', mode: 'Trading & strategy', duration: '25–35 min', status: 'planned', accent: '#ad6f65', icon: 'market' },
  { id: ODD_LAWS_GAME_ID, title: 'The Odd Laws Society', tagline: 'Build the city. Rewrite its rules.', description: 'Build a nine-plot borough across six council sessions. Compete for a shared market, seal your influence bids, and shape the laws that score both cities.', mode: 'City-building strategy', duration: '35–45 min target', status: 'playable', accent: '#6d829b', icon: 'laws' },
  { id: 'last-ninety-seconds', title: 'The Last Ninety Seconds', tagline: 'Two witnesses. One missing minute and a half.', description: 'Compare the clues on your phones and reconstruct a tiny mystery together before the scene slips away.', mode: 'Cooperative mystery', duration: '15–25 min', status: 'planned', accent: '#8c7680', icon: 'mystery' },
  { id: 'footprints-at-midnight', title: 'Footprints at Midnight', tagline: 'One of you knows where the footprints lead.', description: 'Slip through a moonlit garden or follow the trail. Your phone keeps your moves secret while the TV reveals the clues.', mode: 'Hidden movement', duration: '20–30 min', status: 'planned', accent: '#657f85', icon: 'moon' },
].map(game => Object.freeze(game)));

export function getGame(id) {
  return GAME_CATALOG.find(game => game.id === id) || null;
}
