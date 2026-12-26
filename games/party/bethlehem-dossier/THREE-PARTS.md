# The Bethlehem Dossier: three-part build spec

## 0. Decisions, evidence and module boundaries

**Spine.** Three reports are used three times. Players work them out for Herod (part 1), see them printed in his order, then use the same facts to reach the family first (part 3).

| Report | Printed line | Use in part 3 |
|---|---|---|
| Star dial | which street | narrows the house |
| Bags | which house sign | narrows the house and picks the knock |
| Soldiers | three counts | ring a patrol's number on a bell and it comes |

**New puzzles.** Part 2: mosaic, well, kiln. Part 3: lambs, shepherds' knock, lead by lantern (with torches and bells).

**What I checked.** I read the code, viewed all ten comics and ran the existing 19 rules tests (all pass). I also ran throwaway scripts outside the repo:

| Check | Result |
|---|---|
| Both maps, every station and spot, 0.38 radius | All reachable, nobody ends up inside a solid |
| Mosaic generator | 300 of 300 seeds unique, median 1 ms, worst 14 ms. 60 sampled boards had a median of 64 layouts that join the pegs without covering the floor |
| Mosaic walking with ±28° thumb error | 300 of 300 threads laid correctly, about 6 s of walking per board |
| Well shaft | 500 seeds, route 16–24 moves |
| Kiln shards | 400 seeds, one assembly, under 1 ms |
| House clues | 500 seeds, one house, worst 15 ms |
| Torches | Every possible home needs exactly two torches out, and four pairs work |
| Escort timing against patrols | 360 of 360 cases solvable, 10–28 s of perfect play |
| Phone packets today, 16 clerks in view | 2,043–2,315 bytes of game view. The test cap is 2,772 |

**Not checked:** human pacing, thumb feel, 3D cost of the town, and packets with the new fields. The escort check used undisturbed patrols, treated leader and family as one point, and let them wait in the doorway or hay.

### Files

| File | Owner | Contents |
|---|---|---|
| `games/party/bethlehem-dossier/rules.mjs` | Rules | Game object, input checks, stages, parts, clocks, projections |
| `.../core.mjs` (new) | Rules | Seats, items, targets, prompts, captain, `canSee`, catching, hints, noise |
| `.../part1.mjs`, `part2.mjs`, `part3.mjs` (new) | Rules | Each exports `create, step, operate, stationOpen, places, aim, project` |
| `.../hints.mjs` | Rules | Every hint: two that nudge, and one worked out from the round’s own answers |
| `.../puzzles.mjs` | Rules | Existing generators, changed as below |
| `.../puzzles-new.mjs` (new) | Rules | `createCase, createFloor, createShaft, createMould` |
| `ui/.../world.mjs` | Shared | `PALACE` map, `moveClerk(from, stick, seconds, speed, map = PALACE)`, `floorStep`, `cellAt` |
| `ui/.../town-map.mjs` (new) | Shared | `TOWN` map data only |
| `ui/.../town.mjs`, `mosaic.mjs` (new) | 3D | Bethlehem scenery; mosaic floor and cords |
| `ui/.../people.mjs`, `furniture.mjs`, `stage.mjs` | 3D | New items, family, shepherds, patrols, well, kiln, map switching |
| `ui/.../escape.mjs`, `escape.css` (new) | Screens | Panels: `shaft, crank, mould` |
| `ui/.../village.mjs`, `village.css` (new) | Screens | Panels: `hills, knock, bell` |
| `ui/.../order.mjs`, `order.css` (new) | Screens | The order on TV and phone: print, stop, reread, burn |
| `copy.mjs`, `icons.mjs`, `phone.mjs`, `tv.mjs` | Screens | Text, icons, HUD |
| `ui/.../pages.mjs` (new) | Screens | The TV’s buttons for the story pages |

- Add every new module and comic to `server/party-delivery.mjs` and `desktop/runtime-manifest.json`. Then run `npm run build:dossier`.
- **Map object:** `{ id, solids, stations, blockers, heightAt(x,z), confine(from,x,z) }`. No code outside a map may test `z < 0` or `z > 8`. Phones pick the map from `part` and snap position when `part` changes.

---

## 1. Story beats

Stages: `intro`, `play`, `story`, `print`, `burn`, `end`. Story pages stop the clock and nobody can be caught.

**Turning pages.** Every page turns by itself after 10 s. Phones have no button for it and say “Look at the TV”. If every phone has been put away the pages wait, but the TV’s buttons still work. Only the TV can turn a page sooner, with **Next page** (Enter, Space or the right arrow), or leave the rest of that comic with **Hold to skip** (2 s, by mouse, finger, Enter or Space). The TV sends `{kind:'page', n, skip}` as the host. `n` is the `turn` it is showing, so a late press never turns the page after it. The first 700 ms of a page ignore it. A phone that sends the same is refused: `normalizeInput` has no such kind, and only `normalizeHostInput` reads it. The room refuses input during the start countdown, so a skip finished then is sent again until it counts.

A skip leads where the pages led: the intro to part 1, with the work shared out again among whoever is present; `egypt` to the fire; the ending to its last page; every other page to play. The last page of the ending can’t be skipped and never turns itself. It waits for **Finish** on the TV.

| # | When | Image | Exact text |
|---|---|---|---|
| 1 | intro 0 | 01 | Wise men arrive in Jerusalem. *Matthew 2:2* |
| 1b | intro 1 | 02, Herod | Herod is king here, and he wants no other. *Matthew 2:3* |
| 1c | intro 2 | 10 | Herod’s scribes know where: Bethlehem. *Micah 5:2* |
| 1d | intro 3 | 06, the riders | Herod sends the wise men to Bethlehem. *Matthew 2:8* |
| 2 | intro 4 | 02 | You’re his best clerks. The wise men haven’t come back. Finish Herod’s report tonight, so he can find the child. |
| 3 | Press pulled | none, `print` stage | See 2.1 |
| 4 | page `gifts` | 12 | The wise men had already found the child, in a house. *Matthew 2:11* |
| 4b | page `warned` | 06, the riders | The wise men never told Herod. That’s why he needed your report. *Matthew 2:12* |
| 5 | page `turn` | 05 | Herod lied. He wants the child dead. You’ve changed sides: get out of the palace and warn the family. |
| 6 | Press unchained | 09 | Five new orders, sealed tonight and written in code. His own press can read them. |
| 7 | Study opens | 10 | The keys to the great door are in here. So is Herod. Carry every key out, and don’t wake him. |
| 8 | Last great key | 06 | Herod is awake. He would kill to keep his throne. He has lit the signal fire. |
| 9 | page `reread`, part 2 won | none, the order page | Herod has your report. You remember it too. Get to Bethlehem first. |
| 9b | page `road` | 11 | The child’s parents, Mary and Joseph, came to Bethlehem just before he was born. *Luke 2:7* |
| 9c | page `town` | 03, the houses | The family lives in a house in Bethlehem. Bring the shepherds their lost lambs, and they’ll help you find it. |
| 9d | `angel`, the first shepherd with all his lambs | 14 | The shepherds tell of the night he was born. An angel came. *Luke 2:10* |
| 9e | `born`, after `angel` | 14, the angel | The angel told them who the child is. *Luke 2:11* |
| 9f | `army`, after `born` | 15 | Then a whole army of angels was there, praising God. *Luke 2:14* |
| 9g | `trough`, the other shepherd | 16 | The shepherds hurried to Bethlehem that same night. *Luke 2:16* |
| 10 | page `name`, right door | 12, the family | Joseph opens the door. An angel once told him the child’s name. *Matthew 1:21* |
| 10b | page `dream`, after `name` | 13 | Tonight, just before you knocked, an angel warned Joseph in a dream. *Matthew 2:13* |
| 10c | page `found`, after `dream` | 07, the family | So they’re ready to go. Light their way past the soldiers, to the Egypt road. |
| 11 | page `egypt`, after the dash | 07 | Joseph did what the angel said. The soldiers don’t find the child. *Matthew 2:14* |
| 12 | `burn` stage | none, the order page | It says where they were, and it has your names on it. **Burn it.** |
| 13 | `end`, page `ash` | none, embers | Your names were on that order. Now it is gone. That is what God’s forgiveness is like. *Colossians 2:13* |
| 14 | `end`, page `safe` | 08 | Silent for 3 s, then: The child is safe. You changed your minds. |
| 15 | `end`, page `king` | 17 | Herod would kill to keep his throne. This King grew up to give his own life, even for Herod’s clerks. |
| 15b | `end`, page `cross` | 17, closer | He died on the cross for our sins. *Romans 5:8* |
| 15c | `end`, page `risen` | 18 | On the third day, his friends found his tomb empty. Angels told them why. *Luke 24:6* |
| 16 | `end`, page `jesus`, stays | 08 | The child is Jesus, the Son of God. He died for our sins and rose again. He forgives anyone who turns to him. *John 3:16* In small type: what is from the Bible, and that the clerks are imagined. |

**The shepherds’ tales.** `TALES` in `copy.mjs` holds two: `angel, born, army`, then `trough`. They come in that order whichever shepherd is first. `told` counts them. If a page is already up, or the house is found without a shepherd, the tales left over follow `egypt`, so nobody misses them and the door never opens on more than three pages.

**Length.** One idea on each page: at most 20 words of our own, and 32 with the verse. Only the last page may be longer, because it stays. Never more than three pages in a row during play; the opening has five. Nothing on a page is needed later that the goal line, the marks or a phone does not also say.

**Two times.** Luke’s birth night is a memory. Tonight is Matthew 2, later: the family is in a house with a young child. Matthew 2:16 is never shown and never denied, so no page says that the soldiers found or hurt nobody.

**Scripture.** A verse stands in its own block with its reference below it, in the words of the World English Bible (public domain), copied from bible-api.com and never retyped from memory. `copy.mjs` keeps it in `verse` and `from`. Where only part of a verse is used, the words are unbroken and an ellipsis marks a cut inside the sentence. Everything outside that block is the story’s own telling. Jesus never speaks a line we made up. No page asks anyone to believe something before play goes on. Beside the last page each phone says: “Read more in the Bible: Matthew 2, Luke 2 and John 3.”

Each part opens with a 3.5 s title over live play: **Part one: Serve Herod**, **Part two: Escape the palace**, **Part three: Get the family out**. Use `partMs[part - 1] < 3500`; it needs no stage.

---

## 2. The three parts

### 2.0 Shared rules

**Things in hand.** Puzzles stay cryptic, but where a thing belongs is always plain. `CARRY` in `copy.mjs` names each thing and its place.

| When | Phone of whoever has it | TV |
|---|---|---|
| Picked up | A gold card for 4 s: “A great key. It fits the great door. Take it there.” | The first of each kind: “Ana has a great key. It fits the great door. Take it there.” |
| In hand | The goal line: “Take this great key to the great door.” It only gives way to being caught, to the captain’s boots and to a family that has stopped. A gold arrow with the name of the place, or a gold tag and ring once it is in the picture | A gold tag with the thing’s icon, and a pulsing ring, at the place. The icon also stands beside the clerk’s name |

**The clock.** There is no time limit. Eight playtesters ran out of time just as the best part began, so nothing in the game ends or restarts on a clock any more.

- **It counts up.** A small timer on every screen shows how long they have played. It counts `play` only, the dashes included. It stops for comics, the press at work, the burning order, the countdown and pauses. `partMs` keeps each part’s share, and `hints` how many hints were read in each part, for a leaderboard later.
- **Later and later.** The story is still “before dawn”. `late` runs from 0 to 1 over the first 40 minutes of play, then stays there. The sky and moonlight pale with it and stop well short of dawn. Guards hurry with it: the captain’s time away and the torch relighting shorten by up to a quarter, and patrols walk up to 10% faster. How far guards see, how long the boots sound and how long a catch lasts never change. The escort search and whole walked games pass at full lateness for every group size.
- **The dash** keeps its own 30 seconds, for excitement. If nobody gets out of the palace, the great door drops back to three quarters and a few heaves lift it again. One clerk outside is enough. In Bethlehem the family is already away, so running out of time costs nothing.
- **The backstop:** the arcade closes any round after 3 hours, comics included and pauses not. The page then thanks them for playing and asks them back.
- **Caught:** frozen 30 s, item drops at their feet, then 5 s of safety. It costs nothing else. In a dash the freeze is 4 s.
- **Frozen phones** zoom out to 0.55 and always receive captain and patrol positions, so the player can call them out.
- **Size:** `size` is fixed when a part starts and sets quotas. Joiners never raise a quota. Whoever comes or goes during the opening comic still counts, because part 1 starts after it. When someone leaves, remaining quotas become `min(current, quota(present))`. Anything needing people together uses who is present now.
- **Seats without a panel:** `desk`, `hay`, `pull`, `torch`. Press to join; pushing the stick leaves. Progress fills while seated. This replaces every "hold the button" idea, because the button only sends a tap.
- **Signposting:** the host sends `places`, the ids that matter now. Gold floor rings mark open stations. Most TV names appear only when a clerk approaches. The edge of the objective stays clear. Finished places go dark.
- **Gold edge arrow:** each phone gets `aim`, an id or `[x,z]`. With an item, it points to where that item goes. While exploring, the nearest open job with a free seat appears as a route only for the phone reading a walking hint. Safety, group actions and the torch route still give directions. It must never point to the family's house.
- **Hints:** one timer per open goal. It runs at full speed while anyone works on that goal and half speed otherwise. Real progress resets it: repeating a weighing, winning back a slipped bar or passing the same door again does not. Level 1 at 60 s nudges, level 2 at 120 s tells how, and level 3 at 240 s says plainly what to do, answer and all. A hint is only ever read by someone who opens the “?”. At a station the hint is `act.hint`; while walking it is top-level `hint`, for the item carried or else the phase. Both use the same "?".

**Aim by item:** report → press, bag → scales, letter → lamp, shard → kiln, stone → scales, key → press, study → study, great → door, box → lamp then scales, lamb → nearest unfinished shepherd, lantern → `[0.6,14.7]`.

### 2.1 Part 1: Serve Herod

**TV heading:** Finish Herod’s report

| Phase | Goal line |
|---|---|
| `jobs` | Three lines are missing. (Counts down: Two lines are, One line is.) |
| `pull` | Print it. Everyone on the press! |

**Map.** Today's palace, warm: torch power ×1.35 and hemisphere light ×1.2. The storeroom is lit from the start. Study and great door are shut and give no prompt. The part 2 well has a lid and the kiln is cold.

**Floor cords** (decoration, 0.12 wide, dull brown, gold when that job is done):
- Dial: (1.6,3.9) → (1.6,7.2) → (10.6,7.2) → (10.6,11.3) → (14.9,11.3)
- Abacus: (22.0,5.5) → (22.0,7.3) → (12.4,7.3) → (12.4,11.5) → (14.9,11.5)
- Scales: (5.0,12.2) → (5.0,13.0) → (12.0,13.0) → (14.9,11.7)

**Stations open:** `dial, window, abacus, gate, road, scales, press` and all desks, at today's positions and radii. Seats: window 3, gate 3, road 3, others 1.

**Finished job.** The finisher gets item `scroll0` (star), `scroll1` (soldiers) or `scroll2` (tribute). This reuses the existing scroll model, pose and icon. At the press the button reads **Hand in the report**. HUD holes show star, spear and bag icons.

**Pull.** With three reports in, `press` closes and station `pull` opens in the same place, with 16 seats. It needs `min(4, ceil(present/2))` seated for 2 s in a row.

**Captain.** First visit at 2:15 for 1–2 players, 1:15 for 3–4 and 0:45 for 5 or more, because a bigger group finishes sooner. It has 10 s of boots, then every 100 s (75 s late in the night) with 6 s. Route `hall` only. Speed, sight and catching are unchanged. First-visit TV line: *Boots! The captain likes busy clerks. Get to a desk!*

**Who does what**

| Players | Work |
|---|---|
| 1 | Any order. Phone sketches the last sky, as today |
| 3 | Dial, window, bags; then two count and one sets the abacus |
| 8 | Dial, window, abacus, 2–3 lookouts, scales, 1–2 carriers |
| 16 | Window 3, lookouts 6, dial, abacus, scales, 4 carriers |

Bags away: 0 for 1–2 players, 6 for 3–8, all 9 for 9+. Bag spots: the existing eight plus (13.6,6.6), (13.4,4.4), (7,15.3).

**The betrayal (`print`, 24 s, cannot be skipped)**

| ms | TV | Phones |
|---|---|---|
| 0 | Press hammers, music stops | Look at the TV |
| 1,500 | THE STAR STANDS OVER PALM STREET. *Read by Ana, Ben* | Own lines under a red seal: “You told him this.” |
| 5,000 | SEND 7 SPEARS, 5 TORCHES, 8 HORSES. *Counted by …* | same |
| 8,500 | STRANGERS LEFT GOLD AT THE SIGN OF THE FISH. *Weighed by …* | Helped with none: “You pulled the press.” |
| 12,000 | Silence | |
| 13,500 | Red line starts printing | Big red button: **STOP THE PRESS** |
| 17,500 | **FIND HIM BEFORE DAWN.** Each tap shook the page, but it printed anyway | Button dies: “Too late.” |
| 19,000 | Page slides off. Torches turn blue. The captain stands at (16.6,10.0) facing the press: *Good work, clerks.* | |
| 24,000 | Story `gifts`, `warned`, `turn`, then part 2 | |

Credits list everyone who worked on that job, up to four names, then “+3”. The street, counts and sign vary by seed.

During the four seconds the button is live, each clerk who tries to stop the press leaves one inky handprint edged with their colour. Further taps still jar the page. The prints stay in the margins when the clerks read the order again and burn away with it. A clerk sees their own print on the button and later in their copy of the order. The host keeps `ink` as a list of `{id,name,look}` even after people leave. The TV receives only names and looks, each phone only `ink:1` if its clerk tried.

### 2.2 Part 2: Escape the palace

**TV heading:** Open the great door before dawn

| Phase | Goal line |
|---|---|
| `keys` | Find the iron keys. Take each one to Herod’s press. |
| `rings` | Work Herod’s press. Bring the stones to the scales. (no second sentence at 1–2 players) |
| `latch` | Take the new key to Herod’s study. |
| `study` | Take his great keys to the great door. Stand still when he stirs. |
| `heave` | Every key fits! Lift the bar on the great door together. |
| `run` | Run! Get out through the great door! |

**Map.** Same room; clerks keep their positions. Torches at half power and blue. Chains on the press.

**New solids** (present in all palace parts): well `[10.6,14.4,12.2,15.6]`, kiln `[18.7,10,20,11.4]`. The captain's route clears them by 2.0 and 1.0.

**New stations** (append to `STATIONS`)

| id | kind | x, z | r | seats | label | TV name |
|---|---|---|---|---|---|---|
| `rim` | shaft | 11.4, 13.7 | 1.0 | 3 | Look down the well | Well |
| `crank0` | crank | 10.1, 15 | 0.85 | 1 | Turn the crank | – |
| `crank1` | crank | 12.7, 15 | 0.85 | 1 | Turn the crank | – |
| `kiln` | mould | 18, 10.7 | 1.2 | 1 | Mend the mould | Kiln |

**Mosaic.** 5×5 tiles of 0.84, centred on (11.5, 4.62) and turned 45° so rows run left–right on screen. It replaces the round medallion. TV name: Mosaic.

**Closed in part 2:** dial, window, abacus, gate, road.

**Iron keys.** Five sources: loose key at (8.6,6.9), scrolls, mosaic, well, kiln. **Three** needed for 1–2 players, **four** for 3+. One hated puzzle can never block a group.

**Item spots** (all reachable)
- Hall: (9.6,1.4) (4.6,6.6) (17.6,6.9) (23,7.1) (14.6,1.6) (20.6,5.9)
- Store: (3.4,15.2) (7.2,12) (7,15.3) (18.4,9.2) (16.2,11.6) (19.2,15.3) (8.8,10.6) (16.2,15.3) (3,9.3) (13.4,13.1)

Three letters go to one hall and two store spots, as today. Shards take six other spots.

**Weighing stones.** When `rings` begins, `stone0..5` appear at free spots: 0 for 1–2 players, 3 for 3–5, 6 for 6+. The scales accept them from then on (**Add this stone**). Missing stones cannot go on the pan. The box still opens as today.

**Captain.** Today's timing: first visit 75 s, then every 65 s (49 s late in the night), 5 s of boots, today's seeded routes.

**Everything after the keys is unchanged,** except `BAR` is 8 for 1–2 players. If nobody gets out within 30 s, the door drops: phase `heave`, bar at three quarters, captain away 45 s.

**Who does what at 8:** mosaic 2–3, well 3, kiln 1, letters or shards 1–2. **At 16:** mosaic 3, well 5, kiln 1, scrolls 1, lamp 1, five carrying or directing.

**Success:** anyone who got out before the dash ended means everyone continues to `reread`, even if they have left the game since.

### 2.3 Part 3: Get the family out

**TV heading:** Get the family out of Bethlehem

| Phase | Goal line |
|---|---|
| `find` | The shepherds are searching for their lost lambs. Once both are content: Find the house that fits every clue. Knock like a friend. |
| `lead` | Light their way to the Egypt road. |
| `away` | They’re through! Run for the Egypt road! |

**Phase `find`.** The order gives a street and a sign, which leaves exactly three houses. Two shepherds each know one more thing. Lambs, ladders, torches and bells are all open from the start.

**Phase `lead`.** Lambs, ladders and doors close. Torches and bells stay.

**Phase `away`.** Starts when the family passes the arch. **The game is won at that moment.** Clerks have 30 s to follow; stragglers change nothing.

**Patrols.** They use captain rules with these numbers:

| Patrol | Speed | Loop (starts at first point) | Players |
|---|---|---|---|
| `spear` | 2.2 | (7,3.9) (19,3.9) (19,9.6) (7,9.6) | all |
| `torch` | 2.2 | (13,14.9) (0.85,14.9) (0.85,9.6) (13,9.6) | all |
| `horse` | 2.9 | (25,3.9) (0.85,3.9) (0.85,14.9) (25,14.9), so they start by riding away | 3+ |

- Sight 5 m, 40° either side, or within 0.9 m from any side. Houses and the tower block sight (segment against box). They notice after 450 ms.
- **Called by noise:** the nearest patrol walks the street graph at 1.2× speed to the node nearest the noise, faces it, sweeps ±60° for 4 s, then rejoins its loop.
- **Graph:** x {0.85, 7, 13, 19, 25} by z {3.9, 9.6, 14.9}, all neighbours joined. Clearance is at least 0.5.
- Everyone starts with 20 s of safety.
- No patrol on its own loop ever sees a ladder.

**Who does what**

| Players | `find` | `lead` |
|---|---|---|
| 1 | 2 lambs, a ladder, knock | 2 torches, bell, lead |
| 3 | 2 lamb carriers, 1 ladder | Lantern, torch, bell |
| 8 | 6 lambs, 2 on ladders | Lantern 1, torches 3, bells 2, lookouts 2 |
| 16 | 8 lambs, 4 ladders, 4 torches or bells | Every torch guarded, both bells |

---

## 3. New puzzles

Every generator takes the seeded `random`. Inputs use the exact fields shown; anything else is refused.

### 3.1 Mosaic (part 2, walking)

**Rules.** Six pegs, three pairs: red star, blue moon, gold fish. Threads have a pattern as well as a colour.
1. Press at a peg: **Take the red thread**. That colour is cleared and laid from this peg. The clerk now holds item `thread0..2`.
2. Walk. Each neighbouring free tile joins the thread. Stepping back onto your own thread unwinds it to that tile. Tiles of another thread, or non-neighbouring tiles, do nothing.
3. Reaching the matching peg ties the thread off.
4. Pressing the button, using any station, being caught, leaving the game, or walking 0.3 beyond the board drops the thread. Laid tiles stay. Press at the loose end to resume, or at a peg to start over.
5. All three tied **and every tile covered** opens the eagle. The last walker gets the key.

Only thread-holders mark tiles. Up to three people walk at once.

**Movement (shared pure function).** `floorStep(from, stick, seconds)` applies while holding a thread on the board, at speed 2.2 × stick length (capped at 1):
- `u = ((x−11.5)−(z−4.62))/√2`, `v = ((x−11.5)+(z−4.62))/√2`. Inverse: `x = 11.5+(u+v)/√2`, `z = 4.62+(v−u)/√2`.
- Move only along the stick's stronger axis (`stick.x` → u, `stick.y` → v). Ease the other axis to its tile centre line at the same speed.
- Column `c = round(u/0.84)+2`, row `r = round(v/0.84)+2`, cell `r*5+c`. A tile counts only within 0.3 of its centre on both axes.
- Peg and loose-end prompts reach 0.6.

**Generation**
1. Random path through all 25 tiles (fewest onward moves first, with noise).
2. Cut into three pieces of at least 5 tiles. The ends are the pegs.
3. Reject if a pair touches, if a peg is on cell 4 (beside the lamp), or if no thread is at least 2 steps longer than its shortest route.
4. Full search: keep only boards with exactly one layout that joins all pairs and covers all tiles.

**Wrong answer.** Joined with bare tiles: bare tiles thud and stay dull. No noise.

**Data** (phones and TV): `floor: { p: 'aemqcy', l: ['abc','',''], h: [look|null ×3] }`. Letters a–y are cells 0–24; `p` lists the pegs in colour pairs.

**Screens.** Drawn on the 3D floor on every screen. No panel. Tied tiles glow; bare tiles are visibly dull. The TV view is best for directing, which is the point.

**Hints**
1. The floor hates a bare tile.
2. Join each pair of pegs and cover every tile. Some threads must go the long way round.

**Solo:** lay one thread at a time.

### 3.2 The drowned key (part 2, split roles)

**Rules.** A hook hangs in a shaft, a 7×7 maze seen from the side. `crank0` moves it across, `crank1` up and down. Crank users cannot see the shaft. Watchers at the rim can, and call the moves.
- While the other crank is empty, one crank panel works both directions.
- Hitting a wall is a bump. Every third bump drops the hook to the last ledge passed (or the top), clangs and calls the captain.
- Reaching the key winds everything up. The person whose turn hooked it gets the iron key.

**Generation.** Depth-first maze from the top middle (cell 3), so there is one route to every cell. Choose a key cell in the bottom row whose route has 16–24 moves and at least 8 turns; reroll if none. Ledges sit at one third and two thirds of the route.

**Input:** `{kind:'crank', axis:0|1, by:1|-1}`. The host accepts one move per axis every 150 ms.

**Phone data**
- Rim: `{kind:'shaft', cells, hook, key, ledges:[a,b], bumps, crew:[0|1,0|1], hint?}`. `cells` is 49 hex digits of open sides: 1 up, 2 right, 4 down, 8 left.
- Crank: `{kind:'crank', axes:[0|1,0|1], bumps, jolt, watched:0|1, sketch:null|{cells,hook,key,ledges}, hint?}`. `jolt` counts bumps, so the phone shakes on each change.

**Phone screens**
- Rim: the shaft fills a 236 px square; hook, key and ledges glow. Riddle: *It can’t see. You can.*
- Crank: one or two 190 px wheels to turn by finger; 120° is one cell. Arrow keys work. Riddle: *It hears only you.*

**Solo and small groups.** Anyone who has looked keeps a sketch on their crank panel for 25 s after leaving the rim, with the live hook. Walk back 2 m to look again.

**TV.** The 3D rope lowers with `well.depth` (0–6). No maze on the TV.

**Hints**
1. The hook is blind. Someone at the rim is not.
2. One person looks down the well and calls the way. The others turn the cranks. Three bumps and the hook slips.

### 3.3 The broken mould (part 2, carry and assemble)

**Rules.** Eight clay shards; six make the mould in a tray three wide and two high. With 3+ players six shards are scattered and must be carried in; with 1–2 all are at the kiln. Drag shards into the tray, tap to turn, then pull the ladle.

**Generation.** Outer edges are smooth. Each of the seven seams gets one of three tongue shapes, facing either way. Two decoys copy a true shard with one seam changed. Reject if two shards are identical under rotation. A full search over places and turns must find exactly two assemblies, which are one answer and the same tray turned half round.

**Input:** `{kind:'lay', n:0–7, cell:0–6, turn:0–3}` (cell 6 is the bench) and `{kind:'pour'}`. A shard laid on another sends that one to the bench.

**Phone data:** `{kind:'mould', shards:['0A0b',…×8], gone:[n…], tray:[[n,turn]|null ×6], jam, hint?}`. Each string is north, east, south, west: `0` smooth, `A–C` tongue, `a–c` matching notch.

**Phone screen.** Tray left (3×2 cells of 74 px), bench right, ladle at the edge. A matching seam clicks and glows. Riddle: *Two of us are lying.*

**Wrong pour.** The mould cracks, the kiln jams for 30 s and the noise calls the captain. The ladle works only with six shards laid.

**TV.** The kiln glows brighter with each shard present: `kiln: 0–8`.

**Hints**
1. Not every piece came from this pot.
2. Smooth edges go round the outside. Every seam must match. Two pieces are left over.

### 3.4 Lambs and shepherds (part 3, sneaking)

**Rules.** Bring lost lambs to the shepherds at `foldW` and `foldE`. Each needs 1 lamb for 1–2 players, 2 for 3–5, 3 for 6–9, 4 for 10+. Any lamb suits either shepherd. When one is satisfied, their clue appears for everyone.

**Sneaking.** With a lamb in hand, a stick pushed beyond 0.6 for 400 ms makes it bleat and calls the nearest patrol. Four seconds before it can bleat again. Half stick is silent (movement is already proportional). The phone's stick shows a red outer band while carrying a lamb.

**House generation (`createCase`)**
1. Deal sign (fish, jar, sun), roof (washing, palm, dome) and yard (jars, cart, goat) across 12 houses, four of each. No two houses may match completely, street included.
2. Home comes from houses 0, 1, 2, 3, 5, 6, 7, 10, 11. The others are too near the exit and are decoys.
3. Facts: street is, sign is, one roof fact (is or is not), one yard fact (is or is not).
4. Keep only cases where all four facts leave one house, removing any fact leaves two or more, and street plus sign leave at least three.
5. Draw three soldier counts, all different: 4–9 for 3+ players, 3–6 for 1–2.

**Clue data:** `marks: [['roof','dome',0],['yard','goat',1]]`; the last number is 1 for “is”. It appears as a picture with a tick or cross on the TV and in the phone's Order sheet. Text: *Their roof is not a dome.* / *There’s a goat in the yard.*

**Hints**
1. Full stride scares a lamb.
2. Carry each lamb to a shepherd. Push the stick only half way and it stays quiet.

### 3.5 The shepherds’ knock (part 3, split roles)

**Rules.** Three fires on the hills each sit under a sign and flash five long or short beats. The right knock is the pattern under **that door's sign**. One person watches from a ladder and calls it; another knocks.

**Generation.** Three different 5-bit patterns (1 is long, first beat is the highest bit), each with two or three long beats and at least two beats different from the others.

**Ladder data:** `{kind:'hills', fires:[['fish',21],['jar',9],['sun',14]], t, hint?}`. Short flash 250 ms, long 750 ms, gap 300 ms, then 1,600 ms dark. All three loops share `t`. Phone: a dark hillside with three fires. Riddle: *Three friends are awake.*

**Door input:** `{kind:'knock', n:0–31}`. The phone times each touch (long is 350 ms or more) and sends only the finished five beats. A 2 s pause clears an unfinished knock.

**Door data:** `{kind:'knock', sign, jam, said:null|'knock'|'house', hint?}`. Phone: a door filling the panel, the carved sign and five lamps that fill as you knock. Riddle: *Friends don’t shout.*

**Answers**
- Wrong pattern: *Nobody trusts that knock.*
- Right pattern, wrong house: *A stranger answers.*
- Either wrong answer lights that window, calls the nearest patrol and shuts **every** door for 30 s.
- Right on both: pages `name`, `dream` and `found`, phase `lead`. The knocker gets the lantern; anything they carried drops.

**TV.** House features and signs are visible. The knock and flashes are not.

**Solo.** Remember five beats. Phones do not store them.

**Hints**
1. The hills are talking.
2. Climb a ladder and find the fire with the same sign as the door. Copy its long and short flashes.

### 3.6 Lead them out (part 3)

**Lantern.** Anyone may carry it. Put it down and the family waits.

**Following**
- They start when the lantern is within 2 m, then follow its trail at 1.8, staying 1.2 behind.
- Sample the trail every 0.25 m and keep 120 points. If the lantern returns within 0.3 m of an earlier point ahead of the family, cut the loop.
- If the trail is longer than 6 m they wait until the lantern returns.
- They stop before any point within 2.5 m and in sight of a burning torch. First time: *They won’t cross the torchlight.*

**Being seen.** Patrols can see the family if it moved within the last 600 ms, or is within 1.2 m of them. Standing still hides them. If seen for 450 ms they slip into the last doorway they passed within 1.6 m. They are never seized, frozen or harmed.

**Torches.** Stand at one (kind `torch`, no panel) for 3 s, or 1.5 s with two or more people. Data: `{kind:'torch', out:0–1}`. With `size` 6+, a patrol passing within 2.5 m relights a torch that has been out for 90 s (68 s late in the night), unless the family is within 3.5 m.

**Bells.** Drag the rope down once per ring: `{kind:'ring'}`, at most one every 250 ms, 12 at most. After 1.8 s of quiet the count is judged.
- Matches an active patrol: it walks to the bell's node and faces the bell for 15 s.
- Matches the horses when they are absent: nothing happens.
- Anything else: the nearest patrol comes looking.
- The bell then rests for 20 s.
- Data: `{kind:'bell', count, rest, hint?}`. The TV shows the count large so the room counts aloud. Riddle: *Each answers to its own number.*

**Hints**

The third hint for each goal, at four minutes, is in `hints.mjs`.

| Goal | 1 minute | 2 minutes |
|---|---|---|
| Lead | They won’t cross torchlight. You needn’t put out every torch. | Two torches on one road are enough. Stand at a torch to put it out, then walk ahead with the lantern. |
| Bell | Each patrol answers to its own number. | Look at Herod’s order. Ring once for each soldier, and that patrol comes to the bell. |

### 3.7 Burn the order

Stage `burn`. The order fills the TV with its names. Each phone shows the player's own lines (or the red line) and a flame: **Hold to burn it**. Input `{kind:'hold', on}`. When at least half of those present hold for 4 s in total, or after 25 s, it is ash. Silent, no score.

---

## 4. State and transitions

### Fields

```
round: { stage, card, page, cardMs, part:1|2|3, size, elapsedMs, partMs:[0,0,0],
         hints:[0,0,0], hinted:[…],
         phase, players, floor, stuckMs, news, seeds:[s1,s2,s3], case, report, work, won, over,
         openedMs, print:{ms,taps}|null, burn:{ms,totalMs}|null, p1, p2, p3 }
case:   { homes:[{sign,roof,yard}×12], home, street, sign, counts:{spear,torch,horse}, facts:[roof,yard] }
report: { street, sign, counts, who:[[{id,name,look}],[…],[…]] }   // set by the print stage
work:   { star:[…], soldiers:[…], tribute:[…] }                   // who helped, kept after they leave
p1: { star, march, scales, reports:[0,0,0], pullMs, captain }
p2: { today's fields, floor:{pegs,lines,held}, well:{cells,hook,key,route,ledges,best,bumps,jolt,moveAt},
      mould:{shards,tray}, jammedUntil, stonesAway }
p3: { folds:[{got,need}×2], knocks:{fish,jar,sun}, doorsUntil, said, torches:[{outAt,ms}×6],
      bells:[{count,lastAt,restUntil}×2], patrols:[…], family:null|{x,z,dir,trail,shelter,stillMs,seenMs} }
```

- `case` is made at round start. Parts 1 and 3 both read it.
- Only the current part's `p*` exists; the others are null.
- Player gains `lookedAt`, `loudMs` and deed counts `lambs, torches, rings, led`.
- A helper is credited after 3 s seated at that job, or for delivering a bag.
- `turn` counts story pages, `pages` holds those still to come, `journal` lists completed story pages in play order, `shown` lists the kinds of thing already announced, and `told` counts the shepherds’ tales already told.
- `elapsedMs` counts play only, and is the sum of `partMs`. `hinted` lists the hints already counted in this part, so the same one on two phones counts once. A phone sends a bare `{kind:'hint'}` when its owner reads one.
- `resumeVersion: 5`. `durationMs: 3 * 3_600_000`, a backstop only.

### Projection

- Every screen gets `time`, the whole seconds of play, and `late`, from 0 to 1. The TV also gets `times`, the seconds of each part.
- The kiln panel gets `tell`, the piece to place next, only once its third hint is ready. The piece glows while that hint is open.
- Phones: add `part, places, aim, hint?`. From the print stage on add `order:[street,sign,spear,torch,horse]` and `mine`: 1 street, 2 soldiers, 4 sign, 8 there when it was printed. 0 means they joined later and get the red line.
- Send only floor items within 11 m.
- In part 2 both screens also get `eagle: 0|1` once the mosaic is open for good, `well: {depth}` and `kiln: 0–8`. `floor` is null outside phase `keys` and once the eagle is open, and `kiln` is null whenever the kiln is shut. The scales panel adds `gone:[n…]`, the stones still missing.
- A peg or loose end is no station. Its prompt has the id `thread0..2`. Station `mosaic` only marks the place.
- In part 3 omit the palace fields `dial, rods, rings, press, study, locks, keys, great, clues`. Send `homes` as one 36-digit string, `torches` as six digits, `patrols:[[kind,x,z,d]…]`, `family:[x,z,d,walking]`, `marks`, `lambs:[got,need,got,need]`.
- In part 3 the TV also gets `bells:[count,count]`, and `woken`, the house whose window lights up after a wrong knock, or null. A phone gets only the patrols within 11 m, or all of them while its clerk is frozen. A bell takes a bare `{kind:'ring'}`, and with `by` that input turns the press rings. `won` turns true as the family passes the arch, while `stage` is still `play`.
- `print` on phones: `{t, stop:0|1}`; input `{kind:'stop'}`. On the TV: `{t, taps}`, with `who:[[{name,look}…]×3]` for the names. `copy.mjs` holds the times (`PRINT_AT`) and the lines.
- `burn` on phones: `{done, on}`; input `{kind:'hold', on}`. On the TV: `{done, hands, need}`. `done` runs from 0 to 1. The TV gets `quiet:1` for the first 3 s of page `safe`.
- The TV gets `turn`, the number of the page showing, and `last:1` on the last page of the ending.
- **Never sent:** home, wrong-house reasons beyond `said`, the bag's token before printing, knock patterns outside `hills`, shaft cells outside `shaft` and `sketch`, thread or shard answers.

### At every part change

| Thing | What happens |
|---|---|
| Carried and floor items | Removed. The new part places its own |
| Seat, hold, ring, sketch, `seenMs`, freeze, `out` | Cleared |
| Position | Part 1 start: today's spots. 1→2: unchanged. Part 3: town spawn |
| Safety | 5 s; 20 s in town |
| Stick | Zeroed; `release` set so a held thumb must lift |
| Look, style, name, deeds | Kept |

### Joining and leaving

- **Joiner:** appears at the part's spawn with 5 s of safety. During `print` or `burn` they get the red line. Refused only at `end`.
- **Leaver:** item drops at their feet. A thread stays laid. The family waits by a dropped lantern. Their name stays on the order.
- **Forgotten phone:** after 30 s without input its clerk drops what they carry: lambs, shards, stones, threads and the lantern too. In a seat it takes 60 s, because people there stop to think. A clerk forgotten in a full station gives up the seat to anyone who presses the button there (**Take Ana’s place**). Nobody is ever turned out of a desk or the hay.
- **Frozen at a story page:** the freeze pauses with the clock.
- **Everyone leaves:** the round ends, as today.

---

## 5. Bethlehem

**Bounds:** x 0–26, z 0–16, flat, height 0. **Confine** to 0.38–25.62 and 0.38–15.62.

**Camera:** today's angle. The town measures 29.7 × 16.7 on the TV's 36 × 20.4 picture. Focus (13.3, 1, 8.3). Houses are 1.5 high and hide about 1.7 m of ground behind them, so draw clerk rings, tags and patrol fans on top of everything. Phone camera limits: x 6–20, z 3.2–12.8.

### Houses

Boxes: columns x 2–6, 8–12, 14–18, 20–24; rows z 0–2.2, 5.6–7.8, 11.2–13.2. Doors face the viewer.

| Street | Houses | Door x | Door z | Street centre |
|---|---|---|---|---|
| 0 Palm Street | 0–3 | 4, 10, 16, 22 | 2.75 | 3.9 |
| 1 Well Street | 4–7 | 2.8, 10, 16, 22 | 8.35 | 9.6 |
| 2 Tower Street | 8–11 | 2.8, 11.1, 16.4, 22 | 13.75 | 14.9 |

### Other solids

| Thing | Box | Blocks sight |
|---|---|---|
| Palm | 11.15, 2.2, 11.65, 2.7 | no |
| Well | 10.95, 7.8, 12, 8.85 | no |
| Tower | 14.2, 13.2, 15.3, 14.2 | yes |
| Torch plinths 0–5 | (1.5,11.95,2,12.45) (4.35,13.2,4.85,14.15) (7.5,11.95,8,12.45) (1.5,6.45,2,6.95) (9.65,13.2,10.15,14.15) (4.05,7.8,4.55,8.65) | no |

Plinths sit flush against walls. A free-standing one traps a clerk in the gap.

### Stations

| id | kind | x, z | r | seats | label |
|---|---|---|---|---|---|
| `house0..11` | knock | table above | 0.9 | 1 | Knock |
| `ladder0`, `ladder1` | hills | (13,1.1), (19,1.1) | 1.1 | 2 | Look to the hills |
| `foldW`, `foldE` | fold | (1,1.2), (19,12.2) | 1.1 | – | Hand over the lamb |
| `bell0`, `bell1` | bell | (14.6,2.75), (20.3,8.35) | 0.95 | 1 | Ring the bell |
| `torch0..5` | torch | (1.7,12.2) (4.6,13.95) (7.7,12.2) (1.7,6.7) (9.9,13.95) (4.3,8.45) | 1.3 | 4 | Put out the torch |
| `hay0..8` | hay | (7,1.1) (25,1.1) (5.4,2.75) (17.4,2.75) (5.7,8.35) (17.4,8.35) (23.4,8.35) (8.5,13.75) (17.8,13.75) | 0.95 | 3 | Hide |

- Hay is not solid. Seat x is the station's x plus −0.45, 0 or 0.45. Clerks in hay are never seen.
- **Spawn:** `x = 23.05 + (i%4)*0.85`, `z = 3 + floor(i/4)*0.65`.
- **Egypt road:** x < 0.9 and z 13.6–15.6, for family and clerks.
- **Lamb spots:** (7,6.7) (13,6.7) (23.2,5) (24.9,8.8) (13,12.3) (24.6,12.3) (20.6,14.9) (3,5) (10.5,5) (13.3,15.1) (23.4,10.6) (1.1,8).
- **Torch pairs that open a road:** 0+3, 0+5, 1+2, 1+4.
- Doors 8 and 9 stand in torchlight, but only as decoys.

### Look

- **Town:** blue-white limestone cubes with parapets, dark lanes, warm window slits. Moonlight from the existing direction. Street names as TV tags: Palm Street, Well Street, Tower Street.
- **House features:** a 0.7 m painted sign over each door; on the roof a washing line, palm-leaf awning or small dome; by the door jars, a two-wheeled cart or a goat. Shape first, colour second.
- **Palm:** 3 m, leaning. **Well:** stone ring with bucket frame. **Tower:** 3.1 m with a lamp slit.
- **Hills beyond the back edge:** a painted canvas backdrop; no readable fires on the TV.
- **Egypt road:** a stone arch at (0.2, 14.7) with a pale, moonlit path beyond.
- **Shepherds:** robed, hooded, with crooks and a small fire. Not solid.
- **Patrols:** `createCaptain` with a banner showing spear, torch or horse. Memoise its geometry. Phones light only the nearest one.
- **Family:** one figure group. Joseph walks ahead with a staff; Mary rides the donkey holding a wrapped child. Robed, faceless like the clerks, calm. No jokes, reactions or health bars. Name tag: The family.
- **New item models:** `shard, stone, lamb, lantern`, plus a thread spool shown only in the hand.
- **Loading:** build the town while `reread` is showing and draw one frame behind it. Hide the palace; do not dispose of it, because its caches are shared. Phones do the same behind their cover.

---

## 6. Loyal instruments and the printed order

| Instrument | Change from today | Feeds the order |
|---|---|---|
| Dial and window | Two skies for everyone. In the last sky the **gold** beast stands over palm, well or tower | `street` 0, 1 or 2 |
| Abacus and lookouts | Now used at every group size. Counts come from `case.counts` | SEND n SPEARS, n TORCHES, n HORSES |
| Scales and bags | Same nine bags. Cutting the heavy one spills foreign coins and a clay token | AT THE SIGN OF THE FISH, JAR or SUN |

**Star.** `createStar(random, {rounds:2, mark})`. In the last sky set `seen[0] = (rim.indexOf(mark) − notch + 12) % 12`, then add two other beasts. The uniqueness test is unchanged. The TV currently sends `need: 3` as a constant; send `skies.length`.

**Soldiers.** `createMarch(random, counts)`. Rod order stays shuffled.

**Finish lines on the TV**
- Star: *The star has stopped. Take the report to the press.*
- Soldiers: *Every soldier counted. Take the report to the press.*
- Tribute: *Strangers’ gold, and a house token. Take the report to the press.*

Players do not see the street, sign or meaning until the press prints them. After that the **Order** button (replacing **Clues** outside phase `keys`) shows all three facts, the counts beside their banner icons, and in part 3 the shepherds' pictures.

**Results.** Everyone wins together. Personal lines: “Carried 3 lambs”, “Put out 4 torches”, “Led the family out”, “Rang the bell 14 times”, then today's lines. They appear only after the last page of the ending, with the time played, in all and for each part.

**Music cues.** Part 1 `ledgers`, part 2 `warroom`, danger `twist`, dash `escape`, town `crossing` with road `well`, burn and end `dawn`, print `silent`.

---

## 7. Build order, cuts and deferrals

**Build in this order; each step is playable.**
1. Map object, parts, clocks, retries, `size`, hints, `places`, `aim`. Today's night runs as part 2.
2. Part 1, print stage, order sheet.
3. Well, then kiln, then scattered stones.
4. Town with plain boxes: patrols, sight, hay, torches, lantern, full escort run.
5. Case, lambs, knock, bells, burn.
6. Mosaic.
7. Town art, family, shepherds.

**If time runs short, cut in this order**
1. Kiln. Then require 3 keys at every size.
2. Relighting torches.
3. Bells. The order still shows the counts.
4. Scattered stones.

**Never cut:** the print stage, STOP THE PRESS, the knock, the escort, the burning.

**Already rejected or deferred**

| Idea | Reason |
|---|---|
| Hanging iron (shadow lamps) | Sound. First reserve puzzle |
| Captain's cat | Funny, but needs its own movement and art. Second reserve |
| Captain's belt | He sees anyone within 0.9 m, so theft leaves a 20 cm band |
| Shadow wall, borrowed moonlight | Geometry does not work at those positions |
| Tilting labyrinth | Opposing drags cancel out |
| Heavy chests | Shared steering cannot be predicted on phones |
| Lullaby, false star, geese, pots, whistle, water jars, windlass, bundles | Too many verbs for ten minutes |
| Ripping the order | Weakens the burning |

**Confirmed by the owner:** the red line “FIND HIM BEFORE DAWN.”, and that the ending stays silent about the rest of the town.

---

## 8. Test checklist

**Generators, 150 seeds each**
- [ ] Mosaic: one covering layout; no peg on cell 4.
- [ ] Shaft: route 16–24 moves; ledges on the route.
- [ ] Mould: exactly two assemblies, half a turn apart.
- [ ] Case: one house; every fact needed; three houses from street and sign.
- [ ] Knocks: two or three long beats; at least two beats apart.
- [ ] Final gold beast stands over `case.street`; march totals equal `case.counts`.

**Maps**
- [ ] Walk-everywhere test on both maps, including all new spots, seats and spawns.
- [ ] Every home needs exactly two torches out.
- [ ] Escort search with real speeds, sight and torches, for 2 and 3 patrols.
- [ ] A house blocks sight; the well and palm do not.
- [ ] `floorStep` gives the same path on host and phone at 50 ms and 16 ms steps.

**Whole game by its rules, at 1, 3, 8 and 16 players**
- [ ] Each part alone, then all three in sequence.
- [ ] Solo never needs two simultaneous people.
- [ ] Part 2 finishes with each optional key puzzle skipped in turn.

**Transitions**
- [ ] Ten idle minutes in every phase, at 1, 2, 4, 8 and 16 players: nothing restarts, and they still win.
- [ ] One join and one leave in every phase, including `print` and `burn`.
- [ ] Leaving with each item kind, at each new station and while leading.
- [ ] Frozen player at a part change is free in the next part.
- [ ] Save and restore in each part.

**Rules**
- [ ] 30 s freeze and nothing more; 4 s in both dashes.
- [ ] The clock counts play only, and lateness levels off.
- [ ] Half stick keeps a lamb silent; full stick calls a patrol.
- [ ] Wrong knock shuts every door for 30 s.
- [ ] Each bell count draws its own patrol; a wrong count draws the nearest.
- [ ] The family is never frozen, waits when the lantern drops, and slips to a doorway when seen.
- [ ] The family passing the arch wins even if every clerk is then caught.
- [ ] STOP THE PRESS never stops it. Burning ends within 25 s with nobody holding.
- [ ] Hints appear at 60 s, 120 s and 240 s, including goals without a station. The last one is enough to solve each puzzle.

**Packets and secrets**
- [ ] Under 2,772 bytes for the game view with 16 styled clerks together, at every station, in every phase, with each level of hint.
- [ ] No phone packet contains `home`, `route`, or a knock pattern outside `hills`.
- [ ] `aim` never names the family's house.

**Browser, 568×270 and upright**
- [ ] Every button of every new panel is on screen and at least 44 px. Today's test uses 568×320.
- [ ] Part 2 to part 3 switches maps without a blank frame or console error.
- [ ] Draw calls and triangles in town stay at or below the palace, on TV and phone.

**Playtest with eight people**
- [ ] Record minutes per phase, seconds idle per person, and what each person says the goal is one minute into each part. Tune lateness and quotas before rules.