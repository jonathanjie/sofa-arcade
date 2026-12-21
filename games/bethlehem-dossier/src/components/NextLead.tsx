import { guided } from "../../shared/guidance";
import { useInquiries, type Inquiry } from "./Inquiries";
import { useState } from "react";
import { PAIRS } from "../../shared/tableWork";
import { TABLE_ITEMS, takeItem, type ItemId } from "../../shared/tableTypes";
import type { RoomState, TrayId } from "../../shared/types";
import type { Send } from "../lib/roomClient";

// Every suggestion is optional. Spread the first invitations around the
// table, then skip held objects and completed investigations. Do not claim
// an object, reserve a seat or reveal anything on the other side of a page.
type Lead = { question: string } & ({ item: ItemId } | { target: Inquiry | "cache" | "shelter"; title: string });
const leads: Lead[] = [
  { item: "census", question: "Which household owed the right amount?" },
  { item: "chart", question: "Which two stars guide the sighting?" },
  { item: "log", question: "Which stall matches the witness’s account?" },
  { item: "manifest", question: "Which cargo seal conceals extra weight?" },
  { item: "abacus", question: "How many shekels will 24 denarii buy?" },
  { item: "astrolabe", question: "Which bearing can you send the chart reader?" },
  { item: "lamp", question: "Can you bring back the faded rules in the gate log?" },
  { item: "scales", question: "What do the loaded chests weigh?" },
  { item: "tariff", question: "Which exchange rate should the abacus use?" },
  { item: "survey", question: "Where should the star reader set the Lion?" },
  { item: "hours", question: "When does the Middle Watch begin?" },
  { item: "witness", question: "What did Amos see near the gate?" },
  { title: "Guild roll", target: "census", question: "Can you identify the mason’s mark?" },
  { title: "Beacon register", target: "register", question: "Which register was in force tonight?" },
  { title: "The Archive", target: "shelter", question: "Who kept the baker’s spare key?" },
  { title: "The Archive", target: "cache", question: "Can you feed all three crews?" },
  { title: "Witness", target: "witness", question: "When did the shepherd see the flash?" },
  { title: "The appeal", target: "appeal", question: "Which porter should go free?" },
  { title: "Copied seal", target: "dispatch", question: "Which workshop copied the guard’s seal?" }
];

function available(lead: Lead, state: RoomState) {
  const work = state.tableWork!;
  if ("item" in lead) {
    const id = lead.item;
    if (state.table!.items[id].owner) return false;
    if (id === "tariff" || id === "survey" || id === "hours" || id === "witness") return !work.notes[id];
    if (state.pinnedFindings.D && !work.appeal) {
      const signed = Object.keys(work.weighings ?? {}).length;
      if (id === "manifest") return signed < 2;
      if (id === "scales") return signed < 2 && work.readings?.filter(r => r.tray === "D").length !== 6;
    }
    const tray = (Object.keys(PAIRS) as TrayId[]).find(key => PAIRS[key].includes(id));
    return tray && !state.pinnedFindings[tray];
  }
  switch (lead.target) {
    case "register": return !work.register && !state.pinnedFindings.B;
    case "census": return !work.census && !state.pinnedFindings.A;
    case "shelter": case "cache": return !state.archive?.[lead.target];
    case "witness": return work.notes.hours && work.notes.witness && !work.flash;
    case "appeal": return !work.appeal && work.notes.customs && Object.keys(work.weighings ?? {}).length >= 2;
    case "dispatch": return state.dispatchWork && !state.dispatchWork.forger;
  }
}

export function NextLead({ state, playerId, send, openArchive }: {
  state: RoomState; playerId: string; send: Send; openArchive: (cache: boolean) => void;
}) {
  const [offset, setOffset] = useState(0);
  const { show } = useInquiries();
  const seat = state.players[playerId]?.seatIndex ?? 0;
  const start = (seat + offset) % leads.length;
  const open = [...leads.slice(start), ...leads.slice(0, start)].filter(lead => available(lead, state));
  const lead = open[0];
  const table = state.table;
  if (!table || !lead) return null;
  const choose = () => {
    if ("item" in lead) send(takeItem(table, playerId, lead.item));
    else if (lead.target === "shelter" || lead.target === "cache") openArchive(lead.target === "cache");
    else show(lead.target);
  };
  const label = "item" in lead ? TABLE_ITEMS[lead.item].title : !guided(state) && lead.target === "shelter" ? "The spare key"
    : !guided(state) && lead.target === "cache" ? "The bread cache" : lead.title;
  const question = !guided(state) ? null
    : "item" in lead && lead.item === "manifest" && state.pinnedFindings.D
    ? "Which weighings can you pin for the porters?" : lead.question;
  return (
    <aside className="table-lead" aria-label="A lead to follow">
      <button key={label} type="button" onClick={choose} data-follow={"item" in lead ? lead.item : lead.target}>
        <strong>{"item" in lead ? "Take" : "Open"} {label} →</strong>{question && <span>{question}</span>}
      </button>
      {open.length > 1 && <button type="button" onClick={() => setOffset(leads.indexOf(open[1]) + leads.length - seat)}>
        Another lead
      </button>}
    </aside>
  );
}
