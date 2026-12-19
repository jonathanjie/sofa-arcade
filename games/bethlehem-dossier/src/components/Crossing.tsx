import { useState } from "react";
import type { RecordId, RoomState } from "../../shared/types";
import { evidenceFor } from "../lib/evidence";
import { STORY_DECKS } from "../../shared/puzzleData";
import { POST, ROADS } from "../../shared/roadRoster";
import { addressed } from "./RoadDesk";
import { escortRoad } from "../../shared/patrols";
import { ArchiveOutcome } from "./ArchiveOutcome";
import { Folio, Leaf } from "./Folio";
import { DeskDialog } from "./DeskDialog";
import { DawnCrossing } from "./art/DawnCrossing";
import { porterFor } from "../lib/porters";
import { WaxSeal } from "./art/Packet";
import { passes, roadStory } from "../lib/roads";
import { sfx } from "../lib/sfx";

// The final plate is a shared landscape. Each clerk has a different witness
// to read aloud. Derive the letters from the locked case, including on rejoin.
export function crossingFor(state: RoomState) {
  const e = state.escapeState;
  if (!e.pathLocked || !e.giftSealLocked || !e.magiRerouted) return null;
  return roadStory(e.pathNodes);
}

type Crossing = NonNullable<ReturnType<typeof crossingFor>>;

export function isArrival(state: RoomState) {
  return state.storySlide?.deckId === "ESCAPE_VICTORY"
    && state.storySlide.index === STORY_DECKS.ESCAPE_VICTORY.length - 1;
}

export function RoadNotes({ state }: { state: RoomState }) {
  const { watch, escort, pathLocked, navigator } = state.escapeState;
  const { drafts, letter } = state.roadWork ?? {};
  const records = (["shelter", "cache"] as RecordId[]).filter(key => state.archive?.[key]);
  if (pathLocked) return (
    <p className="text-lg">
      {navigator ? <><bdi className="font-semibold text-[#F6C573]">{navigator}</bdi> plotted the road. </> : "The road is marked. "}
      {escort ? passes[escort].credit + "." : "The family travels on its own."}
      {letter && <strong className="text-[#F6C573]"> Letter sealed · {POST[letter].name}</strong>}
    </p>
  );
  if (drafts) return (
    <ol className="grid grid-cols-3 divide-x divide-[#D89B2B]/40 text-lg leading-tight" data-road-board>
      {ROADS.map(id => {
        const draft = drafts[id];
        const guide = draft?.guide?.value;
        const pass = guide === "cache" || guide === "shelter" ? guide : undefined;
        return (
          <li key={id}>
            <strong className="text-[#F6C573]">{POST[id].name}</strong>
            {" · "}{draft?.trail ? draft.trail.value.replace("-", " → ") : "Stops unknown"}
            {pass && <> · {passes[pass].name}{state.archive?.[pass] ? " ✓" : ""}</>}
            {addressed(draft) ? <em> · Letter ready</em> : <> · {Object.keys(draft ?? {}).length}/4</>}
          </li>
        );
      })}
    </ol>
  );
  if (!records.length) return <p className="text-lg italic">A safe house or a load of grain could earn you a guide. Check the Archive on your phone.</p>;
  return (
    <div className="flex flex-wrap items-baseline justify-center gap-x-8 text-lg">
      <span className="italic">Guides can take you past patrols</span>
      {records.map(record => (
        <span key={record}>
          <strong className="text-[#F6C573]">{passes[record].name}</strong> via {escortRoad(record, watch).join(" → ")}
        </span>
      ))}
    </div>
  );
}

export function Arrival({ state, crossing, previous, next }: {
  state: RoomState; crossing: Crossing; previous: () => void; next: () => void;
}) {
  const { navigator, escort } = state.escapeState;
  const author = escort && state.archive?.[escort];
  return (
    <section className="panel-reveal arrival mx-auto w-full text-center" aria-labelledby="road-title">
      <div className="relative">
        <DawnCrossing road={crossing.road} />
        <div className="riso-grain pointer-events-none absolute inset-0" />
      </div>
      <article className="folio-sheet px-6 pb-4 pt-5">
        <h2 className="font-serif text-4xl font-semibold leading-none text-[#802719]" id="road-title">{crossing.title}</h2>
        <p className="mx-auto mt-2 max-w-[68ch] text-[21px] leading-tight">{crossing.text}</p>
        <div className="mt-3 flex items-baseline justify-center gap-3 border-t border-[#845627]/30 pt-2 text-lg italic leading-tight text-[#633815]">
          <span className="truncate">{crossing.place}{navigator && <> · Route by <bdi>{navigator}</bdi></>}</span>
          {escort && <span className="truncate border-l border-[#845627]/50 pl-3">{passes[escort].credit}{author && <> thanks to <bdi>{author}</bdi></>}.</span>}
        </div>
      </article>
      <div className="mt-3 flex items-center justify-between gap-4 font-serif text-lg">
        <button type="button" onClick={previous} className="min-h-11 px-2 text-[#F1C77B]">← Previous</button>
        <p className="italic">{state.roadWork?.letter ? "Your letter reached the " + POST[state.roadWork.letter].name.toLowerCase() + ". Open the reply on your phone." : state.table ? "Six witnesses sent letters. Open any of them on your phone." : "Open the letters on your phones and read them to one another."}</p>
        <button type="button" onClick={next} className="min-h-11 px-2 font-semibold text-[#F1C77B]">Story &amp; history →</button>
      </div>
    </section>
  );
}

function witnesses(crossing: Crossing, state: RoomState) {
  const book = evidenceFor(state);
  const carpenter = [
    "I have made doors for twenty years. Tonight I could hear every bolt slide home behind us. This morning my boy slept through the sound of a hammer.",
    "The thread held until we crossed. I have pulled it out of my sandal and tied it around my wrist. If you see the woman at the loom, tell her.",
    "I took the clay bird out of my bag this morning. My boy closed his whole hand around its beak. One day I will show him how to make it sing."
  ];
  return [
    crossing,
    {
      witness: "The carpenter",
      letter: carpenter[book.edition]
    },
    {
      witness: "The shepherd",
      letter: "You asked what hour I came in. I remember the straw on my cloak and the little grey beast nosing my hand. I had forgotten the hour until you lit the lamp."
    },
    {
      witness: "The star reader",
      letter: "We watched the ridge for your fire. At the first " + (state.escapeState.magiCode?.includes("VIOLET") ? "violet" : "amber") + " flash, our youngest pointed east before I could give the word. We took the long road home."
    },
    {
      witness: "The baker",
      letter: state.archive?.shelter
        ? "Four strangers came to my oven with the little brass key. I let them sleep in the flour room. I have never seen anyone fall asleep so fast."
        : "I kept a lamp in the flour room window. Nobody came for the key. Tomorrow I shall go down to the gate and ask after the runners."
    },
    {
      witness: "The miller",
      letter: state.archive?.cache
        ? "Six sacks between three stores, and the scales came level every time. My daughter took the first bowl out to the men on the night shift."
        : "I waited for the carts at the mill, then split my own loaf among the night crew. We ate the crumbs off the table with wet fingers."
    }
  ];
}

type LetterProps = { crossing: Crossing; state: RoomState; seat: number; name: string };

function RoadReply({ state }: { state: RoomState }) {
  const road = state.roadWork?.letter;
  const draft = road && state.roadWork?.drafts?.[road];
  if (!road || !draft?.trail || !draft.recipient) return null;
  const text = {
    wadi: "I ran the riverbed back to Marisa with your warning inside my sleeve. The last family left the caves before I had my breath back. A little girl came back for her doll.",
    coast: "I caught the caravan while the lead camel was still kneeling. By the time the harbour gates slammed shut, all I could see was the last cart turning inland.",
    well: state.tableWork?.appeal
      ? "I read the weighing aloud to the magistrate. He sent for the guard. Tomorrow every porter can ask to see the scales."
      : "The magistrate read your account at the well. When the other porters saw him put down his cup and listen, they came forward one by one."
  };
  return (
    <aside className="folio-sheet my-3 px-4 py-3" data-road-letter={road}>
      <h3 className="flex items-center gap-2 text-xl font-semibold text-[#18504a]">
        <WaxSeal wax="Forest" glyph="Crescent" className="size-9 shrink-0" /> A reply from {POST[road].name}
      </h3>
      <p className="mt-2 text-lg italic leading-snug">{text[road]}</p>
      <p className="mt-1 text-right text-base">— {draft.recipient.value}, {POST[road].at}</p>
      <p className="mt-2 border-t border-[#65422c]/40 pt-2 text-base leading-tight text-[#663e1b] [overflow-wrap:anywhere]">
        {draft.trail.value.replace("-", " → ")} ·{" "}
        {draft.trail.by === draft.recipient.by
          ? <>Addressed by <bdi>{draft.trail.by}</bdi></>
          : <>Stops traced by <bdi>{draft.trail.by}</bdi> · Recipient found by <bdi>{draft.recipient.by}</bdi></>}
      </p>
    </aside>
  );
}

// A packet is a public record of this crossing. Keep the reader's position
// on this phone, independent of how many seats are occupied.
export function LetterPacket({ crossing, state, name, history }: Omit<LetterProps, "seat"> & { history: React.ReactNode }) {
  const letters = witnesses(crossing, state);
  const [reading, setReading] = useState<string | null>(null);
  const [opened, setOpened] = useState<string[]>([]);
  const current = letters.find(letter => letter.witness === reading);
  return (
    <section className="case-close" aria-labelledby="letter-packet">
      <h2 id="letter-packet">{crossing.title}</h2>
      <Folio name="Letters at dawn" hand={history ? "closed" : "dawn"} start={history ? "history" : "letters"}>
        {history && <Leaf id="history" title="History">{history}</Leaf>}
        <Leaf id="letters" title="Letters">
          <div className="folio-sheet letter-list overflow-hidden">
            <img className="aspect-[3.5] w-full object-cover" src="/assets/bethlehem-dossier/comic-08-dawn-egypt.webp" alt="Crossing into Egypt" />
            <h3 className="mx-4 mt-4 flex items-baseline justify-between gap-2">
              <span className="text-xl font-semibold text-[#84281A]">Letters at dawn</span>
              <span className="italic" aria-live="polite">{opened.length} of {letters.length} read</span>
            </h3>
            <ul className="mx-4 mb-2 divide-y divide-[#754422]/25">
              {letters.map(({ witness }, index) => {
                const read = opened.includes(witness);
                return (
                  <li key={witness}>
                    <button type="button" aria-label={"Open letter from " + witness} aria-haspopup="dialog"
                      onClick={() => {
                        sfx.play(read ? "click" : "wax");
                        setReading(witness);
                        if (!read) setOpened([...opened, witness]);
                      }}
                      className="flex min-h-14 w-full items-center gap-2 py-1 text-left">
                      <WaxSeal wax={read ? "Forest" : index % 2 ? "Cobalt" : "Crimson"}
                        glyph={read ? "Check" : index % 2 ? "Crescent" : "Star-8"} className="size-10 shrink-0" />
                      <span className="flex-1 text-lg font-semibold leading-tight">{witness}</span>
                      <span className="italic text-[#84281A]">{read ? "Reread" : "Open"}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </Leaf>
        {state.roadWork?.letter && (
          <Leaf id="road" title="Reply">
            <RoadReply state={state} />
          </Leaf>
        )}
        {state.tableWork?.appeal && (
          <Leaf id="porter" title="Porter">
            <aside data-porter-letter className="folio-sheet mx-2 mt-5 rotate-[-1deg] px-5 py-4">
              <h3 className="border-b border-[#77482b]/40 pb-1 text-lg font-bold text-[#84281a]">Tucked into the binding</h3>
              <p className="mt-2 text-lg italic leading-snug">I heard the bolt slide back just as the bread came out of the oven.
                I bought two loaves. The second one is yours, under the cloth by the well.</p>
              <p className="mt-2 text-right text-base">— {porterFor(state.tableWork.appeal.release)}, at the south gate</p>
            </aside>
          </Leaf>
        )}
        {history && !!Object.keys(state.archive ?? {}).length && (
          <Leaf id="aid" title="Archive"><ArchiveOutcome state={state} /></Leaf>
        )}
      </Folio>
      {current && <LetterPage crossing={crossing} name={name} {...current} close={() => setReading(null)} />}
    </section>
  );
}

export function SealedLetter({ crossing, state, seat, name, open }: LetterProps & { open: () => void }) {
  const letters = witnesses(crossing, state);
  const { witness } = letters[seat % letters.length];
  return (
    <section className="mx-auto max-w-sm text-center">
      <h2 className="mb-3 text-2xl font-semibold">{crossing.title}</h2>
      <button type="button" onClick={open} aria-label={'Open letter from ' + witness}
        className="folio-sheet panel-reveal w-full overflow-hidden">
        <img className="aspect-[2.25] w-full object-cover" src="/assets/bethlehem-dossier/comic-08-dawn-egypt.webp" alt="Crossing into Egypt" />
        <span className="relative block px-4 pb-6">
          <span aria-hidden="true" className="letter-flap absolute inset-0" />
          <WaxSeal wax={seat % 2 ? "Cobalt" : "Crimson"} glyph={seat % 2 ? "Crescent" : "Star-8"} className="relative mx-auto -mt-1 w-20" />
          <span className="relative block text-2xl font-semibold italic leading-tight text-[#73271B] [overflow-wrap:anywhere]">
            For <bdi className={name.length > 18 ? "block text-lg" : "text-2xl"}>{name}</bdi>
          </span>
          <span className="relative mt-2 block text-base">{witness}</span>
        </span>
      </button>
      <p className="mt-5 text-lg italic text-[#F1C77B]">Break the seal to read your letter.</p>
    </section>
  );
}

export function OpenLetter({ crossing, state, seat, name, close }: LetterProps & { close: () => void }) {
  const letters = witnesses(crossing, state);
  return <LetterPage crossing={crossing} name={name} {...letters[seat % letters.length]} close={close} />;
}

function LetterPage({ crossing, name, witness, letter, close }: {
  crossing: Crossing; name: string; witness: string; letter: string; close: () => void;
}) {
  return (
    <DeskDialog label={'Letter from ' + witness} onClose={close}
      className="folio-sheet fixed inset-0 m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-sm overflow-y-auto overscroll-contain p-0 backdrop:bg-[#060D18]/95">
      <article className="panel-reveal">
        <DawnCrossing road={crossing.road} />
        <div className="px-5 pb-3 pt-5 font-serif text-xl leading-[1.32]">
          <p className="mb-3 font-semibold italic text-[#84281A] [overflow-wrap:anywhere]"><bdi>{name}</bdi>,</p>
          <p>{letter}</p>
          <p className="mt-3 text-right italic text-[#84281A]">— {witness}</p>
          <button type="button" onClick={close} className="mt-4 min-h-12 w-full border-t border-[#916D44]/40 pt-1 text-lg font-semibold">Fold letter</button>
        </div>
      </article>
    </DeskDialog>
  );
}
