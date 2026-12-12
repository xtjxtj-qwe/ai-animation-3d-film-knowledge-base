import puppeteer from "puppeteer-core";
import sharp from "sharp";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FRAMES = path.join(ROOT, "frames");
const PAGE_URL = "http://127.0.0.1:8123/index.html";
// 不把本机绝对路径写入公开仓库；运行前用环境变量提供 Chrome 可执行文件位置。
const CHROME = process.env.CHROME_PATH;
if (!CHROME) throw new Error("缺少 CHROME_PATH：请设置为本地 Chrome 可执行文件的绝对路径");

await fs.mkdir(FRAMES, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--force-device-scale-factor=1",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--window-size=1280,720",
  ],
});

const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
const consoleErrors = [];
page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
page.on("pageerror", (err) => consoleErrors.push(String(err)));

await page.goto(PAGE_URL, { waitUntil: "networkidle0", timeout: 60000 });
await page.waitForFunction(() => window.__ready === true, { timeout: 60000 });
await page.evaluate(() => document.fonts.ready);

const metrics = [];
for (let f = 0; f < 150; f++) {
  const m = await page.evaluate((frame) => window.getMetrics(frame), f);
  metrics.push(m);
  const out = path.join(FRAMES, `frame-${String(f).padStart(4, "0")}.png`);
  await page.screenshot({ path: out, type: "png", captureBeyondViewport: false });
}

// 确定性双渲染：同帧两次独立 renderFrame
await page.evaluate(() => window.renderFrame(60));
await page.screenshot({ path: path.join(FRAMES, "frame-0060-a.png"), type: "png" });
await page.evaluate(() => window.renderFrame(60));
await page.screenshot({ path: path.join(FRAMES, "frame-0060-b.png"), type: "png" });

// 灰度帧（VD-001 视觉层级测试）
await sharp(path.join(FRAMES, "frame-0130.png")).grayscale().toFile(path.join(FRAMES, "frame-0130-gray.png"));
await sharp(path.join(FRAMES, "frame-0130.png")).resize(320, 180).toFile(path.join(FRAMES, "frame-0130-thumb.png"));

await fs.writeFile(path.join(ROOT, "metrics.json"), JSON.stringify({ consoleErrors, metrics }, null, 2));

// 像素逐字节比对
const a = await sharp(path.join(FRAMES, "frame-0060-a.png")).raw().toBuffer();
const b = await sharp(path.join(FRAMES, "frame-0060-b.png")).raw().toBuffer();
const pixelEqual = Buffer.isBuffer(a) && Buffer.isBuffer(b) && a.length === b.length && a.equals(b);
await fs.writeFile(path.join(ROOT, "determinism.json"), JSON.stringify({ pixelEqual, bytesA: a.length, bytesB: b.length }, null, 2));

await browser.close();

console.log(JSON.stringify({ frames: metrics.length, consoleErrors, pixelEqual }, null, 2));
