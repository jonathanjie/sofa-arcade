# The Bethlehem Dossier

A cooperative escape room for one TV and 1–16 phones. You are Herod’s best clerks, and tonight he wants a report. What you do once it is printed is the rest of the story. Allow 30–40 minutes.

## Play

Choose **Party → The Bethlehem Dossier → Host on the TV**. Scan the QR code on each phone, choose a name, clothes, hair and colour, then tap **Ready**. Select **Start** on the TV. Hold the phones sideways.

- The story pages show on the TV. Each stays for ten seconds. Only the TV can turn one sooner (**Next page**) or skip the rest (**Hold to skip**, for two seconds). The very last page stays until someone chooses **Finish**.
- Walk with the stick and press the round button to use whatever is nearby. Opening a puzzle shows it on your phone. The TV shows the whole palace.
- When the captain’s boots sound, look busy at a desk. If he sees you anywhere else, you are caught, and freeze for 30 seconds. Herod does the same in his study.
- A frozen phone zooms out until the captain is in the picture, so its owner can call out where he is.
- Gold rings on the floor mark the places that matter now. On a phone, a gold arrow at the edge of the picture leads to the next one, or to where the thing you carry belongs. Your phone says what you picked up and where to take it, and the TV marks that place in gold.
- Puzzles give a riddle instead of instructions. A **?** appears once a puzzle has been worked on for a minute without progress, and tells more after two. After four it says plainly what to do. It also helps clerks on foot, and nobody sees a hint without asking.
- There is no time limit. A small timer counts up while you play, and stops for the story pages. The sky pales and the guards get quicker as the night goes on, up to a point, but dawn never catches you. If nobody runs out in time once the great door is open, it drops, and a few heaves lift it again. Your time for each part is shown after the ending.
- In Bethlehem, patrols see only a few steps ahead, but they come to any noise. Houses hide you, and so does hay.
- Show each other your phones and shout across the room. Several puzzles split what one person sees from what another can touch.

## How the night works (spoilers)

| Part | What opens it |
| --- | --- |
| Herod’s report | Three lines: the star dial and window name a street, the abacus and lookouts count his soldiers, and the scales and scattered bags name a house sign. Carry each report to his press, then pull it together. |
| The betrayal | The press prints the three lines with the names of everyone who helped, then one more in red. Nothing stops it. The clerks change sides. |
| Iron keys | There are five, and the press needs four, or three for one or two clerks. One lies in the hall. The sealed letters choose between the scrolls. Three threads must cover every tile of the mosaic. Someone at the rim of the well calls the way to whoever turns its cranks. Six of eight scattered shards mend the mould at the kiln. |
| Herod’s press | Four chained rings. Each ring drags the next, so solve them from the first to the last. Meanwhile a larger group brings the scattered weighing stones back to the scales. |
| Herod’s study | Creep in, take the great keys, and carry each one out to the great door. Only the TV shows him stir, and anyone who moves while he is awake is thrown out. |
| The sealed box | It holds the last great key. The hall lamp shows six signs from lightest to heaviest. Balance the box on the scales with the matching stones. |
| The great door | Everyone lifts the bar on the beat, then runs. |
| Bethlehem | The order names a street and a sign, which leaves three houses. Two shepherds each know one more thing, once their lost lambs are back. Carry a lamb softly, at half stick. |
| The knock | From a ladder, watch the fires on the hills. Each house sign has its own knock. A wrong one shuts every door for half a minute and brings a patrol. |
| The Egypt road | The family follows the lantern’s own path, and stops at torchlight. Two torches must be out, one of the pairs that opens a road. A bell rung as many times as the order counts spears, torches or horses calls away that patrol. |
| The order | It has everyone’s names on it. Hold it to the flame together. |

## The gospel in the story

The night follows Matthew 2. Micah 5:2 comes from the palace scrolls, a shepherd passes on the angel’s good news, and Joseph gives the child’s name and what it means. Herod kills to keep his throne; this King came to give up his own life. Burning the order with the clerks’ names becomes a picture of forgiveness. The last page says plainly who Jesus is, that he died for our sins and rose again, and that he forgives anyone who turns to him. It closes with John 3:16.

The Bible verses are from the World English Bible, which is in the public domain. They stand in their own block with the reference below. Everything else, the clerks included, is the story’s own telling.

## Files

- `THREE-PARTS.md` is the plan for a night in three parts. `FIRST_PART` and `LAST_PART` in `rules.mjs` say where it starts and ends.
- `rules.mjs` runs stages, parts and the clock on the host. `part1.mjs`, `part2.mjs` and `part3.mjs` each run one part, and `core.mjs` holds what they share. `puzzles.mjs` and `puzzles-new.mjs` make and check the puzzles, and `hints.mjs` has every hint. Answers never reach a phone.
- `walkers.mjs` is only for the tests: clerks who really walk through Bethlehem, past the patrols.
- `world.mjs` and `town-map.mjs` in the folder below hold the two maps. Hosts and phones both move people with them.
- `ui/party/games/bethlehem-dossier/` draws the palace, clerks, lobby and phone puzzles.
- In that folder, `studio.mjs` draws every small picture of a clerk with one shared 3D context, because phones close the oldest when a page opens many. `steady-stage.mjs` builds the palace again when a phone takes its 3D away.
- `art/` holds the full-size comics and `soundtrack.ts` holds *Thread of Light*. After changing either, run `npm run build:dossier`.

This replaced the three-act case shipped in desktop v0.3.7. That version remains in the Git history.
