// Public extracts from the night post. The office names are intentionally
// innocuous until the order is opened. The server alone checks a clerk's mark.
export const POST = {
  wadi: {
    name: "Reeds", stops: ["N5", "N8"], leg: 3, at: "the reed beds",
    staff: ["Oren", "Ruth", "Yael"],
    note: "The runner heard his own steps echo in the caves before he crossed the dry riverbed."
  },
  coast: {
    name: "Harbour", stops: ["N5", "N7"], leg: 3, at: "the fish quay",
    staff: ["Leah", "Micah", "Tamar"],
    note: "The runner passed under the limestone arches. At the next stop he could smell salt on the nets."
  },
  well: {
    name: "Well", stops: ["N6", "N8"], leg: 2, at: "the watering trough",
    staff: ["Joel", "Dinah", "Asa"],
    note: "Someone tied a water jar to the saddle before the runner took the dry riverbed."
  }
} as const;

export type RoadId = keyof typeof POST;
export const ROADS = Object.keys(POST) as RoadId[];
export const LEADS = ["trail", "recipient", "patrol", "guide"] as const;
export type RoadLead = typeof LEADS[number];

export function roadAt(path: string[]) {
  return ROADS.find(id => POST[id].stops.every((node, i) => path[i + 2] === node));
}

export function onDuty(road: RoadId) {
  const post = POST[road];
  return post.staff.map((name, i) => ({ name, hour: 6 + post.leg + i }));
}

export function roadChoices(road: RoadId, lead: RoadLead): readonly string[] {
  const { stops } = POST[road];
  switch (lead) {
    case "trail": return ROADS.map(id => POST[id].stops.join("-"));
    case "recipient": return POST[road].staff;
    case "patrol": return ["clear", ...stops, "both"];
    case "guide": return ["shelter", "cache", "alone"];
  }
}
