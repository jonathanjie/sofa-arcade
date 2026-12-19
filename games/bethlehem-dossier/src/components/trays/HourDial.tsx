import { useRef, useState, type PointerEvent, type ReactNode } from "react";

export const HORAE = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

// Number the night clockwise. Inside the pivot the angle is ambiguous,
// so a finger crossing the centre won't send a spurious mark to the TV.
function readHour(event: PointerEvent<HTMLDivElement>) {
  const box = event.currentTarget.getBoundingClientRect();
  const x = event.clientX - box.left - box.width / 2;
  const y = event.clientY - box.top - box.height / 2;
  if (Math.hypot(x, y) < box.width * .13) return null;
  return (Math.round(Math.atan2(x, -y) * 6 / Math.PI) + 12) % 12 || 12;
}

function WatchFace({ hour }: { hour: number | null }) {
  return (
    <svg viewBox="-150 -150 300 300" aria-hidden="true" fill="none" stroke="#e1ad65">
      <circle r="146" strokeWidth="5" stroke="#815021" fill="#102235" />
      <circle r="145" strokeWidth="2" />
      <circle r="139" strokeWidth=".7" />
      <circle r="91" fill="#0a1727" strokeWidth="1.5" />
      <circle r="81" strokeWidth=".6" />
      {HORAE.map((numeral, i) => (
        <g key={numeral} transform={`rotate(${30 * i})`}>
          <path d="M0 -90v8m-9 -8v4m18 -4v4" />
          <path d="M0 -139v48" transform="rotate(15)" opacity=".39" />
          <path d="M-2 -141l2 -3 2 3 -2 3Z" fill="#f6cd88" />
        </g>
      ))}
      {/* Crescent, stars and a silhouette of the south gate. */}
      <path d="M-12 -66a18 18 0 1 0 23 24A23 23 0 1 1-12 -66Z" fill="#f5d99b" stroke="none" />
      <g strokeLinecap="round">
        <path d="M36 -44v12m-6 -6h12M49 -15v6m-3 -3h6M-45 -27v10m-5 -5h10M-29 8v5m-2.5 -2.5h5" />
        <path d="M-72 19q38 -17 73 4t70 -4M-68 31q39 -14 65 6t69 -2" opacity=".5" />
        <path d="M-57 43h15V21h5v5h5v-5h5v5h5v-5h5v12h34V21h5v5h5v-5h5v5h5v-5h5v22h15L46 53H-46Z"
          fill="#54351f" />
        <path d="M-39 32h18m42 0h17m-51 20V42h-4m42 10V42h-4M-9 53v-5a9 9 0 1 1 18 0v5Z" />
        <path d="M-40 58h80M-28 64h56M-15 69h30" opacity=".7" />
      </g>
      {hour && (
        <g transform={`rotate(${hour * 30})`} fill="#c13e24" stroke="#ffd28c" strokeWidth="1.6">
          <path d="M0 -99l9 24 -6 -4 1 98 -4 9 -4 -9 1 -98 -6 4Z" />
          <path d="M0 -81V-9" stroke="#ffcca0" />
        </g>
      )}
      <circle r="10" fill="#a35926" strokeWidth="2" />
      <circle r="5" fill="#efd39f" />
    </svg>
  );
}

type Props = {
  value: number | null;
  editable: boolean;
  mark: (hour: number) => void;
  children: ReactNode;
};

// Keep each numeral a real button for keyboards, voice commands and taps.
// Only capture a drag after it moves away from the button it started on.
export function HourDial({ value, editable, mark, children }: Props) {
  const press = useRef<{ id: number; x: number; y: number } | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const pointing = editable ? preview : null;
  function end(event: PointerEvent<HTMLDivElement>) {
    if (press.current?.id !== event.pointerId) return;
    press.current = null;
    setPreview(null);
    if (editable && event.type === "pointerup" && event.currentTarget.hasPointerCapture(event.pointerId)) {
      const hour = readHour(event);
      if (hour !== null && hour !== value) mark(hour);
    }
  }
  return (
    <>
      <div data-hour-dial className="hour-dial touch-none" role="group" aria-label="Gate arrival hour"
        onPointerDown={event => {
          if (!editable || !event.isPrimary || event.button !== 0) return;
          press.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
          if (event.target === event.currentTarget) {
            event.currentTarget.setPointerCapture(event.pointerId);
            setPreview(readHour(event));
          }
        }}
        onPointerMove={event => {
          const start = press.current;
          if (!start || event.pointerId !== start.id || !editable) return;
          if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < 6) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          setPreview(readHour(event));
        }}
        onPointerUp={end} onPointerCancel={end}
        onLostPointerCapture={event => { if (event.target === event.currentTarget) end(event); }}>
        <WatchFace hour={pointing ?? value} />
        {HORAE.map((label, i) => {
          const hour = i + 1;
          const theta = hour * Math.PI / 6;
          return (
            <button key={label} type="button" disabled={!editable} aria-label={"Mark Hora " + label}
              aria-pressed={value === hour} data-pointed={(pointing ?? value) === hour || undefined}
              style={{ left: (50 + 38.7 * Math.sin(theta)) + "%", top: (50 - 38.7 * Math.cos(theta)) + "%" }}
              onClick={() => mark(hour)}>
              {label}
            </button>
          );
        })}
      </div>
      <div className="dial-reading">
        {pointing !== null
          ? <p>Hora {HORAE[pointing - 1]} · Release to mark</p>
          : children}
      </div>
    </>
  );
}
