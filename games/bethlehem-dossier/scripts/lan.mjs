#!/usr/bin/env node
import { startLanServer } from "../dist-server/lan.mjs";

const idx = process.argv.indexOf("--port");
const explicitPort = idx !== -1;
const requestedPort = explicitPort ? Number(process.argv[idx + 1]) : 4177;
const MAX_PORT_ATTEMPTS = explicitPort ? 1 : 20;

async function startWithFallback(startPort, maxAttempts) {
  for (let offset = 0; offset < maxAttempts; offset++) {
    const candidate = startPort + offset;
    if (candidate > 65535) break;
    try {
      return await startLanServer({ port: candidate });
    } catch (err) {
      if (err?.code !== "EADDRINUSE" || offset === maxAttempts - 1) throw err;
    }
  }
  throw Object.assign(new Error("No free port available."), { code: "EADDRINUSE" });
}

if (!Number.isInteger(requestedPort) || requestedPort < 1 || requestedPort > 65535) {
  console.error("Usage: node scripts/lan.mjs [--port 4177]");
  process.exit(1);
}

try {
  const host = await startWithFallback(requestedPort, MAX_PORT_ATTEMPTS);
  if (host.port !== requestedPort) {
    console.log(`\nPort ${requestedPort} was busy; switched automatically to port ${host.port}.`);
  }
  console.log("\n========================================================");
  console.log("  The Bethlehem Dossier · Home Wi-Fi LAN Host Running");
  console.log("========================================================");
  console.log(`TV / Projector Board (Laptop): http://localhost:${host.port}/host`);
  if (host.urls.length > 0) {
    console.log("Phone Wi-Fi Join URLs:");
    for (const u of host.urls) {
      console.log(`  ${u}play`);
    }
  } else {
    console.log("No non-loopback Wi-Fi IP detected. Connect to Wi-Fi for phone access.");
  }
  console.log(`\nSQLite Room Store: ${host.databasePath}`);
  console.log("Keep this window open while playing. Press Ctrl+C to stop.\n");

  const stop = async () => {
    await host.close();
    process.exit(0);
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
} catch (err) {
  console.error(`Failed to start LAN host: ${err?.message ?? err}`);
  process.exit(1);
}
