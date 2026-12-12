# The Bethlehem Dossier: integration handoff

Standalone 2-screen co-op escape-room game (host TV + phones). Dropped in under `games/bethlehem-dossier/`, not yet wired into Sofa Arcade's catalog or shell.

## Run standalone
    cd games/bethlehem-dossier && npm install && npm run lan
Host: http://localhost:4177/host. Phones: the LAN URL printed in the terminal (/play).

## Layout
- `shared/gameEngine.ts`: pure reducer (`reduceRoomMessage`, `createInitialState`).
- `shared/validation.ts`, `shared/puzzleData.ts`, `shared/types.ts`: puzzle answers, copy, message types.
- `server/lan-server.ts`: Node HTTP + SSE + SQLite room store (bundled to `dist-server/lan.mjs` by `npm run build:lan`).
- `src/`: React/Vite UI (`HostBoard`, `MobilePlay`, trays, Act 3, art SVGs). Procedural audio in `src/lib/`.
- `public/assets/`: 8 comic panels. Fonts bundled offline via `@fontsource`.

## Wiring into Sofa Arcade
1. Add a catalog entry in `games/catalog.mjs`.
2. Either adapt `shared/gameEngine.ts` to the `games/registry.mjs` engine shape (`playerIds`, `create`, `apply`) or run it as a separate LAN process and link to it.
3. Verification scripts used during development are not included; run `npm run build:all` for a type check and build.
