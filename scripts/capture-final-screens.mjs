import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:8080";
const OUT =
  process.env.MEDIA_DIR ??
  "/cursor/stores/bc-01a2516c-098f-7426-a0a3-737709974dc4/media/design-final";

await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const page = await context.newPage();

async function shot(name) {
  const dest = path.join(OUT, `${name}.png`);
  await page.waitForTimeout(350);
  await page.screenshot({ path: dest, fullPage: false });
  console.log("wrote", dest);
}

await page.goto(BASE, { waitUntil: "networkidle", timeout: 90_000 });
await page.waitForTimeout(800);
// dismiss splash if still visible
await page.waitForTimeout(400);
await shot("01-home");

// Inventory gate
const inv = page.getByRole("button", { name: "Inventory" });
if (await inv.count()) {
  await inv.click();
  await page.waitForTimeout(500);
  await shot("02-gate");

  // Try first store (non-PIN)
  const storeBtn = page.getByRole("button").filter({ hasText: /El Cerrito|Oakland|Castro/ }).first();
  if (await storeBtn.count()) {
    await storeBtn.click();
    await page.waitForTimeout(800);
    await shot("03-store");
    const last = page.getByRole("button", { name: /지난 발주 담기|Pedido anterior/ });
    if (await last.count()) {
      await last.click();
      await page.waitForTimeout(600);
      await shot("04-store-last-order");
    }
    // back via 뒤로가기
    const back = page.getByRole("button", { name: /뒤로가기|Atrás/ }).first();
    if (await back.count()) await back.click();
    await page.waitForTimeout(400);
  }
  const homeBack = page.getByRole("button", { name: /뒤로가기/ }).first();
  if (await homeBack.count()) await homeBack.click();
  await page.waitForTimeout(400);
}

await page.goto(BASE, { waitUntil: "networkidle", timeout: 60_000 });
await page.waitForTimeout(900);
const news = page.getByRole("button", { name: /News Chat Room/i });
if (await news.count()) {
  await news.click();
  await page.waitForTimeout(600);
  await shot("05-chat");
  const back = page.getByRole("button", { name: /뒤로가기/ }).first();
  if (await back.count()) await back.click();
}

await page.goto(BASE, { waitUntil: "networkidle", timeout: 60_000 });
await page.waitForTimeout(900);
await shot("06-home-again");

// Operation opens PIN — capture pin lock only
const op = page.getByRole("button", { name: "Operation" });
if (await op.count()) {
  await op.click();
  await page.waitForTimeout(500);
  await shot("07-operation-pin");
}

await browser.close();
console.log(JSON.stringify({ ok: true, out: OUT }));
