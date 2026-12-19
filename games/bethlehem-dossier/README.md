# The Bethlehem Dossier

A three-act cooperative escape room for one TV and 2–6 phones. Compare dispatches, divide the evidence among four desks, decipher a message and plan an escape. Allow 45–60 minutes.

## Play over Wi-Fi

Run `npm run lan` from the Sofa Arcade root or open `start-sofa.command` in the portable ZIP. Choose **Party → The Bethlehem Dossier → Host on the TV**. Scan the QR code, give each clerk a name and tap **Sit Down**. Select **Open the Dossier** when everyone is seated.

Start with **The Star Reader** or use **Next watch** on the TV for **The Linen Thread** or **The Clay Sparrow**. Each watch has different evidence, two new archive solutions and its own patrol schedule. Look for a detail in the opening scene that returns in a letter at dawn.

The TV host can use **H** for controls and **Space** to pause during puzzles. Use the arrow keys to move through story panels and **Escape** to skip. Reload the same tab to return to the case. See the [LAN guide](../../docs/LAN.md#the-bethlehem-dossier) for setup and recovery.

See the [opening book](docs/story.jpg), then the first puzzle on the [TV](docs/tv.jpg) and [one phone](docs/phone.jpg). The [playtest notes](docs/PLAYTEST.md) cover the multiplayer checks and the remaining live-table questions.

## Listen on the TV

In the lobby, open **Audio** to [try the six movements](docs/music.jpg) of *Thread of Light*. Select a title to hear it, then try another while it plays. Close the panel to stop. During play the panel identifies the current piece and lets you adjust music, effects and volume. After a reload, choose **Enable audio** to let the browser play sound again.

The ledger music grows as the table files findings. At the crossing, listen for the sound of the road you took. On a phone, tap your name to turn on **Desk effects**, set the volume and test the stamp. Phones start quiet.

## At the table

1. Divide the opening dispatches between Gate and Wax clerks. Each slip fits two envelopes. The pair of reports identifies a single packet.
2. The first four phones open different [ledgers](docs/ledgers.jpg). Share clues across desks and use each instrument to log a finding. Two extra clerks can recover the baker’s key and divide the emergency rations. Anyone can open **Archive** through the escape. Each record earns a different road pass.
3. Swipe the [cipher drums](docs/cipher.jpg) or tap the arrows. The TV shows which clerk last moved each ring. Then split the beacon, route and provisions between phones. The shared route can be corrected one leg at a time until locked. Travel alone or use a pass at the border to take a road that would otherwise be guarded.
4. At dawn, the route decides which of three illustrated endings you see. Each clerk can open a letter on their phone and read it aloud. Choose **Your letter** during the discussion to return to it.
5. In the debrief, compare the fictional case with the source passages. **Reset Table** keeps the players seated and opens the next watch. The central story and instruments return. Work out the new readings before choosing a road.

## How it fits into Sofa Arcade

- [The registry](../registry.mjs) loads the [room adapter](shared/adapter.ts). It translates authenticated room commands into the [game reducer](shared/gameEngine.ts). The host validates answers and permissions, tracks attempts and returns submission feedback only to the submitting phone.
- The [casebook](shared/casebook.ts) supplies the evidence for the screens and the engine. Existing saved games keep their original clues and cipher until reset.
- [The room service](../../server/rooms.mjs) owns six-character codes, credentials, seats, revisions, retries and SQLite persistence. A case uses the standard 24-hour room lifetime. A reset starts a new match with the same seats.
- [The shell](../../ui/app.js) loads the [TV and phone screens](src/App.tsx) on demand and provides the shared room client, authenticated event stream, audio engine and LAN address. The game uses the Party shelf and stays outside the short round rotation.
- [The delivery list](../../server/bethlehem-delivery.mjs) separates the private engine from the browser bundle, offline fonts and comic panels. Original PNGs stay in this directory. The ZIP and Mac runtime include the optimized assets.

## Develop from the repository root

Edit `shared/` and `src/`. After installing the root dependencies, run the following commands. The generated `engine.mjs` and `ui/games/bethlehem-dossier/` let the portable host run without a compiler.

```sh
npm run build:dossier
npm run build:dossier -- --check
node --test games/bethlehem-dossier/engine.test.mjs tests/integration/bethlehem-dossier.test.mjs
node --test tests/browser/bethlehem-dossier.browser.test.mjs
```

The browser tests use Playwright Chromium for full two- and six-phone journeys. See the [release guide](../../docs/LOCAL_RELEASE.md) for generating the served copies and portable archive.

[Original puzzle design notes](docs/CRITIQUE_AND_MECHANICS.md) contain spoilers.
