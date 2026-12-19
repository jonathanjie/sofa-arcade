import { Folio, Leaf, TurnTo } from "./Folio";
import { Activity, useEffect, useRef, useState } from "react";
import { DeskDialog } from "./DeskDialog";
import { evidenceFor } from "../lib/evidence";
import { HEBREW_WATCHES } from "../../shared/puzzleData";
import type { RecordId, RoomState } from "../../shared/types";
import type { Send } from "../lib/roomClient";
import { escortRoad } from "../../shared/patrols";
import { passes } from "../lib/roads";
import { sfx } from "../lib/sfx";
import { UiActionIcon } from "./art/PhoneAssets";

interface Props {
  state: RoomState;
  send: Send;
  open: boolean;
  record: RecordId;
  setRecord: (id: RecordId) => void;
  onClose: () => void;
  error?: string;
}

const rosters = [
  {
    clues: [
      "Jar signed two hours after Palm.",
      "Dove signed first or last.",
      "Reed signed before Dove."
    ],
    keyTime: "one hour after",
    hints: [
      "Which end of the line can Dove take if Reed has already signed in?",
      "Leave one space between Palm and Jar. Fit them around the place you reserved for Dove.",
      "Write the hours of the Middle Watch over your four marks. Move one place forward from the tallow lamp."
    ]
  },
  {
    clues: [
      "Palm signed after Dove and before Jar.",
      "Jar and Reed left wet ink on consecutive lines.",
      "One name stood between Palm and Reed."
    ],
    keyTime: "one hour before",
    hints: [
      "Keep Jar and Reed together. How much space do you need ahead of Jar for Dove and Palm?",
      "Jar and Reed share the last two lines. Which one must Reed take to leave a name between Reed and Palm?",
      "Find the tallow lamp’s hour in Ledger C. Count back one hour on the watch in Ledger B."
    ]
  },
  {
    clues: [
      "Jar counted the names above his mark. Palm counted the names below hers. Their counts matched.",
      "Dove signed in the second half of the watch.",
      "Reed signed on the line just below Jar."
    ],
    keyTime: "two hours after",
    hints: [
      "Fold the roster between the second and third lines. Jar’s mark must land on Palm’s.",
      "If Jar signed second, Palm and Reed would need the same line. If Jar signed third, where would Dove have to go?",
      "Lay out the Middle Watch in hours. Start at the tallow lamp and move forward two lines to find the key bearer."
    ]
  }
] as const;

const records = {
  shelter: {
    title: passes.shelter.source,
    result: "Four couriers shelter beside the oven. The baker slips you a pass bearing the mark of a dove."
  },
  cache: {
    title: passes.cache.source,
    result: "Three stores receive equal rations. The miller offers you a place among the grain carts.",
    hints: [
      "Add the six net weights. Divide by the number of stores to find one load.",
      "Begin with the heaviest sack. Find the one partner that brings it up to a full load.",
      "Use the oil mark to place the Mill pair. Look for a pair with no gold for the Well."
    ]
  }
};
const stores = ["Mill", "Well", "Oven"] as const;
type Store = typeof stores[number];
const couriers = ["Dove", "Jar", "Palm", "Reed"] as const;
type Courier = typeof couriers[number];
const marks: Record<Courier, string> = {
  Dove: "M3 8l7 3 6-8 1 7 4-2 3 2-3 2c-2 6-6 8-12 6l-7 3 4-6z",
  Jar: "M8 3h8l-2 4 5 4v5l-4 6H9l-4-6v-5l5-4z M6 12h12v2H6z",
  Palm: "M11 22l1-12-7 7 3-8-7 3 4-6 6 1-2-5 4 2 1 3 6-1 3 6-7-3 3 8-5-7 1 12z",
  Reed: "M11 22V9H9V2h5v7h-2v7l8-9-8 15z M10 21l-7-10 5 2z"
};
const damaged = "inline-block h-2.5 w-12 -rotate-2 bg-[#121B2B] align-middle";
const piece = "group relative min-h-11 font-serif text-base font-bold leading-tight focus-visible:outline-2 focus-visible:outline-offset-2 enabled:active:translate-y-0.5";

function CourierSeal({ mark, position }: { mark: Courier; position: number }) {
  const stamped = position >= 0;
  return (
    <svg viewBox="0 0 56 56" aria-hidden="true"
      className="mx-auto mb-1 size-13 drop-shadow-md group-hover:brightness-110">
      <circle cx="27" cy="29" r="24" fill={stamped ? "#57111B" : "#75411F"} />
      <circle cx="27" cy="26" r="24" fill={stamped ? "#A42A32" : "#E9B75E"} />
      <path d="M4 27A23 23 0 0 1 49 20" fill="none" stroke={stamped ? "#F47F69" : "#FFE5A1"} strokeWidth="2" />
      <circle cx="27" cy="26" r="19.5" fill="none" stroke={stamped ? "#621021" : "#93532B"} strokeWidth="2" />
      <circle cx="27" cy="26.5" r="17.5" fill="none" stroke={stamped ? "#E75E54" : "#FFDB85"} />
      <path d={marks[mark]} transform="translate(12 11) scale(1.25)" fill={stamped ? "#FFE4BC" : "#402317"} fillRule="evenodd" />
      {stamped && (
        <g>
          <circle cx="45" cy="44" r="10" fill="#FFF0CD" stroke="#401321" strokeWidth="1.5" />
          <text x="45" y="49" fontSize="15" textAnchor="middle" fill="#601C20">{position + 1}</text>
        </g>
      )}
    </svg>
  );
}

function GrainSack({ number, weight, site }: { number: string; weight: number; site?: Store }) {
  return (
    <svg viewBox="0 0 92 84" aria-hidden="true"
      className="mx-auto w-full max-w-[92px] drop-shadow-md group-hover:brightness-110">
      <ellipse cx="46" cy="78" rx="41" ry="5" fill="#020914" />
      <path d="M34 18 25 6l11-3 7 3 9-4 13 4-7 13C71 26 88 45 86 70Q84 81 68 79H22Q4 79 6 66C6 48 19 28 34 18Z"
        fill="#DDB674" stroke="#744321" strokeWidth="1.5" />
      <path d="M32 21Q11 38 8 65L18 54 12 70Q26 72 35 69L21 76H58Q84 78 82 66L70 54 78 58Q74 35 56 22L62 34 52 22Z"
        fill="#F7DFAC" />
      <path d="M27 77H72Q88 81 84 60L81 69 72 65 76 71ZM31 28 40 17 39 33 36 24ZM54 17l17 18-11-7 4 8Z" fill="#AD7440" />
      <path d="M30 6l9 11-3-13m21 2-6 10 10-9M12 49l3 2m-5 3 4 2m-5 3 3 2m61-20 4 1m-2 4 5 1m-3 4 4 1"
        fill="none" stroke="#A26734" strokeWidth="1.6" />
      <path d="M32 16l27 2-28 2 30 1m-2-3q13 1 10 13" fill="none" stroke="#733A23" strokeWidth="2" strokeLinecap="round" />
      <g textAnchor="middle" fill="#3C2519">
        <text x="46" y="50" fontSize="24">{number}</text>
        <text x="46" y="66" fontSize="15">{weight} minas</text>
      </g>
      {site && (
        <g transform="rotate(-4 48 17)">
          <path d="M19 7H73l-4 10 4 10H19l4-10Z" fill="#711822" />
          <path d="M22 9h48l-3 7 3 8H22l3-8Z" fill="#A62127" />
          <text x="46" y="22" fontSize="15" textAnchor="middle" fill="#FFF1D9">{site}</text>
        </g>
      )}
    </svg>
  );
}

function ArchiveHints({ hints }: { hints: readonly string[] }) {
  const [count, setCount] = useState(0);
  return (
    <div>
      <button type="button" className="flex min-h-11 w-full items-center gap-2 font-serif text-base font-bold text-[#852719]"
        onClick={() => setCount((count + 1) % (hints.length + 1))}>
        <UiActionIcon name="hints" />
        {count === hints.length ? "Put clues away" : `Read margin clue ${count + 1} of ${hints.length}`}
      </button>
      <ol className="ml-5 list-decimal space-y-1 text-base leading-snug" aria-live="polite">
        {hints.slice(0, count).map(hint => <li key={hint}>{hint}</li>)}
      </ol>
    </div>
  );
}

function RestoreButton({ record, answer, send }: { record: RecordId; answer: string; send: Send }) {
  return (
    <button type="button" disabled={!answer} className="wax-btn min-h-12 w-full scroll-mb-28 font-serif text-lg font-bold"
      onClick={() => send({ type: "RESTORE_RECORD", record, answer })}>
      Restore {records[record].title.toLowerCase()}
    </button>
  );
}

interface PuzzleProps {
  evidence: ReturnType<typeof evidenceFor>;
  send: Send;
}

function SafeHouse({ send, evidence }: PuzzleProps) {
  const [order, setOrder] = useState<Courier[]>([]);
  const [keyHolder, setKeyHolder] = useState<Courier | null>(null);
  const full = order.length === couriers.length;
  const watch = HEBREW_WATCHES.find(row => row.code === "W-2");
  const lamp = evidence.gates.find(row => row.lamp === "Tallow Lamp");
  const roster = rosters[evidence.edition];

  function toggle(mark: Courier) {
    setOrder(order.includes(mark) ? order.filter(item => item !== mark) : [...order, mark]);
    setKeyHolder(null);
    sfx.play("click");
  }

  return (
    <Folio name="Safe house">
      <Leaf id="brief" title="Brief">
        <article className="folio-sheet p-3.5 text-base leading-snug">
          <p className="text-sm font-bold text-[#91232B]">I · Torn courier roster</p>
          <h3 className="text-xl font-bold">The baker’s spare key</h3>
          <p className="mt-1">Four couriers signed in, one each hour of the Middle Watch. The baker will open the loft only for the key bearer.</p>
          <ul className="my-2 list-disc border-y border-[#121B2B]/25 py-2 pl-5">
            {roster.clues.map(clue => <li key={clue}>{clue}</li>)}
          </ul>
          <p>“I gave the key to <span className={damaged} aria-label="name struck out" /> {roster.keyTime} the gate clerk logged a tallow lamp.”</p>
          <TurnTo page="copies">Read the watch records</TurnTo>
        </article>
      </Leaf>
      <Leaf id="copies" title="Records">
        <article className="folio-sheet archive-excerpt">
          <h3>Ledgers B and C</h3>
          <div className="space-y-1 pb-2 text-base">
            <p>B · {watch?.label} runs from {watch?.horae}.</p>
            <p>C · The gate clerk recorded a {lamp?.lamp.toLowerCase()} at {lamp?.hour}.</p>
          </div>
          <TurnTo page="solve">Arrivals</TurnTo>
        </article>
      </Leaf>
      <Leaf id="solve" title="Arrivals">
        <fieldset>
          <legend className="text-lg font-bold">Rebuild the watch</legend>
          <p className="mb-2 leading-snug text-[#DFCFAF]">Tap marks in arrival order. Tap again to lift a mark.</p>
          <div className="courier-marks grid grid-cols-4 gap-1">
            {couriers.map(mark => {
              const position = order.indexOf(mark);
              return (
                <button key={mark} type="button" onClick={() => toggle(mark)} aria-pressed={position >= 0}
                  aria-label={position >= 0 ? `Remove ${mark}, arrival ${position + 1}` : `Add ${mark}`}
                  className={piece}>
                  <CourierSeal mark={mark} position={position} />
                  {mark}
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1.5 leading-snug">Who carried the key? Select their place in line.</legend>
          <div className="grid grid-cols-4 divide-x divide-[#765234]/35 bg-[#EBD7AF] py-1 text-[#382519] shadow-md" aria-live="polite">
            {couriers.map((_, i) => {
              const mark = order[i];
              return (
                <button type="button" key={i} disabled={!full} aria-pressed={keyHolder === mark}
                  aria-label={mark ? `Give key to ${mark}` : `Arrival ${i + 1} empty`}
                  onClick={() => { setKeyHolder(mark); sfx.play("click"); }}
                  className={`${piece} ${keyHolder === mark ? "text-[#8D1F28]" : ""}`}>
                  <span className="block text-sm font-normal">{["1st", "2nd", "3rd", "4th"][i]}</span>
                  <span className="mx-2 block h-5 border-b border-[#735030]/50">{mark}</span>
                  {keyHolder === mark && (
                    <svg aria-hidden="true" className="absolute inset-x-0 bottom-0 mx-auto h-7 w-full -rotate-3" viewBox="0 0 68 28">
                      <path d="M52 4C30-1 1 5 3 16S67 30 65 14Q64 4 35 3" fill="none" stroke="currentColor" strokeWidth="2" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>
        <RestoreButton record="shelter" send={send}
          answer={full && keyHolder ? [...order, keyHolder].map(mark => mark[0]).join("") : ""} />
      </Leaf>
      <Leaf id="help" title="Hints">
        <article className="folio-sheet archive-excerpt">
          <h3>Notes in the margin</h3>
          <ArchiveHints hints={roster.hints} />
          <TurnTo page="solve">Back to the puzzle</TurnTo>
        </article>
      </Leaf>
    </Folio>
  );
}

function ReliefCache({ send, evidence }: PuzzleProps) {
  const [store, setStore] = useState<Store>("Mill");
  const [assigned, setAssigned] = useState<Partial<Record<string, Store>>>({});
  // The manifest order defines the marks on the grain sacks. Each pair is
  // recorded in number order, regardless of the sequence of taps.
  const loads = stores.map(site => {
    const sacks = evidence.chests.filter(chest => assigned[chest.id] === site);
    return { site, sacks, weight: sacks.reduce((sum, sack) => sum + sack.net, 0) };
  });
  const full = loads.some(load => load.site === store && load.sacks.length === 2);
  const ready = loads.every(load => load.sacks.length === 2);
  const instruction = ready
    ? loads.every(load => load.weight === loads[0].weight)
      ? `Each store has ${loads[0].weight} minas. Check the oil and gold marks.`
      : "The loads weigh different amounts. Lift a sack to move it."
    : full ? `${store} is full. Switch stores or lift a sack.`
    : `Tap a sack for the ${store}. Tap a placed sack to lift it.`;
  return (
    <Folio name="Relief cache">
      <Leaf id="brief" title="Brief">
        <article className="folio-sheet p-3.5 text-base leading-snug">
          <p className="text-sm font-bold text-[#91232B]">II · Grain allotment</p>
          <h3 className="text-xl font-bold">Three hungry crews</h3>
          <p className="mt-1">The sacks of barley copy the chest numbers and net weights in Ledger D. Each store must receive two sacks and the same weight of grain.</p>
          <ul className="my-2 list-disc border-t border-[#121B2B]/25 pt-2 pl-5">
            <li>The Mill gets the sack marked for Myrrh Oil.</li>
            <li>The Well accepts neither gold mark.</li>
          </ul>
          <p className="font-bold">Minas per store <span className={damaged} aria-label="weight struck out" /></p>
          <TurnTo page="copies">Check the sack marks</TurnTo>
        </article>
      </Leaf>
      <Leaf id="copies" title="Records">
        <article className="folio-sheet archive-excerpt">
          <h3>Ledger D · Sack marks</h3>
          <ul className="space-y-1 pb-2 text-base">
            {evidence.chests.map(chest => (
              <li key={chest.id} className="flex justify-between gap-1">
                <span>{chest.id.slice(-1)} · {chest.gift}</span><span>{chest.net} minas</span>
              </li>
            ))}
          </ul>
          <TurnTo page="solve">Stores</TurnTo>
        </article>
      </Leaf>
      <Leaf id="solve" title="Stores">
        <fieldset>
          <legend className="mb-1.5 text-lg font-bold">Choose a store</legend>
          <div className="grid grid-cols-3 gap-2" aria-live="polite">
            {loads.map(({ site, sacks, weight }) => (
              <button type="button" key={site} onClick={() => { setStore(site); sfx.play("click"); }}
                aria-label={site} aria-pressed={site === store} aria-describedby={`archive-${site}`}
                className={`${site === store ? "brass-btn" : "desk-key"} py-1.5 font-serif leading-tight`}>
                <span className="block font-bold">{site}</span>
                <span className="flex items-center justify-center gap-1 text-sm tabular-nums">
                  <svg className="w-4" viewBox="0 0 18 8" aria-hidden="true">
                    {[0, 1].map(i => (
                      <circle key={i} cx={4 + i * 10} cy="4" r="3" stroke="currentColor" fill={sacks[i] ? "currentColor" : "none"} />
                    ))}
                  </svg>
                  {weight} minas
                </span>
                <span className="sr-only" id={`archive-${site}`}>{sacks.length} of 2 sacks, {weight} minas</span>
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 leading-snug text-[#DFCFAF]">{instruction}</legend>
          <div className="grain-sacks grid grid-cols-3 gap-x-1 gap-y-2">
            {evidence.chests.map(({ id, net }) => {
              const site = assigned[id];
              return (
                <button type="button" key={id} disabled={full && !site} aria-label={`Sack ${id.slice(-1)}`}
                  aria-pressed={Boolean(site)} aria-describedby={`archive-${id}`}
                  onClick={() => {
                    setAssigned({ ...assigned, [id]: site ? undefined : store });
                    sfx.play("click");
                  }}
                  className={`${piece} disabled:opacity-65`}>
                  <GrainSack number={id.slice(-1)} weight={net} site={site} />
                  <span className="sr-only" id={`archive-${id}`}>{net} minas, {site ?? "unassigned"}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
        <RestoreButton record="cache" send={send}
          answer={ready ? loads.flatMap(load => load.sacks.map(sack => sack.id.slice(-1))).join("") : ""} />
      </Leaf>
      <Leaf id="help" title="Hints">
        <article className="folio-sheet archive-excerpt">
          <h3>Notes in the margin</h3>
          <ArchiveHints hints={records.cache.hints} />
          <TurnTo page="solve">Back to the puzzle</TurnTo>
        </article>
      </Leaf>
    </Folio>
  );
}

export function ArchiveDesk({ record, setRecord, state, send, open, onClose, error }: Props) {
  const close = useRef<HTMLButtonElement>(null);
  const restored = state.archive?.[record];
  const count = Object.keys(state.archive ?? {}).length;
  const evidence = evidenceFor(state);
  const [submitted, setSubmitted] = useState<RecordId | null>(null);
  const submit: Send = action => {
    setSubmitted(record);
    send(action);
  };
  useEffect(() => {
    if (open && restored) close.current?.focus({ preventScroll: true });
  }, [open, record, restored]);

  // Keep both puzzles when the player steps away. Only an open book
  // joins the browser's modal layer and takes keyboard focus.
  return (
    <Activity mode={open ? "visible" : "hidden"}>
      <DeskDialog label="Archive desk" onClose={onClose}
        className="archive-desk inset-0 flex flex-col bg-[#070E1A] pt-[env(safe-area-inset-top)] font-serif text-base text-[#F3E8CE]">
        <header className="mx-auto w-full max-w-md shrink-0 px-3">
          <div className="flex items-center justify-between gap-2 py-1.5">
            <div>
              <h2 className="text-2xl font-bold leading-tight">Archive desk</h2>
              <p className="text-sm text-[#E7C994]">Optional · {count} of 2 restored</p>
            </div>
            <button type="button" ref={close} aria-label="Close archive" onClick={onClose}
              className="desk-key whitespace-nowrap px-4">Close <span aria-hidden="true">×</span></button>
          </div>
          <div className="grid grid-cols-2 gap-1 border-b-[3px] border-[#EBD7AF]">
            {(["shelter", "cache"] as const).map(id => (
              <button type="button" key={id} aria-label={records[id].title} aria-pressed={record === id}
                onClick={() => setRecord(id)}
                className={`${piece} isolate pt-1 ${record === id ? "text-[#382519]" : "text-[#E8DCC3]"}`}>
                <span aria-hidden="true" className={`absolute inset-0 -z-10 rounded-tl-md [clip-path:polygon(0_0,90%_0,100%_100%,0_100%)] ${record === id ? "bg-[#EBD7AF]" : "top-1 bg-[#253548]"}`} />
                {state.archive?.[id] && "✓ "}{records[id].title}
              </button>
            ))}
          </div>
        </header>
        {error && submitted === record && !restored && <p role="alert" className="archive-error">{error}</p>}
        <div className="archive-pages">
          <div className="archive-page">
            {(["shelter", "cache"] as const).map(id => (
              <div key={`${evidence.edition}-${id}`} hidden={id !== record} className="archive-leaf">
                {state.archive?.[id] ? (
                  <div role="status" className="folio-sheet panel-reveal p-5 text-center">
                    <div className="ink-stamp anim-stamp-slam"><UiActionIcon name="verifiedStamp" /> Restored</div>
                    <h3 className="mt-4 text-xl font-bold">{records[id].title}</h3>
                    <p className="mt-2 text-lg leading-snug">{records[id].result}</p>
                    {state.phase === "ACT_3_ESCAPE_MAP" && !state.escapeState.pathLocked && (
                      <p className="mt-3 italic text-[#812A1E]">
                        Plot {escortRoad(id, state.escapeState.watch).join(" → ")} after the first gate.
                        At the border, choose “{passes[id].action}”.
                      </p>
                    )}
                    <p className="mt-4 border-t border-[#121B2B]/25 pt-3 text-base font-bold [overflow-wrap:anywhere]">Restored by {state.archive[id]}</p>
                  </div>
                ) : id === "shelter"
                  ? <SafeHouse send={submit} evidence={evidence} />
                  : <ReliefCache send={submit} evidence={evidence} />}
              </div>
            ))}
          </div>
        </div>
      </DeskDialog>
    </Activity>
  );
}
