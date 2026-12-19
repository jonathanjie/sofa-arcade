import React, { useState } from "react";
import type { Casebook } from "../../../shared/casebook";
import type { PinnedFinding } from "../../../shared/types";
import { PinNote, type LedgerDesk } from "../SharedTableNotes";
import { LedgerEntry } from "./LedgerEntry";
import { sfx } from "../../lib/sfx";

interface Props {
  desk?: LedgerDesk;
  book: Casebook;
  readOnly: boolean;
  solved: boolean;
  finding?: PinnedFinding;
  guidedMode: boolean;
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
const ROD_Y = 20;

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

const CoinAbacus: React.FC<{ exchangeRate: number }> = ({ exchangeRate }) => {
  const { coins, groups } = coinLayout(exchangeRate);
  return (
    <svg viewBox={`0 0 ${ABACUS_WIDTH} 42`} className="block w-full" aria-hidden="true">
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
              transform: `translate(${coin.x}px, ${ROD_Y}px)`,
              transition: "transform 380ms cubic-bezier(0.34, 1.56, 0.64, 1)"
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
};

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

export function RidgeSurvey({ book, guidedMode, desk }: Pick<Props, "book" | "guidedMode" | "desk">) {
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

export const TrayA: React.FC<Props> = ({ desk, book, readOnly, solved, finding, guidedMode, onPin }) => {
  const [crossed, setCrossed] = useState<Record<string, boolean>>({});
  const [selected, setSelected] = useState("");
  const [rate, setRate] = useState<number | null>(desk?.work?.rate ?? null);
  const changeRate = (next: number) => {
    sfx.play("bead");
    setRate(next);
    desk?.send({ type: "TABLE_RATE", rate: next });
  };
  const editable = !readOnly && !solved;
  const exchangeRate = finding?.evidence ?? (editable ? rate : null) ?? 2;

  const toggleCross = (folio: string) => {
    if (!editable) return;
    sfx.play("click");
    setCrossed((prev) => ({ ...prev, [folio]: !prev[folio] }));
  };

  const shekels = Math.floor(DENARII_TOTAL / exchangeRate);
  const remainder = DENARII_TOTAL % exchangeRate;

  return (
    <div className="space-y-4">
      <div className="folio-sheet p-4 font-serif">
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
        {(!desk || desk.paired) && (
        <div className="mt-4 border-t border-[#795631]/35 pt-3">
          <h4 className="text-lg font-bold">Moneychanger’s abacus</h4>
          {solved ? (
            <p className="text-[15px] italic leading-snug">{finding?.label}</p>
          ) : (
            <p className="text-[15px] leading-snug">
              Set the rate in denarii per shekel. Each bracket counts one shekel. Log the rate with the matching folio.
            </p>
          )}
          {(!solved || finding?.evidence !== undefined) && (
            <>
              <div className="mt-2 rounded-md bg-linear-to-b from-[#805330] via-[#57321e] to-[#432316] p-2 shadow-[inset_0_1px_1px_#c29160,0_3px_0_#2c160c,0_5px_8px_#4c291e38]">
                <CoinAbacus exchangeRate={exchangeRate} />
                <div className="mt-2 grid grid-cols-[2.875rem_1fr_2.875rem] items-stretch gap-1.5 font-bold">
                  <button
                    type="button"
                    aria-label="Decrease exchange rate"
                    disabled={!editable || exchangeRate <= 1}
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
                    disabled={!editable || exchangeRate >= 12}
                    onClick={() => changeRate(exchangeRate + 1)}
                    className="brass-btn text-2xl!"
                  >
                    +
                  </button>
                </div>
              </div>
              {(editable || solved) && (
                <p role="status" className="mt-3 text-center text-lg font-bold text-[#812d25] tabular-nums">
                  {DENARII_TOTAL} denarii = {shekels} shekels
                  {remainder > 0 && ` + ${remainder} ${remainder === 1 ? "denarius" : "denarii"}`}
                </p>
              )}
            </>
          )}
        </div>
        )}
      </div>

      <div className="folio-sheet p-4 font-serif">
        <h3 className="text-xl font-bold leading-tight text-[#812d25]">Bethlehem census roll</h3>
        {editable && <p className="mt-1 text-[15px] italic">Tap a household to strike it out. Tap again to restore it.</p>}
        <div className="mt-2 divide-y divide-[#795631]/30">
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
                  <span>{row.origin}</span><span>{row.trade}</span><span>{row.arrears}</span><span>{row.zone}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {!desk && <RidgeSurvey book={book} guidedMode={guidedMode} />}

      {editable && (
        <LedgerEntry
          label="Census folio"
          code={selected}
          onSelect={setSelected}
          evidence={desk && desk.work?.rate !== rate ? null : rate}
          reading={rate === null ? "Set the abacus to the exchange tariff." : `Rate · ${rate} ${rate === 1 ? "denarius" : "denarii"} per shekel`}
          onPin={onPin}
        >
          {book.census.map((r) => (
            <option key={r.folio} value={r.folio}>
              {r.folio} — {r.head}
            </option>
          ))}
        </LedgerEntry>
      )}
    </div>
  );
};
