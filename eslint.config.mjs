import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { BROWSER_FILES } from "./scripts/runtime-files.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    "dist/**",
    ".vinext/**",
    ".wrangler/**",
    ".sites-runtime/**",
    "outputs/**",
    "work/**",
    "desktop/src-tauri/target/**",
    "desktop/stage/**",
    "desktop/artifacts/**",
    "desktop/src-tauri/gen/**",
    "server/runtime/gravity-orchard-dependencies.mjs",
    "public/assets/qrcode.js",
    "ui/party/games/bethlehem-dossier/music.mjs",
    "ui/party/vendor/**",
    "ui/media/gravity-orchard/manifest-data.mjs",
    "app/route.ts",
    ...BROWSER_FILES.map(({ url }) => `public${url}`),
  ]),
  {
    // A name lost while moving code between a night's parts would stop the host in the middle of a night.
    files: ["games/party/bethlehem-dossier/*.mjs", "ui/party/games/bethlehem-dossier/*.mjs", "games/party/nobody-got-past-us/*.mjs", "ui/party/games/nobody-got-past-us/*.mjs"],
    rules: { "no-undef": "error" },
  },
  {
    files: ["public/assets/odd-laws-society/sources/buildings/{inspect,optimize}.cjs"],
    // These CommonJS authoring tools use require to resolve their nested sharp install.
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
]);

export default eslintConfig;
