import type { ItemId } from "../../../shared/tableTypes";
import { LedgerTool } from "./LedgerTools";
import { WaxSeal } from "./Packet";

// Draw the same objects at rest on the table and in the phone's lower rail.
// None of these illustrations encode the watch's answers.
const paths = {
  table: "M3 5h18l2 11H1ZM5 16v5m14-5v5M7 8h4v5H6Zm7 0h4l1 5h-5Z",
  desk: "M3 5q4-2 9 1 4-3 9-1v14q-5-2-9 1-5-3-9-1ZM12 6v14M6 9l3 .5M6 12l3 .5m6-3L18 9m-3 3.5 3-.5",
  notes: "m6 5 12 1 2 15-16-1Zm4-1v4m5-4v4M8 12h8m-8 4h5",
  leads: "M11 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 1 0 0-15ZM16 16l5 5M7 10a4 4 0 0 1 4-4",
  packets: "M2 5h20v14H2ZM2 5l10 8L22 5M2 19l7-8m13 8-7-8",
  road: "M2 5l7-2 6 3 7-2v15l-7 2-6-3-7 2ZM9 3v15m6-12v15M5 16l2-4 6 1 6-5m-2 0h2v2",
  press: "M2 5h20v14H2ZM7 5v14m5-14v14m5-14v14M3 12h18",
  clock: "M12 2a10 10 0 1 0 .1 0M12 6v6l4 2",
  star: "M12 1l2.5 8.5L23 12l-8.5 2.5L12 23l-2.5-8.5L1 12l8.5-2.5ZM5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2",
  witness: "M6 6a3 3 0 0 0 0 6m12-6a3 3 0 0 1 0 6M4 19q1-5 6-4m10 4q-1-5-6-4M12 4a4 4 0 1 0 .1 0M6 21a6 6 0 0 1 12 0",
  coins: "M12 5a6 3 0 1 1-1 0ZM5 8v6c0 3 12 3 12 0V8M5 11c0 3 12 3 12 0m0 3c6 0 6 6 0 6s-7-4-5-4",
  pen: "M3 21 14 10M7 17C6 10 11 5 22 2l-3 7-4 1 2 1q-5 6-10 6Zm-4 4 7-2"
};
export type Mark = keyof typeof paths;
export function DeskMark({ name }: { name: Mark }) {
  return <svg viewBox="0 0 24 24" className="desk-mark" aria-hidden="true" fill="none">
    <path d={paths[name]} stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

export function ItemArt({ id }: { id: ItemId }) {
  if (id === "gate" || id === "wax") {
    return <WaxSeal glyph={id === "gate" ? "Gate" : "Quill"} wax={id === "gate" ? "Forest" : "Ochre"} className="size-full" />;
  }
  if (id === "abacus") return <LedgerTool tray="A" />;
  if (id === "astrolabe") return <LedgerTool tray="B" />;
  if (id === "lamp" || id === "signal") return <LedgerTool tray="C" />;
  if (id === "scales" || id === "provisions") return <LedgerTool tray="D" />;
  const mark: Partial<Record<ItemId, Mark>> = { survey: "road", tariff: "coins", hours: "clock", witness: "witness", pencil: "pen" };
  return <DeskMark name={mark[id] ?? "desk"} />;
}

export function DispatchFold() {
  return (
    <svg aria-hidden="true" className="dispatch-fold" viewBox="0 0 360 200" preserveAspectRatio="none" fill="none">
      <path d="M0 0H360L230 66Q180 92 130 66Z" fill="#a06c34" opacity=".16" />
      <path d="M0 200 130 61M360 200 230 61" stroke="#ab824d" opacity=".4" />
      <path d="M4 200 132 62M356 200 228 62" stroke="#fff2cf" strokeWidth="2" />
      <path d="M0 0H360L219 64Q180 84 141 64Z" fill="#fff4d2" opacity=".72" />
      <path d="m0 0 141 64q39 20 78 0L360 0" stroke="#ad8042" opacity=".62" />
      <path d="m18 0 130 59q32 17 64 0L342 0" stroke="#a27737" opacity=".4" strokeDasharray="4 3" />
    </svg>
  );
}
