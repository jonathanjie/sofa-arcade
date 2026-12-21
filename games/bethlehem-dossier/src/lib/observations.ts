import { hora } from "../../shared/patrols";
import type { Reading, TableWork } from "../../shared/tableWork";

function describe({ tray, evidence, chest }: Reading) {
  switch (tray) {
    case "A": return ["Abacus", evidence + (evidence === 1 ? " denarius" : " denarii") + " per shekel"];
    case "B": return ["Astrolabe", "The Bull · " + evidence + "°"];
    case "C": return ["Arrival", hora(evidence)];
    case "D": return ["Scales", chest + " · " + evidence + " minas loaded"];
  }
}

// Phones and the TV cite the same signed observations. Private settings and
// unpublished measurements have no place in the public register.
export function observations(work?: TableWork) {
  const pages = (work?.readings ?? []).map(reading => {
    const [title, text] = describe(reading);
    return { title, text, by: reading.by };
  }).reverse();
  if (work?.register) pages.push({
    title: "Beacon register", text: work.register.edition === "dusk" ? "Dusk roll" : "Dawn roll", by: work.register.by
  });
  if (work?.census) pages.push({ title: "Guild roll", text: "Mason · " + work.census.folio, by: work.census.by });
  if (work?.flash) pages.push({ title: "Ridge flash", text: hora(work.flash.hour), by: work.flash.by });
  return pages;
}
