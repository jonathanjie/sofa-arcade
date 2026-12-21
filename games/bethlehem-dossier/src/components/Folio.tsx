import { Children, createContext, useContext, isValidElement, useId, useRef, useState, type ReactNode, type ReactElement } from "react";
import { sfx } from "../lib/sfx";

const Turning = createContext<(page: string) => void>(() => {});

export function TurnTo({ page, children }: { page: string; children: ReactNode }) {
  const turn = useContext(Turning);
  return <button type="button" className="turn-to" onClick={() => turn(page)}>{children} →</button>;
}

type LeafProps = {
  id: string;
  title: string;
  children: ReactNode;
  alert?: boolean;
};

// A kept page can contain a half-completed form, a marked suspect or a
// backwards-facing instrument. Turning the page must not discard that work.
export function Leaf({ children }: LeafProps) {
  return <>{children}</>;
}

type Props = {
  name: string;
  children: ReactNode;
  start?: string;
  // Only a new item in this hand should turn the page, never a room update.
  hand?: string;
};

export function Folio({ name, start, hand, children }: Props) {
  const leaves = Children.toArray(children).filter(
    (node): node is ReactElement<LeafProps> => isValidElement(node) && node.type === Leaf
  );
  const bookId = useId();
  const [selection, select] = useState({ hand, id: start });
  const current = leaves.findIndex(leaf => leaf.props.id === selection.id);
  const initial = leaves.find(leaf => leaf.props.id === start) ?? leaves[0];
  if (hand !== selection.hand || (current < 0 && selection.id !== initial?.props.id)) {
    select({ hand, id: initial?.props.id });
  }
  const index = current < 0 ? 0 : current;
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null);

  function turn(to: number) {
    if (!leaves[to] || index === to) return;
    sfx.play("slide");
    select({ hand, id: leaves[to].props.id });
  }

  return (
    <section className="desk-book" aria-label={name}>
      {leaves.length > 1 && (
        <nav className="book-index" aria-label={name + " pages"}>
          {leaves.map(({ props: leaf }, i) => (
            <button key={leaf.id} type="button" aria-pressed={i === index}
              aria-controls={bookId + leaf.id} data-leaf={leaf.id} onClick={() => turn(i)}>
              {leaf.title}
              {leaf.alert && i !== index && <span className="index-mark" aria-label="New evidence" />}
            </button>
          ))}
        </nav>
      )}
      {leaves.map(({ props: leaf }, i) => (
        <div className="book-page" id={bookId + leaf.id} key={leaf.id} data-page={leaf.id} hidden={i !== index}
          onPointerDown={event => {
            // A dialog can contain its own folio inside a portal. Only
            // the page beneath the finger should respond to a gesture.
            swipe.current = null;
            const target = event.target as Element;
            if (!event.isPrimary || event.pointerType === "mouse" || target.closest(".book-page") !== event.currentTarget ||
              target.closest("button, a, input, select, textarea, [data-lamp], .touch-none")) return;
            swipe.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
          }}
          onPointerCancel={() => { swipe.current = null; }}
          onPointerUp={event => {
            const p = swipe.current;
            swipe.current = null;
            if (!p || p.id !== event.pointerId) return;
            const dx = event.clientX - p.x;
            if (Math.abs(dx) >= 60 && Math.abs(dx) > 2 * Math.abs(event.clientY - p.y)) turn(index + (dx < 0 ? 1 : -1));
          }}>
          <Turning.Provider value={page => turn(leaves.findIndex(item => item.props.id === page))}>
            {leaf.children}
          </Turning.Provider>
        </div>
      ))}
    </section>
  );
}

// Keep the page controls at the thumb, with the same grouping at every zoom.
export function Register({ children, size, label, className, titles }: {
  children: ReactNode; size: number; label: string; className?: string;
  titles?: string[];
}) {
  const [page, setPage] = useState(0);
  const entries = Children.toArray(children);
  const count = Math.ceil(entries.length / size);
  const current = Math.max(0, Math.min(count - 1, page));
  const from = current * size;
  const to = Math.min(entries.length, from + size);
  function turn(index: number) {
    sfx.play("slide");
    setPage(index);
  }
  return (
    <div className="register-pages">
      <div className={className}>{entries.slice(from, to)}</div>
      {count > 1 && (
        <div className="register-turn">
          <button type="button" aria-label={"Previous " + label} disabled={!current} onClick={() => turn(current - 1)}>←<span> Back</span></button>
          <span className="register-position" aria-live="polite" aria-atomic="true">
            {count > 4 ? (
              <label>{current + 1} / {count} ▾
                <select aria-label={"Jump to " + label} value={current} onChange={event => turn(Number(event.target.value))}>
                  {Array.from({ length: count }, (_, i) => (
                    <option key={i} value={i}>
                      {i + 1} · {titles?.[i * size] ?? `${i * size + 1}–${Math.min(entries.length, (i + 1) * size)}`}
                    </option>
                  ))}
                </select>
              </label>
            ) : <>{from + 1}{size > 1 && to > from + 1 && "–" + to} of {entries.length}</>}
          </span>
          <button type="button" aria-label={"Next " + label} disabled={to >= entries.length} onClick={() => turn(current + 1)}><span>Next </span>→</button>
        </div>
      )}
    </div>
  );
}
