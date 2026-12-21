# Play Sofa Arcade over your home Wi-Fi

The local host runs on your Mac. Phones open pages served directly by that Mac, and room changes are pushed to the TV and phones as they happen. The turn-based games share room authority, turn validation and retry protection with the hosted implementation. Gravity Orchard uses the local realtime coordinator. Internet access is not needed during a local game once the files and Node.js are available.

## Start

1. Install Node.js **22.13 or newer** if it is not already installed. Use the official installer at https://nodejs.org/ .
2. Extract the Sofa Arcade local-play download, or open the complete project checkout.
3. Open Terminal in that folder and run:

```sh
node scripts/lan-server.mjs
```

No `npm install`, framework build, cloud account, or database setup is required for this mode. In a full checkout, `npm run lan` is an equivalent shortcut. On a Mac, you can also double-click `start-sofa.command` in the extracted folder.

4. Open the local address printed in Terminal on the Mac, for example `http://192.168.1.20:4177/`. Keep Terminal open.
5. Select an available game and host it on the TV. Scan the room QR code with each phone. All devices should use the same home Wi-Fi/LAN. For Gravity Orchard, select **Enter the orchard** on the TV, then **Use touch controls** and **Ready** on both phones. For tilt, use a Mac app build with trusted phone access.

Cast the Mac browser to the TV as usual. The phone-to-Mac traffic stays on the LAN; casting itself can still add display delay. A direct cable or running the local page in the TV browser avoids a separate screencast step where supported.

To stop, press **Control+C** in Terminal. Two-seat rooms and The Bethlehem Dossier are saved in `.sofa-lan/rooms.sqlite`; keep this folder to resume within the normal 24-hour room lifetime. Phone credentials remain in each browser. These local rooms are separate from rooms created on the public Site.

## Connecting the phones

Use the Mac's local network address printed by the server. `localhost` and `127.0.0.1` on a phone refer to the phone itself. The local host puts a LAN address into the QR even if the Mac page was opened through localhost.

If more than one address is printed, use the address associated with your home Wi-Fi. Opening that address on the Mac makes the room QR use the same address. VPN or guest networks can isolate devices; your normal home Wi-Fi is the easiest setup. If macOS asks about incoming connections for Node, allowing it on your trusted home network lets the phones reach the host.

If port 4177 is in use:

```sh
node scripts/lan-server.mjs --port 4178
```

A different port in this checkout still uses the same SQLite file. Use a separate checkout or a test harness with a temporary database for an independent host.

This is a local HTTP host for a trusted home network. It does not expose a public internet server, configure router port forwarding, or create a tunnel. Keep the host running only when you want to play locally.

## Party games

Open **Party → Tap Race → Host on the TV** for 2–16 phones. Guests can scan the QR code or choose **Join a party** and enter the TV code. Each guest chooses a name and look, then taps **Ready**. On the TV, select **Start** once at least two guests are ready. The podium has **Next round** and a **Players** button for managing seats.

Select **End party** on the TV to close the room and release its seats. Stopping the host also closes its parties. If a phone disconnects, its seat stays reserved for 30 seconds after the host detects the disconnect.

The Mac app can show a second phone link when trusted local access is ready. Select **Show phone link with tilt** on the TV to use the HTTPS QR code. Games that offer tilt keep touch controls available until the phone sends a valid sensor sample.

See the [party contract](PARTY_CONTRACT.md) for limits, routes, and game authoring.

## The Bethlehem Dossier

Choose **Party → The Bethlehem Dossier → Host on the TV**. Leave the TV in classic mode for 2–6 phones or enable **Shared table** for 1–16 phones before seating the group. Each phone scans the QR code or enters the six-character code under **Join a party**. Enter a clerk name and tap **Sit Down**. The host can cycle through **The Star Reader**, **The Linen Thread** and **The Clay Sparrow** with **Next watch**. Select **Open the Dossier** once the players are seated. Shared table can start with one phone. Compare phone clues out loud and watch the TV for the next step.

**Puzzle guidance** starts at **Escape Room** in new rooms. The host can choose **Guided** for explicit directions or **Master Detective** for fewer clues before opening the case. This choice works with either seating arrangement and carries over to the next watch. Tap **Hint** on a phone for a private nudge, then ask to see how the clues connect. A worked answer requires a separate confirmation. The watch keeps running, with no hint penalty.

On a phone, use **Practice** while everyone joins. Tap a page name or swipe across the paper. Tap your name for sound and player settings.

After a scene closes, select **Story so far** on the TV or tap your name and **Story so far** on a phone. Browse earlier pages with Previous and Next. This leaves the timer running and keeps everyone else on their own screen.

During play, hover over **Join case** on the TV to show the QR code. Click the code to pin it and press Escape to hide it. A new phone on the same Wi-Fi can scan in while a seat is free. To leave, tap your name on the phone and choose **Leave case & free my seat**. Held items return to the table. To take a short break, keep the tab open instead. The host can free abandoned seats under **Host → Seated clerks**.

**Shared table.** Each phone can hold one clue and one tool. Picking something up opens **My desk**. Each object has one holder. Tap **Table** to swap a held item for a free one or **Return** to set it down. Ask a holder for an occupied item, or offer yours to a player with a free hand. The other person has 20 seconds to accept. The Gate and Wax readers can tap **Packets** to compare and mark matches while others restore missing entries or investigate the copied seal.

At the ledgers, use the page and tool together or split them between two phones. The operator can sign a reading and the reader can file it later. Pin the loose references for everyone. With three or more players, guided mode suggests a question for each free phone. Tap **Leads** to find investigations anyone can take on. **Notes** keeps the evidence together. On a ledger, choose **File**, review the entry and tap **Log**.

In **The Porter’s Appeal**, pass the gate log after lighting just one mark. Only the current reader sees the revealed passage until they pin it. Balance a chest and tap **Pin weighing** to share a signed slip. Pin the customs rule and at least two weighings before the fourth finding. Any clerk can then sign the petition through the cipher. The group can skip it without affecting the escape.

A phone that stops checking in returns its items automatically after 30 seconds during active play. Pauses and story panels give everyone time to read. The TV host can recall an item from **Host** without removing the player. Shared readings and pinned notes survive a return. During the cipher, up to four phones can turn rings. Other players can compare the three roads under **The night post**. Check the stops, recipients, patrols and escorts.

During the escape, pick up the route pencil, signal lamp or provision scales. In **The Last Dispatches**, verify the stops and recipient to make an optional letter available. Only the route pencil holder can commit the letter with a matching route. At dawn look for a reply alongside the six letters anyone can open.

**Classic mode.** The opening needs a Gate report and a Wax report. Each group picks two envelopes from the TV. At the ledgers, use **Take desk** to work an instrument. You can read any other ledger without claiming it. The fifth and sixth phones suggest two different Archive puzzles, which anyone can try until the escape ends. At the cipher, swipe a drum up or down or tap its arrows. The TV shows who last moved each ring. You can tackle the beacon, route and provisions in any order.

Each restored record earns a pass for a different road. Check **Patrol schedule** for tonight’s two stops. Plot the route on a phone, then tap the paper pass at the border to travel with its guides. **Send escape route** travels without a guide. There is always a clear road, even if the table skips the Archive. Once a clerk locks the route, later archive finds still count in the closing account.

At the last crossing, advance the TV one page to see the road you chose. In classic mode, tap the wax on each phone to open a different letter. **Your letter** in the discussion lets you read it again if the host has already turned the page.

Press **H** for host controls or **Space** to pause and resume during puzzles. The clock starts at 55 minutes. You can finish in overtime. Reload the same browser tab to reconnect to a saved case. Filed work is shared. Unsubmitted notes stay on the phone while you switch tasks, but a reload clears those drafts. If a phone loses its session, the TV host can free its seat for a replacement.

**Reset Table** clears puzzle progress after confirmation. It keeps the seated players and advances to the next watch. Check the evidence again. The tariff, star chart, arrival hour, cargo, archive solutions and patrols can all change.

## Implementation and tests

`server/lan.mjs` serves the authored UI and local assets, adapts Node's built-in SQLite to the existing `server/rooms.mjs` API, applies checked-in SQL migrations, and streams authenticated room updates at `/api/rooms/CODE/events`. For authenticated HTTP and SSE, credentials use the Authorization header and never appear in URLs or QR codes. Streams recheck credentials and maintain presence. Cross-origin requests, unknown Host headers, and access outside the intended static files are rejected.

Room API writes require one exact same-origin `Origin` header and one `Content-Type: application/json` header. Send a JSON object when the command has a body. This applies to the HTTP host and to the Mac app's HTTPS controller listener. Browsers add the Origin header to same-origin writes. Command-line clients and test harnesses must supply it explicitly. Use the same scheme, host and port as the request URL. The game page's content security policy blocks framing and allows local assets and the host's own WebSocket.

The default host permits 64 unexpired rooms. Each peer outside loopback can attempt six room creations per minute. A rate limit returns HTTP 429 and a full room store returns HTTP 503. The HTTP listener accepts 64 sockets, with eight reserved for local loopback connections. The HTTPS listener has its own 64-socket limit. The host accepts 24 live event streams across both listeners and up to two per seat in each room to allow reloads. Extra streams return HTTP 429. Gravity Orchard can keep up to 32 active coordinators and reclaims expired rooms when it needs a slot.

`ui/transport.mjs` reads local-host metadata and manages fetch/SSE reconnects. The published Site keeps its cloud transport. The local server does not change the public Site's hosting or database.

Run the focused local transport tests with:

```sh
node --test server/lan.test.mjs ui/transport.test.mjs
```
