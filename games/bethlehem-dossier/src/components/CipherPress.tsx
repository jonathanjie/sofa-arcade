import { guided } from "../../shared/guidance";
import { pressMark } from "../lib/watchNotes";
import { useId, useLayoutEffect, useRef } from "react";
import { cipherFor } from "../lib/evidence";
import { decodeWithDials } from "../../shared/puzzleData";
import type { RoomState } from "../../shared/types";
import { holderName } from "./TableBoard";

// Project the engraving round the cylinder. The numeral on the index is
// face-on, while those rolling out of the aperture narrow and foreshorten.
const digits = Array.from({ length: 10 }, (_, index) => index);
function engraving(offset: number) {
  const distance = ((offset + 15) % 10) - 5;
  const angle = Math.min(2, Math.abs(distance)) * Math.PI / 5;
  const y = 64 + Math.sign(distance) * 84 * Math.sin(angle);
  const depth = Math.cos(angle);
  return `translate(50px, ${y}px) scale(${depth ** 1.4}, ${depth ** 3})`;
}

export function Tumbler({ value }: { value: number }) {
  const id = useId();
  const drum = useRef<SVGGElement>(null);
  const previous = useRef(value);

  useLayoutEffect(() => {
    const change = (value - previous.current + 10) % 10;
    previous.current = value;
    if (!change || !drum.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Take the short way round at 9 ↔ 0, even when the room batches steps.
    const step = change > 5 ? change - 10 : change;
    const intervals = Math.abs(step) * 4;
    const turns = Array.from(drum.current.children, (mark, digit) =>
      mark.animate(Array.from({ length: intervals + 1 }, (_, frame) => ({
        transform: engraving(digit - value + step * (1 - frame / intervals))
      })), { duration: 125 + Math.abs(step) * 40, easing: "cubic-bezier(.22,.62,.28,1.12)" })
    );
    return () => turns.forEach(turn => turn.cancel());
  }, [value]);

  return (
    <svg viewBox="0 0 100 128" className="block w-full select-none" aria-hidden="true">
      <defs>
        <linearGradient id={id + "-gold"} x2="0" y2="1">
          <stop stopColor="#3f210e" />
          <stop offset=".1" stopColor="#b37d35" />
          <stop offset=".22" stopColor="#e9b765" />
          <stop offset=".32" stopColor="#fff0c4" />
          <stop offset=".53" stopColor="#f6da92" />
          <stop offset=".68" stopColor="#e7b763" />
          <stop offset=".84" stopColor="#b87931" />
          <stop offset="1" stopColor="#45220f" />
        </linearGradient>
        <linearGradient id={id + "-edge"}>
          <stop stopColor="#2e170b" stopOpacity=".65" />
          <stop offset=".2" stopColor="#fff1b8" stopOpacity=".08" />
          <stop offset=".5" stopColor="#ffefb9" stopOpacity=".15" />
          <stop offset=".8" stopColor="#fff7b8" stopOpacity=".04" />
          <stop offset="1" stopColor="#281503" stopOpacity=".6" />
        </linearGradient>
        <clipPath id={id + "-window"}><rect x="19" y="3" width="62" height="122" /></clipPath>
      </defs>
      <rect x="5" y="1" width="90" height="126" rx="7" fill={`url(#${id}-gold)`} stroke="#150b06" strokeWidth="2" />
      <rect x="6" y="2" width="88" height="124" rx="7" fill={`url(#${id}-edge)`} />
      <path d="M8 5h6m72 0h6" stroke="#ffcf72" strokeWidth="3" />
      <path d="M12 6v116m76-116v116" stroke="#2a130b" strokeDasharray="2 3.8" strokeWidth="8" opacity=".75" />
      <path d="M12 8v116m76-116v116" stroke="#ffecad" strokeDasharray=".85 4.95" strokeWidth="8" opacity=".64" />
      <path d="M16 3v122M84 3v122" stroke="#48270d" strokeWidth="2" />
      <path d="M18 3v122M82 3v122" stroke="#fff4b4" opacity=".74" />
      <g clipPath={`url(#${id}-window)`}>
        <g ref={drum} textAnchor="middle" fontFamily="Georgia, serif" fontWeight="bold" fontSize="57">
          {digits.map(digit => (
            <g key={digit} style={{ transform: engraving(digit - value) }}>
              <path d="M-48 27h96" stroke="#653416" strokeWidth="1.4" opacity=".68" />
              <path d="M-48 28h96" stroke="#fff3b7" opacity=".85" />
              <text y="21" fill="#fff5c4">{digit}</text>
              <text y="19" fill="#271609">{digit}</text>
            </g>
          ))}
        </g>
      </g>
      <path d="M0 55h12l15 9-15 9H0m100-18H88l-15 9 15 9h12" fill="#68141c" stroke="#321009" strokeWidth="1.5" />
      <path d="M0 56h12l14 8H0m100-8H88l-14 8h26" fill="#da4031" />
      <path d="M0 56h12l14 8m74-8H88l-14 8" fill="none" stroke="#ffab73" strokeWidth="1.6" />
      <path d="M0 64h21m79 0H79" stroke="#ffe4a0" strokeWidth="1.2" />
    </svg>
  );
}

function DriveWheel() {
  return (
    <g fill="none" stroke="#42220d">
      <circle r="48" fill="#452715" stroke="#19110e" strokeWidth="7" strokeDasharray="9 5" />
      <circle r="45" fill="#201916" stroke="#d39343" strokeWidth="7" strokeDasharray="9 5" />
      <circle r="39" stroke="#653815" strokeWidth="8" />
      <circle r="39" stroke="#f3bf6b" strokeWidth="3" />
      {[0, 60, 120].map(angle => (
        <g key={angle} transform={`rotate(${angle})`}>
          <path d="M-36 0h72" stroke="#6f441d" strokeWidth="8" />
          <path d="M-36 -2h72" stroke="#d19b52" strokeWidth="3" />
        </g>
      ))}
      <circle r="14" fill="#cd8d3e" stroke="#2a150a" strokeWidth="3" />
      <circle r="9" fill="#704016" stroke="#fed88c" strokeWidth="2" />
    </g>
  );
}

/** Fixed casing. The axle crosses the centre of the four HTML-mounted drums. */
function Housing() {
  const id = useId();
  const brass = `url(#${id}-brass)`;
  const rail = `url(#${id}-rail)`;
  return (
    <svg aria-hidden="true" viewBox="0 0 1000 340" className="absolute inset-x-0 top-0 block w-full">
      <defs>
        <linearGradient id={id + "-brass"} x2="1" y2=".24">
          <stop stopColor="#845122" />
          <stop offset=".12" stopColor="#eec27d" />
          <stop offset=".22" stopColor="#c18742" />
          <stop offset=".5" stopColor="#f6db9d" />
          <stop offset=".78" stopColor="#bb803d" />
          <stop offset=".9" stopColor="#edc880" />
          <stop offset="1" stopColor="#764417" />
        </linearGradient>
        <linearGradient id={id + "-rail"} x2="0" y2="1">
          <stop stopColor="#583011" />
          <stop offset=".24" stopColor="#ffdf94" />
          <stop offset=".46" stopColor="#cf9546" />
          <stop offset=".8" stopColor="#70401d" />
          <stop offset="1" stopColor="#29150c" />
        </linearGradient>
        <linearGradient id={id + "-enamel"} x2="0" y2="1">
          <stop stopColor="#31454a" />
          <stop offset=".5" stopColor="#1b2e31" />
          <stop offset="1" stopColor="#0a1319" />
        </linearGradient>
      </defs>
      <rect x="38" y="131" width="925" height="38" fill={rail} stroke="#1e100b" strokeWidth="4" />
      <g transform="translate(66 150)"><DriveWheel /></g>
      <g transform="translate(934 150) rotate(32)"><DriveWheel /></g>
      <path d="M928 145l15-1 39 89-21 8Z" fill={brass} stroke="#29170c" strokeWidth="4" />
      <circle cx="934" cy="150" r="7" fill="#663411" stroke="#ffd982" strokeWidth="2" />
      <circle cx="970" cy="235" r="21" fill="#592419" stroke="#241209" strokeWidth="4" />
      <path d="M952 234a18 18 0 0 1 32-10" stroke="#c87038" strokeWidth="4" fill="none" />
      <ellipse cx="964" cy="227" rx="6" ry="3" fill="#f3ae60" transform="rotate(-25 964 227)" />

      <rect x="86" y="12" width="828" height="323" rx="31" fill="#3f2113" stroke="#180d09" strokeWidth="6" />
      <rect x="86" y="3" width="828" height="318" rx="30" fill={brass} stroke="#502813" strokeWidth="4" />
      <rect x="89" y="5" width="822" height="314" rx="28" fill="none" stroke="#ffdd91" strokeWidth="2" />
      <rect x="99" y="15" width="802" height="293" rx="21" fill={`url(#${id}-enamel)`} stroke="#502813" strokeWidth="3" />
      <rect x="106" y="22" width="788" height="279" rx="16" fill="none" stroke="#b89153" strokeWidth="1.6" />
      <rect x="138" y="14" width="724" height="44" rx="6" fill={brass} stroke="#603d1d" strokeWidth="2.5" />
      <rect x="140" y="16" width="720" height="40" rx="4" fill="#ffdfa1" opacity=".38" />
      <path d="M144 17h712" stroke="#fff0b6" strokeWidth="2" />
      {[320, 500, 680].map(x => (
        <path key={x} d={`M${x} 22v28m0 201v21`} stroke="#8c622c" strokeWidth="2" />
      ))}

      <rect x="140" y="63" width="720" height="174" rx="12" fill="#150d0b" stroke="#b6905a" strokeWidth="2" />
      <rect x="140" y="132" width="720" height="36" fill={rail} />
      <rect x="140" y="142" width="720" height="16" fill="#66131b" />
      <path d="M140 145h720" stroke="#de4a35" strokeWidth="5" />
      <path d="M140 150h720" stroke="#ffdb8d" strokeWidth="1.5" />
      {[320, 500, 680].map(x => (
        <g key={x} transform={`translate(${x} 150)`}>
          <rect x="-11" y="-22" width="22" height="44" rx="3" fill={rail} stroke="#2d180d" strokeWidth="2" />
          <path d="M-6-19v38M6-19v38" stroke="#4f2d13" strokeWidth="2" />
        </g>
      ))}
      {[119, 881].map(x => (
        <g key={x} transform={`translate(${x} 150)`}>
          <path d="M0-73V73" stroke="#986e37" strokeWidth="2" />
          <path d="M0-79 4-67 0-55 -4-67ZM0 79 4 67 0 55 -4 67Z" fill="#e4b459" />
          <rect x="-8" y="-29" width="16" height="58" rx="5" fill={rail} stroke="#351e0f" strokeWidth="2" />
          {[-107, 107].map(y => (
            <g key={y} transform={`translate(0 ${y}) rotate(${y > 0 ? -32 : 25})`}>
              <circle r="10" fill={rail} stroke="#180f0b" strokeWidth="2" />
              <path d="M-7 0H7" stroke="#442712" strokeWidth="3" />
            </g>
          ))}
        </g>
      ))}
      <rect x="130" y="283" width="740" height="32" rx="12" fill={rail} stroke="#2d170e" strokeWidth="2" />
      <rect x="145" y="293" width="710" height="14" rx="6" fill="#130d0c" stroke="#6d421e" strokeWidth="2" />
    </svg>
  );
}

export function CipherPress({ state }: { state: RoomState }) {
  const { ciphertext, order } = cipherFor(state);
  const dials = state.cipherDials ?? [0, 0, 0, 0];
  const decoded = decodeWithDials(ciphertext, dials);
  return (
    <section className="mx-auto w-full max-w-[min(138vh,1210px)] text-center font-serif text-[#f9e8c8]">
      <h2 className="text-[clamp(30px,5.6vh,52px)] font-bold leading-tight">The four-ring cipher</h2>
      <p className="mb-[1.9vh] text-[clamp(18px,2.9vh,28px)] italic leading-tight text-[#f4d397]">
        {state.table ? "Take a ring on your phone." : "Turn the rings together on your phones."} {guided(state) ? "Match the last digit of each ledger code." : pressMark(state)}
      </p>
      <div className="relative drop-shadow-[0_12px_14px_#02070fbb] [container-type:inline-size]">
        <Housing />
        <div className="relative mx-[14%] grid grid-cols-4">
          {order.map((ring, index) => {
            const code = state.pinnedFindings[ring]?.code ?? "—";
            const clerk = state.table
              ? holderName(state, (["ring0", "ring1", "ring2", "ring3"] as const)[index]) ?? "Free"
              : state.ringClerks?.[ring];
            return (
              <div key={ring} className="flex min-w-0 flex-col items-center">
                <div className="flex h-[6.04cqw] items-center pt-[1.2cqw] text-[1.97cqw] font-bold leading-none whitespace-nowrap text-[#2c180a] [text-shadow:0_1px_#ffedb888]">
                  {state.table ? `${index + 1} / ${ring}` : `Ring ${ring}`} · {guided(state) ? <>{code.slice(0, -1)}<span className="text-[#711614]">{code.slice(-1)}</span></> : code}
                </div>
                <div className="w-[14cqw]">
                  <Tumbler value={dials[index]} />
                  <span className="sr-only">Ring {ring} reads {dials[index]}</span>
                </div>
                <div className={`w-full truncate px-[.6cqw] font-semibold italic leading-[4.4cqw] ${clerk && clerk.length > 14 ? "text-[1.8cqw]" : "text-[2.15cqw]"}`} title={clerk}>
                  {clerk ?? <span aria-hidden="true" className="text-[#b79c60]">—</span>}
                </div>
              </div>
            );
          })}
        </div>
        <div className="relative mx-[16%] mt-[1.54cqw] bg-[linear-gradient(#89735b,#f2e3bd_14%,#fff3d2_54%,#e6d1a6)] px-[3cqw] pt-[1.7cqw] pb-[2.1cqw] font-mono [clip-path:polygon(0_0,100%_0,100%_97%,95%_95%,91%_98%,87%_94%,80%_99%,72%_96%,63%_98%,59%_95%,50%_98%,42%_95%,35%_99%,24%_95%,17%_99%,8%_95%,0_98%)]">
          <div className="absolute inset-x-[1cqw] inset-y-[1.3cqw] border-x-[.6cqw] border-dotted border-[#7c613c]/40" />
          <p className="text-[2.05cqw] leading-[3.1cqw] tracking-[.09em] text-[#573b28]">Order IX · {ciphertext}</p>
          <p className="mt-[.4cqw] border-t border-[#794428]/45 pt-[.4cqw] text-[3.95cqw] font-bold leading-[5.4cqw] tracking-[.12em] text-[#881f20]">
            <span className="sr-only">Decoded message </span>{decoded}
          </p>
        </div>
      </div>
    </section>
  );
}
