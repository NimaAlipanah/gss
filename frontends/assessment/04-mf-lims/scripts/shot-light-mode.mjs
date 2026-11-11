import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const BASE = "http://localhost:3024/lims";
const OUT = path.join(os.homedir(), "Desktop", "light mode");
fs.mkdirSync(OUT, { recursive: true });

/** @type {{ personaLabel: string, shots: { name: string, path: string }[] }[]} */
const GROUPS = [
  {
    personaLabel: "کاربر نهایی - درگاه مای",
    shots: [
      { name: "00-home", path: "/" },
      { name: "01-portal-home", path: "/portal" },
      { name: "02-portal-new", path: "/portal/new" },
      { name: "03-portal-new-inquiry", path: "/portal/new-inquiry" },
      { name: "04-portal-dashboard", path: "/portal/dashboard" },
      { name: "05-portal-my-inquiries", path: "/portal/my-inquiries" },
      { name: "06-portal-search", path: "/portal/search" },
      { name: "07-portal-inquiry-inq-001", path: "/portal/inquiry/inq-001" },
    ],
  },
  {
    personaLabel: "کارشناس حقوقی ستاد - درگاه سها",
    shots: [
      { name: "10-expert-inbox", path: "/admin/expert/inbox" },
      { name: "11-expert-inquiry-inq-001", path: "/admin/expert/inquiry/inq-001" },
      { name: "12-expert-categories", path: "/admin/expert/categories" },
      { name: "13-expert-peykar-errors", path: "/admin/expert/peykar-errors" },
      { name: "14-admin-inbox", path: "/admin/inbox" },
      { name: "15-admin-unassigned", path: "/admin/unassigned" },
      { name: "16-admin-drafts", path: "/admin/drafts" },
      { name: "17-admin-outbound", path: "/admin/outbound" },
      { name: "18-admin-comments", path: "/admin/comments" },
      { name: "19-admin-categories", path: "/admin/categories" },
      { name: "20-admin-peykar", path: "/admin/peykar" },
    ],
  },
  {
    personaLabel: "مدیرکل حقوقی - درگاه سها",
    shots: [
      { name: "30-manager-dashboard", path: "/admin/manager/dashboard" },
      { name: "31-manager-inbox", path: "/admin/manager/inbox" },
      { name: "32-manager-inquiry-inq-004", path: "/admin/manager/inquiry/inq-004" },
      { name: "33-manager-reports", path: "/admin/manager/reports" },
      { name: "34-admin-reports", path: "/admin/reports" },
    ],
  },
  {
    personaLabel: "مدیر سیستم (Admin) - درگاه سها",
    shots: [
      { name: "40-system-dashboard", path: "/admin/system/dashboard" },
      { name: "41-system-settings", path: "/admin/system/settings" },
      { name: "42-system-messengers", path: "/admin/system/messengers" },
      { name: "43-system-audit", path: "/admin/system/audit" },
      { name: "44-system-roles", path: "/admin/system/roles" },
      { name: "45-system-transfer", path: "/admin/system/transfer" },
      { name: "46-admin-settings", path: "/admin/settings" },
      { name: "47-admin-home", path: "/admin" },
    ],
  },
  {
    personaLabel: "کاربر فاقد نقش (Guest/Inactive)",
    shots: [{ name: "50-inactive", path: "/inactive" }],
  },
];

async function forceLight(page) {
  await page.evaluate(() => {
    localStorage.setItem("lims-theme", "light");
    document.documentElement.classList.remove("dark");
  });
}

async function switchPersona(page, label) {
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await forceLight(page);
  const openBtn = page.getByRole("button", { name: /نقش دمو/ }).first();
  await openBtn.click({ timeout: 10000 });
  // list item includes description under label — match exact start
  await page
    .locator('div.absolute button')
    .filter({ hasText: label })
    .first()
    .click({ timeout: 10000 });
  await page.waitForTimeout(900);
  await forceLight(page);
}

async function shot(page, name, route) {
  await page.goto(`${BASE}${route}`, { waitUntil: "networkidle", timeout: 60000 });
  await forceLight(page);
  await page.waitForTimeout(500);
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  console.log("OK", name);
}

async function main() {
  const browser = await chromium.launch({ headless: true, channel: "chrome" });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await forceLight(page);

  for (const group of GROUPS) {
    console.log("PERSONA", group.personaLabel);
    await switchPersona(page, group.personaLabel);
    for (const item of group.shots) {
      try {
        await shot(page, item.name, item.path);
      } catch (err) {
        console.error("FAIL", item.name, String(err));
      }
    }
  }

  await browser.close();
  console.log("DONE", OUT);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
