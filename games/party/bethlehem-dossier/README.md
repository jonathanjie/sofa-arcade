# The Bethlehem Dossier

A cooperative escape room for one TV and 1–16 phones. You are clerks in Herod’s palace, and you have read his secret order. Steal his keys and get out before dawn to warn the family. Allow 20–30 minutes.

## Play

Choose **Party → The Bethlehem Dossier → Host on the TV**. Scan the QR code on each phone, choose a name, clothes, hair and colour, then tap **Ready**. Select **Start** on the TV. Hold the phones sideways.

- Walk with the stick and press the round button to use whatever is nearby. Opening a puzzle shows it on your phone. The TV shows the whole palace.
- When the captain’s boots sound, look busy at a desk. If he sees you anywhere else, you are caught: you freeze for 30 seconds and the group loses ten seconds. Herod does the same in his study.
- Puzzles give a riddle instead of instructions. A **?** appears once a puzzle has been stuck for a minute, and offers a clearer hint after two.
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

- `rules.mjs` runs the night on the host. `puzzles.mjs` makes and checks the puzzles. Answers never reach a phone.
- `ui/party/games/bethlehem-dossier/` draws the palace, clerks, lobby and phone puzzles.
- `art/` holds the full-size comics and `soundtrack.ts` holds *Thread of Light*. After changing either, run `npm run build:dossier`.

This replaced the three-act case shipped in desktop v0.3.7. That version remains in the Git history.
