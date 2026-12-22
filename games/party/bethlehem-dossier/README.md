# The Bethlehem Dossier

A cooperative escape room for one TV and 1–16 phones. You are Herod’s best clerks, and tonight he wants a report. What you do once it is printed is the rest of the story. Allow 30–40 minutes.

## Play

Choose **Party → The Bethlehem Dossier → Host on the TV**. Scan the QR code on each phone, choose a name, clothes, hair and colour, then tap **Ready**. Select **Start** on the TV. Hold the phones sideways.

- Walk with the stick and press the round button to use whatever is nearby. Opening a puzzle shows it on your phone. The TV shows the whole palace.
- When the captain’s boots sound, look busy at a desk. If he sees you anywhere else, you are caught: you freeze for 30 seconds and the group loses ten seconds. Herod does the same in his study.
- A frozen phone zooms out until the captain is in the picture, so its owner can call out where he is.
- Gold rings on the floor mark the places that matter now. On a phone, a gold arrow at the edge of the picture leads to the next one, or to where the thing you carry belongs.
- Puzzles give a riddle instead of instructions. A **?** appears once a puzzle has been worked on for a minute without progress, and offers a clearer hint after two. It also helps clerks on foot.
- Each part of the night has its own clock: 10 minutes for the report, 17 for the escape and 12 for Bethlehem, or 12, 20 and 14 for one or two clerks. If time runs out, that part starts again with a full clock, and whatever you finished stays finished. If nobody gets out in time, the great door drops and must be lifted again.
- In Bethlehem, patrols see only a few steps ahead, but they come to any noise. Houses hide you, and so does hay.
- Show each other your phones and shout across the room. Several puzzles split what one person sees from what another can touch.

## How the night works (spoilers)

| Part | What opens it |
| --- | --- |
| Herod’s report | Three lines: the star dial and window name a street, the abacus and lookouts count his soldiers, and the scales and scattered bags name a house sign. Carry each report to his press, then pull it together. |
| The betrayal | The press prints the three lines with the names of everyone who helped, then one more in red. Nothing stops it. The clerks change sides. |
| Iron keys | There are five, and the press needs four, or three for one or two clerks. One lies in the hall. The sealed letters choose between the scrolls. Three threads must cover every tile of the mosaic. Someone at the rim of the well calls the way to whoever turns its cranks. Six of eight scattered shards mend the mould at the kiln. |
| Herod’s press | Four chained rings. Each ring drags the next, so solve them from the first to the last. Meanwhile a larger group brings the scattered weighing stones back to the scales. |
| Herod’s study | Creep in and take the great keys. Only the TV shows him stir, and anyone who moves while he is awake is thrown out. |
| The sealed box | It holds the last great key. The hall lamp shows six signs from lightest to heaviest. Balance the box on the scales with the matching stones. |
| The great door | Everyone lifts the bar on the beat, then runs. |
| Bethlehem | The order names a street and a sign, which leaves three houses. Two shepherds each know one more thing, once their lost lambs are back. Carry a lamb softly, at half stick. |
| The knock | From a ladder, watch the fires on the hills. Each house sign has its own knock. A wrong one shuts every door for half a minute and brings a patrol. |
| The Egypt road | The family follows the lantern’s own path, and stops at torchlight. Two torches must be out, one of the pairs that opens a road. A bell rung as many times as the order counts spears, torches or horses calls away that patrol. |
| The order | Hold it to the flame together. |

## Files

- `THREE-PARTS.md` is the plan for a night in three parts. `FIRST_PART` and `LAST_PART` in `rules.mjs` say where it starts and ends.
- `rules.mjs` runs stages, parts and clocks on the host. `part1.mjs`, `part2.mjs` and `part3.mjs` each run one part, and `core.mjs` holds what they share. `puzzles.mjs` and `puzzles-new.mjs` make and check the puzzles. Answers never reach a phone.
- `walkers.mjs` is only for the tests: clerks who really walk through Bethlehem, past the patrols.
- `world.mjs` and `town-map.mjs` in the folder below hold the two maps. Hosts and phones both move people with them.
- `ui/party/games/bethlehem-dossier/` draws the palace, clerks, lobby and phone puzzles.
- In that folder, `studio.mjs` draws every small picture of a clerk with one shared 3D context, because phones close the oldest when a page opens many. `steady-stage.mjs` builds the palace again when a phone takes its 3D away.
- `art/` holds the full-size comics and `soundtrack.ts` holds *Thread of Light*. After changing either, run `npm run build:dossier`.

This replaced the three-act case shipped in desktop v0.3.7. That version remains in the Git history.
