# The Bethlehem Dossier

A cooperative escape room for one TV and 1–16 phones. You are Herod’s best clerks, and tonight he wants a report. What you do once it is printed is the rest of the story. Allow 30–40 minutes.

## Play

Choose **Party → The Bethlehem Dossier → Host on the TV**. Scan the QR code on each phone, choose a name, clothes, hair and colour, then tap **Ready**. Select **Start** on the TV. Hold the phones sideways.

- The story pages show on the TV. Each stays for ten seconds. Only the TV can turn one sooner (**Next page**) or skip the rest (**Hold to skip**, for two seconds). The very last page stays until someone chooses **Finish**.
- Tap **Journal** on your phone to revisit the illustrated story, including scenes the TV skipped or you joined too late to see. Once you have **Clues** or the **Order**, the journal is inside that same button. The arrows turn only your pages. The room keeps playing.
- Walk with the stick and press the round button to use whatever is nearby. Opening a puzzle shows it on your phone. The TV shows the whole palace.
- The clerks can work and print the report undisturbed. The captain starts patrolling during the palace escape. When his boots sound, look busy at a desk. If he sees you anywhere else, you are caught, and freeze for 30 seconds. Herod does the same in his study.
- In Bethlehem, a catch freezes you for 5 seconds solo, then 2 more seconds per extra clerk, up to 15 seconds with six or more. Both final dashes limit a freeze to 4 seconds.
- A frozen phone zooms out until the captain is in the picture, so its owner can call out where he is.
- Gold rings mark places to explore. Move near one to see its name. For directions, open the **?** when it appears. The arrow also shows where to take something you carry, where to hide from the captain and when to gather or run. Your phone says what you picked up and where to take it, and the TV marks that place in gold.
- Puzzles give a riddle instead of instructions. A **?** appears once a puzzle has been worked on for a minute without progress, and tells more after two. After four it says plainly what to do. It also helps clerks on foot, and nobody sees a hint without asking.
- There is no time limit. A small timer counts up while you play, and stops for the story pages. The sky pales and the guards get quicker as the night goes on, up to a point, but dawn never catches you. If nobody runs out in time once the great door is open, it drops, and a few heaves lift it again. Your time for each part is shown after the ending.
- In Bethlehem, patrols see only a few steps ahead, but they come to any noise. Houses hide you, and so does hay.
- Show each other your phones and shout across the room. Several puzzles split what one person sees from what another can touch.

## Sound on the TV

The first few seconds in Bethlehem belong to the night air. The score returns as the title fades. Listen for approaching boots in the palace and for a startled lamb when someone runs. The visual warnings remain available with sound off.

Three original recordings generated with Sound supply seven small mono clips in `ui/media/party/bethlehem-dossier/`. The press recording supplies five different contacts. At load time `foley.mjs` blends them with short resonances and makes a quieter boot scuff from the heel. The other two recordings provide a lamb and a crossfaded 12-second outdoor loop. All play on the host’s existing effects channel. The synthesized score and cues still work if the files cannot load.

## How the night works (spoilers)

| Part | What opens it |
| --- | --- |
| Herod’s report | Three lines: the star dial and window name a street, the abacus and lookouts count his soldiers, and the scales and scattered bags name a house sign. Press Weigh to release the beam and record how far it tips. Carry each report to his press, then pull it together. |
| The betrayal | The press prints the three lines with the names of everyone who helped, then one more in red. Nothing stops it. Three pages tell of the wise men’s gifts, their dream and why Herod needed the report, and the clerks change sides. |
| Iron keys | There are five, and the press needs four, or three for one or two clerks. One lies in the hall. The sealed letters choose between the scrolls. Three threads must cover every tile of the mosaic. Someone at the rim of the well calls the way to whoever turns its cranks. Six of eight scattered shards mend the mould at the kiln. |
| Herod’s press | Four chained rings. Each ring drags the next, so solve them from the first to the last. Meanwhile a larger group brings the scattered weighing stones back to the scales. |
| Herod’s study | Creep in, take the great keys, and carry each one out to the great door. The TV shows him stir. On phones inside the study, the window glows red as he wakes. Anyone who moves while he is awake is thrown out. |
| The sealed box | It holds the last great key. The hall lamp shows six signs from lightest to heaviest. Balance the box on the scales with the matching stones. The beam and needle move farther for larger differences. Only an exact balance releases the key. |
| The great door | Everyone lifts the bar on the beat, then runs. |
| Bethlehem | The order names a street and a sign, which leaves three houses. Two shepherds each know one more thing, once their lost lambs are back. Carry a lamb softly, at half stick. |
| The knock | From a ladder, watch the fires on the hills. Each house sign has its own knock. A wrong one shuts every door for half a minute and brings a patrol. |
| The Egypt road | The family follows the lantern’s own path, and stops at torchlight. Two torches must be out, one of the pairs that opens a road. A bell rung as many times as the order counts spears, torches or horses calls away that patrol. |
| The order | It has everyone’s names on it. Hold it to the flame together. |

## The gospel in the story

The night follows Matthew 2, and the clerks see it from the edge.

- **Opening:** the wise men’s question (Matthew 2:2), Herod’s fear (2:3), Micah 5:2 from his scribes, his false promise to worship the child (2:8), and the clerks’ job.
- **After the betrayal:** the wise men’s gifts (2:11), and the dream that sent them home another way (2:12).
- **Bethlehem:** the birth is a memory. The road there and the full inn come first (Luke 2:7). Each shepherd with his lambs back tells the next part: the angel and the heavenly army (2:10–14), then the baby in the feeding trough (2:16). Tonight is later, and the family lives in a house. At the right door come the child’s name and what it means (Matthew 1:21), then the angel’s warning to Joseph (2:13). The warning comes from the angel; the clerks only light the way. Whoever finds the house without the shepherds hears their tales once the family is away.
- **Ending:** burning the order with the clerks’ names becomes a picture of forgiveness (Colossians 2:13). The cross (Romans 5:8) and the empty tomb (Luke 24:6) follow. The last page says plainly who Jesus is, that he died for our sins and rose again, and that he forgives anyone who turns to him. It closes with John 3:16.

Matthew 2:16 tells of children killed in Bethlehem. The game does not show that, and it must never say that the soldiers hurt nobody or found nobody. It says only that they don’t find the child.

The Bible verses are from the World English Bible, which is in the public domain. They stand in their own block with the reference below. Everything else is the story’s own telling. A small line on the last page says which people and events are from the Bible, and that the clerks are imagined. A test compares every verse with the original, and keeps pages to 20 words of our own and 32 with a verse.

## Files

- `THREE-PARTS.md` is the plan for a night in three parts. `FIRST_PART` and `LAST_PART` in `rules.mjs` say where it starts and ends.
- `rules.mjs` runs stages, parts and the clock on the host. `part1.mjs`, `part2.mjs` and `part3.mjs` each run one part, and `core.mjs` holds what they share. `puzzles.mjs` and `puzzles-new.mjs` make and check the puzzles, and `hints.mjs` has every hint. Answers never reach a phone.
- `walkers.mjs` is only for the tests: clerks who really walk through Bethlehem, past the patrols.
- `world.mjs` and `town-map.mjs` in the folder below hold the two maps. Hosts and phones both move people with them.
- `ui/party/games/bethlehem-dossier/` draws the palace, clerks, lobby and phone puzzles.
- In that folder, `studio.mjs` draws every small picture of a clerk with one shared 3D context, because phones close the oldest when a page opens many. `steady-stage.mjs` builds the palace again when a phone takes its 3D away.
- `art/` holds the full-size comics and `soundtrack.ts` holds *Thread of Light*. After changing either, run `npm run build:dossier`, then `node scripts/prepare-game.mjs`.
- `art/vector/` holds the sources of comics 11 to 18, which are drawn as shapes in code. See below.

## Redrawing comics 11 to 18

`npm run render:dossier` paints them into `art/`, and `npm run render:dossier -- comic-16-manger` paints one. Then run `npm run build:dossier`. It needs Playwright’s Chromium, or another one named in `SOFA_CHROMIUM_EXECUTABLE`. The same source gives the same file on the same version of Chromium.

- `vector/scenes/comic-*.mjs` is one picture each, painted back to front. Places and sizes to tune are at the top. The `*-figures.mjs` files beside them hold people that only those scenes use.
- `vector/kit/` holds what they share: `palette.mjs` (every colour), `fx.mjs` (grain, glow, worn edges), people, animals, buildings and sky.
- A figure is a list of points, such as `'x,y x,y~'`, where `~` marks a smooth corner. `draw(figure, { x, y, h, flip })` stands it on the ground at `x, y`, `h` pixels tall.
- Keep the lowest third calm, because the words go there. `look` in `copy.mjs` can lift or enlarge a picture.
- A new picture also needs its name in `server/party-delivery.mjs` and `desktop/runtime-manifest.json`.

This replaced the three-act case shipped in desktop v0.3.7. That version remains in the Git history.
