# The Bethlehem Dossier playtest

This pass uses the local Sofa Arcade server and separate Chromium sessions for the TV and each phone. The clients join through the Party shelf and play by tapping the controls. They share the ordinary room service. The scripted players already know the answers, so their run time says nothing about first-time difficulty.

## What the players see

1. **Compare dispatches.** The [TV](tv.jpg) lays out five sealed envelopes. Each [phone](phone.jpg) has one slip. Two envelopes fit each report and only one fits both. A signer's report stays attached to that player if a different seat leaves.
2. **Divide the work.** The [ledgers](ledgers.jpg) open at different desks by seat. Filing a code requires a matching reading. Clerks can read each other’s reference material, and the other two seats get separate optional assignments. Losing a desk locks its controls.
3. **Turn the rings.** The [cipher](cipher.jpg) changes on all screens. Turning one drum preserves a teammate’s move on another. The red seal reveals the next assignment.
4. **Plan together.** The [route board](route.jpg) and phones share a trail. The navigator can back up a leg after a failed attempt. Other players can read the manifest, signal or prepare provisions at the same time.
5. **Compare the accounts.** The closing cards follow the TV. Each card separates a detail invented for the case from the passage it draws on and asks the table a question. Recovered records credit their solvers.

## Problems reproduced and checked

| During play | What changed | Check |
| --- | --- | --- |
| A single slip or the introductory narration could identify the dispatch. | Removed the gate name from the introduction and the Wax clue from the Gate artwork. | Try all ten pairs on both slips in each version. Check both signing orders on small phones. |
| Every phone started at Ledger A. A correct selection could skip the instrument. | Suggest a different task by seat and check the finding against the reading on the server. | Four desks and two records in parallel. Try the code alone and an incorrect reading. |
| Five fast taps under 470 ms of delay moved the astrolabe only once. | Apply each key turn relative to the current angle. Direct dragging still sets a bearing. | Five turns advanced 75°. Dropping one committed response and retrying produced exactly one full turn from 24 steps. |
| A story panel interrupted an archivist mid-puzzle. | Preserve the draft while a panel is visible, the host pauses or the clerk consults a ledger. | Resume the interrupted cache, complete it and check both credits. Refresh still clears unfiled phone drafts. |
| Old feedback covered a route button. A completed room said “PAUSED”. | Clear notices at phase boundaries and display “CLOSED” on all screens. | Try a rejected route, undo twice, reroute and finish. |
| The first closing card ran 117 px below a 720p TV. | Place results beside each other, shorten the card and follow the TV’s current page on phones. | Measure all six cards at 1280 × 720. |

## Reproduce

From the repository root, install the locked dependencies and Playwright Chromium as described in the [release guide](../../../docs/LOCAL_RELEASE.md). Run these checks.

```sh
npm run build:dossier
node --test games/bethlehem-dossier/engine.test.mjs tests/integration/bethlehem-dossier.test.mjs
node --test tests/browser/bethlehem-dossier.browser.test.mjs
```

The browser suite plays both a two-seat case with a 1440 × 900 TV and a full six-seat case at 1280 × 720. Phone viewports range from 320 to 412 pixels wide in that suite. The separate recorded run includes a 430-pixel phone. The engine suite covers three watches. For each watch the ten possible routes yield one clear path. The mist permits three, two and two paths respectively. The ledger evidence and optional records stay the same across watches.

Additional fault checks used a temporary SQLite database, delayed responses, offline browser contexts, a host process restart, and a phone that lost its seat while disconnected. These are simulated faults on a single computer.

## Next test with people

Run once with two newcomers and once with six. Give them the join instructions and let the game explain the rest. Keep the 55-minute watch running unless the group needs a break. Record only observations the players have agreed to share.

- Note when each player first contributes something another clerk uses. Record long waits, accidental takeovers and the last useful task before the ending.
- For each hint, note what players were trying and whether the clue changed their next action. Separate difficulty reading the interface from difficulty solving the puzzle.
- From the couch, check that players can distinguish the seal shapes, read the patrol list and follow another person’s changes without walking up to the TV.
- Check touch response, orientation, audio balance, sleep and rejoin on real iOS and Android devices over Wi-Fi. Ask what surprised people before disclosing alternate paths or missed records.

The target length, replay interest and group difficulty still need first-time players. Browser automation cannot establish them.
