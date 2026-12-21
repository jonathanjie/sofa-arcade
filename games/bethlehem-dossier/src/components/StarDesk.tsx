import { guided } from "../../shared/guidance";
import { HintButton } from "./HintDesk";
import { useInquiries } from "./Inquiries";
import { useState } from "react";
import type { RoomState } from "../../shared/types";
import { GUILD_FOLIOS, beaconOil, guildMark } from "../../shared/tableWork";
import { ASTROLABE_BEACONS } from "../../shared/puzzleData";
import { evidenceFor } from "../lib/evidence";
import type { Send } from "../lib/roomClient";
import { DeskDialog } from "./DeskDialog";

type Props = {
  state: RoomState; playerId: string; send: Send;
  feedback?: string; feedbackType?: string;
};

function scrollToEntry(element: HTMLElement | null) {
  if (!element) return;
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block: "nearest", behavior: "instant" });
}

function revealRegister(element: HTMLElement | null) {
  if (!element) return;
  element.focus({ preventScroll: true });
  element.closest("dialog")?.scrollTo({ top: 0, behavior: "instant" });
}

// Long ledgers can reach the same desk without creating another copy of
// the dialog or moving focus away from the clerk's unfinished entry.
export function OpenRoll({ sheet }: { sheet: "register" | "census" }) {
  const { show } = useInquiries();
  return (
    <button type="button" className="star-link" aria-haspopup="dialog" onClick={() => show(sheet)}>
      {sheet === "register" ? "Beacon register" : "Guild roll"}
    </button>
  );
}

// The same jar mark appears on the courier's list and in the storekeeper's tally.
function OilJar({ cracked }: { cracked: boolean }) {
  return (
    <svg viewBox="0 0 36 48" aria-hidden="true" className="h-11">
      <g stroke="#583522" strokeWidth="1.7" fill="none">
        <path d="M13 9Q2 3 4 17L10 27 M23 9Q34 3 32 17L26 27" />
        <path d="M12 5H24L23 11Q34 21 22 37L20 43H16L14 37Q2 21 13 11Z" fill="#bc6a36"/>
        <path d="M10 4H26V7H10Z" fill="#e7aa66"/>
        <path d="M9 17Q18 21 27 17M9 20Q18 24 27 20M13 34Q18 36 23 34"/>
        <path d="M15 13Q10 22 15 30" stroke="#f3b36c" strokeLinecap="round" />
        {cracked
          ? <path d="M20 4L16 14L22 17L14 25L20 27L17 36" stroke="#211a19" strokeWidth="2.7" />
          : <path d="M12 4L14 1H22L24 4L21 6V10H18V6Z" fill="#852921" stroke="#852921"/>}
      </g>
    </svg>
  );
}

// The rim of the shared astrolabe gives degrees only. Once the keeper
// verifies the duty roll, the table can look up any sighting here.
function BeaconRegister({ state, send, feedback, feedbackType }: Props) {
  const [attempted, setAttempted] = useState(false);
  const signed = state.tableWork?.register;
  const edition = evidenceFor(state).edition;
  const { received, stored } = beaconOil(edition);
  const observations = state.tableWork?.readings?.filter(r => r.tray === "B") ?? [];
  if (signed) return (
    <section data-verified-register>
      <p className="star-signed" ref={revealRegister} tabIndex={-1} role="status"><strong>{signed.edition === "dusk" ? "Dusk" : "Dawn"} roll in force</strong>
        <em>Verified by <bdi>{signed.by}</bdi></em></p>
      <p>{guided(state) ? "Find the Bull’s bearing and call the beacon number to the chart reader." : "The keeper entered each beacon by its angle from Jerusalem."}</p>
      {observations.length > 0 && (
        <p className="star-sightings">Signed sightings · {observations.map(r => `${r.evidence}°`).join(" / ")}</p>
      )}
      <dl className="star-register" aria-label="Beacon by bearing">
        {ASTROLABE_BEACONS.map(b => (
          <div key={b.code}>
            <dt>{b.deg}°</dt>
            <dd>{b.code}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
  return (
    <>
      <div className="star-statement">
        <blockquote>“Keep the dawn roll unless we have <strong>four sound jars</strong> at sunset.
          Then strike it out and open the dusk roll.”</blockquote>
        <div className="star-oil">
          <p>In store
            <span>{Array.from({ length: stored }, (_, i) => <OilJar key={i} cracked={false} />)}</span>
            <small>{stored || "None"}</small>
          </p>
          <p>Delivered
            <span>{Array.from({ length: received }, (_, i) => <OilJar key={i} cracked={i === 1} />)}</span>
            <small>{received}</small>
          </p>
        </div>
        <p>One jar broke on the road. The others arrived just before sunset.</p>
      </div>
      <h3>Which roll was in use?</h3>
      <div className="star-choices">
        {(["dawn", "dusk"] as const).map(edition => (
          <button key={edition} type="button" data-verify-register={edition}
            onClick={() => { setAttempted(true); send({ type: "TABLE_REGISTER", edition }); }}>
            {edition === "dawn" ? "Dawn" : "Dusk"}
          </button>
        ))}
      </div>
      {attempted && feedbackType === "TABLE_REGISTER" && feedback &&
        <p className="star-error" role="alert" tabIndex={-1} ref={scrollToEntry}>{feedback}</p>}
    </>
  );
}

function GuildRoll({ state, send, feedback, feedbackType }: Props) {
  const [attempted, setAttempted] = useState(false);
  const signed = state.tableWork?.census;
  const edition = evidenceFor(state).edition;
  const sign = state.material?.guildSign;
  if (!sign) return <p>The guild’s mark is missing from this record.</p>;
  const { left, double } = sign;
  return (
    <>
      <div className="star-statement">
        <p>Three carpenters and one stonemason shared a yard. Only the mason worked on the new lintel.</p>
        <blockquote>“His mark on the lintel branches to the <strong>{left ? "left" : "right"}</strong>.”</blockquote>
        <p>The quarry received a chisel from the same man. Its handle bears <strong>{double ? "two crossbars" : "one crossbar"}</strong>.</p>
      </div>
      {signed ? (
        <p className="star-signed" data-verified-census role="status" tabIndex={-1} ref={scrollToEntry}>
          <strong>{signed.folio} · Stonemason</strong>
          <em>Verified by <bdi>{signed.by}</bdi></em>
          The census clerk can rule out this household. The other three worked in wood.
        </p>
      ) : (
        <>
          <h3>Which folio belongs to the mason?</h3>
          <div className="star-choices">
            {GUILD_FOLIOS.map((folio, i) => {
              const { left, double } = guildMark(i, edition);
              return (
                <button key={folio} type="button" data-verify-census={folio}
                  aria-label={`${folio}, ${left ? "left" : "right"} branch, ${double ? "two crossbars" : "one crossbar"}`}
                  onClick={() => { setAttempted(true); send({ type: "TABLE_CENSUS", folio }); }}>
                  <svg viewBox="-18 0 36 44" className="h-11" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
                    <path d={`M0 4L0 40M0 18L${left ? -12 : 12} 6M-11 25H11${double ? "M-11 32H11" : ""}`}/>
                  </svg>
                  {folio}
                </button>
              );
            })}
          </div>
          {attempted && feedbackType === "TABLE_CENSUS" && feedback &&
            <p className="star-error" role="alert" tabIndex={-1} ref={scrollToEntry}>{feedback}</p>}
        </>
      )}
    </>
  );
}

export function StarDesk(props: Props) {
  const { state } = props;
  const { active, show: setSheet } = useInquiries();
  const sheet = active === "register" || active === "census" ? active : null;
  const close = () => setSheet(null);
  const title = sheet === "register" ? "Beacon register" : "Guild roll";
  return (
    <>
      <div className="star-index">
        <button type="button" data-open-census aria-haspopup="dialog" onClick={() => setSheet("census")}>
          Guild roll <em>{state.tableWork?.census ? "Trade verified" : "Find the mason"}</em>
        </button>
        <button type="button" data-open-register aria-haspopup="dialog" onClick={() => setSheet("register")}>
          Beacon register <em>{state.tableWork?.register ? "Check a bearing" : "Check the oil"}</em>
        </button>
      </div>
      {sheet && !state.paused && !state.storySlide && (
        <DeskDialog label={title} className="folio-sheet star-record" onClose={close}>
          <article>
            <header>
              <span>{sheet === "register" ? "Ridge guard" : "Bethlehem yard"}</span>
              <HintButton topic={sheet === "register" ? "OIL" : "GUILD"} />
              <button type="button" onClick={close}>Close</button>
            </header>
            <h2>{title}</h2>
            {sheet === "register" ? <BeaconRegister {...props} /> : <GuildRoll {...props} />}
          </article>
        </DeskDialog>
      )}
    </>
  );
}
