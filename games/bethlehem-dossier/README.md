# The Bethlehem Dossier

A three-act cooperative escape room for one TV and 2–6 phones in classic mode or 1–16 phones in the Shared table beta. Compare dispatches, divide the evidence among four desks, decipher a message and plan an escape. Allow 45–60 minutes.

## Play over Wi-Fi

Run `npm run lan` from the Sofa Arcade root or open `start-sofa.command` in the portable ZIP. Choose **Party → The Bethlehem Dossier → Host on the TV**. For shared play, turn on **Shared table** in the TV lobby before inviting everyone. Scan the QR code, give each clerk a name and tap **Sit Down**. Select **Open the Dossier** when everyone is seated.

Start with **The Star Reader** or use **Next watch** on the TV for **The Linen Thread** or **The Clay Sparrow**. Each watch has different evidence, two new archive solutions and its own patrol schedule. Look for a detail in the opening scene that returns in a letter at dawn.

The TV host can use **H** for controls and **Space** to pause during puzzles. Use the arrow keys to move through story panels and **Escape** to skip. Reload the same tab to return to the case. See the [LAN guide](../../docs/LAN.md#the-bethlehem-dossier) for setup and recovery.

See the [opening book](docs/story.jpg), then the first puzzle on the [TV](docs/tv.jpg) and [one phone](docs/phone.jpg). The [playtest notes](docs/PLAYTEST.md) cover the multiplayer checks and the remaining live-table questions.

## Listen on the TV

In the lobby, open **Audio** to [try the six movements](docs/music.jpg) of *Thread of Light*. Select a title to hear it, then try another while it plays. Close the panel to stop. During play the panel identifies the current piece and lets you adjust music, effects and volume. After a reload, choose **Enable audio** to let the browser play sound again.

The ledger music grows as the table files findings. At the crossing, listen for the sound of the road you took. On a phone, tap your name to turn on **Desk effects**, set the volume and test the stamp. Phones start quiet.

## Shared table beta

Each phone has room for one clue and one tool. Pick up a free object, tap **Table** to swap it for another, or tap **Return**. Ask someone to pass an occupied object or offer your own. The receiving hand must be empty and the other person has 20 seconds to agree. The TV shows who holds what. The official case file, readings and pinned excerpts stay with the table.

1. **Check the seals.** Compare the public packet faces against the Gate and Wax slips. One phone can file both reports in turn.
2. **Investigate.** Four readers can consult the Ridge survey, Silver tariff, Night watches and Amos’s account while others work the ledgers. Pin useful passages for the group. To file a finding, hold the page and its instrument together and log a code with a supporting measurement. The Archive stays open to everyone.
3. **Decode and leave.** Pick up a cipher ring, set it, and pass it on or swap to the next. The settings stay put. The route pencil, signal lamp and provision scales each control a different part of the escape.
4. **Read the letters.** All six letters are available to every phone. Read marks are local to that phone and clear on reload.

### The Porter’s Appeal

A guard has stopped two porters at the south gate. Anyone can open the petition at the top of the table, even with empty hands. It closes when the group logs its fourth finding.

- Take the gate log and oil lamp. Slide the lamp toward a mark or tap the mark to read one passage. Pass the log and keep the lamp. The next reader can pin the revealed passage without lighting it again.
- Take the caravan manifest and scales. Balance a chest and choose **Pin weighing** to sign a slip for the table. If you return the scales, you can still pin saved readings from the manifest.
- Open **The Porter’s Appeal**. Compare signed weighings with the pinned customs rule, choose whom to release and which chest to inspect, then sign. You can try again without a strike. A successful appeal leaves a note with the letters at dawn.

The appeal is optional. You can finish the whole case solo and skip it on any watch.

### Rejoining the table

Sleeping phones give up their items after 30 seconds without a check-in during active play. **Host → Recall → Return to table** frees one immediately. Reloading restores the current hand. A reset keeps the mode, clears the notes and moves to the next watch. In larger groups, rotate readers during the two-slip opening and the four-ring cipher. The 16-seat limit is a technical capacity. First-time pacing on physical phones still needs playtesting.

## Classic mode

1. Divide the opening dispatches between Gate and Wax clerks. Each slip fits two envelopes. The pair of reports identifies a single packet.
2. The first four phones open different [ledgers](docs/ledgers.jpg). Share clues across desks and use each instrument to log a finding. Two extra clerks can recover the baker’s key and divide the emergency rations. Anyone can open **Archive** through the escape. Each record earns a different road pass.
3. Swipe the [cipher drums](docs/cipher.jpg) or tap the arrows. The TV shows which clerk last moved each ring. Then split the beacon, route and provisions between phones. The shared route can be corrected one leg at a time until locked. Travel alone or use a pass at the border to take a road that would otherwise be guarded.
4. At dawn, the route decides which of three illustrated endings you see. Each clerk can open a letter on their phone and read it aloud. Choose **Your letter** during the discussion to return to it.
5. In the debrief, compare the fictional case with the source passages. **Reset Table** keeps the players seated and opens the next watch. The central story and instruments return. Work out the new readings before choosing a road.

## How it fits into Sofa Arcade

- [The registry](../registry.mjs) loads the [room adapter](shared/adapter.ts). It translates authenticated room commands into the [game reducer](shared/gameEngine.ts). The host validates answers and permissions, tracks attempts and returns submission feedback only to the submitting phone.
- The [casebook](shared/casebook.ts) supplies the evidence for the screens and the engine. Existing saved games keep their original clues and cipher until reset.
- [Table ownership](shared/table.ts) checks the current object and hand on every exchange. [The evidence rules](shared/tableEvidence.ts) check instrument readings. [The projection](shared/projection.ts) limits private material to the relevant screen.
- [The room service](../../server/rooms.mjs) owns six-character codes, credentials, seats, revisions, retries and SQLite persistence. A case uses the standard 24-hour room lifetime. A reset starts a new match with the same seats.
- [The shell](../../ui/app.js) loads the [TV and phone screens](src/App.tsx) on demand and provides the shared room client, authenticated event stream, audio engine and LAN address. The [phone entry](src/phone.mjs) loads the same room client and audio directly when someone scans the QR code. The game uses the Party shelf and stays outside the short round rotation.
- [The delivery list](../../server/bethlehem-delivery.mjs) separates the private engine from the browser bundle, offline fonts and comic panels. Original PNGs stay in this directory. The ZIP and Mac runtime include the optimized assets.

## Develop from the repository root

Edit `shared/` and `src/`. After installing the root dependencies, run the following commands. The generated `engine.mjs` and `ui/games/bethlehem-dossier/` let the portable host run without a compiler.

```sh
npm run build:dossier
npm run build:dossier -- --check
node --test games/bethlehem-dossier/*.test.mjs tests/integration/bethlehem-dossier.test.mjs server/room-leases.test.mjs
node --test tests/browser/bethlehem-dossier.browser.test.mjs
SOFA_DOSSIER_FULL_TABLE=1 node --test tests/browser/bethlehem-table.browser.test.mjs
```

The browser tests use Playwright Chromium for classic journeys and shared sessions on one, two and eight phones. The full table flag adds four, twelve and sixteen phones. See the [release guide](../../docs/LOCAL_RELEASE.md) for generating the served copies and portable archive.

[Original puzzle design notes](docs/CRITIQUE_AND_MECHANICS.md) contain spoilers.
