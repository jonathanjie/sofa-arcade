import { createContext, useContext, useState, type ReactNode } from "react";
import type { TrayId } from "../../../shared/types";

function usePencil() {
  const [crossed, setCrossed] = useState<Record<string, boolean>>({});
  const [selected, select] = useState("");
  function strike(code: string) {
    if (code === selected) select("");
    setCrossed(rows => ({ ...rows, [code]: !rows[code] }));
  }
  function choose(code: string) {
    select(code);
    if (crossed[code]) setCrossed(rows => ({ ...rows, [code]: false }));
  }
  return { selected, crossed, strike, choose };
}

const Pages = createContext<Record<TrayId, ReturnType<typeof usePencil>> | null>(null);

// Pencil marks belong to this clerk for this case. Keep just the row IDs
// above the borrowed pages so a swap never stores an old hand or its text.
export function Notebook({ children }: { children: ReactNode }) {
  const pages = { A: usePencil(), B: usePencil(), C: usePencil(), D: usePencil() };
  return <Pages.Provider value={pages}>{children}</Pages.Provider>;
}

export function usePencilMarks(tray: TrayId) {
  const pages = useContext(Pages);
  if (!pages) throw new Error("Ledger outside the clerk’s notebook");
  return pages[tray];
}
