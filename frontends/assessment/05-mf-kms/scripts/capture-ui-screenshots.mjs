import { chromium } from "playwright";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { homedir } from "os";

const BASE = process.env.KMS_UI_URL || "http://localhost:5183";
const OUT =
  process.env.KMS_SHOT_DIR ||
  path.join(homedir(), "Desktop", "uiagentfirsttake");

const ROLES = [
  "system_admin",
  "knowledge_manager",
  "kms_team_manager",
  "expert",
  "author",
  "reader",
];

const PAGES = [
  { path: "/", slug: "dashboard" },
  { path: "/author", slug: "author" },
  { path: "/search", slug: "search" },
  { path: "/branches", slug: "branches" },
  { path: "/reports", slug: "reports" },
  { path: "/users", slug: "users" },
  { path: "/lifecycle", slug: "lifecycle" },
  { path: "/settings", slug: "settings" },
  { path: "/profile", slug: "profile" },
  { path: "/expert", slug: "expert" },
  { path: "/training", slug: "training" },
];

await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  channel: "chrome", // system Chrome — no playwright browser download
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  locale: "fa-IR",
});
const page = await context.newPage();

const index = [];

for (const role of ROLES) {
  await page.goto(BASE + "/", { waitUntil: "networkidle", timeout: 60000 });
  await page.evaluate((r) => {
    localStorage.setItem("kms.devActiveRole", r);
  }, role);
  await page.reload({ waitUntil: "networkidle", timeout: 60000 });
  // settle role switcher + API
  await page.waitForTimeout(800);

  for (const p of PAGES) {
    const url = BASE + p.path;
    await page.goto(url, { waitUntil: "networkidle", timeout: 60000 }).catch(() =>
      page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 })
    );
    await page.waitForTimeout(600);
    const file = `${role}__${p.slug}.png`;
    const full = path.join(OUT, file);
    await page.screenshot({ path: full, fullPage: true });
    index.push({ role, page: p.slug, path: p.path, file });
    console.log("OK", file);
  }
}

await writeFile(
  path.join(OUT, "index.json"),
  JSON.stringify({ generatedAt: new Date().toISOString(), base: BASE, shots: index }, null, 2),
  "utf8"
);

await browser.close();
console.log(`Done: ${index.length} screenshots → ${OUT}`);
