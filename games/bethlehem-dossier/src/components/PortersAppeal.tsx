import { HintButton } from "./HintDesk";
import { Folio, Leaf, TurnTo } from "./Folio";
import { useInquiries } from "./Inquiries";
import { useState } from "react";
import type { RoomState } from "../../shared/types";
import type { Weighing } from "../../shared/tableWork";
import type { Send } from "../lib/roomClient";
import { porterFor } from "../lib/porters";
import { DeskDialog } from "./DeskDialog";
import { WaxSeal } from "./art/Packet";

type Props = { state: RoomState; send: Send; error?: string; guidedMode?: boolean };

function Weighings({ slips }: { slips: Weighing[] }) {
  return (
    <table className="appeal-ledger">
      <caption>Signed weighings · minas</caption>
      <thead>
        <tr><th scope="col">Porter &amp; seal</th><th scope="col">Loaded</th><th scope="col">Cargo</th></tr>
      </thead>
      <tbody>
        {slips.map(slip => (
          <tr key={slip.id}>
            <th scope="row">{porterFor(slip.id)} · {slip.seal}
              <small>{slip.category} · <bdi>{slip.by}</bdi></small>
            </th>
            <td>{slip.gross}</td><td>{slip.net}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// A signed decision replaces the draft on every open petition.
function showVerdict(node: HTMLDivElement | null) {
  if (!node) return;
  node.focus({ preventScroll: true });
  node.closest("dialog")?.scrollTo({ top: 0, behavior: "instant" });
}

function showError(node: HTMLParagraphElement | null) {
  node?.scrollIntoView({ block: "nearest", behavior: "instant" });
}

// Drafts stay on this phone. An arriving slip never changes either selection.
export function PortersAppeal({ state, send, error, guidedMode }: Props) {
  const { active, show } = useInquiries();
  const open = active === "appeal";
  const [submitted, setSubmitted] = useState(false);
  const close = () => { show(null); setSubmitted(false); };
  const [release, setRelease] = useState("");
  const [detain, setDetain] = useState("");
  const { notes, weighings, appeal } = state.tableWork!;
  const rule = notes.customs;
  const slips = Object.values(weighings ?? {});
  const ready = rule && slips.length >= 2;
  const last = Object.keys(state.pinnedFindings).length === 3;
  const atCipher = state.phase === "TWIST_CIPHER";
  const options = slips.map(({ id, seal }) => (
    <option key={id} value={id}>{porterFor(id)} · {seal}</option>
  ));
  return (
    <>
      <button type="button" className="appeal-ribbon" data-open-appeal aria-haspopup="dialog"
        onClick={() => show("appeal")}>
        <WaxSeal wax={appeal ? "Forest" : "Crimson"} glyph={appeal ? "Check" : "Star-8"} className="size-11 shrink-0" />
        <span>The Porter’s Appeal
          <em>{appeal ? porterFor(appeal.release) + " went free"
            : atCipher ? "Last call · sign before the seal breaks"
            : last && !ready ? "Gather evidence before the next finding"
            : ready ? "Compare the evidence · open to all"
            : "Optional · anyone can take the case"}</em>
        </span>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M3 12h17m-8-7 8 7-8 7" />
        </svg>
      </button>
      {open && !state.paused && !state.storySlide && (
        <DeskDialog label="The Porter’s Appeal" className="folio-sheet field-book appeal-sheet" onClose={close}>
          <header>
            <h2>The Porter’s Appeal</h2>
            <HintButton topic="APPEAL" />
            <button type="button" onClick={close}>Close</button>
          </header>
          <Folio name="Petition" hand={appeal ? "settled" : "open"}
            start={appeal ? "petition" : release || detain ? "decision" : "petition"}>
            <Leaf id="petition" title={appeal ? "Verdict" : "Petition"}>
              {appeal ? (
                <div data-appeal-verdict ref={showVerdict} tabIndex={-1} role="status" className="appeal-verdict">
                  <p>Released</p>
                  <strong>{porterFor(appeal.release)} goes free.</strong>
                  <p>Both empty chests weighed six minas. The gold chest needed the extra bracing.
                    The guard kept {porterFor(appeal.detain)}’s chest for inspection.</p>
                  <em>Heard on the word of <bdi>{appeal.by}</bdi></em>
                </div>
              ) : (
                <blockquote>“The guard held us because our empty chests weighed the same.
                  Only one broke the rule. Can you clear one of us?”</blockquote>
              )}
              {rule ? (
                <p className="appeal-rule"><strong>Customs · <bdi>{rule.by}</bdi></strong> {rule.text}</p>
              ) : (
                <p className="appeal-rule"><strong>Customs rule missing</strong>
                  {guidedMode ? "Light the knot in the gate log and pin the passage." : "Find the faded rule and pin it for the table."}</p>
              )}
              {!appeal && (
                <>
                  {!atCipher && slips.length < 6 && (
                    <p className="appeal-hint">{slips.length < 2 ? "Two signed weighings needed. " : "Need more weighings? "}
                      {guidedMode ? "Balance chests and pin the readings from the manifest." : "Each slip needs a seal and a loaded weight."}</p>
                  )}
                  {atCipher && <p className="appeal-hint">The gate clerk has closed the ledgers. If no pair fits, the petition can go unsigned.</p>}
                  <p className="appeal-deadline">{atCipher || ready
                    ? "Optional · sign before the red seal breaks"
                    : "Optional · gather evidence before the fourth finding"}</p>
                </>
              )}
              {slips.length > 0 && <TurnTo page="weights">Check the weighings</TurnTo>}
            </Leaf>
            {slips.length > 0 && (
              <Leaf id="weights" title={"Weights " + slips.length}>
                <Weighings slips={slips} />
                {!appeal && ready && <TurnTo page="decision">Make your case</TurnTo>}
              </Leaf>
            )}
            {!appeal && ready && (
              <Leaf id="decision" title="Sign">
                <p>Release the porter with the lawful load. Send the other chest for inspection.</p>
                <form onSubmit={event => {
                  event.preventDefault();
                  if (release && detain && release !== detain) {
                    setSubmitted(true);
                    send({ type: "TABLE_APPEAL", release, detain });
                  }
                }}>
                  <div className="appeal-choice">
                    <label>Release
                      <select data-appeal-release value={release} onChange={e => { setSubmitted(false); setRelease(e.target.value); }}>
                        <option value="">Porter…</option>{options}
                      </select>
                    </label>
                    <label>Inspect
                      <select data-appeal-detain value={detain} onChange={e => { setSubmitted(false); setDetain(e.target.value); }}>
                        <option value="">Chest…</option>{options}
                      </select>
                    </label>
                  </div>
                  {release && release === detain && <p role="status">Choose two different chests.</p>}
                  {submitted && error && <p ref={showError} className="appeal-error" role="alert">{error}</p>}
                  <button type="submit" data-submit-appeal disabled={!release || !detain || release === detain}>
                    Sign the appeal
                  </button>
                </form>
                <p className="appeal-rule"><strong>Customs · <bdi>{rule.by}</bdi></strong> {rule.text}</p>
              </Leaf>
            )}
          </Folio>
        </DeskDialog>
      )}
    </>
  );
}
