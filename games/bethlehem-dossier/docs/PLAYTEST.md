# The Bethlehem Dossier playtest

This pass uses the local Sofa Arcade server and separate Chromium sessions for the TV and each phone. The clients enter through the Party shelf or its direct TV and phone links and play using the on-screen controls. They share the ordinary room service. The scripted players already know the answers, so their run time says nothing about first-time difficulty.

## Escape Room

Start a new case in the TV lobby and verify **Escape Room** is selected. Change guidance and reload the TV. Check joining phones and the next watch. The [puzzle plan](ESCAPE_ROOM.md) contains spoilers.

- Try a first pass without hints. A clerk should be able to describe what the evidence means and why they picked a tool. Check a wrong entry before asking for help.
- Ask for a nudge on one phone and a worked answer on another. Verify that the TV and partner never see a private hint. Back out at the warning, close the note, reopen it and check the first nudge is safe.
- Try both topics in the gate log. Start an Archive answer, open a hint and press Escape. Repeat with a host pause. Recall the item during a hint. Solve an open lead from another phone. Check that an obsolete note closes and the underlying desk survives.
- Interrupt a hint request. Tap **Try again** and verify the same step arrives with no change to the underlying report. Keep one ring in place while opening a hint for the second ring. Check the route, signal, provisions and a runner’s letter separately.
- Swap the census for a slip. Have someone else take it. Check their roll starts clean and your own pencil marks return when you take it back. Refresh to clear these local notes.
- The engine tests submit worked answers for every watch. The [browser tests](../../../tests/browser/bethlehem-table.browser.test.mjs) exercise the room setting, separate shelves, handoffs, drafts, hints and extra opening repairs. Cold playtests with people still need to establish where the clues are too subtle or too direct.

## Shared table beta

Run the [shared browser checks](../../../tests/browser/bethlehem-table.browser.test.mjs) with a 720p TV and independent phone sessions. The default tests exercise a complete solo case, two-player consent and recovery, four players reconstructing a dispatch and eight players splitting the work. Set `SOFA_DOSSIER_FULL_TABLE=1` to add 3, 12 and 16 seats and a four-player appeal. The [ownership tests](../table.test.mjs) cover competing claims, private readings and late commands. [Room checks](../../../server/room-leases.test.mjs) exercise idle expiry and SQLite recovery.

| Simulated phones | Scenarios exercised |
| --- | --- |
| 1 | All three watches, including all four paired instruments, the appeal, an empty satchel and the six letters. The first two reports and the table also fit in a 320 × 488 viewport with room left for browser controls. |
| 2 | Pin Amos’s account, trade the oil lamp, preserve the hour, recall the lamp from a frozen phone and let an unattended hand expire. |
| 3 | Freeze the observer, recall the astrolabe, reload the chart and file a saved observation with both names credited. |
| 4 | Reconstruct a damaged dispatch, then divide the survey, chart, astrolabe and register. Sign a sighting, move the instrument and file the earlier result. Test a separate appeal at 320 × 568. |
| 8 | Reload the seventh and eighth seats, then pass the lamp and scales to their readers. |
| 12 | Occupy all four ledgers, all four tools and all four slips at the same time. |
| 16 | Repair ten entries and cross-check four workshops. Check for sixteen distinct suggestions. Pass all four instruments after signing evidence. Start an appeal before the fourth finding and finish it during the cipher. Give the rings to seats 8 through 11. Follow the twelve different suggestions on the remaining phones to check the roads. Send one letter and check the reply at dawn. |

Additional runs covered the gaps from 1 through 16 seats with opening repairs, suggested tasks and recovery after a lost instrument. Solo and 16-phone groups played all three watches through dawn. The other sizes exercised specific scenes. The additional sizes and watch variants used temporary scripts.

Video review covered the TV alongside a solo run, a two-phone handoff and a four-phone star investigation. Check the phone’s first visible choice after signing or accepting a handoff. Keep the current notes in view when the board is at 1280 × 720, including during overtime. Compare the cipher positions on both screens after each turn. Use actual device timings to judge latency.

A cold burst of phone joins exposed missing modules and opening art. The QR link now loads only the phone interface and its shared services. The LAN server staggers batches of join pages and reclaims completed HTTP asset connections at capacity. Test another simultaneous QR scan on actual Wi-Fi. Watch for downtime during Gate and Wax, confusion over who needs to accept a handoff, and any reader waiting through all four cipher rings.

### Phone controls

At 360 × 780, the old night watch occupied 2,198 CSS pixels from top to bottom. The clerk now opens a clue, lamp, dial, stall list or filing register in the same 780-pixel space. The opening, shared table, four ledgers, cipher, road, signal, provisions and letters all use the phone’s visible height. With enlarged text or long testimony, read inside the open page. The desk controls stay in place.

1. Take a ledger. Turn its pages by tapping a tab or swiping the paper. Slide the abacus coins, drag the lamp, turn the ring and move the hour hand. Check that the page stays put. A cancelled abacus drag should leave the previous rate intact.
2. Mark a household, start a filing and switch to **Notes**. Ask a partner to sign a reading. Return to **My desk** and check that the draft and crossed-out household survived.
3. Open the register and have the host pause. Check that the register disappears, then returns when play resumes. Hand the ledger over and check that the next reader gets a clean draft.
4. Turn a small phone sideways. Open **Archive** and check that the final action on both the safe house and relief cache is visible. Try the signal and provisions number stamps using **Erase**, **Set** and the keyboard.
5. After the crossing, open a letter, return to the list and check the history. Repeat with larger system text and a browser toolbar visible. Verify on real phones as well as with emulation.

### The Porter’s Appeal

The four-phone rehearsal puts a lamp and gate log in one pair of hands. Slide toward a mark, pass the log alone and reload the recipient’s phone. The other fold should remain unread. Pin the customs rule without the lamp. While the first two clerks trade the log, a third signs weighings. The fourth opens the petition without holding an object.

Keep the petition open while slips arrive. Compare loaded and declared weights. Try an incorrect pairing, then sign a correct one. Only the submitting phone should receive the correction. The TV credits the successful appeal. Listen for a brief answer in the next bar of *Ink by Lamplight*. Reopening the case must not repeat it. The six letters at dawn should still be intact, with a separate note from the porter.

The [table tests](../table.test.mjs) check both verdict directions for all 15 chest pairs on each watch. The [LAN tests](../../../tests/integration/bethlehem-dossier.test.mjs) cover simultaneous signatures, retry receipts and a saved appeal after restarting the host. On the next live playtest, note whether an empty-handed player can explain the decision and whether the appeal reveals the answer to Ledger D too soon.

## Classic mode

1. **Compare dispatches.** Choose a watch on the TV before opening the case. The [TV](tv.jpg) lays out five sealed envelopes. Each [phone](phone.jpg) has one slip. Two envelopes fit each report and only one fits both. A signer's report stays attached to that player if a different seat leaves.
2. **Divide the work.** The [ledgers](ledgers.jpg) open at different desks by seat. Filing a code requires a matching reading. Clerks can read each other’s reference material, and the other two seats get separate optional assignments. Losing a desk locks its controls.
3. **Turn the rings.** Swipe a drum on the [phone](drums.jpg) or tap the arrows. The [TV press](cipher.jpg) names the last clerk to move each ring. Turning one drum preserves a teammate’s move on another. The red seal reveals the next assignment.
4. **Plan together.** The [route board](route.jpg) and phones share a trail. The navigator can back up a leg after a failed attempt. Other players can read the manifest, signal or prepare provisions at the same time.
5. **Choose a crossing.** Check both passes in the patrol schedule. One archive record sends the couriers and the other brings the grain carts. Each can shield the family along one specific road. Plotting those stops still requires the correct folio gate. Send the route alone to risk a patrol, or spend the matching pass. The first accepted submission locks the shared road.
6. **Read the letters.** The [TV panorama](arrival.jpg) and the first witness change with the road. The other clerks hear from people they encountered during the case. Each phone can [open its letter](letter.jpg) while the table is still on that page or later during the discussion. The letters are fictional.
7. **Compare the accounts.** The closing cards follow the TV. Each card separates a detail invented for the case from the passage it draws on and asks the table a question. Recovered records credit their solvers.

## Problems reproduced and checked

| During play | What changed | Check |
| --- | --- | --- |
| Switching to a loose slip cleared private pencil marks. | Keep only row identifiers and choices in the clerk’s notebook. | Swap a page, let a partner use it, then take it back and check both phones. |
| A failed hint request could leave a blank note. | Allow the player to request the same step again. | Reject one hint submission and check that the retry returns only the nudge. |
| A single slip or the introductory narration could identify the dispatch. | Removed the gate name from the introduction and the Wax clue from the Gate artwork. | Try all ten pairs on both slips in each version. Check both signing orders on small phones. |
| Players could reuse most answers after a reset. | Tie the clues, archive records, cipher key, signal and patrols to the selected watch. | File old answers on a new watch, then finish two older saves with their original evidence. |
| The third watch’s correct folio fell outside the gate ranges. | Include F-63 in the last band. | Finish the third watch through the gate on a phone and test all ten trails. |
| Every phone started at Ledger A. A correct selection could skip the instrument. | Suggest a different task by seat and check the finding against the reading on the server. | Four desks and two records in parallel. Try the code alone and an incorrect reading. |
| Five fast taps under 470 ms of delay moved the astrolabe only once. | Apply each key turn relative to the current angle. Direct dragging still sets a bearing. | Five turns advanced 75°. Dropping one committed response and retrying produced exactly one full turn from 24 steps. |
| A story panel interrupted an archivist mid-puzzle. | Preserve the draft while a panel is visible, the host pauses or the clerk consults a ledger. | Resume the interrupted cache, complete it and check both credits. Refresh still clears unfiled phone drafts. |
| Old feedback covered a route button. A completed room said “PAUSED”. | Clear notices at phase boundaries and display “CLOSED” on all screens. | Try a rejected route, undo twice, reroute and finish. |
| The first closing card ran 117 px below a 720p TV. | Place results beside each other, shorten the card and follow the TV’s current page on phones. | Measure all six cards at 1280 × 720. |
| A delayed route could overwrite a teammate’s newer plan. | Check the shared trail on receipt. Only rebase a late submission if it matches the full preview. | Race two routes and confirm a single lock. Replay a committed request across a SQLite restart. |
| A notice hid the eastern return roads. Restoring the cache during the cipher also covered the printed text. | Keep TV announcements in the bottom caption. | Check long names and reduced motion. Restore the cache after a story interruption and check its credit below the press at 720p. |

## Reproduce

From the repository root, install the locked dependencies and Playwright Chromium as described in the [release guide](../../../docs/LOCAL_RELEASE.md). Run these checks.

```sh
npm run build:dossier
node --test games/bethlehem-dossier/*.test.mjs tests/integration/bethlehem-dossier.test.mjs tests/integration/audio-lifecycle.test.mjs
node --test tests/browser/bethlehem-dossier.browser.test.mjs
SOFA_DOSSIER_FULL_TABLE=1 node --test tests/browser/bethlehem-table.browser.test.mjs
```

The browser suite plays The Star Reader with two and six seats, plus The Linen Thread and The Clay Sparrow with two seats each. The TVs are 1440 × 900 and 1280 × 720. Phone viewports range from 320 to 412 pixels wide in that suite. The separate recorded run includes a 430-pixel phone. The engine suite covers three watches. For each watch the ten possible routes yield one clear path. Without a guide, mist permits three, two and two paths respectively. Both archive passes together make all three roads available on every watch. The opening reports, evidence at all four desks and both archive answers vary by watch. The story follows the same family, with details specific to each watch.

The first two-seat browser case turns back after a patrol and joins the grain carts. The six-seat case tries the couriers on the same road that just rejected the family. Both check distinct letters, reopening after a reload, and a TV page turn while a phone is reading. A separate unassisted run tested the wadi ending with reduced motion, 24-character names and an empty archive.

In The Linen Thread, turn the cipher’s first drum three places up and back. Check both the reading and the clerk’s name on the TV. In the separate six-seat recording, one clerk hands off a desk, four operate the instruments and two restore the archive records. The Clay Sparrow has a two-phone test with a host reload, a 320 × 568 phone and a grain cart crossing.

## Listening pass

The TV plays *Thread of Light* through Sofa Arcade’s shared Web Audio engine. Its 280 bars share a 6/8 pulse at 54 dotted-quarter beats per minute. Played once each, the six pieces last about 10 minutes 22 seconds before the last note dies away. In play each piece loops until the table moves on.

Click the TV lobby and listen for *Before the Watch*. Open [Audio in the lobby](music.jpg) and try a few tracks. They switch on a downbeat. Stopping, muting, taking the volume to zero, closing the panel or pressing **H** should end the preview. When sound is enabled, closing the panel brings back the lobby theme. Listen to at least five bars of the first piece before starting a case. Check that the opening starts at the first bar.

| Cue | Listen for |
| --- | --- |
| The Night Watch | A flute call over lute and bowed strings while the clerks compare dispatches |
| Ink by Lamplight | A second plucked part, a higher answer and a frame drum enter as findings arrive |
| The Red Seal | Pairs of short plucks around the cipher clicks |
| Beyond the Ridge | Frame drum and a faster melody on the flight south |
| Across the Brook | A coastal bell, rippling lute at the well or flute among the reeds |
| Light on the Hills | The opening tune returns in D major during the discussion |

File the first three ledgers several bars apart. Listen for extra parts over the continuing 96-bar melody. The fourth finding opens the cipher. The lobby preview plays the arrangement for two findings. The road heard in the lobby is the wadi.

Let a note ring while a clerk submits the last finding. The cipher should take over on the next available downbeat without cutting the note short. Repeat with a quick story skip. Pause and resume, mute music and effects separately and check that no second clock starts. Listen for a spike when muting just before an attack. On a phone, enabling effects should leave the music on the TV.

On the TV, replay the ending from the discussion and skip it in under one bar. The discussion melody should carry on from the same place if the replay never sounded. Reload an active case and check the **Enable audio** prompt. Phones start quiet. Set phone volume to zero, then raise it from the clerk menu and test the stamp.

In a two-phone test, the Wax clerk advanced the room while the Gate clerk’s response was delayed. The old confirmation used to play over the new screen. A late reply or a retry after a lost response now stays quiet across chapters and resets. The server still acknowledges the original action. A retry within its resulting chapter keeps its confirmation.

The original TV recording had long gaps and a plucked note beneath nearly every flute attack. The current score keeps a bowed part under the rests. Page turns use a short rustle so they do not compete with the melody. The seven-screen recording takes audio from the TV’s master output. Loudness is adjusted for the recording.

Additional fault checks used a temporary SQLite database, delayed responses, offline browser contexts, a host process restart, and a phone that lost its seat while disconnected. These are simulated faults on a single computer.

## Next test with people

Run once with two newcomers, once with six and once with a large group. Give them the join instructions and let the game explain the rest. Keep the 55-minute watch running unless the group needs a break. Record only observations the players have agreed to share.

- Note when each player first contributes something another clerk uses. Count spoken deductions as well as signed findings. Exclude pickups, duplicate pins and routine handoffs. Record the longest wait without a fresh decision, accidental takeovers and the last useful task before the ending. Ask each person privately, “What did the group do differently because of something you found?”
- For each hint, note what players were trying and whether the clue changed their next action. Separate difficulty reading the interface from difficulty solving the puzzle.
- From the couch, check that players can distinguish the seal shapes, read the patrol list and follow another person’s changes without walking up to the TV.
- Check touch response, orientation, audio balance, sleep and rejoin on real iOS and Android devices over Wi-Fi. Ask what surprised people before disclosing alternate paths or missed records.

The target length, replay interest and group difficulty still need first-time players. Browser automation cannot establish them.
