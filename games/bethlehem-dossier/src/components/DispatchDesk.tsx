import { HintButton } from "./HintDesk";
import { isHintStage } from "../../shared/guidance";
import { useInquiries } from "./Inquiries";
import { useState } from "react";
import type { DispatchWork, Repair, Trace } from "../../shared/dispatchWork";
import type { RoomState } from "../../shared/types";
import type { Send } from "../lib/roomClient";
import { Folio, Leaf } from "./Folio";
import { DeskDialog } from "./DeskDialog";
import { WaxSeal } from "./art/Packet";

type Props = { state: RoomState; playerId: string; send: Send; feedback?: string };
type Paper = Repair | Trace;

function keyFor(paper: Paper) {
  return "packet" in paper ? paper.packet + "-" + paper.slip : paper.source;
}

function titleFor(paper: Paper) {
  return "packet" in paper ? `№ ${paper.packet.slice(5)} · ${paper.title}` : paper.title;
}

function answerLabel(paper: Paper, answer: string) {
  if ("field" in paper && paper.field === "weight") return answer + " drachmae";
  if (answer === "Star-6") return "Six-pointed star";
  if (answer === "Star-8") return "Eight-pointed star";
  return answer;
}

function showPage(node: HTMLElement | null) {
  if (node) {
    node.focus({ preventScroll: true });
    node.closest("dialog")?.scrollTo({ top: 0, behavior: "instant" });
  }
}

function showResult(node: HTMLElement | null) {
  node?.scrollIntoView({ behavior: "instant", block: "nearest" });
}

function Evidence({ paper, submit, error }: { paper: Paper; submit: Send; error?: string }) {
  const repair = "packet" in paper;
  const { signed } = paper;
  return (
    <>
      <h2 tabIndex={-1} ref={showPage}>{titleFor(paper)}</h2>
      <blockquote>{paper.text}</blockquote>
      {signed ? (
        <div ref={showResult} data-dispatch-signed className="ink-signed" role="status">
          <strong>{answerLabel(paper, signed.answer)}{repair ? " · restored" : " cleared"}</strong>
          <p><bdi>{signed.by}</bdi> {repair ? "restored this detail on the TV." : "struck this workshop off the list."}</p>
        </div>
      ) : (
        <>
          <h3>{repair ? "Restore this section on the TV" : "Clear one workshop"}</h3>
          <div className="ink-answers">
            {paper.choices.map((answer, index) => (
              <button key={answer} type="button" className="ink-line" data-answer={answer}
                onClick={() => submit(repair
                  ? { type: "DISPATCH_REPAIR", packet: paper.packet, slip: paper.slip, answer }
                  : { type: "DISPATCH_CHECK", source: paper.source, answer })}>
                <strong>{answerLabel(paper, answer)}</strong>
                {!repair && <em>{paper.entries[index]}</em>}
              </button>
            ))}
          </div>
          {error && <p role="alert" ref={showResult}>{error}</p>}
        </>
      )}
    </>
  );
}

function Forgery({ work, submit, error }: { work: DispatchWork; submit: Send; error?: string }) {
  if (work.forger) {
    return (
      <div className="ink-signed" role="status" data-forger={work.forger} ref={showResult}>
        <strong>{work.forger} copied the seal.</strong>
        <p><bdi>{work.exposedBy}</bdi> found a guard’s orders under the workbench.</p>
        <blockquote>{work.warning}</blockquote>
      </div>
    );
  }
  if (!work.traces.every(p => p.signed)) {
    return <p className="ink-foot">The case stays open until the fourth ledger is filed.</p>;
  }
  return (
    <>
      <h3>Whose workshop remains?</h3>
      <div className="ink-grid">
        {work.workshops.map(answer => (
          <button key={answer} type="button" className="ink-line" data-accuse={answer}
            onClick={() => submit({ type: "DISPATCH_ACCUSE", answer })}>
            <strong>{answer}</strong>
          </button>
        ))}
      </div>
      {error && <p role="alert" ref={showResult}>{error}</p>}
    </>
  );
}

// Recommend a different fragment to each free reader without reserving it.
// An opened page stays put when another phone signs a neighbouring record.
export function DispatchDesk({ state, playerId, send, feedback }: Props) {
  const { active, show } = useInquiries();
  const open = active === "dispatch";
  const [page, select] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const work = state.dispatchWork;
  const opening = state.phase === "ACT_1_ONBOARDING";
  if (!state.table || !work || (!opening && state.phase !== "ACT_2_DOSSIER")) return null;
  const repairs = opening ? work.repairs : [];
  const remaining = repairs.filter(p => !p.signed).length;
  const papers: Paper[] = [...repairs, ...work.traces];
  const first = Math.max(0, (state.players[playerId]?.seatIndex ?? 0) - 2) % papers.length;
  const lead = [...papers.slice(first), ...papers.slice(0, first)].find(p => !p.signed);
  const shelf = lead && "packet" in lead ? lead.slip : "seal";
  const gate = repairs.filter(p => p.slip === "gate");
  const wax = repairs.filter(p => p.slip === "wax");
  const selected = papers.find(p => keyFor(p) === page);
  const topic = !selected ? "ACCUSE" : "packet" in selected
    ? "REPAIR_" + repairs.indexOf(selected) : "TRACE_" + work.traces.indexOf(selected);
  const choose = (paper?: Paper) => { setSubmitted(false); select(paper ? keyFor(paper) : ""); };
  const close = () => { show(null); choose(); };
  const submit: Send = action => { setSubmitted(true); send(action); };
  const error = submitted ? feedback : undefined;
  function entry(paper: Paper) {
    const repair = "packet" in paper;
    return (
      <button key={keyFor(paper)} type="button" className="ink-line" data-signed={!!paper.signed}
        data-source={repair ? undefined : paper.source} data-repair={repair ? keyFor(paper) : undefined}
        data-lead={paper === lead || undefined} onClick={() => choose(paper)}>
        <strong>{titleFor(paper)}</strong>
        {paper.signed && <em>{answerLabel(paper, paper.signed.answer)}{!repair && " cleared"}</em>}
      </button>
    );
  }
  const repairPage = (papers: Repair[], label: string) => papers.length > 0 && (
    <Leaf id={papers[0].slip} title={label}>
      <div>
        <h2>Damaged dispatches</h2>
        <p>{remaining ? "Restore each torn section for the " + label + " reader." : "Every mark is legible again."}</p>
        <div className="ink-grid">{papers.map(entry)}</div>
      </div>
    </Leaf>
  );
  return (
    <>
      <button className="ink-ribbon" type="button" data-dispatch-open aria-haspopup="dialog"
        onClick={() => { choose(opening ? lead : undefined); show("dispatch"); }}>
        <WaxSeal wax={work.forger && !remaining ? "Forest" : "Ochre"}
          glyph={work.forger && !remaining ? "Check" : "Crescent"} className="size-9 shrink-0" />
        <span>{lead && "packet" in lead ? "Repair the dispatches" : "The copied seal"}
          <em>{lead ? ("packet" in lead ? "Try " : "Optional · ") + titleFor(lead)
            : work.forger ? "Read the guard’s orders" : "Name the workshop"}</em>
        </span>
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="m7 3 7 7-7 7" />
        </svg>
      </button>
      {open && !state.paused && !state.storySlide && (
        <DeskDialog label="Dispatch desk" className="folio-sheet field-book ink-sheet" onClose={close}>
          <header>
            {selected ? <button type="button" onClick={() => choose()}>← Back to desk</button> : <span>Chancery · {opening ? "I" : "II"}</span>}
            {isHintStage(topic) && <HintButton topic={topic} />}
            <button type="button" onClick={close}>Close</button>
          </header>
          {selected && (
            <article className="ink-detail" data-review={keyFor(selected)}>
              <Evidence key={page} paper={selected} submit={submit} error={error} />
              {selected.signed && (lead ? (
                <button type="button" className="ink-next" onClick={() => choose(lead)}>
                  Next · {titleFor(lead)} →
                </button>
              ) : (
                <button type="button" className="ink-next" onClick={() => choose()}>Check the records →</button>
              ))}
            </article>
          )}
          <div hidden={!!selected} className="ink-index">
            <Folio name="Dispatches" start={shelf}>
              {repairPage(gate, "Gate")}
              {repairPage(wax, "Wax")}
              <Leaf id="seal" title="Copied seal">
                <div>
                  <h2>The copied seal</h2>
                  <p>Someone copied the guard’s seal onto a blank pass. Four records can clear four of the five workshops.</p>
                  <div className="ink-grid">{work.traces.map(entry)}</div>
                  <Forgery work={work} submit={submit} error={error} />
                </div>
              </Leaf>
            </Folio>
          </div>
        </DeskDialog>
      )}
    </>
  );
}
