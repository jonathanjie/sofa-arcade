// A promise in the route book and its payoff must describe the same road.
export const passes = {
  shelter: { name: "Couriers", source: "Safe house", action: "Call the couriers", credit: "The couriers led the way" },
  cache: { name: "Grain carts", source: "Relief cache", action: "Join the grain carts", credit: "The family rode with the grain carts" }
};

const stories = {
  coast: {
    promise: "The bell keeper can warn the fishing boats.",
    title: "The bell at Gaza",
    place: "Gaza Coastal Road",
    text: "The keeper rang the harbour bell. One by one the fishing boats put out their lights. By the time the watch reached the beach, the family was across the brook.",
    witness: "The bell keeper",
    letter: "My boy asked why I rang the boats home with half the night left. I told him to watch the far bank. He saw the donkey first."
  },
  well: {
    promise: "The well has water for the journey.",
    title: "The last jar",
    place: "Beersheba Well",
    text: "At the well a woman slipped her last full jar into Joseph’s pack. On the far bank of the brook, he poured a little into his palm for the donkey.",
    witness: "The water carrier",
    letter: "They tried to pay me for the water. I asked them to leave the jar by the road in Egypt. Someone after them will need it."
  },
  wadi: {
    promise: "The children know a path through the reeds.",
    title: "The path through the reeds",
    place: "Wadi Besor Track",
    text: "Two children parted the reeds to show the family a shallow place. The donkey stepped onto the far bank in Egypt just as the first light touched the water.",
    witness: "The reed cutter",
    letter: "I went looking for my daughters with a lamp. I found them on the bank, sweeping the hoofprints out of the sand with a bundle of reeds."
  }
};

/** Accepts either the two overnight stops on a pass or the complete route. */
export function roadStory(nodes: string[]) {
  const road = nodes.includes("N7") ? "coast" : nodes.includes("N6") ? "well" : "wadi";
  return { road, ...stories[road] } as const;
}
