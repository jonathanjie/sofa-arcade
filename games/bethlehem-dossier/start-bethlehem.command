#!/bin/bash
cd "$(dirname "$0")"
if [ ! -d "node_modules" ]; then
  npm install
fi
if [ ! -f "dist/index.html" ] || [ ! -f "dist-server/lan.mjs" ]; then
  npm run build:all
fi
node scripts/lan.mjs
