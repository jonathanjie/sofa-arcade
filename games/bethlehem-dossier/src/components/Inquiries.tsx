import { createContext, useContext, useRef, useState, type ReactNode, type RefObject } from "react";

export type Inquiry = "census" | "register" | "witness" | "appeal" | "dispatch";

interface Desk {
  active: Inquiry | null;
  show: (inquiry: Inquiry | null) => void;
  index: RefObject<HTMLElement | null>;
}
const Context = createContext<Desk | null>(null);

// The same paper can be opened from a suggested lead, the index or a ledger.
// Keep that choice local to this phone, even while other players file evidence.
export function Inquiries({ children }: { children: ReactNode }) {
  const [active, show] = useState<Inquiry | null>(null);
  const index = useRef<HTMLElement>(null);
  return <Context.Provider value={{ active, show, index }}>{children}</Context.Provider>;
}

export function useInquiries() {
  const desk = useContext(Context);
  if (!desk) throw new Error("The inquiry desk is missing");
  return desk;
}

export function InquiryIndex({ children }: { children: ReactNode }) {
  const { index } = useInquiries();
  return (
    <section className="table-inquiries shared-table" ref={index} tabIndex={-1} aria-label="Open to every clerk">
      <h3>Open to every clerk</h3>
      {children}
    </section>
  );
}

export function InquiryLink() {
  const { index } = useInquiries();
  return (
    <button type="button" className="table-inquiry-link" onClick={() => {
      index.current?.focus({ preventScroll: true });
      index.current?.scrollIntoView({ block: "start" });
    }}>More leads ↓</button>
  );
}
