# The Bethlehem Dossier

A cooperative escape room for one TV and 1–16 phones. You are clerks in Herod’s palace, and you have read his secret order. Steal his keys and get out before dawn to warn the family. Allow 20–30 minutes.

## Play

Choose **Party → The Bethlehem Dossier → Host on the TV**. Scan the QR code on each phone, choose a name, clothes, hair and colour, then tap **Ready**. Select **Start** on the TV. Hold the phones sideways.

- Walk with the stick and press the round button to use whatever is nearby. Opening a puzzle shows it on your phone. The TV shows the whole palace.
- When the captain’s boots sound, look busy at a desk. If he sees you anywhere else, you are caught: you freeze for 30 seconds and the group loses ten seconds. Herod does the same in his study.
- A frozen phone zooms out until the captain is in the picture, so its owner can call out where he is.
- Gold rings on the floor mark the places that matter now. On a phone, a gold arrow at the edge of the picture leads to the next one, or to where the thing you carry belongs.
- Puzzles give a riddle instead of instructions. A **?** appears once a puzzle has been worked on for a minute without progress, and offers a clearer hint after two. It also helps clerks on foot.
- There are 17 minutes until dawn, or 20 for one or two clerks. If dawn comes first, that part of the night starts again with a full clock, and whatever you finished stays finished. If nobody gets out in time, the great door drops and must be lifted again.
- Show each other your phones and shout across the room. Several puzzles split what one person sees from what another can touch.

## How the night works (spoilers)

| Part | What opens it |
| --- | --- |
| Iron keys | One lies in the hall. The rest come from the star dial and window, the scales and scattered bags, the scrolls and sealed letters, and, with three or more players, the abacus and lookouts. |
| Herod’s press | Four chained rings. Each ring drags the next, so solve them from the first to the last. |
| Herod’s study | Creep in and take the great keys. Only the TV shows him stir, and anyone who moves while he is awake is thrown out. |
| The sealed box | It holds the last great key. The hall lamp shows six signs from lightest to heaviest. Balance the box on the scales with the matching stones. |
| The great door | Everyone lifts the bar on the beat, then runs. |

## Files

- `THREE-PARTS.md` is the plan for a night in three parts. For now the night is part two alone: `FIRST_PART` and `LAST_PART` in `rules.mjs` say where it starts and ends.
- `rules.mjs` runs stages, parts and clocks on the host. `part1.mjs`, `part2.mjs` and `part3.mjs` each run one part, and `core.mjs` holds what they share. `puzzles.mjs` makes and checks the puzzles. Answers never reach a phone.
- `world.mjs` and `town-map.mjs` in the folder below hold the two maps. Hosts and phones both move people with them.
- `ui/party/games/bethlehem-dossier/` draws the palace, clerks, lobby and phone puzzles.
- `art/` holds the full-size comics and `soundtrack.ts` holds *Thread of Light*. After changing either, run `npm run build:dossier`.

This replaced the three-act case shipped in desktop v0.3.7. That version remains in the Git history.
