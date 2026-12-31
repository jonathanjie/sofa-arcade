# Nobody Got Past Us

A cooperative Easter story for one TV and 1–16 phones. Pick **Nobody Got Past Us** from the Party shelf and join with the QR code. Hold the phones sideways.

## At the table

One person turns the comic pages on the TV. Each player takes the job on their own phone. In the garden and house, walk with the left thumb and use the action on the right. **Step away** leaves a task for someone else. **Story** opens earlier pictures on your phone without turning back the room’s clock. **?** gives a private hint.

| Act | What you do together |
| --- | --- |
| The garden | Seal five ways into the tomb. Bring light to the braziers, listen for the bells and keep a record of what actually happened on watch. |
| The guardroom | The Captain tears up the record. Match torn seals, find the word changed in each entry, disprove two claims using your own watch log, then decide which two lines about the theft cannot both be true. Each phone has a private vote. |
| The house | Carry the beam past the furniture, sort the jars, call the patrol route from the roof and listen for familiar knocks. Bring the friends upstairs, count the arrivals and close the locks together. |

Each seed deals the puzzles once. Some restored logs have lost the first two hours. A note such as “Before No. 3” refers to the numbered half the guards matched earlier. At the house, the jars leave either a whole shelf or two separate spaces to work with. A patrol can knock first, imitate an expected visitor with one group changed, or repeat a rhythm already crossed off the wall. The last travellers are always Cleopas and his companion.

The room stays open for arrivals while work is underway. No ledger scrap is held exclusively. One phone can finish with Tirzah’s help. A pair can carry a sketch between the wall and the door, or between the roof and the shutters. A large group can split these jobs. An unattended phone does not cast a deciding vote.

The host runs every rule. Phones send inputs and each screen draws its own view. The remaining sections describe that contract and contain spoilers.

## Source files

| File | What is in it | State now |
| --- | --- | --- |
| `ui/…/garden-scene.mjs`, `garden-world.mjs`, `garden-beasts.mjs`, `garden-signs.mjs` | Part 1 in 3D, both screens | Done |
| `ui/…/house-scene.mjs`, `house-build.mjs`, `house-people.mjs`, `house-sound.mjs` | Part 3 in 3D, both screens, and its sound | Done |
| `ui/…/garden-panels.mjs`, `garden-panels.css` | `ropes`, `seal`, `post`, `watch`, `creak`, `haul`: one canvas behind real buttons | Done |
| `ui/…/garden-hand.mjs` | What is in a player's hands in part 1, the job they stand at, and the phone's SHUT stamp for a lock they worked on | Done |
| `ui/…/garden-art.mjs`, `stonework.mjs` | Ropes, bells, rings, fire and dust. Carved stone, wax and bronze, lit by hand | Done |
| `ui/…/house-panels.mjs`, `house-panels.css`, `house-art.mjs` | `wall`, `door`, `ready`, `tally`, `shut` | Done |
| `guardroom.mjs`, `ui/…/guardroom.mjs`, `guardroom.css` | Act 2 deals the log, checks evidence and counts private votes | Done |
| `house-puzzles.mjs` | Jar moves and the shortest way home from each arrangement | Done |
| `ui/…/book.mjs` | Chapter bookmarks and the phone reader | Done |
| `ui/…/illustrated.mjs`, `art/render-sets.mjs` | Low graphics mode and its offline scenery | Done |
| `ui/…/tv.mjs` | TV: goal, names, story, the moments nobody can hurry | Done |
| `ui/…/phone.mjs` | Phone: stick, button, arrow, hint, cover | Done |
| `ui/…/copy.mjs` | Story pages and shared copy | Done |
| `ui/…/board.mjs` | The SHUT board, the 5 of 5 screen, stamps, the crew's silver, the night log, the phone's lock row | Done |
| `ui/…/crew-marks.mjs` | Each look's maker's mark, the lock icons and the purse | Done |
| `ui/…/lobby.mjs` | The garden line-up. Ready stamps your mark in wax. | Done. No walking about. |
| `ui/…/story.css` | Styles for the story, board, silver and lobby | Done |
| `art/` | The page pictures. `node games/party/nobody-got-past-us/art/render.mjs [name…]` draws them to `ui/media`. | Done |
| `ui/…/past.css` | Shared layout over `dossier.css` | Done |
| `ui/…/sounds.mjs`, `foley.mjs`, `music.mjs` | Bell notes, house knocks, night sounds, paper, wax and five score movements | Done |
| `maps.mjs`, `timeline.mjs` | Where things stand, and when. **The host uses both, so changing a number changes the rules.** | Done |
| `marks.mjs`, `scenes.mjs`, `panel-kit.mjs` | Icons, one scene at a time, shared buttons | Done |
| `rules`, `core`, `garden`, `watch`, `house`, `puzzles`, `hints` (here) | The host | Done |

`ui/…` is `ui/party/games/nobody-got-past-us`. `crew.mjs` and `guard-crew.mjs` are only for tests.

A new browser file must be listed in `server/party-delivery.mjs` and `desktop/runtime-manifest.json`. Refresh the portable build with `npm run bundle:runtime`, `npm run package:lan` and `npm run build`.

### Drawing the comic

The 20 drawings in `art/scenes/` include the cover, the lobby garden and the illustrated story pages. Each scene builds an SVG with the same drawing tools as The Bethlehem Dossier. ImageGen studies guided the compositions. All shapes, ink, colour, shadows and masks are editable in the source. The TV and reader load WebPs.

The new drawings use `art/print.mjs` to work at half scale inside the 1672 × 941 frame. The torn log uses full-size coordinates. Edit `fingers()` behind the paper and `thumbs()` in front of it in `art/scenes/ledger.mjs`. The other scenes share profiles in `cast.mjs`, hands and feet in `anatomy.mjs`, the tomb in `rock.mjs` and table props in `workshop.mjs`, `silverware.mjs`, `cords.mjs` and `purses.mjs`.

Run `node games/party/nobody-got-past-us/art/render.mjs tomb evening` to repaint named scenes. Omit the names for the full set. The renderer preserves the finished dawn WebP because its faces were retouched with ImageGen after the vector drawing. To inspect a drawing in a vector editor, export the scene from the repository root.

```sh
node --input-type=module -e "import svg from './games/party/nobody-got-past-us/art/scenes/dawn.mjs'; process.stdout.write(svg)" > dawn.svg
```

Check the TV with captions and page controls visible. The bench also appears without captions when the crew takes the job. The phone reader fits the whole picture on every page, including the outer purses and the third traveller.

### Sound on the TV

*Behind Closed Doors* has five movements. The opening plays in the lobby, Wick and Oil accompanies the garden, and The Second Watch picks up the pace when the trouble starts. A Torn Account follows the Captain into the guardroom. The house falls quiet so the players can hear the knocks. Peace Be to You begins with the first picture after the locked room and carries through the credits.

Sound generated the acoustic opening of the last movement and the short recordings used for percussion, night air, paper and the quake. Web Audio plays the written parts, varies the recordings and synthesizes the bells and knocks. The score has a written fallback for the recorded opening. The host can switch music and effects on and off independently. Phones stay quiet.

### What a scene must be

`createGardenScene(canvas, { follow })` and `createHouseScene(…)` return:

- `draw(view, seconds, { self, prompt, zoom })`. `view` is the packet plus `people`, a list like `players` below. With `follow`, look at `self`. `prompt` is the id of what the button would use.
- `project(x, z, lift)` gives `{ x, y }` in CSS pixels. `clerkAt(look)` gives the person as last drawn, or undefined.
- `resize(width, height, ratio)`, `setStill(on)`, `prepare()` (build and draw once behind a story page), `isLost()`, `cost()`, `dispose()`.

`scenes.mjs` restores a lost 3D context. On slower devices `illustrated.mjs` draws the same sets and figures from pre-rendered artwork, with live positions, puzzles and camera movements. Without WebGL, each guard wears their default outfit. Run `node games/party/nobody-got-past-us/art/render-sets.mjs` after changing the scenery or the lobby figures. The render script checks the cameras against `SETS` in `maps.mjs`.

Use the maps’ own `solids`, `heightAt` and spots so the picture agrees with the walls. Show Jesus only through light, words and still pages.

### What a panel must be

`(body, send) => ({ update(act, view), dispose() })`. It opens when `act.kind` appears. `update` runs with every packet, up to 20 times a second, so only redraw what changed. Every button must show at 568x270 and at 320x454, where the page is turned on its side.

## Stages

`stage` is `story` → `job` → `play` (part 1) → `quake` → `story` → `play` (part 2) → `story` → `play` (part 3) → `ending` → `story` → `play` (phase `home`) → `past` → `story`.

| Part | `phase` |
| --- | --- |
| 1 | `locks`, `watch1`, `watch2`, `last` |
| 2 | `shards`, `oath`, `alibi`, `witness` |
| 3 | `work`, `count`, `shut`, then `home` after the ending |

`quake`, `ending` and `past` follow `timeline.mjs` with `t` in milliseconds. Nobody can hurry them.

## On both screens

| Field | Meaning |
| --- | --- |
| `stage part phase page t title time won` | `title` is 1 while the part's name is up. `time` is seconds played |
| `dark` | 1 while phones go black and say “Look up.” |
| `places` | Ids that want somebody now. Ring them in gold |
| `locks` | Five digits in the order of `LOCKS[part]`. 1 is shut |
| `items` | `{ id, x, z }` on the ground: `rock3-2` is rock 3, size 2. Also `bell1`, `stamp` |
| **Part 1** `fires` | One digit for each of `FIRES`. 1 is lit |
| `gaps` | `[place, height needed, [rock sizes in it]]` |
| `hung` | `[place, bell or null, tested]`. Tested is null, 1 right or 0 wrong |
| `tirzah` | `[x, z, direction]` |
| `wind` | 0 calm, 1 the trees lean, 2 it blows. Phones get 1 only when playing alone |
| `left`, `trouble` | Watches. `trouble` is `{ id, k: goat·fox·fire·rope, coat, place, x, z, done }`, and only what has been found. A fire's `done` counts breaths. A fox also has `fox` and `lamp`, from -1 on the left to 1 on the right, and `lit` |
| `hush`, `hands` | Last watch. `hush` is milliseconds since every hand was on, or null. See `HUSH_AT` |
| **Part 2** `guard` | The TV sees progress, held labels and recovered entries. Only a phone can inspect a half, compare its private words with the Captain’s copy, or see its ballot. The TV sees the disputed lines after a successful vote. |
| **Part 3** `room` | `[pillar, table]`, each `[x, z, wide, deep]`. Give it to `houseMap(room)` |
| `beam` | `[x, z, angle, ready]` |
| `ready` | Five digits, like `locks`. 1 is ready to shut |
| `shades` | One digit for each window. 1 is dark, and 2 is half shut |
| `pins` | One digit per shutter. 1 means its pin is home |
| `rungs` | How far the ladder is up, 0 to 1 |
| `jolt` | The lock a patrol shook loose, or null |
| `poll` | In `count` only: `{ shown, said[], done }`. `shown` is null while people say a number, and then how many chalk people are uncovered. `said` follows the order of `players`: null, then 1 for “has said”, then the number itself |
| `tally`, `inside`, `friends` | Chalk people. In `count` it is only as many as are uncovered. Everyone seated. Walkers are `[x, z, direction, seat, guideLook]` with −1 for no guide |
| `talk`, `knocking`, `left` | A key of `TALK`, or null. 1 while someone knocks. Friends still to come |

A part must not reuse a name from the top of this table. A test checks it.

## Only on the TV

| Field | Meaning |
| --- | --- |
| `players` | `{ id, name, look, style, x, z, d, w, b, i, out, pouch, idle }`. `d` direction, `w` walking, `b` the kind of place they are at, `i` what they carry |
| `names` | For each lock, up to four `{ name, look }`. Tirzah's `look` is null |
| `kept` | The garden's `names`, on the page `seal` only |
| `stamp` | `{ n, lock }`. A new `n` means “stamp SHUT now” |
| `news` | `{ n, kind, text }`. A new `n` plays a sound. Show `text` if there is any |
| `turn last fixed hold` | For the page buttons. `fixed` pages have no skip. `hold` is 1 while the page `paid` cannot be turned yet |
| `job` | `{ taken, of, by, t }`. `by` lists the ids that pressed. `t` is null until the silver spills |
| `ropes`, `sealed` | Ropes as tied: `{ rings, rusted, knots, ends, pull }` |
| `rings` | The notes of bells ringing now, 0 low to 3 high. Never where |
| `knock` | `{ t, round, taps }`: when each tap falls, in milliseconds. Never whether it is a friend |
| `wait` | How many must still shut a lock before the bolt |
| `late` | In `shut`: `{ name, look }` of each player who still has a lock to shut |
| `times`, `hints`, `awake` | For the results |

**The TV never gets the private answers.** It has no carving, no post's note, no bell's note, no creaking rope and no knock wall. Tests change those answers and check that the packet stays the same. Do not add one, and do not draw a place's note from `rings`.

## Only on a phone

| Field | Meaning |
| --- | --- |
| `you` | As in `players` without the name, plus `item` (its id), `at` (station id), `auto` (being walked by the game), `solo` (1 when nobody else plays) and `say` as `[n, text]` |
| `you.pouch` | 0 no silver, 1 silver, 2 empty. The coins fade at the page `paid`. Never explain it |
| `others` | People within 11 units, without names |
| `prompt` | `{ id, label, busy }` for the button, or null |
| `aim`, `aimAt` | Where the arrow points: a station id or `[x, z]`. `aimAt` is there when the place moves |
| `hint` | After 1, 2 and 4 minutes stuck |
| `lock`, `free` | This player's own lock in `last`, `shut` and `home`. 1 once opened |
| `bell` | The note of the bell in hand |
| `job` | `{ mine, t }` |
| `act` | The open panel, or null |

### `act`

| `kind` | Fields |
| --- | --- |
| `ropes` | `rings, rusted, knots[], ends[[ring or null, ring or null]], pull 0–1, hands, need, on` |
| `seal` | `cut[4 × [hook, dots]], said` (right corners, or null), `rub[[place, corner, hook, dots]]` when alone |
| `post` | `place, carving { corner, hook, dots }, sides, note, hung, tested`. With `sides`, each side of the stone shows only a hook or only dots |
| `watch` | `place, note, wrong` |
| `creak`, `haul` | `rings, rusted, knots, ends, left`, then `rope` for creak or `haul, done` for haul |
| `beam` | `alone, still, hands`. The stick moves this end |
| `wall` | `wall[[a, b, c, used]]` |
| `door` | `knock, heard[a, b, c], say, done 0–1`, and `wall` for one or two players who have read it |
| `jar` | `jars` holds four shelves of up to two jars each |
| `lookout` | `lane, done` for the order seen from the roof |
| `pin` | `n, done, wrong, roof` and a remembered `lane` for a small crew after going to the roof |
| `ready` | `lock, done, need, jolt` |
| `tally` | `mine, shown, tally`. It opens for everyone in `count`, wherever they stand, and has no “Step away” |
| `shut` | `lock, open, done, need, wait` |

Corners are 0 top left, 1 top right, 2 bottom left, 3 bottom right. A hook is 0 left or 1 right. The print is the mirror of the stamp.

`hand`, `block`, `lamp`, `open`, `feed`, `shield` and `beam` have no panel (`SEATED`). The player stands in the picture, and walking away leaves. At the beam and the lamp the stick does the work, so the button leaves (`HELD`). At a low fire the button blows.

## The watches

- An animal's clock runs only while somebody stands at a post. After 18 seconds the TV says if its post is empty, after 45 it asks people to ring their own bell, and after 3 minutes the animal shows itself. A press at the right post is always “Yes”.
- The second watch brings everything at once: up to 6 troubles for 13 or more players. Posts stay open for as long as an animal may still come.
- A goat turns back twice. A fox leaves after 3.5 seconds in the light with the gap open. A low fire needs 8 breaths, never two in a row from one person.
- Alone, Tirzah blocks, opens the gap, and blows after you. In the garden she carries the other bells and rocks, once you have got one right.

## What a phone may send

| Input | When |
| --- | --- |
| `move { x, y }` −1 to 1 | Any time. Repeat while held, and send 0, 0 on release |
| `act`, `leave`, `hint` | The button. Seated at a low fire, it blows. Step away. A hint was opened |
| `take` | Stage `job` |
| `tie { n, end, ring }`, `hold { on }` | `ropes`. Ring −1 unties |
| `cut { corner, hook, dots }`, `print` | `seal` |
| `hang`, `round` | `post`: hang the bell in hand, or take this one down. Go round the stone |
| `alarm` | `watch` |
| `haul { n }` | `haul`. −1 lets go |
| `answer { say }` | `door`: `open`, `still`, or `none` on release. It counts once held for 2 seconds |
| `guardTurn { hand, other }`, `guardJoin { hand, other }` | Turn a slip or match one letter to one number. 16 means no second slip when turning |
| `guardInk { hand, word }` | Challenge one of the four words of the Captain’s copy |
| `guardAlibi { a, b }` | Challenge two claims using the three restored slips on the TV |
| `guardVote { a, b }` | Submit two distinct claims in the order shown on this phone |
| `jar { from, to, mark, height }` | Transfer the top jar. Its mark and source height must still match |
| `pin { n }` | Set the pin at this shutter |
| `drag` | `ready`, `shut`: once for each full pull |
| `count { n }` | Phase `count`: how many came in. It can be changed until everyone has said one. A wrong number costs nothing |
| `tirzah { still }` | `beam`, alone: Tirzah's end stays put as a hinge, or follows |

The TV may send only `page { n, skip }`, where `n` is its `turn`.

## Checks and saved rooms

Run `node --test games/party/nobody-got-past-us/*.test.mjs games/party/nobody-got-past-us/art/*.test.mjs ui/party/games/nobody-got-past-us/*.test.mjs server/party/nobody-got-past-us.test.mjs` for the rules, drawings, music and LAN restart tests. The separate `tests/party/nobody-got-past-us.browser.test.mjs` exercises a local host, two touch phones, the private reader, the guardroom and the house in Chromium. It advances long walks and interludes on the host.

A saved night now uses version 2. An unfinished night saved by the earlier two-act prototype cannot resume in this build. Start a fresh game for the three-act story.
