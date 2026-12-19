import { useId } from "react";

type Road = "coast" | "well" | "wadi";

const INK = "#0b1729";
const NIGHT = "#152940";
const INDIGO = "#284058";
const HONEY = "#f6ac42";
const IVORY = "#ffe8b0";

// Torn edges and flecks of uninked paper, printed as two static paths. A
// deterministic swatch keeps the pattern steady between room updates.
function woodcut(seed: number) {
  const n = () => ((seed = seed * 16807 % 2147483647) % 1000) / 1000;
  return Array.from({ length: 220 }, (_, i) => {
    const x = Math.floor(n() * 109);
    const y = Math.floor(n() * 101);
    const length = i % 13 ? 1 + Math.floor(n() * 2) : 4 + Math.floor(n() * 6);
    return `M${x} ${y}l${length} -1 -1 ${i % 3 ? 1 : 2}Z`;
  }).join("");
}

const printGrain = [woodcut(31), woodcut(49)];

// All artwork has stationary key poses. Small secondary movements live on
// nested groups so they never override the geography of the silhouettes.
const wind = `
@media (prefers-reduced-motion: no-preference) {
  .dawn-crossing .rim { animation: dawn-rim 9s ease-in-out infinite alternate }
  .dawn-crossing .swifts { animation: dawn-swifts 24s ease-in-out infinite alternate }
  .dawn-crossing .wing { animation: dawn-wing 1.96s ease-in-out infinite; transform-origin: 0 0 }
  .dawn-crossing .veil { animation: dawn-veil 5.1s ease-in-out infinite alternate; transform-origin: 682px 170px }
  .dawn-crossing .cloak { animation: dawn-cloak 5.6s ease-in-out -3s infinite alternate; transform-origin: 557px 183px }
  .dawn-crossing .tail { animation: dawn-tail 6.4s ease-in-out infinite; transform-origin: 236px 241px }
  .dawn-crossing .ears { animation: dawn-ears 7.5s ease-in-out -1s infinite; transform-origin: 451px 194px }
  .dawn-crossing .palm { animation: dawn-palm 5s ease-in-out infinite alternate; transform-origin: 0 0 }
  .dawn-crossing .grass { animation: dawn-grass 4.4s ease-in-out infinite alternate; transform-origin: 0 0 }
  .dawn-crossing .boat { animation: dawn-boat 8s ease-in-out infinite alternate; transform-origin: 0 0 }
  .dawn-crossing .rope { animation: dawn-rope 4s ease-in-out infinite alternate; transform-origin: 0 0 }
  .dawn-crossing .glints { animation: dawn-glints 3.7s ease-in-out infinite alternate }
  .dawn-crossing .drift { animation: dawn-drift 14s ease-in-out infinite }
  .dawn-crossing .late { animation-delay: -2.8s; animation-direction: alternate-reverse }
}
@keyframes dawn-rim { from { opacity: .55 } to { opacity: 1 } }
@keyframes dawn-swifts { from { transform: translate(-25px,12px) } to { transform: translate(56px,-15px) } }
@keyframes dawn-wing { 0%,55%,100% { transform: scaleY(1) } 68% { transform: scaleY(-.6) } 80% { transform: scaleY(.95) } 88% { transform: scaleY(-.35) } }
@keyframes dawn-veil { to { transform: rotate(5deg) } }
@keyframes dawn-cloak { to { transform: rotate(2.5deg) } }
@keyframes dawn-tail { 0%,36%,65%,100% { transform: rotate(0) } 47% { transform: rotate(19deg) } 56% { transform: rotate(-6deg) } }
@keyframes dawn-ears { 0%,55%,66%,100% { transform: rotate(0) } 59% { transform: rotate(-9deg) } }
@keyframes dawn-palm { to { transform: skewX(-4deg) rotate(2deg) } }
@keyframes dawn-grass { to { transform: skewX(11deg) } }
@keyframes dawn-boat { from { transform: translate(-4px,1px) rotate(-1deg) } to { transform: translate(6px,-2px) rotate(1deg) } }
@keyframes dawn-rope { from { transform: rotate(-4deg) } to { transform: rotate(4deg) } }
@keyframes dawn-glints { from { opacity: .58; transform: translateX(-5px) } to { opacity: 1; transform: translateX(5px) } }
@keyframes dawn-drift { 0% { opacity: 0; transform: translateX(75px) } 48% { opacity: .6 } 100% { opacity: 0; transform: translateX(-60px) } }
`;

function Dawn({ road, id }: { road: Road; id: string }) {
  const cool = road === "coast";
  const clay = road === "wadi";
  return (
    <>
      <defs>
        <linearGradient id={id + "sky"} x2="0" y2="1">
          <stop stopColor={cool ? "#18324b" : "#111f34"} />
          <stop offset=".38" stopColor={cool ? "#51626c" : clay ? "#793c32" : "#6b4b3b"} />
          <stop offset=".79" stopColor={cool ? "#f09947" : "#ed852d"} />
          <stop offset="1" stopColor="#ffca52" />
        </linearGradient>
        <radialGradient id={id + "light"}>
          <stop stopColor="#fff4af" />
          <stop offset=".31" stopColor="#ffd264" />
          <stop offset=".57" stopColor="#ffaf27" stopOpacity=".78" />
          <stop offset="1" stopColor="#f49123" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id + "ray"} x2="0" y2="1">
          <stop stopColor={cool ? "#64abc1" : "#ff991f"} stopOpacity=".12" />
          <stop offset="1" stopColor="#ffbd41" />
        </linearGradient>
        <pattern id={id + "grain"} patternUnits="userSpaceOnUse" width="109" height="101" patternTransform="rotate(13)">
          <path d={printGrain[0]} fill="#070e19" opacity=".17" />
          <path d={printGrain[1]} fill="#ffe7ab" opacity=".15" />
        </pattern>
      </defs>
      <path fill={`url(#${id}sky)`} d="M0 0H1400V245H0Z" />
      <path fill={`url(#${id}ray)`} d="M890 210 0 54V6ZM887 207 391 0H550ZM884 207 1132 0H1270ZM890 210 1400 65V111ZM887 208 0 184V156Z" />
      <circle className="rim" cx="889" cy="207" r="258" fill={`url(#${id}light)`} />
      <circle cx="889" cy="207" r="80" fill="#ffdf87" />
      <circle cx="889" cy="207" r="77" fill="#fff0ba" />
      <path fill="#ffce77" opacity=".53" d="m0 88 74 4 29 11 171 9-132 5L0 103Zm1056 38 130-13 51-16 116 4 47-15v29l-129 2 35 3Zm-680 23 173 12-98-2Zm367 46 66-4 92 4-93 2Z" />
      <path fill={cool ? "#b36b47" : "#98462c"} opacity={clay ? 1 : .6} d="m0 201 112 5 84-31 43 9 19-4 99 24 106 10 46-12 81 6 35-10 88 20 59-6 57 6 55 3 93-4 70-13 75-30 40 6 45-27 46 11 155-33 92 26v129H0Z" />
      <g className="swifts" fill={NIGHT}>
        {[[733, 99, 1], [772, 76, .68], [806, 86, .54], [758, 109, .43]].map(([x, y, k], i) => (
          <g key={x} transform={`translate(${x} ${y}) scale(${k})`}>
            <path className="wing" style={{ animationDelay: `${-i * .65}s` }} d="M-3 1Q-7-8-20-8q11-3 20 4 8-10 18-8Q6-8 3 0L0 3Z" />
          </g>
        ))}
      </g>
    </>
  );
}

function Boat({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M-56 3H49L26 7H-28l-9 4-33-2Z" fill={INDIGO} opacity=".65" />
      <g className={scale < 1 ? "boat late" : "boat"}>
        <path d="M-62-21Q-8-8 36-15l20-9L44-5 20 0h-55l-20-8Z" fill={INK} />
        <path d="M-54-16-8-9 40-13 25-10-2-7Z" fill={HONEY} />
        <path d="M-5-10-9-108H-6L-1-10ZM-43-115l2-2 84 89-1 3Z" fill={NIGHT} />
        <path d="M-42-112 39-30Q-13-36-38-27q13-32-4-85Z" fill={IVORY} />
        <path d="M-42-112Q-15-67-24-31l-14 4q13-32-4-85ZM-8-76 7-33l12 1Z" fill="#c77835" />
        <path d="m-44-118-7 7-20 1 12-5Z" fill="#a83121" />
        <path d="M-6-90 50-18M-42-112-51-16" stroke={NIGHT} strokeWidth="1.2" />
      </g>
    </g>
  );
}

function Coast() {
  return (
    <>
      <path d="M0 226H1400V414H0Z" fill="#496675" />
      <path d="M0 227h1400v20l-107 1 35 2-343 8 61-6-292 1 19 3-141-5-295 12L0 248Z" fill="#b88b56" />
      <path d="m0 91 67 36 34-6 60 22 31 30 67 3 34 26 74 13 16 18 99 15-482 46Z" fill={INDIGO} />
      <path d="m101 121 60 22 31 30 67 3 34 26 74 13 16 18-52-6-32-19-61-9-35-20-23 3-40-36Z" fill="#d28442" />
      <path fill={HONEY} d="M731 226H1093L947 233l49 3-137 8 205 5-78 4 60 3-214 6 100 3 212-1-211 11 45 4-155 11-104-3 89-8-21-5 94-5-116-6 42-8-119-2 143-7-64-1 66-11Z" />
      <path d="M0 309 164 279 311 293 475 274 567 302 793 299 1035 283 985 308 1219 279 1400 293V381H0Z" fill="#253e52" />
      <path d="M0 321 283 298 187 319 369 317 124 334 172 337 0 359ZM656 316l261-23 17 3 229-23-67 12-103 5 20 2-160 19 123-5-79 9-13 7-109 7Zm394 26 212-27 138-4v12l-199 9Z" fill="#de9350" />
      <g fill={IVORY} className="glints">
        <path d="M802 226h160l-110 6 70 5-47 3 74 2-134 8 72 1-69 8 89-2-42 4 36 1-64 6 3-3-64-2 80-10-53-2 97-11-70 2 50-10-84-1ZM742 289l156-20-13 5 71-1-162 19 26-5ZM869 298l117-12-21 6-113 9ZM196 275l149-4-87 5Zm879-27 227-4-114 5ZM995 273l115-8-76 9Z" />
      </g>
      <Boat x={1094} y={263} scale={1.12} />
      <Boat x={1246} y={244} scale={.58} />
      <Boat x={702} y={242} scale={.36} />
      <path d="M1400 230 1316 242 1288 263 1217 274 1185 306 1109 319 1096 332H1400Z" fill={NIGHT} />
      <path d="M1400 230 1316 242 1288 263 1217 274 1185 306 1212 298 1246 276 1302 269 1351 244Z" fill="#c07235" />
      <path d="M0 360 136 337 395 357 734 346 1027 323 1400 310V425H0Z" fill="#c07c42" />
      <path d="M0 367 270 356 490 375 807 345 1002 332 1145 332 1032 343 913 341 753 364 428 389Z" fill="#ffce83" />
    </>
  );
}

function Well() {
  return (
    <>
      <path fill="#d47e2e" d="m0 189 237-23 374 52 199 12 91 4 161-24 155-32 183-26v265H0Z" />
      <path fill="#9b502c" d="m0 160 167-3 278 47 107 9 225 48 87 1 258-36 278-58v124l-251 5-221 40-423 8L0 411Z" />
      <path fill="#fabb54" d="m0 205 251-15 378 66 127 10 124-5 173-30 347-53v11l-280 40-162 42-165 9-264-12L0 217Zm0 65 350-30 287 45 204 9 336-54 223-3v15l-198 1-247 45-95 11-238-8-309-33L0 303Z" />
      <path d="m0 262 311 4 416 52 151-5 233-51 180-16 109 5v35l-138-15-96 9-264 51-192 8-446-58L0 311Z" fill="#614137" />
      <path d="M0 332 292 283 791 342 1142 301 1400 321V404H0Z" fill="#f5ae42" />
      <path d="M907 229 834 251 987 274 806 317 981 336 891 393H678l225-55-143-24 199-39-140-26Z" fill={IVORY} />

      {/* Hillside settlement and cypress windbreak */}
      <path d="m0 154 49-29 97 19 29-14 110 15 23 15 42-7 125 59 42 48-110-25-285-21L0 255Z" fill={NIGHT} />
      <path d="m0 161 205 12 122 16 137 46-127-13-67-17 8-4L0 182Z" fill="#ad5a2b" />
      {[[11, 154, 97, 80], [84, 148, 67, 53], [155, 162, 82, 47], [228, 177, 61, 44], [296, 178, 67, 28]].map(([x, y, w, h]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${w / 80} ${h / 60})`}>
          <path d="M0 0v-57l37-7 45 11V0Z" fill={INDIGO} />
          <path d="M36-64 82-53V1H37Z" fill="#f5bc62" />
          <path d="M36-64 82-53v5L36-60Z" fill={IVORY} />
          <path d="M9-38h8v13H9Zm39-7 5 1v9h-5Zm17 4 6 2v9l-6-1ZM57 0v-19h10V0Z" fill={INK} />
        </g>
      ))}
      {[[127, 166, .91], [162, 170, 1.19], [185, 166, .86], [315, 169, .7], [366, 192, .54]].map(([x, y, k]) => (
        <path key={x} transform={`translate(${x} ${y}) scale(${k})`} fill={INK} d="m-2 0-1-17q-22-8 4-108 19 90 4 106L2 0Z" />
      ))}
      <path fill={INDIGO} d="M0 182 148 202 291 231 182 227 104 214 0 212ZM0 229 43 225 216 265 143 257 166 270 0 245ZM0 278 183 291 360 330H0Z" />
      <path d="m1048 339 98-33 117 5 137-59v157h-261Z" fill="#8c522c" />
      <path fill={NIGHT} d="m1003 361 169-39 59-4 114-42 55-5v116Z" />

      {/* Stone cistern with a hand-hewn lintel and a hanging pail. */}
      <g transform="translate(1174 310)">
        <path d="m-88 1 2-67 47-12 96 2 35 11-3 69Z" fill={NIGHT} />
        <path d="m-87 1 3-65 23 9 20 1-5 55Z" fill="#c9863a" />
        <path d="M-91-67q67-24 186 0l-1 11-127 7-58-8Z" fill={INDIGO} />
        <path d="M-90-68q68-24 184 0l-112 8Z" fill={HONEY} />
        <path d="m-80-66 47-6 114 4-125 5Z" fill={INK} />
        <path d="M-86-39h67l55-3m-110 4-2 17m-11 1 140 3m-97-2L-45 1M6-19V-37" fill="none" stroke={INK} strokeWidth="4" />
        <path d="m-69-67-3-129h12l7 130Zm121-3 5-125 14-3-4 130Zm-143-113 3-12 178-14-2 13Z" fill={INK} />
        <path d="M-90-196 91-210l-42 6-138 12Zm22 6 1 122-4-123Zm122 2 3 115-6 2Z" fill="#ffd07a" />
        <path d="m-67-140 28-49 7-1-30 62Zm130-22-21-30 5-4 14 18Z" fill={NIGHT} />
        <circle cx="5" cy="-187" r="12" fill={NIGHT} />
        <path d="M-6-192q9-14 19-3l-10-3Z" fill={HONEY} />
        <g transform="translate(2 -187)">
          <g className="rope" fill={INK}>
            <path d="M0 0v79l-13 12H14L0 79" fill="none" stroke={INK} strokeWidth="3" />
            <path d="M-16 90h33l-4 23h-25Z" />
            <path d="M-15 90h5l1 22-3 1ZM-10 96H13l-23 2Z" fill="#c07836" />
          </g>
        </g>
      </g>
    </>
  );
}

function Palm({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M-10 0q-13-99 25-213h9Q-5-100 11 1Z" fill={INK} />
      <path d="m13-195 8-11-11 52-1-15-6 6Zm-18 83 10-14-6 17 6-1-10 27Z" fill="#79402a" />
      <g transform="translate(18 -203)">
        <g className={scale > 1 ? "palm" : "palm late"} fill={INK}>
          {[[-83, .78], [-61, 1.02], [-32, .97], [-8, 1.13], [26, .81], [48, .65]].map(([angle, k]) => (
            <g key={angle} transform={`rotate(${angle}) scale(${k})`}>
              <path d="M0 0Q39-52 100 3L83-3l10 9-22-14 3 10-13-13 1 9-14-12 2 8-11-8 3 9-17-6 7 8Z" />
            </g>
          ))}
          <path d="M0 0Q-16-57-78-44l26 4-16 3 29 2-12 4 21 5-4 4Zm3 2Q-60-50-111 31l28-21-8 14 32-23-7 11 21-9-7 10 27-8-8 7 27-3Z" />
          <path d="M9-2q-64-14-56 76l7-30 3 11 3-27 6 12 5-17 2 10 8-17 4 11Z" />
        </g>
      </g>
    </g>
  );
}

function Wadi() {
  return (
    <>
      <path fill="#ba5b2b" d="M0 166 98 121 184 138 249 131 279 155 321 158 365 182 522 191 555 204 711 223 773 243 967 250 1023 213 1070 214 1171 133 1240 132 1400 171V384H0Z" />
      <path fill="#f7a33c" d="m0 204 205-64 78 35 57 9 28 14 106-4 39 12 296 49 181 2 143-60 122 6 145-46v222H0Z" />
      <path d="M0 184 207 196 474 244 632 257 813 269 770 275 659 267 720 289 383 257 178 279 0 243ZM1400 259l-405 31 46-18-122 7 81-23 228-64 172 20Z" fill="#9d4528" />
      <path d="M932 245 777 277 960 305 556 377 969 357 878 338 1046 303 818 273Z" fill={IVORY} />
      <path d="M0 218 245 254 329 314 550 321 599 365 0 385Z" fill="#703b31" />
      <path d="M0 254 88 279 140 269 251 310 292 363 0 344Z" fill={INDIGO} />
      <Palm x={31} y={324} scale={.82} />
      <Palm x={127} y={329} scale={1.08} />
      <Palm x={183} y={325} scale={.57} />
      {/* The rock bridge spans the east bank. Its left face catches the sun. */}
      <path fill={NIGHT} d="m974 335 51-51 35-9 34-91 41-36 40-13 48-5 28-26 25-3 34-67 98-14v365l-194-41 72-38 14-35-10-46-34-39-59-4-32 26-6 47 36 49-22 32Z" />
      <path fill="#974726" d="m980 335 50-52 29-7 35-92 42-37 42-13 45-4 27-26 26-3 34-67 90-14-35 28-33 1-31 80-47 25-77 1-60 43-34 102Z" />
      <path fill="#ef942f" d="m997 316 32-34 30-6 35-92 42-37 40-11-55 33-37 85-15 12-7 19Zm224-184 29-28 26-3 34-67 42-6-27 18-38 83-1-16Zm66 94 19 26-4 41 33-13-18 14-40 17 13-24Z" />
      <path fill={INK} d="m990 345 111-32 51-23 44 14-23 32 99-14 52-32 9-113 17-28 12-74 38-18v319l-245-10Z" />
      <path fill={INDIGO} d="m1194 192 34-20 31 9-15-13 44 15 9 29-40-26-61-3ZM1061 332l92-30-11 15Z" />
    </>
  );
}

function Donkey() {
  return (
    <g>
      {/* Far hock, planted foreleg and long, loose brush tail. */}
      <path fill={NIGHT} d="m257 266 48 12-7 31-20 25 30 41 13 8 6 10h-25l-4-10-42-41-3-9 14-31Zm101 9 24 6-5 28-7 22-2 38 4 12 11 6 3 7h-25l-6-15 1-10-6-40 7-25Z" />
      <path fill={INK} className="tail" d="m236 236 5 9c-23 6-12 59-36 74l-11 26-1-15-18 15 7-17-11 3c4-16 18-19 30-27 15-10 8-55 35-68Z" />
      {/* Hindquarter, barrel, deep chest and rising neck. */}
      <path fill={INK} d="M217 270q-1-34 26-40l56-2 49 5 28-9 34-23 15-8-4-5 13 2-2-4 16 4 4 19-17 25-20 45-11 16-17 5-49 5-40-4-9-6-17 17-31 26-25 38-1 12 5 5 1 5h-22l-2-12 8-16 18-47 10-20-12-15Z" />
      <path d="m384 269 27-4-3 29 7 18 21 18 8 9-1 14-18 15 2 6-3 7-13-7-1-11 17-18-29-19-7-12Z" fill={INK} />
      <path d="m238 235-13 14-6 27 6 12 8 11-5-30 12-14 36-4 8-14Zm-5 68-10 21-18 46 10-4 22-39 16-13Zm136-27 27-28 25-27-24 12-17 23Z" fill="#192b3e" />
      <path fill="#9e5b31" d="m218 277 3-23 14-17 18-4-19 10-11 12ZM244 320l-17 29-10 23 24-34 20-18 15-15Z" />
      <path fill={IVORY} d="m409 294 9 16 21 18 7 11-2 15-19 16 16-20-1-11-26-27Zm5-14 22-48 7-13-2 12-15 23Z" />

      {/* Two long ears, bony cheek and pale muzzle. */}
      <g className="ears">
        <path fill={INK} d="M448 199q-30-18-21-56 22 21 26 49 1-29 25-53 1 42-22 59Z" />
        <path fill="#914b34" d="m428 151 18 36-13-16Zm33 34 14-37-1 21Z" />
        <path fill={IVORY} d="m477 141 3-4q0 35-19 52 13-17 16-48Z" />
      </g>
      <path fill={INK} d="m423 201 11-11 10-2 16 1 17 8-7 2 10 9-8-1 5 15 15 28-3 12-9 7-13-3-15-27-14-6-7-16Z" />
      <path d="m433 199 17 2 14 12-8 9 3 16-11-9-7-15Z" fill="#20364a" />
      <path fill="#d5a466" d="m463 255 11-12 13 1 5 9-5 10-10 3-8-2Z" />
      <path fill={INK} d="m480 250 6 4-5 3-3-3Zm-10 10 11 5-4 3Z" />
      <path d="m471 206 6 16 14 27-1 6-8-17-11-19Zm-15 5 9 1-5 3Z" fill={IVORY} />
      <path d="m448 190 2 34 14 17 16-11m-28-5 7 2" stroke="#b46b32" strokeWidth="3" fill="none" />
      <path d="M462 241q29 115 74 16" fill="none" stroke={INK} strokeWidth="4.4" />
      <circle cx="463" cy="241" r="4" stroke="#f9bf60" fill={INK} strokeWidth="2" />

      {/* Madder saddlecloth and two tied, wrapped panniers. */}
      <path d="M264 227c14 15 16 42 12 73l4-3 3 18 6-16 4 14 5-11 8 13 3-11 10 11 3-12 10 10 3-12 8 10 4-11 9 8 3-10 8 9 3-11 10 6-9-73Z" fill="#8c2422" />
      <path fill="#bd3829" d="m269 225 14 28 2 40 82-6-6-55Z" />
      <path d="m290 232 5 48 62-4-4-47Zm10 4 6 35 41-3-4-36Z" fillRule="evenodd" fill={INK} />
      <path d="m262 228 19-6 79-3 16 9-7 15-77 5Z" fill="#702a1b" />
      <path d="m245 231 1-29 10-14 54-2 13 17 2 29Z" fill="#26303a" />
      <path d="m247 204 11-14 50-2 12 14-44 2-8-8-10 8-1 25-9 2Z" fill="#b56130" />
      <path d="m244 206 2-7 10-12 54-2 7 8-16-4-43 3Zm9 19 71-1v5l-73 3Z" fill="#ffcc73" />
      <path d="m265 190 7 13 1 28 5-1-1-28-7-13Zm31-2 8 15v27h6v-28l-9-16Z" fill={INK} />
      <path d="m310 230 3-41 9-10 36 1 13 12 4 36Z" fill="#d78638" />
      <path d="m315 197 12-5 31 1 5 30-48 3Zm44-17 11 10 5 38-9-2-4-33Z" fill="#5e3b2b" />
      <path fill="#ffdb90" d="m310 194 11-15 36-1 12 12-13-8-28 1Zm18-11 5 46h4l-4-46Zm21-2 4 48h4l-3-49Z" />
      <path d="m318 195 42 25m-1-27-37 29" fill="none" stroke="#e19b4b" strokeWidth="2.5" />
      <path d="M274 183q-3-15 7-17l46 1 6 10-8 9-46 1Z" fill="#bf602e" />
      <path d="m281 166 44 1 6 5-54-1Z" fill={IVORY} />
      <path d="M287 166v20h4v-19Zm21 1 2 19h5l-2-19Z" fill={INK} />
    </g>
  );
}

function Guide() {
  return (
    <g>
      {/* Sandals, calves and the bent arm holding the staff. */}
      <path fill={INK} d="m519 310 39 6-27 33-29 29-4 8 10 4 4 6-22-2-15-16 4-7 11-1 19-27Zm48 4 24-13 18 42 7 33 13 8 15 3 4 5-47 1-5-8 2-12-19-29Z" />
      <path fill="#a95330" d="m494 367 26-35 17 4-13 18-21 19Zm103-37 11 13 8 32-7 1-15-27Z" />
      <path d="m483 371 9-4 12 13-4 4Zm112 5 21-4 5 4-24 5Z" fill={INK} />
      <path d="m607 383 14-4 9 6 10 3h-29Z" fill="#be6b38" />
      <path d="m591 177 17 10 11 51 26-27 10-1 4 10-6 13-7 3-24 29-8 2-16-8Z" fill="#693521" />
      <path d="m607 189 11 48 26-27 1 5-27 33-12-34Z" fill="#efaa4a" />
      <path d="M621 393 652 173l3-10 4-1 1 3-35 228Z" fill={INK} />
      <path d="m642 217 8-6 10 1 2 6-3 10-8 4-4-3 6-8-11 2Z" fill="#c4672f" />

      {/* Profile and swept hair. */}
      <path d="M560 177 562 156 553 142 557 126 569 117 590 121 600 130 597 141 604 151 599 153 597 162 595 171 583 170 581 179Z" fill="#803f2a" />
      <path fill="#ecac5f" d="m585 126 15 3-3 12 7 10-5 2-2 9-12-4-5-12Z" />
      <path fill={INK} d="m558 166-18 2 6-5-12 1 11-10-6-4 10-4q-4-23 15-26l7-6 13 2 9 6 10-1-4 8-18 2-3 19-6-7-3 7 8 6-4 10Zm24-22 6 9 11 3-3 14-9 3-10-9Zm9-6 7 1-3 4Z" />
      <path d="m551 133 11-13 11-7 13 3 11 5 7-1-4 5-17-4-13-3Z" fill={IVORY} />

      {/* Full-length robe, sash and windblown indigo mantle. */}
      <path fill="#dda057" d="m571 165 15 2 21 13 13 39-15 6-7 14 11 49 3 39-49 5-42-7-17-18 31-74Z" />
      <path fill={IVORY} d="m587 168 20 11 15 41-19 4-10-24 9 4-5-20Zm12 80 8 16 12 72-39-2 18-23Z" />
      <path fill="#713a29" d="m572 211 15 23 12 1-3 12-11-1-12 71-6-63-16 65-34 2Z" />
      <path className="cloak" d="M572 162 531 177 512 219 491 270 449 324l33-6-18 17 50-9-4 13 26-13 8 5 17-31 13-66 15-46 16-10Z" fill={INK} />
      <g className="cloak">
        <path d="m531 177 32-12 16 4-37 26-34 49 25-48-11 11ZM465 326l75-63 41-87-29 102-31 42-23 5 32-31Z" fill="#24374b" />
        <path d="M506 324 566 223 589 184 604 178 586 171l-46 39 34-19-30 68Z" fill="#94512d" />
        <path d="m511 214 17-33 25-9-22 15Z" fill="#e38f38" />
      </g>
      {/* The slack in the halter picks up a single thread of side light. */}
      <path d="M477 277q25 54 59-20" fill="none" stroke="#df984e" strokeWidth="2.5" />
      <path fill="#192e43" d="m546 196 21 26-12 25-27-8Z" />
      <path d="m532 241 19 5-10 20-9 6-9-4 1-10Z" fill="#713a29" />
      <path d="m536 242 5 2-11 15-6 3 1-7Zm4 23-6 7h-7l8-4Z" fill="#ecac5f" />
    </g>
  );
}

function Mother() {
  return (
    <g>
      <path fill={INK} d="m668 344 29 7-32 23 6 8 9 5-17 1-19-15Zm36 9 20-2 8 21 29 9 2 5-47 1-3-8Z" />
      <path fill="#b56132" d="m717 362 11 7-2 7 11-3 10 5-18 3-7-7Z" />
      <path fill="#8f2825" d="m684 181 23 9 14 41 8 52 10 70-32 7-74-6 15-52 20-51 1-36Z" />
      <path fill="#d8a060" d="m711 260 8-5 23 107-83-4 22-18Z" />
      <path fill={IVORY} d="m724 288 22 77-39-2 15-29-15 13 12-34Z" />
      <path fill={INK} d="m681 205-8 59-31 46-10 46 26 2 32-47 12-58Z" />
      <path d="m693 143 12 4 6 11-2 9 5 8-5 2-4 11-13 1-10 17-18-30Z" fill="#773725" />
      <path d="m702 146 9 11-2 9 6 10-5 1-4 12h-5l1-9-5-11Z" fill="#df9251" />
      <path fill={INK} d="m704 165 6 1-2 2Zm-6-15 4 7-8 15 2 9-13 9-10 23-14-29 13-35Z" />
      {/* Swaddling overlaps the mother's forearms. */}
      <path d="m693 213 10-9 12-2q9-24 26-15l13 10 1 14-5 18-26 13-25-8Z" fill="#9b5d34" />
      <path fill={IVORY} d="M706 214q17-43 37-25 16 12 9 27l-8 14-13 4Z" />
      <path d="m714 204 6-9 15-1 7 6-3 11-14 3-6-2Z" fill="#a85631" />
      <path d="M718 198q10-16 23-4l2 9-7 7-3-9-8-4Z" fill={INK} />
      <path d="m698 212 26-7 24 7-38 2 24 10-33-5Z" fill="#f8d089" />
      <path d="M663 212 682 193 694 204 706 226 743 222 751 215 756 224 746 240 705 257 680 244Z" fill="#a72821" />
      <path d="m692 204 14 21 34-3-33 14-24-14 12 19-16-8-15-18Z" fill="#5e1b21" />
      <path d="m739 221 10-10 4 4-2 13-16 6Z" fill="#995336" />
      <path fill="#b32e23" d="m748 226-57 24-44 49-16 42 69-52 15-9 27-35Z" />
      <path d="m647 300 33-24 9 1-48 43Zm-5 36 65-51 29-33-19 29-71 64Z" fill="#6a1e23" />
      <path fill="#e6ad60" className="veil" d="M704 148 686 140 671 143 660 157 649 211 633 251 642 247 637 260 667 243 682 214 684 185Z" />
      <path fill="#fff0bb" className="veil" d="m708 151-16-12-17 2-13 13-12 32 27-33 10-5-21 44 21-26-2 27Z" />
      <path fill="#573127" className="veil" d="m686 160-33 69 20-24-36 47 16-39Zm-10 28 15-20-9 28-14 30Z" />
      <path d="M707 149 680 193 668 244 684 228 691 187 704 157Z" fill="#f5cb83" />
    </g>
  );
}

function Reeds({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path className={scale < 1 ? "grass" : "grass late"} fill={INK} d="M-10 1q-4-23-39-47 31 9 43 31-3-25-32-58 18 5 32 32-6-38-23-59Q-3-78 2-34L4-82l5 48 17-30L11-14Q31-40 52-43 33-36 14 1Z" />
    </g>
  );
}

function Track({ road }: { road: Road }) {
  return (
    <>
      <path fill={road === "wadi" ? "#a8582d" : "#a3673a"} d="m0 321 84 2 72 30 27-5 110 15 315-20 74 12 156 7 70-9 163-22 45 5 179-45 105 33V500H0Z" />
      <path fill={HONEY} d="m0 362 102 1 102-6 101 19 249-10 140-4 134 7 134-23 115-5 55-6 116-8 119 58 33 78v37H0Z" />
      <path fill={IVORY} d="m144 394 231-7-29 7 244-10 251-11 99-16 162-9-115 16 128-7-163 29-51 24-182 24 199-49-51 6-76 6-280 19 45-16Zm517 69 232-57-18 15 241-38-160 59-210 3Z" />
      {/* Raking shadows connect each planted hoof or sandal to the path. */}
      <path fill={INDIGO} d="m200 392 23 5L0 497v-26Zm102 1 23-1-193 108H62Zm59 0h26L191 500h-53Zm49-2 19-2-160 111h-46Zm73 0 37-1-134 110H270Zm117 0 50-2L490 500h-98ZM687 386l25-2L575 500h-61ZM742 383l49-1-92 118h-98Z" />
      <path fill="#6d422f" d="m310 415 211-8-76 9-119 1Zm151-39 87-2-30 4Zm213 39 103-15-59 14Zm-83 27 99-23-85 24ZM861 395l97-15-11 7ZM159 440l138-10-79 12Z" />
      <g className="drift" fill="#ffe7ab" opacity=".42">
        <path d="M244 373 505 368 354 374ZM644 332l139-4-33 5Zm114 31 302-13-138 13Zm219 11 170-14-58 10ZM483 420l218-13-46 7Z" />
      </g>
    </>
  );
}

function Foreground() {
  return (
    <>
      <path fill={NIGHT} d="M0 365 73 359 110 383 195 412l98 10-124 22 69 8 88 48H0ZM780 500l65-37 40 2 30-12 51 3 136-47 71-4 31-29 99-15 97-41v180Z" />
      <path fill={INK} d="m0 381 92 4 56 40-74-4 140 79H0Zm1010 119 78-44 59-9 147-56 106-32v141Zm-174-85 14-14 67-9 21 11-80 18Zm185-29 25-15 57 6-28 12ZM422 462l29-13 73-5 10 19-86 3Z" />
      <path fill="#c17a3f" d="m0 366 74-7 36 24-57-12Zm108 16 87 30 98 10-43 7-67-12ZM844 462l35 1 40-14 47 7-74 9Zm118-4 139-49 73-4-105 27Zm240-83 95-16 78-31-60 32-53 4Zm-179 9 25-15 56 6-48 3Zm-599 73 27-10 72-3-30 10Z" />
      <path fill={IVORY} d="m842 405 10-5 66-10 19 12-27-4Zm193-19 17-14 40 4-34-1ZM961 458l137-47-87 35Zm233-77 9-6 103-17-67 18Z" />
      <Reeds x={67} y={404} scale={1.13} />
      <Reeds x={148} y={423} scale={.57} />
      <Reeds x={1175} y={419} scale={.72} />
      <Reeds x={1357} y={388} scale={1.1} />
    </>
  );
}

const routes = { coast: Coast, well: Well, wadi: Wadi };

export function DawnCrossing({ road }: { road: Road }) {
  const id = "dawn" + useId().replace(/:/g, "");
  const Landscape = routes[road];
  return (
    <svg
      className="dawn-crossing block h-auto w-full"
      viewBox="0 0 1400 500"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <style>{wind}</style>
      <Dawn road={road} id={id} />
      <Landscape />
      <Track road={road} />
      <Donkey />
      <Guide />
      <g transform="translate(28 0)"><Mother /></g>
      <Foreground />
      <path fill={`url(#${id}grain)`} pointerEvents="none" d="M0 0H1400V500H0Z" />
    </svg>
  );
}
