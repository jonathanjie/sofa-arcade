import { createContext, useContext, useState, type ReactNode } from "react";

export type Inquiry = "census" | "register" | "witness" | "appeal" | "dispatch";

interface Desk {
  active: Inquiry | null;
  show: (inquiry: Inquiry | null) => void;
}
const Context = createContext<Desk | null>(null);

// A suggested task and an in-page reference open the very same paper.
export function Inquiries({ children }: { children: ReactNode }) {
  const [active, show] = useState<Inquiry | null>(null);
  return <Context.Provider value={{ active, show }}>{children}</Context.Provider>;
}

export function useInquiries() {
  const desk = useContext(Context);
  if (!desk) throw new Error("The inquiry desk is missing");
  return desk;
}
