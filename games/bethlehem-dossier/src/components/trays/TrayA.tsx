import { FoldMark } from "./LampFold";
import { guided } from "../../../shared/guidance";
import { Folio, Leaf, Register, TurnTo } from "../Folio";
import { GateEtching } from "../art/Packet";
import React, { useState } from "react";
import type { Casebook } from "../../../shared/casebook";
import type { PinnedFinding } from "../../../shared/types";
import { OpenRoll } from "../StarDesk";
import { PinNote, type LedgerDesk } from "../SharedTableNotes";
import { usePencilMarks } from "./Notebook";
import { LedgerEntry, Receipt } from "./LedgerEntry";
import { ShareReading, SignedReadings } from "./SignedReadings";
import { sfx } from "../../lib/sfx";

interface Props {
  desk?: LedgerDesk;
  book: Casebook;
  readOnly: boolean;
  solved: boolean;
  finding?: PinnedFinding;
  guidedMode: boolean;
  showMargins: boolean;
  onPin: (code: string, evidence: number) => void;
}

/* ── Roman coin currency abacus ─────────────────────────────────────────
 * 24 denarii sit on a brass rod. Each group of `exchangeRate` coins is one
 * shekel; groups are separated by a gap and underlined by a crimson tally
 * bracket. Coins glide to their new places when the rate changes.
 */
const DENARII_TOTAL = 24;
const ABACUS_WIDTH = 280;
const ABACUS_MARGIN = 12;
const COIN_RADIUS = 4;
const GROUP_GAP = 4;
const ROD_Y = 21;
const MAX_RATE = 12;
const RATE_STEP = (ABACUS_WIDTH - 2 * ABACUS_MARGIN) / (MAX_RATE - 1);

function rateAt(event: React.PointerEvent<SVGSVGElement>) {
  // The SVG can be letterboxed on short, landscape screens.
  const svg = event.currentTarget;
  const point = new DOMPoint(event.clientX, event.clientY);
  const screen = svg.getScreenCTM();
  if (!screen || !svg.getClientRects().length) return null;
  const x = point.matrixTransform(screen.inverse()).x;
  if (!Number.isFinite(x)) return null;
  return Math.max(1, Math.min(MAX_RATE, 1 + Math.round((x - ABACUS_MARGIN) / RATE_STEP)));
}

function coinLayout(exchangeRate: number) {
  const groupCount = Math.ceil(DENARII_TOTAL / exchangeRate);
  const usable = ABACUS_WIDTH - ABACUS_MARGIN * 2 - (groupCount - 1) * GROUP_GAP;
  const coinStep = usable / (DENARII_TOTAL - 1);
  const coins = Array.from({ length: DENARII_TOTAL }, (_, i) => {
    const groupIdx = Math.floor(i / exchangeRate);
    return { x: ABACUS_MARGIN + i * coinStep + groupIdx * GROUP_GAP, groupIdx };
  });
  const groups = Array.from({ length: groupCount }, (_, g) => {
    const members = coins.filter((c) => c.groupIdx === g);
    return { from: members[0].x, to: members[members.length - 1].x, full: members.length === exchangeRate };
  });
  return { coins, groups };
}

function CoinAbacus({ exchangeRate, editable, preview, commit }: {
  exchangeRate: number;
  editable: boolean;
  preview: (rate: number | null) => void;
  commit: (rate: number) => void;
}) {
  const { coins, groups } = coinLayout(exchangeRate);
  return (
    <svg viewBox={`0 0 ${ABACUS_WIDTH} 42`} className="coin-rod touch-none block w-full"
      role="slider" tabIndex={editable ? 0 : -1} aria-disabled={!editable}
      aria-label="Denarii per shekel" aria-valuemin={1} aria-valuemax={MAX_RATE} aria-valuenow={exchangeRate}
      aria-valuetext={exchangeRate === 1 ? "1 denarius" : exchangeRate + " denarii"}
      onKeyDown={event => {
        if (!editable || event.altKey || event.ctrlKey || event.metaKey) return;
        let next: number;
        switch (event.key) {
          case "Home": next = 1; break;
          case "End": next = MAX_RATE; break;
          case "ArrowUp": case "ArrowRight": next = Math.min(MAX_RATE, exchangeRate + 1); break;
          case "ArrowDown": case "ArrowLeft": next = Math.max(1, exchangeRate - 1); break;
          default: return;
        }
        event.preventDefault();
        if (next !== exchangeRate) commit(next);
      }}
      onPointerDown={event => {
        if (!editable || !event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        preview(rateAt(event));
      }}
      onPointerMove={event => {
        if (editable && event.isPrimary && event.currentTarget.hasPointerCapture(event.pointerId)) preview(rateAt(event));
      }}
      onPointerUp={event => {
        if (!editable || !event.isPrimary || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const rate = rateAt(event);
        if (rate !== null) commit(rate);
      }}
      onPointerCancel={event => { if (event.isPrimary) preview(null); }}
      onLostPointerCapture={event => { if (event.isPrimary) preview(null); }}>
      <defs>
        <linearGradient id="abacus-brass" x2="0.25" y2="1">
          <stop stopColor="#fff3b3" />
          <stop offset=".48" stopColor="#dea84a" />
          <stop offset="1" stopColor="#90521b" />
        </linearGradient>
        <linearGradient id="abacus-ivory" x2="0.25" y2="1">
          <stop stopColor="#fffceb" />
          <stop offset=".5" stopColor="#f6e6bc" />
          <stop offset="1" stopColor="#ad855a" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width={ABACUS_WIDTH - 4} height="38" rx="3" fill="#201711" stroke="#946133" strokeWidth="1.5" />
      <path d={`M4 ${ROD_Y} H${ABACUS_WIDTH - 4}`} stroke="#c4a06a" strokeWidth="1.3" />
      {editable && Array.from({ length: MAX_RATE }, (_, i) => {
        const x = ABACUS_MARGIN + RATE_STEP * i;
        return exchangeRate === i + 1
          ? <path key={i} d={`M${x - 5} 5h10l-5 8Z`} fill="#ffcf6b" />
          : <path key={i} d={`M${x} 6v4`} stroke="#b48b54" strokeWidth={1.5} />;
      })}
      {/* Crimson tally bracket under each shekel group */}
      {groups.map((g, i) => g.full && (
        <path
          key={`${exchangeRate}-${i}`}
          d={`M ${g.from - 2} 31 L ${g.from - 2} 34 L ${g.to + 2} 34 L ${g.to + 2} 31`}
          fill="none"
          stroke="#d47a55"
          strokeWidth="1.4"
          className="panel-reveal"
        />
      ))}

      {coins.map((coin, i) => {
        const metal = coin.groupIdx % 2 === 0 ? "url(#abacus-brass)" : "url(#abacus-ivory)";
        return (
          <g
            key={i}
            style={{
              transform: `translate(${coin.x}px, ${ROD_Y}px)`
            }}
          >
            <circle r={COIN_RADIUS} fill={groups[coin.groupIdx].full ? metal : "#E28462"} stroke="#301807" strokeWidth="0.8" />
            <circle r={COIN_RADIUS - 1.4} fill="none" stroke="#060D18" strokeOpacity="0.45" strokeWidth="0.5" />
            <rect x="-0.6" y="-1.2" width="1.2" height="2.4" fill="#060D18" opacity="0.55" />
          </g>
        );
      })}
    </svg>
  );
}

function AbacusTool({ desk, editable, solved, initialRate, changeRate }: {
  desk?: LedgerDesk;
  editable: boolean;
  solved: boolean;
  initialRate: number;
  changeRate: (rate: number) => void;
}) {
  // Only release sends a value to the ledger. A cancelled gesture leaves
  // the previous rate and the clerk's choice of signed reading intact.
  const [preview, setPreview] = useState<number | null>(null);
  const moving = editable && preview !== null;
  const exchangeRate = moving ? preview : initialRate;
  const shekels = Math.floor(DENARII_TOTAL / exchangeRate);
  const remainder = DENARII_TOTAL % exchangeRate;
  return (
    <>
      <div className="mt-2 rounded-md bg-linear-to-b from-[#805330] via-[#57321e] to-[#432316] p-2 shadow-[inset_0_1px_1px_#c29160,0_3px_0_#2c160c,0_5px_8px_#4c291e38]">
        <CoinAbacus exchangeRate={exchangeRate} editable={editable} preview={setPreview}
          commit={next => { setPreview(null); changeRate(next); }} />
        <div className="mt-2 grid grid-cols-[2.875rem_1fr_2.875rem] items-stretch gap-1.5 font-bold">
          <button
            type="button"
            aria-label="Decrease exchange rate"
            disabled={!editable || moving || exchangeRate <= 1}
            onClick={() => changeRate(exchangeRate - 1)}
            className="brass-btn text-2xl!"
          >
            −
          </button>
          <span className="flex flex-col justify-center text-center text-base leading-tight text-[#fff1cf] tabular-nums">
            {editable || solved ? (
              <>
                <span>1 shekel</span>
                <span>= {exchangeRate} {exchangeRate === 1 ? "denarius" : "denarii"}</span>
              </>
            ) : "Preview"}
          </span>
          <button
            type="button"
            aria-label="Increase exchange rate"
            disabled={!editable || moving || exchangeRate >= MAX_RATE}
            onClick={() => changeRate(exchangeRate + 1)}
            className="brass-btn text-2xl!"
          >
            +
          </button>
        </div>
      </div>
      {(editable || solved) && (
        <p role="status" aria-live={moving ? "off" : "polite"} className="mt-3 text-center text-lg font-bold text-[#812d25] tabular-nums">
          {DENARII_TOTAL} denarii = {shekels} shekels
          {remainder > 0 && ` + ${remainder} ${remainder === 1 ? "denarius" : "denarii"}`}
        </p>
      )}
      {desk && !solved && <ShareReading desk={desk} tray="A" evidence={exchangeRate} disabled={moving} />}
    </>
  );
}

/* ── Judean road survey: bearing from the Temple Mount meridian ──────── */
const SURVEY_CENTER = 36;

function surveyPoint(radius: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return { x: SURVEY_CENTER + radius * Math.sin(rad), y: SURVEY_CENTER - radius * Math.cos(rad) };
}

const RoadSurveyDiagram: React.FC<{ bearing: number }> = ({ bearing }) => {
  const cairn = surveyPoint(26, bearing);
  const arcStart = surveyPoint(13, 0);
  const arcEnd = surveyPoint(13, bearing);
  const ticks = Array.from({ length: 24 }, (_, i) => {
    const deg = i * 15;
    const isCardinal = deg % 90 === 0;
    return { outer: surveyPoint(30, deg), inner: surveyPoint(isCardinal ? 25 : 27.5, deg), isCardinal };
  });
  return (
    <svg viewBox="0 0 72 72" className="h-20 w-20 shrink-0" aria-hidden="true">
      <circle cx={SURVEY_CENTER} cy={SURVEY_CENTER} r="30" fill="#0B1628" stroke="#E5A024" strokeOpacity="0.6" strokeWidth="1" />
      {ticks.map((t, i) => (
        <line
          key={i}
          x1={t.inner.x}
          y1={t.inner.y}
          x2={t.outer.x}
          y2={t.outer.y}
          stroke={t.isCardinal ? "#F4E7CE" : "#E5A024"}
          strokeOpacity={t.isCardinal ? 0.8 : 0.45}
          strokeWidth={t.isCardinal ? 1.2 : 0.7}
        />
      ))}
      <text x={SURVEY_CENTER} y="4.5" textAnchor="middle" dominantBaseline="hanging" fill="#F7C65E" fontSize="5.5" fontWeight="bold">
        N
      </text>

      {/* Sweep clockwise from north. */}
      <path
        d={`M ${arcStart.x} ${arcStart.y} A 13 13 0 ${bearing > 180 ? 1 : 0} 1 ${arcEnd.x} ${arcEnd.y}`}
        fill="none"
        stroke="#E5A024"
        strokeWidth="1.2"
        strokeDasharray="2 2"
        className="anim-dash"
      />

      {/* Bearing line to the Bethlehem Ridge cairn */}
      <line x1={SURVEY_CENTER} y1={SURVEY_CENTER} x2={cairn.x} y2={cairn.y} stroke="#B8282E" strokeWidth="2.4" strokeLinecap="round" />
      <g transform={`translate(${cairn.x}, ${cairn.y})`}>
        <polygon points="0,-4.5 4,3 -4,3" fill="#E5A024" stroke="#060D18" strokeWidth="0.8" />
        <line x1="-2.4" y1="0.6" x2="2.4" y2="0.6" stroke="#060D18" strokeWidth="0.6" />
      </g>

      {/* Temple Mount meridian origin */}
      <rect x={SURVEY_CENTER - 3} y={SURVEY_CENTER - 3} width="6" height="6" fill="#F4E7CE" stroke="#060D18" strokeWidth="0.8" transform={`rotate(45 ${SURVEY_CENTER} ${SURVEY_CENTER})`} />
    </svg>
  );
};

// A damaged survey retains just the southern sector of the compass.
// Coordinates are relative to the Temple Mount at the top of the sketch.
function SurveySector({ book, desk }: { book: Casebook; desk: LedgerDesk }) {
  const [selected, select] = useState<number | null>(null);
  const ready = selected === book.survey || !!desk.work?.notes.survey;
  const marks = ["three stones", "a milepost", "two stones"];
  const bearings = [210, 195, 180].map((bearing) => {
    const mark = ((bearing - book.survey) / 15 + 3) % 3;
    return { bearing, mark };
  });
  return (
    <section className="desk-plate ridge-survey p-3.5">
      <h3 className="text-xl font-bold leading-tight">Judean road survey</h3>
      <p className="mt-2 text-base leading-snug">
        “Face south from the Temple Mount. Our cairn is <strong>three stones</strong> high.
        The shorter one marks the old road.”
      </p>
      <svg viewBox="0 0 268 144" aria-hidden="true" className="mx-auto w-full max-w-80">
        <g fill="none" stroke="#dbb877" strokeWidth="1" opacity=".65">
          {[62, 87, 112].map(r => (
            <path key={r} d={`M${168 - r * .61} ${r * .79 - 34}A${r} ${r} 0 0 0 ${168 + r * .21} ${r * .978 - 34}`}/>
          ))}
          {Array.from({ length: 19 }, (_, i) => (
            <path key={i} transform={`rotate(${i * 3 - 12},168,-34)`} d={i % 5 === 4 ? "M168 68V78" : "M168 73V78"} />
          ))}
        </g>
        {bearings.map(({ bearing, mark }) => {
          const angle = (bearing - 180) * Math.PI / 180;
          const x = 168 - 142 * Math.sin(angle), y = 142 * Math.cos(angle) - 34;
          return (
            <g key={bearing} fill="#f5cd88">
              <path d={`M${168 - 40 * Math.sin(angle)} ${40 * Math.cos(angle) - 34}L${x} ${y - 19}`}
                stroke="#ffd78c" strokeDasharray="3 3" strokeWidth="1.7" />
              <g transform={`translate(${x},${y})`} stroke="#152030" strokeWidth="1.25">
                {mark === 1 ? <path d="M-6 0V-16Q0-24 6-16V0ZM-4-11H4M-4-7H3"/> : (
                  <>
                    <path d="M-16 0L-12-6L11-7L16 0ZM-11-6L-8-12L6-13L11-7Z"/>
                    {mark === 0 && <path d="M-7-12L-4-18L4-19L7-13Z"/>}
                  </>
                )}
              </g>
              <text x={x} y={y + 17} textAnchor="middle" fontSize="14" fontWeight="bold">{bearing}°</text>
            </g>
          );
        })}
        <text x="228" y="78" fill="#e8cd9b" fontSize="11" textAnchor="middle">SOUTH</text>
        <path d="M228 83V103L224 97M228 103L232 97" fill="none" stroke="#e8cd9b" />
      </svg>
      <p className="text-base italic" role="status">
        {ready ? `Bethlehem Ridge · ${book.survey}°.${guided(desk.state) ? " Tell the star reader." : ""}`
          : selected ? "That mark belongs to another road. Count the stacked stones."
          : "Where is the Bethlehem Ridge cairn?"}
      </p>
      {!ready && (
        <div className="mt-2 flex divide-x divide-[#e8cd9b]/40 border-y border-[#e8cd9b]/40">
          {bearings.map(({ bearing, mark }) => (
            <button type="button" key={bearing} onClick={() => select(bearing)} data-survey-mark={bearing}
              aria-label={`${bearing} degrees · ${marks[mark]}`} className="min-h-11 flex-1 text-lg font-bold text-[#f5cd88]"
              disabled={selected === bearing}>
              {bearing}°
            </button>
          ))}
        </div>
      )}
      {ready ? <PinNote desk={desk} note="survey" />
        : <button className="table-pin" type="button" data-note="survey" disabled>Pin Ridge survey</button>}
    </section>
  );
}

export function RidgeSurvey({ book, guidedMode, desk }: Pick<Props, "book" | "guidedMode" | "desk">) {
  if (desk?.state.damagedRoll) return <SurveySector book={book} desk={desk} />;
  return (
    <div className="desk-plate p-3.5 text-[#EFE3C8]">
      <h3 className="text-xl font-bold leading-tight">Judean road survey <span className="text-base font-normal italic text-[#d6b474]"> · 14 BC</span></h3>
      <div className="mt-2 flex items-center gap-3">
        <RoadSurveyDiagram bearing={book.survey} />
        <p className="text-base leading-snug">
          From Jerusalem’s Temple Mount, the Bethlehem Ridge cairn lies at <strong className="text-[#f3cb86]">{book.survey}°</strong>,{" "}
          {book.survey === 180 ? "due south" : `${book.survey - 180}° west of due south`}.
        </p>
      </div>
      {guidedMode && <p className="mt-2 text-[15px] italic text-[#dec59c]">Pass the bearing to Ledger B.</p>}
      <PinNote desk={desk} note="survey" />
    </div>
  );
}

export const TrayA: React.FC<Props> = ({ desk, book, readOnly, solved, finding, guidedMode, showMargins, onPin }) => {
  const { selected, crossed, strike, choose } = usePencilMarks("A");
  const hasTool = !desk || desk.hasTool;
  const hasPage = !desk || desk.hasPage;
  const [rate, setRate] = useState<number | null>(desk?.work?.rate ?? null);
  const [signed, setSigned] = useState<number | null>(null);
  const changeRate = (next: number) => {
    sfx.play("bead");
    setSigned(null);
    setRate(next);
    if (desk?.paired) desk.send({ type: "TABLE_RATE", rate: next });
  };
  const editable = !readOnly && !solved;
  const exchangeRate = finding?.evidence ?? (editable ? rate : null) ?? 2;

  const toggleCross = (folio: string) => {
    if (!editable) return;
    sfx.play("click");
    strike(folio);
  };

  const evidence = signed ?? (hasTool && (!desk || desk.work?.rate === rate) ? rate : null);
  const change = signed ? DENARII_TOTAL % signed : 0;
  const reading = signed !== null ? `Signed rate · ${signed} per shekel · ${Math.floor(DENARII_TOTAL / signed)} shekels`
      + (change ? ` + ${change} ${change === 1 ? "denarius" : "denarii"}` : "")
    : !hasTool ? guidedMode ? "Use a signed rate or take the abacus." : "An exchange rate is missing."
    : rate === null ? guidedMode ? "Set the abacus to the exchange tariff." : "Record a rate in denarii per shekel." : `Rate · ${rate} ${rate === 1 ? "denarius" : "denarii"} per shekel`;

  return (
    <Folio name="Census" hand={desk?.active} start={desk?.active === "abacus" ? "abacus" : "clue"}>
      {hasPage && (
        <Leaf id="clue" title="Clue">
          <article className="folio-sheet audit-order">
            <GateEtching />
            <h3 className="text-xl font-bold leading-tight text-[#812d25]">Procurator’s audit slip</h3>
            <p className="mt-2 text-base leading-snug">
              Find the <strong>carpenter</strong> from <strong>Nazareth</strong> in Galilee.
              His warrant lists <strong>24 Roman denarii</strong> in arrears. He reached Bethlehem <strong>after sunset</strong>.
            </p>
            {guidedMode && (
              <p className="mt-2 text-[15px] italic leading-snug text-[#693929]">
                {desk ? "Check the silver tariff in Loose slips. Ask Ledger C where late arrivals slept."
                  : "Ask Ledger D for the tariff and Ledger C where late arrivals slept."}
              </p>
            )}
            {showMargins && (
              <p className="case-mark"><FoldMark mark="lodging" label="Door mark" />“Which door was still open?”</p>
            )}
            <TurnTo page="roll">Examine the census</TurnTo>
          </article>
        </Leaf>
      )}
      {hasPage && (
        <Leaf id="roll" title="Roll">
          <div className="folio-sheet register-page">
            <h3 className="text-xl font-bold leading-tight text-[#812d25]">Bethlehem census roll</h3>
            {book.census.some(row => !row.trade) && <p className="mt-2 text-base">
              Rain washed out four trades. {guidedMode ? <>Check the <OpenRoll sheet="census" />.</> : "The yard still keeps the makers’ marks."}
            </p>}
            {desk?.work?.census && <p className="mt-2 text-base">
              Guild roll · <bdi className="wrap-anywhere">{desk.work.census.by}</bdi> identified the mason at {desk.work.census.folio}.
            </p>}
            {editable && <p className="mt-1 text-[15px] italic">Tap a household to strike it out. Tap again to restore it.</p>}
            <Register size={2} label="households" className="households">
              {book.census.map((row) => {
                const isOut = editable && Boolean(crossed[row.folio]);
                return (
                  <button
                    key={row.folio}
                    type="button"
                    disabled={!editable}
                    aria-pressed={isOut}
                    onClick={() => toggleCross(row.folio)}
                    className={`w-full touch-manipulation py-3 text-left text-base leading-snug transition ${
                      isOut
                        ? "opacity-55 line-through decoration-[#812d25]"
                        : "hover:bg-[#E7D8B6]"
                    }`}
                  >
                    <div className="flex flex-wrap justify-between gap-x-2 font-bold">
                      <span className="text-[#812d25] tabular-nums">{row.folio}</span>
                      <span className="font-serif">{row.head}</span>
                    </div>
                    <div className="mt-1 grid grid-cols-2 gap-x-2 font-serif text-[15px] text-[#493829]">
                      <span>{row.origin}</span><span>{row.trade || <em>Illegible</em>}</span><span>{row.arrears}</span><span>{row.zone}</span>
                    </div>
                  </button>
                );
              })}
            </Register>
          </div>
        </Leaf>
      )}
      {hasTool && (
        <Leaf id="abacus" title="Abacus">
          <div className="folio-sheet abacus-sheet">
            <h4 className="text-lg font-bold">Moneychanger’s abacus</h4>
            {solved ? (
              <p className="text-[15px] italic leading-snug">{finding?.label}</p>
            ) : (
              <p className="text-[15px] leading-snug">
                {editable ? "Slide the coins or tap − and +." : "Check the exchange rate."} Each bracket is one shekel.{" "}
                {guidedMode && (hasPage ? "Log the rate with the matching folio." : "Use the silver tariff. Pin the rate for the reader.")}
              </p>
            )}
            {(!solved || finding?.evidence !== undefined) && (
              <AbacusTool key={editable ? "operator" : "reader"} desk={desk} editable={editable} solved={solved}
                initialRate={exchangeRate} changeRate={changeRate} />
            )}
          </div>
        </Leaf>
      )}
      {!desk && <Leaf id="survey" title="Survey"><RidgeSurvey book={book} guidedMode={guidedMode} /></Leaf>}
      {hasPage && (finding || !readOnly) && (
        <Leaf id="file" title={finding ? "Filed" : "File"} alert={desk?.work?.readings?.some(r => r.tray === "A") && signed === null}>
          {finding ? <Receipt finding={finding} /> : (
            <>
              {desk && <SignedReadings desk={desk} tray="A" choice={signed} onChoose={setSigned} />}
              <LedgerEntry
                label="Census folio"
                code={selected}
                onSelect={choose}
                evidence={evidence}
                reading={reading}
                candidates={book.census.map(r => ({ code: r.folio, detail: r.head, crossed: crossed[r.folio] }))}
                onPin={onPin}
              />
            </>
          )}
        </Leaf>
      )}
    </Folio>
  );
};
