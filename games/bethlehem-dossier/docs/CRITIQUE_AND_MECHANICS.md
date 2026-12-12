# Critique & Mechanics Overhaul — *The Bethlehem Dossier*

## 1. Critique of the Initial Prototype (`v1`)

After auditing the full codebase (`shared/`, `party/`, `src/components/`) against Escape Mail's design principles (*Family Secrets*, *Shinobi*, *The Shackleton Series*) and the mixed-audience party goal, seven concrete flaws emerged in the `v1` scaffold:

### 1.1 Pre-Filled Answer Spoilers (Critical)
Every puzzle selector and numeric field in `v1` defaulted to the exact winning solution:
- `MobilePlay.tsx`: `act1Pick = "DISP-53"`
- `TrayA.tsx`: `selected = "F-47"`
- `TrayB.tsx`: `selectedBeacon = "B-31"`
- `TrayC.tsx`: `selected = "CAVE-06"`
- `TrayD.tsx`: `selectedSeal = "F-13"`
- `Act3Mobile.tsx`: `road = "RD-3"`, `flame = "AMBER"`, `pulse = "13"`, `gold = 34`, `frankincense = 13`, `myrrh = 26`
- `MobilePlay.tsx` & `validation.ts`: Printed `(7-1-6-3)` verbatim inside the Twist Cipher instructions and error message.

A player could literally mash **Pin / Submit** across every act without solving a single puzzle.

### 1.2 Act 1 Had Zero Table-Talk Asymmetry
Both Card 1 (*Palace Guard Shift Ledger*) and Card 2 (*Herod's Private Seal Guide*) rendered on every player's phone simultaneously, turning the warm-up into a silent 10-second solo filter. Splitting Card 1 vs. Card 2 across connected seats (with a solo fallback toggle) forces immediate cross-table conversation in the first 3 minutes, teaching the core social loop before Act 2 begins.

### 1.3 Act 2 Mechanical Duplication & Over-Explained UI
- **Trays A & C** used the exact same 6-row text strikeout list.
- **Tray B** spoiled its own astrolabe deduction by highlighting `LE-5` and `TA-2` in gold and printing `LE-5 → 195°` / `TA-2 → 105°` right in the center of the SVG, AND never synced the live rotation angle to the TV compass unless the user clicked a separate button.
- **Tray C** used a plain binary button (`Hold Oil Lamp`) instead of a tactile torch/lamp reveal, and displayed the Watch conversion inside a blue instruction box on Tray B labeled *"Share Aloud → Donor Bezel for Tray C"*.
- **Tray D** printed both `Net` and `Gross` on every chest button and printed `Gross - Net = 6 minas tare` automatically when tapped—eliminating the actual weighing interaction.
- **Guided vs. Expert toggle** barely changed anything beyond a single badge, and all donor notes sat inside bright blue callout boxes spoiling which tray needed what.

### 1.4 Twist Cipher Lacked a Physical Instrument
`TWIST_CIPHER` asked players to mentally subtract a repeating 4-digit key `[7, 1, 6, 3]` across 16 letters (`ZFOCL DNLSE GW KBCQ`) and type `SEIZE CHILD AT DAWN` into a plain `<input>`. In a living room party setting, manual Caesar arithmetic across 4 shifting offsets is tedious and error-prone. Replacing it with **Herod's Brass 4-Dial Cipher Box**—synced live between mobile and TV—turns the moment into a tactile, visual click-into-place reveal.

### 1.5 Act 3 Soft-Lock & Map Spoilers
- **Soft-Lock:** Once Act 3 began, Trays A–D disappeared from mobile phones, making it impossible to look up Tray D's 6 chest weights (`Net Gold = 18 + 16 = 34`, `Net Myrrh = 11 + 15 = 26`) unless someone memorized them. A persistent **Dossier Evidence Locker** eliminates this soft-lock.
- **Map Spoilers:** `HostBoard.tsx` printed `"Clear at Hora X (Patrolled XI)"` right on the map nodes, and mobile path building didn't preview on the TV until final submission. Separating the **Garrison Patrol Schedule** from map node labels and broadcasting `PREVIEW_ESCAPE_PATH` live turns the TV map into a tense tactical planning board.

### 1.6 Duplicated State Machine
`party/server.ts` and `src/lib/roomClient.ts` duplicated all 12 message handlers independently. Extracting a single pure reducer in `shared/gameEngine.ts` guarantees identical behavior in local `BroadcastChannel` mode and live PartyKit rooms.

### 1.7 Narrative Delivery Was Dry Text Captions
Story beats existed only as single-line footer strings (`lastCaption`). A **Comic-Panel Slideshow Reveal** (`ComicSlideshow.tsx`) at key transitions (Opening Briefing, Act 2 Discovery, The Red Seal Twist, Magi Saved, Dawn Escape Victory) gives the room dramatic pacing, shared cinematic breathing room, and visual world-building without heavy video streaming overhead.

---

## 2. Upgraded Mechanisms & Architecture

| Phase | Core Mechanism Upgrade | Two-Screen Coupling |
| :--- | :--- | :--- |
| **Story Beats** | 5 comic slideshow decks (8 custom 16:9 hand-inked graphic novel panels) + Web Audio stingers | TV plays full-stage panel slideshow with Ken Burns motion & captions; phones show companion beat status |
| **Act 1** | Asymmetric Card 1 / Card 2 split by `seatIndex % 2` (with solo override) | TV displays 5 visual wax-sealed dispatch envelopes (gate, wax badge, glyph icon, hour, weight) |
| **Tray A** | Parchment Census + interactive **Roman Coin Currency Abacus** (`24 Denarii ÷ rate`) + Judean Road Survey margin sketch | Pins `F-47` onto the TV War Room board |
| **Tray B** | Unspoiled **Brass Astrolabe** (no auto-azimuth readout; player reads outer degree ring) + **Flip Backplate** for Hebrew Night Watches | Live rotation (`SET_ASTROLABE_ROTATION`) spins the projected Brass Compass Rose on the TV in real time |
| **Tray C** | **Night-Watch Timeline Strip** (`Hora I–XII`) + **Visual Terraced Cave-Stall Map** + **Touch-Drag Oil-Lamp Spotlight** revealing faint iron-gall marginalia | Pins `CAVE-06` onto the TV War Room board |
| **Tray D** | **3-Tap Shattering SVG Crimson Wax Seal** + **Interactive Two-Pan Brass Balance Scale** (Gross hidden until balanced with weights) + Tyrian Tariff Stamp | Pins `F-13` onto the TV War Room board |
| **Twist** | **Herod's Brass 4-Dial Cipher Box** (`0–9` per tray finding) with live mechanical letter tumbling | Dial positions mirror live onto the TV's giant brass cipher display until `SEIZE CHILD AT DAWN` snaps into focus |
| **Act 3** | Persistent **Dossier Evidence Locker** + separated **Garrison Patrol Schedule** + Beacon Signal & Provision Seal | Mobile path taps (`PREVIEW_ESCAPE_PATH`) draw a glowing moonlight trail live on the TV map and illuminate active Roman patrol torches for that Hora |
| **Debrief** | Host-synced **What Was Real? Historicity Cards** (`debriefCardIdx`) | Advancing cards on `/host` highlights the matching debrief card on all phones |
