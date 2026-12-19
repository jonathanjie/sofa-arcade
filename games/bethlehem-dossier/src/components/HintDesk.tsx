import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { canReadHint, TOPICS, type HintStage } from "../../shared/guidance";
import { TABLE_ITEMS, type ItemId } from "../../shared/tableTypes";
import type { RoomState, TrayId } from "../../shared/types";
import type { Send } from "../lib/roomClient";
import { DeskDialog } from "./DeskDialog";
import { UiActionIcon } from "./art/PhoneAssets";

type Step = 1 | 2 | 3;
type Page = { topic: HintStage; step: Step; confirm?: boolean; title: string } | "start";
type Props = {
  state: RoomState;
  playerId: string;
  send: Send;
  signature: string;
  tray: TrayId;
  active?: ItemId;
  failed?: boolean;
  children: ReactNode;
};

const HintContext = createContext<{
  allowed: (topic: HintStage) => boolean;
  open: (topic?: HintStage) => void;
  showing: boolean;
} | null>(null);

const items: Partial<Record<ItemId, HintStage>> = {
  gate: "GATE", wax: "WAX", tariff: "TARIFF", survey: "SURVEY", hours: "HOURS", witness: "WITNESS",
  pencil: "ROUTE", signal: "SIGNAL", provisions: "GIFTS"
};
const opening: HintStage[] = ["GATE", "WAX"];
const gateLog: HintStage[] = ["TRAY_C", "LAMP"];
const crossing: HintStage[] = ["ROUTE", "SIGNAL", "GIFTS"];

export function HintButton({ topic }: { topic?: HintStage }) {
  const desk = useContext(HintContext);
  if (!desk || (topic && !desk.allowed(topic))) return null;
  return (
    <button type="button" className={topic ? "margin-hint" : undefined} aria-expanded={desk.showing}
      aria-haspopup="dialog" onClick={() => desk.open(topic)}>
      {!topic && <UiActionIcon name="hints" className="h-5 w-5" />}
      Hint
    </button>
  );
}

function whereToBegin(game: RoomState) {
  switch (game.phase) {
    case "ACT_1_ONBOARDING": return game.table
      ? "Take a free slip from the table. Each report needs two packets. Check damaged faces at the dispatch desk. A hint for your own slip will appear here once you hold it."
      : "Your report is filed. Read it aloud while the other clerks check their packets.";
    case "ACT_2_DOSSIER": return "Start with an open ledger. Read its question, then visit Loose slips. You can pin a scrap, swap it for a ledger and keep a tool in your other hand. Open Hint again with an object in hand.";
    case "TWIST_CIPHER": return "Take any free ring. Put it down to work the next one. The press remembers every setting. You can also check a letter in Roads.";
    default: return "Take the signal lamp, route pencil or provision scales for a hint on that task. The File holds tonight’s evidence. A letter in Roads can travel with the family.";
  }
}

export function HintDesk({ state, playerId, send, signature, tray, active, failed, children }: Props) {
  const [page, setPage] = useState<Page | null>(null);
  const allowed = (topic: HintStage) => canReadHint(state, playerId, topic);
  const key = [state.phase, signature, active, tray, state.paused, state.storySlide?.deckId].join("/");
  const [priorKey, setPriorKey] = useState(key);
  // Preserve every draft underneath. Only the private note expires when
  // the scene or a hand changes, including a recall and immediate re-take.
  if (key !== priorKey || (page && page !== "start" && !allowed(page.topic))) {
    setPriorKey(key);
    setPage(null);
  }
  const choices = (state.phase === "ACT_1_ONBOARDING" ? opening :
    state.phase === "ACT_3_ESCAPE_MAP" ? crossing :
    state.phase === "ACT_2_DOSSIER" && tray === "C" ? gateLog : []).filter(allowed);
  function request(topic: HintStage, step: Step, title = TOPICS[topic]) {
    if (!allowed(topic)) return;
    setPage({ topic, step, title });
    send({ type: "LOG_HINT_USED", stage: topic, tier: step });
  }
  function open(topic?: HintStage) {
    if (topic) return request(topic, 1);
    if (state.phase === "ACT_2_DOSSIER" && !choices.length && (!state.table || active)) {
      const subject = (active && items[active]) ?? `TRAY_${tray}`;
      const title = active && TABLE_ITEMS[active].slot === "tool" ? TABLE_ITEMS[active].title : TOPICS[subject];
      return request(subject, 1, title);
    }
    if (allowed("CIPHER")) return request("CIPHER", 1);
    if (choices.length === 1) return request(choices[0], 1);
    setPage("start");
  }
  const close = () => setPage(null);
  const note = page && page !== "start" ? page : undefined;
  const text = note && state.material?.hints[`${note.topic}-${note.step}`];
  // A rejected or unconfirmed request can leave no page after a reconnect.
  // Offer the same step again without advancing or counting it twice.
  const [late, setLate] = useState<Page | null>(null);
  useEffect(() => {
    if (!note || note.confirm || text) return;
    const timer = setTimeout(() => setLate(note), 3500);
    return () => clearTimeout(timer);
  }, [note, text]);
  const retry = !text && (failed || late === note);
  return (
    <HintContext.Provider value={{ allowed, open, showing: !!page }}>
      {children}
      {page && (
        <DeskDialog className="folio-sheet private-note" label={note ? "Hint for " + note.title : choices.length ? "Which task?" : "Where to begin"} onClose={close}>
          <header>
            <span>For your eyes only</span>
            <button type="button" onClick={close}>Close</button>
          </header>
          <h2>{note?.title ?? (choices.length ? "Which task?" : "Where to begin")}</h2>
          {note ? (
            <>
              <div aria-live="polite" aria-atomic="true">
                <h3>{note.confirm ? "Before you open it" : ["I · A nudge", "II · The connection", "III · Worked answer"][note.step - 1]}</h3>
                <p>{note.confirm ? "This gives away the solution for this task. Only you will see it." : text ?? (retry ? "Still waiting for this hint. You can ask again or close the note." : "Unfolding the hint…")}</p>
              </div>
              <footer>
                {retry ? (
                  <button type="button" className="next-hint" onClick={() => request(note.topic, note.step, note.title)}>Try again</button>
                ) : note.confirm ? (
                  <>
                    <button type="button" className="wax-btn" onClick={() => request(note.topic, 3, note.title)}>Reveal answer</button>
                    <button type="button" onClick={() => setPage({ ...note, confirm: false })}>Keep trying</button>
                  </>
                ) : (
                  <>
                    {note.step > 1 && <button type="button" onClick={() => request(note.topic, note.step === 3 ? 2 : 1, note.title)}>← Back</button>}
                    {note.step === 1 && <button type="button" className="next-hint" disabled={!text}
                      onClick={() => request(note.topic, 2, note.title)}>Step 2 · Show the link →</button>}
                    {note.step === 2 && <button type="button" className="next-hint" disabled={!text}
                      onClick={() => setPage({ ...note, confirm: true })}>See solution…</button>}
                    {note.step === 3 && <button type="button" className="next-hint" onClick={close}>Back to work →</button>}
                  </>
                )}
              </footer>
            </>
          ) : choices.length ? choices.map(topic => (
            <button key={topic} type="button" className="hint-topic" onClick={() => request(topic, 1)}>{TOPICS[topic]} →</button>
          )) : <p>{whereToBegin(state)}</p>}
        </DeskDialog>
      )}
    </HintContext.Provider>
  );
}
