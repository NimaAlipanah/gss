const { spawnSync } = require("child_process");
const path = require("path");

const batch = process.argv[2] || "batch1";
const draftId = process.argv[3] || "4e8207f5-ebe9-4730-a70e-ab9b362e6634";
const pages = require(path.join(__dirname, `flow-pages-${batch}.json`));

const args = [
  "--yes",
  "@superdesign/cli@latest",
  "execute-flow-pages",
  "--draft-id",
  draftId,
  "--pages",
  JSON.stringify(pages),
  "--context-file",
  ".superdesign/design-system.md",
  "--context-file",
  ".superdesign/init/theme.md",
  "--context-file",
  ".superdesign/init/routes.md",
  "--reference-id",
  "4ea904c2-1f1b-48fe-834c-7b8563f736d9",
];

const r = spawnSync("npx.cmd", args, {
  stdio: "inherit",
  cwd: path.resolve(__dirname, "../.."),
  env: process.env,
});

process.exit(r.status ?? 1);
