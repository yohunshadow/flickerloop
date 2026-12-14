// Renders a smooth walkthrough video frame by frame (time is driven by the
// recorder, so a slow software GPU still gives a steady 30 fps).
// Needs `npm run preview` running. Usage: node tools/record.mjs [baseUrl] [out.mp4]
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import fs from "node:fs";

const base = process.argv[2] || "http://127.0.0.1:4173/";
const out = process.argv[3] || "shots/flickerloop-walkthrough.mp4";
const FPS = 30, W = 1440, H = 900;
const tmp = "shots/frames";
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });

const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
page.on("pageerror", (e) => console.log("pageerror", e.message));
await page.goto(base);
await page.waitForSelector(".pre-actions.show", { timeout: 60000 });
await page.waitForTimeout(800);
const t0 = Date.now();
await page.evaluate((t0) => { window.__flCapture = { now: t0, warm: 0.15, seq: 0 }; }, t0);

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const sm = (t) => t * t * (3 - 2 * t);
const clamp = (x) => Math.max(0, Math.min(1, x));
let n = 0;
async function shot(state) {
  await page.evaluate(async (s) => {
    window.__flCapture.now = s.now;
    window.__flCapture.warm = s.warm;
    window.__flCapture.seq++;
    if (s.pre !== undefined) {
      const p = document.querySelector(".preloader");
      p.style.transition = "none";
      p.style.opacity = String(s.pre);
      p.style.transform = "scale(" + (1 + (1 - s.pre) * 0.06) + ")";
      p.style.visibility = s.pre <= 0 ? "hidden" : "visible";
    }
    if (s.y !== undefined) window.scrollTo({ top: s.y, behavior: "instant" });
    if (s.p !== undefined) {
      const el = document.querySelector(".hall-scroll");
      window.scrollTo({ top: s.p * (el.offsetHeight - innerHeight), behavior: "instant" });
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }, state);
  await page.screenshot({ path: tmp + "/f" + String(n++).padStart(5, "0") + ".jpg", type: "jpeg", quality: 90 });
}

const sec = (s) => Math.round(s * FPS);
const now = (i) => t0 + (i * 1000) / FPS;
let i = 0;
// 0-2.4 s: preloader, ready
for (let k = 0; k < sec(2.4); k++, i++) await shot({ now: now(i), warm: 0.15 });
await page.evaluate(() => document.querySelector(".btn-enter").click());
// 2.4-4.2 s: preloader lifts, lamps warm up
for (let k = 0; k < sec(1.8); k++, i++) { const t = k / sec(1.8); await shot({ now: now(i), warm: 0.15 + 0.85 * sm(t), pre: 1 - sm(clamp(t * 1.3)), p: 0 }); }
// 4.2-6 s: hold on the hall with the intro
for (let k = 0; k < sec(1.8); k++, i++) await shot({ now: now(i), warm: 1, p: 0 });
// 6-33 s: walk the hall and dive into the hero frame, one continuous move
const walk = sec(27);
const sine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
for (let k = 0; k <= walk; k++, i++) await shot({ now: now(i), warm: 1, p: sine(k / walk) });
// 33-36 s: inside the painting, the caption scrolls up
const span = await page.evaluate(() => document.querySelector(".hall-scroll").offsetHeight - innerHeight);
const inside = sec(3);
for (let k = 0; k < inside; k++, i++) await shot({ now: now(i), warm: 1, y: span + H * 0.75 * sm(k / inside) });
// 36-44 s: the detail page slides over and scrolls
const detailTop = await page.evaluate(() => document.querySelector("#wall").getBoundingClientRect().top + scrollY);
const det = sec(8);
const y0 = span + H * 0.75;
for (let k = 0; k < det; k++, i++) await shot({ now: now(i), warm: 1, y: y0 + (detailTop + H * 0.9 - y0) * ease(k / det) });
await browser.close();
console.log("frames", n);

await new Promise((res, rej) => {
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", tmp + "/f%05d.jpg", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-preset", "medium", "-movflags", "+faststart", out], { stdio: "inherit" });
  ff.on("exit", (c) => (c === 0 ? res() : rej(new Error("ffmpeg " + c))));
});
console.log("wrote", out);
