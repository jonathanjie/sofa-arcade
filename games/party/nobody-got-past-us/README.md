# Nobody Got Past Us

The host runs every rule. Phones send inputs, and both screens only draw what they are sent. This file is the contract between them.

First playable: the opening, part 1 (garden), the skip to Sunday evening, a short part 3 (house), the ending and its pages. Part 2 (guardroom) is not built.

## Who owns which file

| File | What is in it | State now |
| --- | --- | --- |
| `ui/…/garden-scene.mjs`, `garden-world.mjs`, `garden-beasts.mjs`, `garden-signs.mjs` | Part 1 in 3D, both screens | Done |
| `ui/…/house-scene.mjs`, `house-build.mjs`, `house-people.mjs`, `house-sound.mjs` | Part 3 in 3D, both screens, and its sound | Done |
| `ui/…/garden-panels.mjs`, `garden-panels.css` | `ropes`, `seal`, `post`, `watch`, `creak`, `haul`: one canvas behind real buttons | Done |
| `ui/…/garden-hand.mjs` | What is in a player's hands in part 1, the job they stand at, and the phone's SHUT stamp for a lock they worked on | Done |
| `ui/…/garden-art.mjs`, `stonework.mjs` | Ropes, bells, rings, fire and dust. Carved stone, wax and bronze, lit by hand | Done |
| `ui/…/house-panels.mjs`, `house-panels.css`, `house-art.mjs` | `wall`, `door`, `ready`, `tally`, `shut` | Done |
| `ui/…/tv.mjs` | TV: goal, names, story, the moments nobody can hurry | Done |
| `ui/…/phone.mjs` | Phone: stick, button, arrow, hint, cover | Done |
| `ui/…/copy.mjs` | Every word on screen, and the pages | Done |
| `ui/…/board.mjs` | The SHUT board, the 5 of 5 screen, stamps, the crew's silver, the night log, the phone's lock row | Done |
| `ui/…/crew-marks.mjs` | Each look's maker's mark, the lock icons and the purse | Done |
| `ui/…/lobby.mjs` | The garden line-up. Ready stamps your mark in wax. | Done. No walking about. |
| `ui/…/story.css` | Styles for the story, board, silver and lobby | Done |
| `art/` | The page pictures. `node games/party/nobody-got-past-us/art/render.mjs [name…]` draws them to `ui/media`. | Done |
| `ui/…/past.css` | All styles, on top of `dossier.css` | Works, plain |
| `ui/…/sounds.mjs` | Bell notes and knocks | Plain tones |
| `maps.mjs`, `timeline.mjs` | Where things stand, and when. **The host uses both, so changing a number changes the rules.** | Done |
| `marks.mjs`, `scenes.mjs`, `panel-kit.mjs` | Icons, one scene at a time, shared buttons | Done |
| `rules`, `core`, `garden`, `watch`, `house`, `puzzles`, `hints` (here) | The host | Done for this scope |

`ui/…` is `ui/party/games/nobody-got-past-us`. `crew.mjs` is only for tests.

A new browser file must be listed in `server/party-delivery.mjs` and `desktop/runtime-manifest.json`. Then run `node scripts/prepare-game.mjs`.

### What a scene must be

`createGardenScene(canvas, { follow })` and `createHouseScene(…)` return:

- `draw(view, seconds, { self, prompt, zoom })`. `view` is the packet plus `people`, a list like `players` below. With `follow`, look at `self`. `prompt` is the id of what the button would use.
- `project(x, z, lift)` gives `{ x, y }` in CSS pixels. `clerkAt(look)` gives the person as last drawn, or undefined.
- `resize(width, height, ratio)`, `setStill(on)`, `prepare()` (build and draw once behind a story page), `isLost()`, `cost()`, `dispose()`.

`scenes.mjs` rebuilds a scene whose 3D was taken away. Use the maps' own `solids`, `heightAt` and spots, so the picture agrees with the walls. Jesus is never a figure: light, words and still pages only.

### What a panel must be

`(body, send) => ({ update(act, view), dispose() })`. It opens when `act.kind` appears. `update` runs with every packet, up to 20 times a second, so only redraw what changed. Every button must show at 568x270 and at 320x454, where the page is turned on its side.

## Stages

`stage` is `story` → `job` → `play` (part 1) → `quake` → `story` → `play` (part 3) → `ending` → `story` → `play` (phase `home`) → `past` → `story`.

| Part | `phase` |
| --- | --- |
| 1 | `locks`, `watch1`, `watch2`, `last` |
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
| **Part 3** `room` | `[pillar, table]`, each `[x, z, wide, deep]`. Give it to `houseMap(room)` |
| `beam` | `[x, z, angle, ready]` |
| `ready` | Five digits, like `locks`. 1 is ready to shut |
| `shades` | One digit for each window. 1 is dark, and 2 is half shut |
| `rungs` | How far the ladder is up, 0 to 1 |
| `jolt` | The lock a patrol shook loose, or null |
| `poll` | In `count` only: `{ shown, said[], done }`. `shown` is null while people say a number, and then how many chalk people are uncovered. `said` follows the order of `players`: null, then 1 for “has said”, then the number itself |
| `tally`, `inside`, `friends` | Chalk people. In `count` it is only as many as are uncovered. Everyone seated. Those walking in, `[x, z, direction]` |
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

**The TV never gets a clue.** It has no carving, no post's note, no bell's note, no creaking rope and no knock wall. Tests change those answers and check that the packet stays the same. Do not add one, and do not draw a place's note from `rings`.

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
| `ready` | `lock, done, need, jolt` |
| `tally` | `mine, shown, tally`. It opens for everyone in `count`, wherever they stand, and has no “Step away” |
| `shut` | `lock, open, done, need, wait` |

Corners are 0 top left, 1 top right, 2 bottom left, 3 bottom right. A hook is 0 left or 1 right. The print is the mirror of the stamp.

`hand`, `block`, `lamp`, `open`, `feed` and `beam` have no panel (`SEATED`). The player stands in the picture, and walking away leaves. At the beam and the lamp the stick does the work, so the button leaves (`HELD`). At a low fire the button blows.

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
| `drag` | `ready`, `shut`: once for each full pull |
| `count { n }` | Phase `count`: how many came in. It can be changed until everyone has said one. A wrong number costs nothing |
| `tirzah { still }` | `beam`, alone: Tirzah's end stays put as a hinge, or follows |

The TV may send only `page { n, skip }`, where `n` is its `turn`.

## Not built yet

- Part 2, the guardroom, and its pages. One page, `evening`, stands in for it.
- Choosing your own mark in the lobby. Each look brings its mark.
- Its own music. The Dossier's cues stand in for the garden and the pages.
- House extras: jars, linked shutters with a lookout on the roof, slits to look through, boots, sliding the table, leading friends upstairs.
