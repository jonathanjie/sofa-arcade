import type { Watch } from "../../../shared/types";

// Small ink engravings for the three bindings, independent of the wax clue.
export function WatchMark({ edition, className }: { edition: Watch; className?: string }) {
  return (
    <svg viewBox="0 0 72 72" fill="currentColor" className={className} aria-hidden="true">
      <circle cx="36" cy="36" r="32" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="36" cy="36" r="29" fill="none" stroke="currentColor" strokeDasharray="1 2" strokeWidth="2.7" />
      {edition === 0 ? (
        <g>
          <path d="m12 43 9-3 4 1 4-3 8 4 6-8 3-2 5 2 4-1 5 10-12-4-6 5-9 1-8-2-4 2zM15 48l13-3 9 3 13-6 9 3-6 8-6 5-12 3-12-4z" />
          <path d="M36 11l2 11 9 2-9 2-2 11-2-11-10-2 10-2zm-13 8 1 4-4 1zM52 25v4l-4-1z" />
          <path fill="#f4deb1" d="m28 53 10-4-4 4 7 1-4 2 10-1-8 4h-8l5-4zm19-4 6-3-3 4z" />
        </g>
      ) : edition === 1 ? (
        <g transform="rotate(33 36 36)">
          <path d="M33 10h6l-1 10h12v5H22v-5h12zm-7 15h20v19H26zm-6 19h32v6H38l-2 12-2-12H20z" />
          <path d="M27 27l18 2-18 2 18 2-18 2 18 2-18 2 18 2-18 2" fill="none" stroke="#f7e6c9" strokeWidth="1.6" />
          <path d="M28 42Q1 43 17 28C25 23 25 39 12 35M44 35Q68 21 58 44" fill="none" stroke="currentColor" strokeWidth="2" />
        </g>
      ) : (
        <g>
          <path d="M12 27l10-3Q30 12 38 27l4 6 19-7-7 12 5 5-14 1q-10 13-21 4l-4-19zM31 46h4l-4 8h7v2H23l5-2zm7 0 4-1 3 8h4l-7 2z" />
          <path fill="#ebcc94" d="m27 30 17 7-6 1 7 1-5 2 3 1-5 2q-9-2-11-14z" />
          <circle cx="28" cy="24" r="2" fill="#ffebc8" />
        </g>
      )}
    </svg>
  );
}
