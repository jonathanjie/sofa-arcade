import { HintButton } from "./HintDesk";
import { useState } from "react";
import { escortRoad, hora, patrolNodes } from "../../shared/patrols";
import { LEADS, POST, ROADS, onDuty, roadChoices, type RoadId, type RoadLead } from "../../shared/roadRoster";
import { heldItem } from "../../shared/tableTypes";
import type { Draft } from "../../shared/roadWork";
import type { RoomState } from "../../shared/types";
import type { Send } from "../lib/roomClient";
import { passes } from "../lib/roads";
import { DeskDialog } from "./DeskDialog";
import { WaxSeal } from "./art/Packet";

type Props = { state: RoomState; playerId: string; send: Send; feedback?: string };
const labels = { trail: "Two stops", recipient: "Recipient", patrol: "Patrols", guide: "Escort" };
const questions = {
  trail: "Which two stops did the runner pass?",
  recipient: "Who will be on duty?",
  patrol: "Where will a sentry meet the runner?",
  guide: "Who travels the whole way?"
};
const locations: Record<string, string> = {
  N5: "Marisa Caves", N6: "Beersheba Well", N7: "Gaza coast", N8: "Wadi Besor"
};

export const dispatches = {
  wadi: { title: "A warning for the caves", request: "Ask the reed cutters to warn the families hidden at Marisa." },
  coast: { title: "A signal for the caravan", request: "Send the coastal traders inland before the harbour gates close." },
  well: { title: "Testimony for the court", request: "Put the porters’ account into the hands of the travelling magistrate." }
};

export function addressed(draft?: Draft): draft is Draft & Required<Pick<Draft, "trail" | "recipient">> {
  return Boolean(draft?.trail && draft.recipient);
}

function wording(lead: RoadLead, choice: string) {
  if (lead === "trail") return choice.replace("-", " → ");
  if (lead === "guide") return choice === "alone" ? "No escort" : passes[choice as "shelter" | "cache"].name;
  if (lead === "patrol") return choice === "clear" ? "Neither stop" : choice === "both" ? "Both stops" : choice;
  return choice;
}

function Clue({ state, road, lead }: { state: RoomState; road: RoadId; lead: RoadLead }) {
  const post = POST[road];
  const { watch } = state.escapeState;
  // Older courier-assisted games only recorded the hour in the text of Ledger C.
  const departure = state.pinnedFindings.C?.evidence ?? (8 - state.material!.book.edition);
  const nodes = patrolNodes(watch, departure);
  const hour = hora(departure);
  switch (lead) {
    case "trail":
      return <blockquote>{post.note}</blockquote>;
    case "recipient":
      return <p>Leave at {hour} from Ledger C. Allow one hour per leg. The post {post.at} is {post.leg === 3 ? "three" : "two"} legs away.</p>;
    case "patrol":
      return (
        <>
          <p>Leave at {hour}. Allow one hour per leg. Check the patrol roll before any mist or escort.</p>
          <ol className="post-roll">{post.stops.map((stop, i) => {
            const node = nodes.find(n => n.id === stop)!;
            return <li key={stop}><span>Leg {i + 2} · {stop}</span><span>Sentry · {node.patrolledHoras.join(", ")}</span></li>;
          })}</ol>
        </>
      );
    case "guide":
      return (
        <>
          <blockquote>{post.note}</blockquote>
          <ol className="post-roll">{(["shelter", "cache"] as const).map(record =>
            <li key={record}><strong>{passes[record].name}</strong><span>{escortRoad(record, watch).map(node => locations[node]).join(" → ")}</span></li>
          )}</ol>
        </>
      );
  }
}

// Move the selected line into reach on a short phone. Other readers' pins
// can change the labels above, but never move this phone to a different task.
function reveal(node: HTMLElement | null) {
  if (!node) return;
  node.focus({ preventScroll: true });
  node.scrollIntoView({ block: "nearest", behavior: "instant" });
}

function Inquiry({ state, send, feedback, road, lead }: Props & { road: RoadId; lead: RoadLead }) {
  const [choice, choose] = useState("");
  const [submitted, submit] = useState(false);
  const pin = state.roadWork?.drafts?.[road]?.[lead];
  const guide = pin?.value === "shelter" || pin?.value === "cache" ? pin.value : undefined;
  const ready = addressed(state.roadWork?.drafts?.[road]);
  if (pin) return (
    <div className="post-signed" tabIndex={-1} ref={reveal} role="status" data-road-read={lead}>
      <strong>{labels[lead]} · {wording(lead, pin.value)}</strong> <em>Signed by <bdi>{pin.by}</bdi></em>
      {lead === "guide" && guide && (
        <p>{state.archive?.[guide] ? "Your pass is in the case file." : "Restore “" + passes[guide].source + "” in the Archive for this pass."}</p>
      )}
      {ready && state.phase === "ACT_3_ESCAPE_MAP" && <p>Letter ready. With the route pencil, plot these stops and choose the letter at the border.</p>}
    </div>
  );
  return (
    <section className="post-question" ref={reveal} tabIndex={-1}>
      <h3>{questions[lead]}</h3>
      <Clue state={state} road={road} lead={lead} />
      <div role="group" aria-label={questions[lead]}>
        {roadChoices(road, lead).map(value => (
          <button type="button" key={value} aria-pressed={choice === value} data-road-choice={value}
            onClick={() => { choose(value); submit(false); }}>
            <strong>{wording(lead, value)}</strong>
            {lead === "trail" && <span>{value.split("-").map(stop => locations[stop]).join(" → ")}</span>}
            {lead === "recipient" && <span>{hora(onDuty(road).find(person => person.name === value)!.hour)}</span>}
            {lead === "patrol" && locations[value] && <span>{locations[value]}</span>}
          </button>
        ))}
      </div>
      {submitted && feedback && <p role="alert" ref={reveal} tabIndex={-1}>{feedback}</p>}
      <button type="button" data-sign-road disabled={!choice} onClick={() => {
        submit(true);
        send({ type: "ROAD_PIN", road, lead, choice });
      }}>Pin to {POST[road].name}</button>
    </section>
  );
}

function taskFor(state: RoomState, playerId: string) {
  const seat = state.players[playerId]?.seatIndex ?? 0;
  // Ring holders need not be seated together. Give the other twelve clerks
  // distinct first questions no matter which phones picked up the rings.
  const start = Object.entries(state.players).filter(([id, player]) =>
    player.seatIndex < seat && !heldItem(state.table!, id, "tool")).length;
  const total = ROADS.length * LEADS.length;
  for (let offset = 0; offset < total; offset++) {
    const index = (start + offset) % total;
    const road = ROADS[index % ROADS.length];
    const lead = LEADS[Math.floor(index / ROADS.length)];
    if (!state.roadWork?.drafts?.[road]?.[lead]) return { road, lead };
  }
}

export function RoadDesk(props: Props) {
  const { state, playerId } = props;
  const [road, setRoad] = useState<RoadId | null>(null);
  const [lead, setLead] = useState<RoadLead | null>(null);
  const draft = road ? state.roadWork?.drafts?.[road] : undefined;
  const twist = state.phase === "TWIST_CIPHER";
  const warning = !twist && state.dispatchWork?.warning;
  const title = twist ? "The night post" : "The Last Dispatches";
  const task = taskFor(state, playerId);
  const close = () => { setRoad(null); setLead(null); };
  if (state.escapeState.pathLocked) return null;
  return (
    <>
      <button type="button" data-open-roads aria-haspopup="dialog" className="post-spine"
        onClick={() => setRoad(task?.road ?? "wadi")}>
        <WaxSeal wax="Forest" glyph="Crescent" className="size-10 shrink-0" />
        <span>{title}
          <em>{task ? "Check " + POST[task.road].name + " · " + labels[task.lead]
            : twist ? "Three runs checked" : "Compare three letters"}</em>
        </span>
        <span>Open</span>
      </button>
      {road && !state.paused && !state.storySlide && (
        <DeskDialog onClose={close} label={title} className="folio-sheet post-book">
          <header>
            {lead ? (
              <button type="button" className="post-back" onClick={() => setLead(null)}>
                ← {POST[road].name} · All lines
              </button>
            ) : <h2>{title}</h2>}
            <HintButton topic={road === "coast" ? "COAST" : road === "well" ? "WELL" : "WADI"} />
            <button type="button" data-close-roads onClick={close}>Close</button>
          </header>
          <div className="post-body">
            {lead ? (
              <Inquiry key={road + lead} {...props} road={road} lead={lead} />
            ) : (
              <>
                <p>{twist ? "Check any line while the rings turn. All three runners leave at Ledger C’s hour."
                  : "Pin two stops and a recipient to prepare a letter. The family can carry one."}</p>
                <div role="group" aria-label="Compare runs" className="post-index">
                  {ROADS.map(id => (
                    <button type="button" key={id} data-road={id} aria-pressed={id === road}
                      onClick={() => { setRoad(id); setLead(null); }}>
                      {POST[id].name}
                      <em>{!twist && addressed(state.roadWork?.drafts?.[id]) ? "Ready"
                        : Object.keys(state.roadWork?.drafts?.[id] ?? {}).length + " of 4"}</em>
                    </button>
                  ))}
                </div>
                {!twist && <p className="post-letter"><strong>{dispatches[road].title}</strong>{dispatches[road].request}</p>}
                <div role="group" aria-label="Check a line" className="post-lines">
                  {LEADS.map(id => {
                    const signed = draft?.[id];
                    const suggested = task?.road === road && task.lead === id;
                    const prompt = suggested ? "Try this" : id === "trail" || id === "recipient" ? "Address" : "Advice";
                    return (
                      <button type="button" key={id} data-lead={id}
                        onClick={() => setLead(id)}>
                        <span>{labels[id]}</span>
                        {signed ? <strong>{wording(id, signed.value)}</strong> : <em>{prompt} →</em>}
                      </button>
                    );
                  })}
                </div>
                {warning && <p className="post-intel"><strong>From the forgery case</strong> {warning}</p>}
              </>
            )}
          </div>
        </DeskDialog>
      )}
    </>
  );
}
