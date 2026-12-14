// Screenshots of the hall with headless Chrome. Needs `npm run preview` running.
// Usage: node tools/shots.mjs [baseUrl] [outDir]
import { chromium } from "playwright-core";
import fs from "node:fs";

const base = process.argv[2] || "http://127.0.0.1:4173/";
const out = process.argv[3] || "shots";
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
});

async function run(name, ctxOpts) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log("[" + name + "]", m.type(), m.text().slice(0, 200)); });
  page.on("pageerror", (e) => console.log("[" + name + "] pageerror", e.message));
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  await page.screenshot({ path: out + "/" + name + "-1-preloader-loading.png" });
  await page.waitForSelector(".pre-actions.show", { timeout: 60000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: out + "/" + name + "-2-preloader-ready.png" });
  await page.click(".btn-enter");
  await page.waitForTimeout(3200);
  await page.screenshot({ path: out + "/" + name + "-3-hall.png" });
  const go = async (p, file, wait = 2600) => {
    await page.evaluate((p) => {
      const el = document.querySelector(".hall-scroll");
      window.scrollTo({ top: p * (el.offsetHeight - innerHeight), behavior: "instant" });
    }, p);
    await page.waitForTimeout(wait);
    await page.screenshot({ path: out + "/" + name + "-" + file + ".png" });
  };
  await go(0.22, "4-walk");
  await go(0.5, "5-walk-deep");
  await go(0.8, "6-dive-mid");
  await go(0.93, "7-dive-late");
  await go(1.0, "8-inside");
  await page.evaluate(() => document.querySelector("#wall").scrollIntoView({ behavior: "instant" }));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: out + "/" + name + "-9-detail.png" });
  await page.evaluate(() => window.scrollBy(0, innerHeight * 1.4));
  await page.waitForTimeout(800);
  await page.screenshot({ path: out + "/" + name + "-10-detail-jam.png" });
  await page.evaluate(() => window.scrollBy(0, innerHeight * 1.2));
  await page.waitForTimeout(800);
  await page.screenshot({ path: out + "/" + name + "-11-detail-join.png" });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(800);
  await page.screenshot({ path: out + "/" + name + "-12-detail-wall.png" });
  const fps = await page.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else r(n); }; requestAnimationFrame(f); }));
  console.log(name, "raf/s", fps);
  await ctx.close();
}

const which = process.argv[4] || "both";
if (which !== "mobile") await run("desktop", { viewport: { width: 1440, height: 900 } });
if (which !== "desktop") await run("mobile", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await browser.close();
