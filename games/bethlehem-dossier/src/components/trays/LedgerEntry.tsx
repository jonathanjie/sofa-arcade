import { useId, type ReactNode } from "react";

interface Props {
  label: string;
  code: string;
  onSelect: (code: string) => void;
  evidence: number | null;
  reading: string;
  onPin: (code: string, evidence: number) => void;
  children: ReactNode;
}

// The clerk can pick a candidate before using the instrument. The current
// reading travels with the entry so the host can check both together.
export function LedgerEntry({ label, code, onSelect, evidence, reading, onPin, children }: Props) {
  const id = useId();
  const ready = Boolean(code) && evidence !== null;
  return (
    <div className="folio-sheet space-y-3 p-4 font-serif">
      <label htmlFor={id} className="block text-xl font-bold leading-tight text-[#812d25]">
        {label}
      </label>
      <select
        id={id}
        value={code}
        onChange={event => onSelect(event.target.value)}
        className="min-h-11 w-full min-w-0 rounded-none border-b border-[#715337]/65 bg-[#76502c]/5 px-1 py-2 text-base font-semibold text-[#251c15]"
      >
        <option value="">Select {label.toLowerCase()}…</option>
        {children}
      </select>
      <div className="flex items-center gap-3">
        <p id={id + "-reading"} role="status" className="min-w-0 flex-1 text-base italic leading-snug text-[#493829] tabular-nums">
          {reading}
        </p>
        <button
          type="button"
          aria-label="Log"
          aria-describedby={id + "-reading"}
          disabled={!ready}
          onClick={() => { if (code && evidence !== null) onPin(code, evidence); }}
          className="wax-btn min-h-11 shrink-0 px-5 py-2 disabled:opacity-50"
        >
          Log
        </button>
      </div>
    </div>
  );
}
