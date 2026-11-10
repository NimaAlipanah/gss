const { spawnSync } = require("child_process");
const path = require("path");
const fs = require("fs");

const batch = process.argv[2] || "batch1";
const draftId = "4e8207f5-ebe9-4730-a70e-ab9b362e6634";
const root = path.resolve(__dirname, "../..");
const pages = JSON.parse(
  fs.readFileSync(path.join(__dirname, `flow-pages-${batch}.json`), "utf8"),
);

const bin = String.raw`C:\Users\n.alipanah\AppData\Local\Temp\cursor-sandbox-cache\7630fb043c3ff80a5013616e4cb431c9\npm\_npx\1fcb7780cda5ca66\node_modules\@superdesign\cli\bin\superdesign.js`;

const args = [
  bin,
  "execute-flow-pages",
  "--draft-id",
  draftId,
  "--pages",
  JSON.stringify(pages),
  "--context-file",
  path.join(root, ".superdesign/design-system.md"),
  "--context-file",
  path.join(root, ".superdesign/init/theme.md"),
  "--context-file",
  path.join(root, ".superdesign/init/routes.md"),
  "--reference-id",
  "4ea904c2-1f1b-48fe-834c-7b8563f736d9",
];

console.log("pages chars", args[5].length);
const r = spawnSync(process.execPath, args, {
  cwd: root,
  stdio: "inherit",
  windowsHide: true,
});
process.exit(r.status ?? 1);
