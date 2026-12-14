/**
 * Capture mobile screenshots for /design prototypes.
 * Writes to the Project media folder when MEDIA_DIR is set.
 */
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:8080";
const OUT =
  process.env.MEDIA_DIR ??
  "/cursor/stores/bc-01a2516c-098f-7426-a0a3-737709974dc4/media/design-directions";

const DIRECTIONS = ["kitchen-ledger", "service-board", "editorial-pass"];
const SCREENS = [
  { key: "home", label: "홈·게이트" },
  { key: "store", label: "매장 발주" },
  { key: "hq", label: "본사 업체" },
  { key: "chat", label: "채팅" },
  { key: "operation", label: "Operation" },
];

await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const page = await context.newPage();

const manifest = [];

for (const direction of DIRECTIONS) {
  await page.goto(`${BASE}/design/${direction}`, { waitUntil: "networkidle", timeout: 60_000 });
  await page.waitForTimeout(400);

  for (const screen of SCREENS) {
    const chip = page.getByRole("button", { name: screen.label, exact: true });
    await chip.click();
    await page.waitForTimeout(350);

    // Seed a bit of state on store for richer shots
    if (screen.key === "store") {
      const last = page.getByRole("button", { name: /지난 발주 담기/ });
      if (await last.count()) {
        await last.click();
        await page.waitForTimeout(300);
      }
    }
    if (screen.key === "hq") {
      const copy = page.getByRole("button", { name: "복사" }).first();
      if (await copy.count()) {
        await copy.click();
        await page.waitForTimeout(250);
      }
    }

    const file = `${direction}-${screen.key}.png`;
    const dest = path.join(OUT, file);
    await page.screenshot({ path: dest, fullPage: false });
    manifest.push({ direction, screen: screen.key, file, path: dest });
    console.log("wrote", dest);
  }
}

// Hub overview
await page.goto(`${BASE}/design`, { waitUntil: "networkidle", timeout: 60_000 });
await page.waitForTimeout(400);
const hub = path.join(OUT, "00-hub.png");
await page.screenshot({ path: hub, fullPage: true });
manifest.push({ direction: "hub", screen: "hub", file: "00-hub.png", path: hub });
console.log("wrote", hub);

await writeFile(path.join(OUT, "manifest.json"), JSON.stringify(manifest, null, 2));
await browser.close();
console.log(JSON.stringify({ ok: true, count: manifest.length, out: OUT }, null, 2));
