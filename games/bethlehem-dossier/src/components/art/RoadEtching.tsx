// Printed vignettes on the fork in the road. Recognizable landmarks
// identify the stop without disclosing a patrol or a safe answer.
const scenes: Record<string, React.ReactNode> = {
  N1: <>
    <path d="M0 30 13 23 34 26 67 18 86 22 100 18V44H0Z" fill="#a34a30"/>
    <path d="M60 25V12l7-4 8 3v12m-25 3V16h10m16 4v-6h7v9" fill="#f6d27e" stroke="#532f26"/>
    <path d="M37 48q2-12 27-19T57 23q41 2 11 10L57 48" fill="#ebc880"/>
  </>,
  N2: <>
    <path d="m0 20 24-6 20 16 26-14 30 9v21H0Z" fill="#a15436"/>
    <path d="m12 34 49-8 23-5 16 6v17H20Z" fill="#703625"/>
    <path transform="translate(34 -1)" d="M20 21V10h-2V7h3v1h3V7h3v1h3V7h3v3h-2v13Z" fill="#f3d59b" stroke="#552c20"/>
    <path transform="translate(34 -1)" d="M25 11v5m-4 3h6" stroke="#552c20" strokeWidth="2"/>
  </>,
  N3: <>
    <path d="m0 12 17 5 23 14 29-9 31-10v33H0Z" fill="#a55a36"/>
    <path d="M0 22Q12 21 51 37L100 20v26H0Z" fill="#623626"/>
    <path d="M11 43q10-6 42-8t8-10q20 8-1 11t-27 7" fill="#ffd07c"/>
    <path transform="translate(18 1)" d="M30 32Q27 10 32 13T34 33m-17-6q-2-13 1-12t2 13" fill="#492d1d"/>
  </>,
  N4: <>
    <path d="M0 28q30-14 100-7v24H0Z" fill="#a05438"/>
    <path d="M20 36V18q28-11 60 0v18l-29 6Z" fill="#87432c" stroke="#5b3125"/>
    <path d="M31 37V24q5-10 11 0v15m13 1V24q7-10 12 0v13" fill="#301f20"/>
    <ellipse cx="50" cy="17" rx="31" ry="5" fill="#5b3430" stroke="#efc67b" strokeWidth="3"/>
  </>,
  N5: <>
    <path d="M0 24 15 18 28 9 58 12 76 25 100 31V44H0Z" fill="#a05534"/>
    <path d="M0 32q6-3 24-6l26-5 21 11 29 4v8H0Z" fill="#773824"/>
    <path d="M15 39q5-22 15-15l4 14m5-4q5-23 19-8l5 9" fill="#321f20"/>
    <path d="M19 16 43 12l14 5M29 18l10-1" stroke="#edc884" fill="none"/>
  </>,
  N6: <>
    <path d="M0 29 34 21l44 4 22-3v23H0Z" fill="#a95634"/>
    <path d="M30 23v15q20 6 40 0V23Z" fill="#713325"/>
    <path d="M30 32q24 5 40 0M38 29v4m22-4v4m-11 0v7" fill="none" stroke="#d49a69"/>
    <ellipse cx="50" cy="24" rx="21" ry="4" fill="#37272a" stroke="#f3cc88" strokeWidth="2"/>
    <path d="M34 25V7m32 18V7m-36 3h40m-21 0v11" stroke="#472521" strokeWidth="2.5"/>
  </>,
  N7: <>
    <path d="M0 26h100v18H0Z" fill="#8a4631"/>
    <path d="M3 30h12m7 8h40m18-8h20m-34 5h15m-76 6h14" stroke="#f7d28d"/>
    <path d="M28 27h39l-8 6H36Zm19-24v24" stroke="#54291d" strokeWidth="2" fill="#733625"/>
    <path d="M44 5v19H28Zm6 3 12 16H50Z" fill="#fff0b5"/>
  </>,
  N8: <>
    <path d="m0 11 25 5 2 10 29 6 11-9 7-8 26-2v32H0Z" fill="#a24f2b"/>
    <path d="M0 16 12 21l9 12 25 6 28-10 6-9 20-4v30H0Z" fill="#662e21"/>
    <path d="M51 29q13 3-4 6T61 45h21Q38 39 54 35T51 29" fill="#eebd76"/>
  </>,
  N9: <>
    <path d="M0 23q32-7 100 0v21H0Z" fill="#ac5832"/>
    <path d="M0 31q67-14 100-4v18H0Z" fill="#6c3b2c"/>
    <path d="m40 23-1-11m1 0q-10-6-18 4 12-5 17-4-2-7-12-5m13 4q10-7 17 4-11-5-18-3" stroke="#602c26" strokeWidth="2" fill="none"/>
    <path d="M31 32h16m9 4h27M5 39h34m3 2h20" stroke="#ecb470"/>
  </>
};

export function RoadEtching({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 100 44" aria-hidden="true">
      <path fill="#f1ce87" d="M0 0h100v44H0Z"/>
      <circle cx="79" cy="11" r="7" fill="#fff0b5"/>
      <path d="M0 21 20 15l20 7 17-8 20 7 23-4v27H0Z" fill="#d99c63"/>
      {scenes[id]}
      <path d="M0 40q16-2 36 3l27-3 21 2 16-3v5H0Z" fill="#563326"/>
    </svg>
  );
}
