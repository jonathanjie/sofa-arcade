import type { RoomState } from "../../shared/types";

export function ArchiveOutcome({ state }: { state: RoomState }) {
  const { shelter, cache } = state.archive ?? {};
  if (!shelter && !cache) return null;

  return (
    <section className="desk-plate border-l-2 border-[#D89B2B] px-4 py-3 font-serif leading-snug text-[#F3E8CE] [overflow-wrap:anywhere]">
      <h3 className="mb-1 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#F7C65E]">
        From the recovered archive · {shelter && cache ? "2 of 2" : "1 of 2"}
      </h3>
      {shelter && <p>Four couriers found shelter at the bakery. <em className="text-[#DFCFAF]">{shelter} recovered the key.</em></p>}
      {cache && <p>Three stores received supplies before dawn. <em className="text-[#DFCFAF]">{cache} balanced the loads.</em></p>}
    </section>
  );
}
