# The Bethlehem Dossier: Herod's Desk, 4 BC

A two-screen Christmas party tabletop thriller (45–60 minutes, 2–6 players) built for a **Laptop/Projector Main Board** (`/host`) and **Mobile Web Tool Trays** (`/play`), with a comic-panel slideshow narrative.

## Quick Start — Home Wi-Fi Living-Room Play (Zero Cloud Setup)
Adopted and upgraded from `sofa-arcade`'s zero-dependency LAN host:
```bash
npm install
npm run lan
```
Or double-click `start-bethlehem.command` on macOS.
1. Open the printed `http://localhost:4177/host` (or your Wi-Fi IP) on the laptop/TV.
2. Scan the QR code on 2–6 phones connected to the same Wi-Fi — the server automatically injects your Mac's LAN IP into the QR code even if the host opened `localhost`, exposes an interface switcher if multiple network adapters exist, pushes live state over Server-Sent Events (SSE), and persists rooms in local SQLite (`.bethlehem-lan/rooms.sqlite`) so phone screen locks never lose progress.

## Instant Multi-Tab Browser Testing (No Server Needed)
```bash
npm run dev
```
Open two browser tabs at `http://localhost:5173`:
1. Tab 1: **Open Projector Board (`/host`)**
2. Tab 2+: **Join on Mobile (`/play`)** using the 4-letter Room Code (synced via `BroadcastChannel`).

## Cloud Hosting Option (PartyKit + Static Frontend)
1. Deploy PartyKit (`$0/month` free tier):
   ```bash
   npm run deploy:party
   ```
2. Deploy `dist/` to Cloudflare Pages or Vercel with `VITE_PARTYKIT_HOST=<your-project>.<your-user>.partykit.dev`.

## Host Keyboard Shortcuts (on `/host`)
- `H` — Toggle Host Control Drawer (Pause, ±5 min, Replay Story Slides, Courier Burst-In, Fog Over Judea, Reset)
- `Space` — Pause / Resume Timer (when not in a story slide)
- `←` / `→` / `Enter` / `Esc` — Navigate or skip Comic Slideshow panels
