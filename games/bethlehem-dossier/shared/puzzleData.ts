import type { PlayerInfo, RoomState, Slip, StoryDeckId, TrayId } from "./types";

export const SCRIPTS = {
  act1Opening:
    "Bar the chamber doors. Parthian riders entered Jerusalem this evening asking for a newborn 'King of the Jews.' Verify the gate dispatch, locate the village, and identify the household before midnight so the Crown can greet him properly.",
  twistDecree:
    "Confirmation logged. Cancel the royal escort. Seal the south gate of Bethlehem before daybreak and hold the Hebron and Jericho roads. Under Crown Security Order Nine, every male child in the district two years and under is to be destroyed.",
  act3Briefing:
    "If you still serve the Crown, burn this sheet now. Malchus's garrison marches at sunrise. Signal the Parthians onto the eastern desert pass and walk the carpenter's family out toward Egypt.",
  closingVictory:
    "They cleared the south gate an hour before patrol torches reached the ridge. When Malchus searched the upper house, the cradle stood empty. Tonight the Egypt road runs dark to the border."
};

export interface StorySlide {
  title: string;
  location: string;
  image: string;
  caption: string;
}

export const STORY_DECKS: Record<StoryDeckId, StorySlide[]> = {
  INTRO: [
    {
      title: "The Eastern Riders",
      location: "JERUSALEM · FIRST WATCH",
      image: "/assets/bethlehem-dossier/comic-01-eastern-riders.webp",
      caption:
        "Parthian astronomers reach Jerusalem under a bright evening star, asking the watch where to find the newborn King of the Jews."
    },
    {
      title: "The Chancery Desk",
      location: "HEROD'S PALACE, JERUSALEM · 4 BC",
      image: "/assets/bethlehem-dossier/comic-02-herods-desk.webp",
      caption:
        "Herod summons his junior clerks to verify the border dispatch, trace the census roll, and identify the child’s household before midnight."
    }
  ],
  ACT2_DISCOVERY: [
    {
      title: "A Stall in Zone S",
      location: "BETHLEHEM · LOWER TERRACE",
      image: "/assets/bethlehem-dossier/comic-03-kataluma-night.webp",
      caption:
        "Every ledger points past the upper inn to the lower animal terrace of a cramped family home, where night shepherds found the child in a stone manger."
    }
  ],
  TWIST_REVEAL: [
    {
      title: "Crown Security Order #9",
      location: "SEALED ANNEX · SEIZE CHILD AT DAWN",
      image: "/assets/bethlehem-dossier/comic-04-twist-red-seal.webp",
      caption:
        "The red-wax annex revokes the royal escort. At first light Malchus will cordon Bethlehem and kill every boy two years old and under."
    },
    {
      title: "Defection Before Sunrise",
      location: "PALACE ARCHIVE · MIDNIGHT",
      image: "/assets/bethlehem-dossier/comic-05-defection.webp",
      caption:
        "You pack the ledgers and unhood a signal lamp. Before watchmen lock the gates, turn the Eastern scholars away from Jerusalem and guide the family south."
    }
  ],
  MAGI_SAVED: [
    {
      title: "Fire Above Tekoa",
      location: "JUDEAN HILLS · BEARING 105°",
      image: "/assets/bethlehem-dossier/comic-06-magi-beacon.webp",
      caption:
        "Amber fire rises from beacon B-31. Reading the warning pulse, the Parthian caravan wheels south-east toward the ridge track while Herod's riders watch empty roads."
    }
  ],
  ESCAPE_VICTORY: [
    {
      title: "The Last Crossing",
      location: "SOUTHERN CANYON · HORA XI",
      image: "/assets/bethlehem-dossier/comic-07-flight-to-egypt.webp",
      caption:
        "Joseph leads the donkey along a moonlit track while sentry torches sweep the limestone bluff overhead."
    },
    {
      title: "Crossing into Egypt",
      location: "BROOK OF EGYPT · FIRST LIGHT",
      image: "/assets/bethlehem-dossier/comic-08-dawn-egypt.webp",
      caption:
        "An hour before Malchus's company reaches the empty guest room in Bethlehem, the family crosses the wadi border with eastern trade goods enough for exile."
    }
  ]
};

// A departure can renumber the seats. Keep the filed report's signer
// on their own slip while the opposite half of the table finishes.
export function assignedSlip({ players, reports }: RoomState, player: PlayerInfo): Slip {
  const signer = reports?.gate ?? reports?.wax;
  const gateParity = signer && players[signer]
    ? (players[signer].seatIndex + (reports?.wax ? 1 : 0)) % 2
    : 0;
  return player.seatIndex % 2 === gateParity ? "gate" : "wax";
}

export const ACT1_DISPATCHES = [
  { id: "DISP-14", gate: "Ephraim Gate", wax: "Crimson", hour: "Hora III (Night)", weight: 12, glyph: "Crescent" },
  { id: "DISP-29", gate: "Fish Gate", wax: "Ochre", hour: "Hora II (Night)", weight: 9, glyph: "Star-6" },
  { id: "DISP-41", gate: "Dung Gate", wax: "Crimson", hour: "Hora IV (Night)", weight: 12, glyph: "Star-8" },
  { id: "DISP-53", gate: "Fish Gate", wax: "Crimson", hour: "Hora III (Night)", weight: 12, glyph: "Star-8" },
  { id: "DISP-68", gate: "Fish Gate", wax: "Cobalt", hour: "Hora III (Night)", weight: 12, glyph: "Star-8" }
];

// Shuffle the packets, keeping issuance numbers in the same visual order.
// The two independent records overlap in precisely one packet on every rota.
const packetOrders = [[0, 1, 2, 3, 4], [4, 3, 0, 1, 2], [2, 0, 4, 1, 3]];
export function dispatchesFor(watch = 0) {
  return packetOrders[watch].map((source, index) => ({
    ...ACT1_DISPATCHES[source], id: ACT1_DISPATCHES[index].id
  }));
}

export const TRAY_META: Record<
  TrayId,
  {
    name: string;
    shortName: string;
    shape: string;
    guidedBadge: string;
    hints: [string, string, string];
  }
> = {
  A: {
    name: "Census & Lineage Roll",
    shortName: "Census",
    shape: "●",
    guidedBadge: "Cross-check Ledger D (Exchange Rate) & Ledger C (Billet Rule)",
    hints: [
      "Compare this warrant against Ledger D's moneychanger rate and Ledger C's inn overflow rule.",
      "Convert 24 Roman Denarii ÷ 4 into Tyrian Shekels, then check which quarter post-sunset Galilean arrivals used.",
      "24 ÷ 4 = 6 Tyrian Shekels rules out F-58 and F-63. Post-sunset arrivals took Zone S, ruling out F-12. Log F-47."
    ]
  },
  B: {
    name: "Star-Chart & Ephemeris",
    shortName: "Astrolabe",
    shape: "★",
    guidedBadge: "Cross-check Ledger A (Bethlehem Ridge Bearing)",
    hints: [
      "Check the margin sketch on Ledger A for the surveyed azimuth from Jerusalem to Bethlehem Ridge.",
      "Turn the zodiac ring until LE-5 (Lion) meets 195°, then sight 90° counter-clockwise at TA-2 (Bull).",
      "195° − 90° = 105°, placing TA-2 beneath outer Ridge Beacon B-31. Log B-31."
    ]
  },
  C: {
    name: "Night Watch & Gate Log",
    shortName: "Watch Log",
    shape: "▲",
    guidedBadge: "Cross-check Ledger B (Astrolabe Backplate Hours)",
    hints: [
      "Turn Ledger B's astrolabe over to read how Hebrew Watch 2 maps onto Roman night hours.",
      "Watch 2 begins at Hora V. Add 2 hours for the sighting and 1 hour for the walk to the South Gate, then filter lamp, straw, and beast.",
      "Hora V + 2 + 1 = Hora VIII. Only CAVE-06 lists Olive-Oil Lantern, Barley Straw, and Unbranded Grey Donkey. Log CAVE-06."
    ]
  },
  D: {
    name: "Caravan Manifest & Memo",
    shortName: "Manifest",
    shape: "◆",
    guidedBadge: "Cross-check Ledger C (Customs Empty Weights)",
    hints: [
      "Check the faint margin note in Ledger C for the standard empty weights of cedar and gold-banded chests.",
      "Weigh every chest to find Gross − Net. Standard Gold chests weigh 6m empty; non-Gold cedar chests weigh 4m empty.",
      "CHEST-1 and CHEST-4 are Gold (6m tare is expected). CHEST-5 carries Frankincense at 19 − 13 = 6m (+2m hidden weight). Log F-13."
    ]
  }
};

export const CENSUS_ROWS = [
  { folio: "F-12", head: "Joseph bar-Mathias", origin: "Nazareth", trade: "Carpenter", arrears: "6 Tyrian Shekels", zone: "Zone N (Upper Inn)" },
  { folio: "F-24", head: "Matthan bar-Levi", origin: "Nazareth", trade: "Stonemason", arrears: "6 Tyrian Shekels", zone: "Zone S (Lower Terrace)" },
  { folio: "F-31", head: "Judah bar-Sadoc", origin: "Capernaum", trade: "Carpenter", arrears: "6 Tyrian Shekels", zone: "Zone S (Lower Terrace)" },
  { folio: "F-47", head: "Joseph bar-Hillel", origin: "Nazareth", trade: "Carpenter", arrears: "6 Tyrian Shekels", zone: "Zone S (Lower Terrace)" },
  { folio: "F-58", head: "Joseph bar-Natan", origin: "Nazareth", trade: "Carpenter", arrears: "8 Tyrian Shekels", zone: "Zone S (Lower Terrace)" },
  { folio: "F-63", head: "Simeon bar-Azor", origin: "Nazareth", trade: "Carpenter", arrears: "20 Roman Denarii", zone: "Zone S (Lower Terrace)" }
];

export const ASTROLABE_BEACONS: { deg: number; code: string }[] = [
  { deg: 0, code: "B-04" }, { deg: 15, code: "B-07" }, { deg: 30, code: "B-11" },
  { deg: 45, code: "B-14" }, { deg: 60, code: "B-16" }, { deg: 75, code: "B-19" },
  { deg: 90, code: "B-24" }, { deg: 105, code: "B-31" }, { deg: 120, code: "B-38" },
  { deg: 135, code: "B-42" }, { deg: 150, code: "B-49" }, { deg: 165, code: "B-55" },
  { deg: 180, code: "B-60" }, { deg: 195, code: "B-64" }, { deg: 210, code: "B-66" },
  { deg: 225, code: "B-69" }, { deg: 240, code: "B-71" }, { deg: 255, code: "B-74" },
  { deg: 270, code: "B-77" }, { deg: 285, code: "B-83" }, { deg: 300, code: "B-88" },
  { deg: 315, code: "B-91" }, { deg: 330, code: "B-95" }, { deg: 345, code: "B-98" }
];

export const ZODIAC_HOUSES = [
  { code: "AR-1", name: "Ram", baseDeg: 0 },
  { code: "TA-2", name: "Bull", baseDeg: 30 },
  { code: "GE-3", name: "Twins", baseDeg: 60 },
  { code: "CA-4", name: "Crab", baseDeg: 90 },
  { code: "LE-5", name: "Lion", baseDeg: 120 },
  { code: "VI-6", name: "Maiden", baseDeg: 150 },
  { code: "LI-7", name: "Scales", baseDeg: 180 },
  { code: "SC-8", name: "Scorpion", baseDeg: 210 },
  { code: "SA-9", name: "Archer", baseDeg: 240 },
  { code: "CP-10", name: "Goat", baseDeg: 270 },
  { code: "AQ-11", name: "Water", baseDeg: 300 },
  { code: "PI-12", name: "Fish", baseDeg: 330 }
];

export const HEBREW_WATCHES = [
  { code: "W-1", label: "Watch 1 (First Watch)", horae: "Hora I – Hora IV", clock: "18:00 – 22:00" },
  { code: "W-2", label: "Watch 2 (Middle Watch)", horae: "Hora V – Hora VIII", clock: "22:00 – 02:00" },
  { code: "W-3", label: "Watch 3 (Morning Watch)", horae: "Hora IX – Hora XII", clock: "02:00 – 06:00" }
];

export const GATE_LOG_ROWS = [
  { id: "CAVE-02", hour: "Hora VI", lamp: "Tallow Lamp", bedding: "Barley Straw", animal: "Grey Donkey (Unbranded)", zone: "Zone S" },
  { id: "CAVE-04", hour: "Hora VII", lamp: "Olive-Oil Lantern", bedding: "Barley Straw", animal: "Grey Donkey (Unbranded)", zone: "Zone S" },
  { id: "CAVE-06", hour: "Hora VIII", lamp: "Olive-Oil Lantern", bedding: "Barley Straw", animal: "Grey Donkey (Unbranded)", zone: "Zone S" },
  { id: "CAVE-08", hour: "Hora VIII", lamp: "Olive-Oil Lantern", bedding: "Wheat Chaff", animal: "Grey Donkey (Unbranded)", zone: "Zone S" },
  { id: "CAVE-11", hour: "Hora VIII", lamp: "Olive-Oil Lantern", bedding: "Barley Straw", animal: "Chestnut Mule (Branded)", zone: "Zone S" },
  { id: "CAVE-14", hour: "Hora IX", lamp: "Olive-Oil Lantern", bedding: "Barley Straw", animal: "Grey Donkey (Unbranded)", zone: "Zone S" }
];

export const CARAVAN_CHESTS = [
  { id: "CHEST-1", gift: "Gold Bullion", category: "Gold", net: 18, gross: 24, seal: "G-18" },
  { id: "CHEST-2", gift: "Frankincense Resin", category: "Frankincense", net: 14, gross: 18, seal: "F-14" },
  { id: "CHEST-3", gift: "Myrrh Oil", category: "Myrrh", net: 11, gross: 15, seal: "M-11" },
  { id: "CHEST-4", gift: "Gold Coins", category: "Gold", net: 16, gross: 22, seal: "G-16" },
  { id: "CHEST-5", gift: "Frankincense Tears", category: "Frankincense", net: 13, gross: 19, seal: "F-13" },
  { id: "CHEST-6", gift: "Myrrh Balm", category: "Myrrh", net: 15, gross: 19, seal: "M-15" }
];

export function decodeWithDials(ciphertext: string, dials: [number, number, number, number]): string {
  let idx = 0;
  return ciphertext
    .split("")
    .map((ch) => {
      if (ch < "A" || ch > "Z") return ch;
      const shift = dials[idx % 4] ?? 0;
      idx += 1;
      const code = ((ch.charCodeAt(0) - 65 - shift) % 26 + 26) % 26;
      return String.fromCharCode(65 + code);
    })
    .join("");
}

const annexes: { ciphertext: string; order: TrayId[] }[] = [
  { ciphertext: "ZFOCL DNLSE GW KBCQ", order: ["A", "B", "C", "D"] },
  { ciphertext: "YHJGK FIPRG BA JDXU", order: ["C", "D", "B", "A"] },
  { ciphertext: "VLOAH JNJOK GU GHCO", order: ["D", "A", "C", "B"] }
];

export function cipherFor(watch = 0) {
  return annexes[watch];
}

export const MAGI_ROADS = [
  { code: "RD-1", name: "Jerusalem King's Highway", bearing: "015°", status: "Blocked (North of 90°)", beacon: "B-07" },
  { code: "RD-2", name: "Jericho Jordan Ford", bearing: "075°", status: "Blocked (North of 90°)", beacon: "B-19" },
  { code: "RD-3", name: "Tekoa–En-Gedi Ridge Track", bearing: "105°", status: "Clear", beacon: "B-31" },
  { code: "RD-4", name: "Wilderness of Ziph Trail", bearing: "120°", status: "Clear", beacon: "B-38" },
  { code: "RD-5", name: "Masada Salt-Flat Road", bearing: "150°", status: "Blocked (South of 135°)", beacon: "B-49" }
];

export interface EscapeNode {
  id: string;
  name: string;
  layer: number;
  hora: string;
  x: number;
  y: number;
  next: string[];
  band?: string;
  patrolledHoras: string[];
  patrolNote: string;
}

export const ESCAPE_NODES: EscapeNode[] = [
  { id: "N0", name: "Bethlehem (Zone S)", layer: 0, hora: "Hora VIII", x: 90, y: 180, next: ["N1", "N2", "N3"], patrolledHoras: [], patrolNote: "Departure point" },
  { id: "N1", name: "Hebron High Road", layer: 1, hora: "Hora IX", x: 255, y: 72, next: ["N4", "N6"], band: "F-01–F-25", patrolledHoras: ["Hora IX"], patrolNote: "Folio Band F-01–F-25" },
  { id: "N2", name: "Halhul Ridge", layer: 1, hora: "Hora IX", x: 255, y: 180, next: ["N4", "N5"], band: "F-26–F-40", patrolledHoras: ["Hora IX"], patrolNote: "Folio Band F-26–F-40" },
  { id: "N3", name: "Adullam Valley", layer: 1, hora: "Hora IX", x: 255, y: 288, next: ["N5", "N6"], band: "F-41–F-60", patrolledHoras: ["Hora X"], patrolNote: "Folio Band F-41–F-60" },
  { id: "N4", name: "Lachish Cistern", layer: 2, hora: "Hora X", x: 435, y: 72, next: ["N7", "N8"], patrolledHoras: ["Hora X"], patrolNote: "Cistern Garrison" },
  { id: "N5", name: "Marisa Caves", layer: 2, hora: "Hora X", x: 435, y: 180, next: ["N7", "N8"], patrolledHoras: ["Hora XI"], patrolNote: "Limestone Caves" },
  { id: "N6", name: "Beersheba Well", layer: 2, hora: "Hora X", x: 435, y: 288, next: ["N8"], patrolledHoras: ["Hora X"], patrolNote: "Well Checkpoint" },
  { id: "N7", name: "Gaza Coastal Road", layer: 3, hora: "Hora XI", x: 615, y: 112, next: ["N9"], patrolledHoras: ["Hora XI"], patrolNote: "Coastal Watch" },
  { id: "N8", name: "Wadi Besor Track", layer: 3, hora: "Hora XI", x: 615, y: 252, next: ["N9"], patrolledHoras: ["Hora X"], patrolNote: "Dry Canyon Track" },
  { id: "N9", name: "Brook of Egypt", layer: 4, hora: "Hora XII", x: 775, y: 180, next: [], patrolledHoras: [], patrolNote: "Border Gate (Open till Dawn)" }
];

export const HISTORICITY_CARDS = [
  {
    title: "I. A king’s request",
    scene: "A welcoming escort turns into a hunt when the red seal breaks.",
    history: "Matthew 2:1–8 places the visit during Herod’s reign. He privately asks the visitors to report back so he too can pay homage. The year on our file is an estimate.",
    meaning: "Which detail first made your table doubt the king’s instructions?"
  },
  {
    title: "II. Room for a family",
    scene: "The census ledger leads to a crowded house with a manger on its lower level.",
    history: "Luke 2:7 says there was no room in the kataluma. Luke also uses this Greek word for a guest room in 22:11. The layout of the house is one possible reconstruction.",
    meaning: "What did you picture when you heard the word “manger”? Did the house change that picture?"
  },
  {
    title: "III. The night watch",
    scene: "A shepherd’s report gives the clerks a time to check against the gate log.",
    history: "In Luke 2:8–20, shepherds keeping watch hear the news, find the child and tell others. The numbered watches and the gate entry are clues invented for the game.",
    meaning: "Whose evidence did you trust first, and what did someone else at the table notice?"
  },
  {
    title: "IV. The visitors from the east",
    scene: "A beacon sends a party of Parthian scholars home by another road.",
    history: "Matthew 2:1–12 calls the visitors magi from the east. It leaves their number and homeland open. A warning in a dream prompts their change of route.",
    meaning: "How would the story unfold if the visitors went straight back to Herod?"
  },
  {
    title: "V. Gold, frankincense & myrrh",
    scene: "The caravan manifest becomes a means of getting a family across the border.",
    history: "Matthew 2:11–15 names the gifts, then recounts the flight into Egypt. It leaves the use of those gifts unexplained. The provision seal imagines one possibility.",
    meaning: "Which item in your file took on a different meaning after the order was opened?"
  },
  {
    title: "VI. Who kept the record?",
    scene: "The clerks turn the king’s own records against his order.",
    history: "Luke 2 tells of the shepherds. Matthew 2 tells of the magi and the flight. Our fictional clerks bring these accounts together over a single night.",
    meaning: "If you could save just one page from the dossier for the next watch, which would you choose and why?"
  }
];
