import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(60000);
  p.on("pageerror", console.error);
  await p.route("https://m.dict.cc/**", (r) => r.fulfill({ body: "test" }));
  await p.goto(process.env.APP_URL ?? "http://localhost:5173");
  await p.waitForSelector(".ink i");
  assert.ok(await p.isHidden("#wordTypes"));
  await p.setInputFiles("#file", "test/joins.pdf");
  await p.waitForSelector("text=Haus-");
  await p.selectOption("#lang", "de");
  async function pick() {
    const b = await p.locator(".ink i").nth(2).boundingBox();
    await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  }
  await pick();
  await p.evaluate(() => {
    window.clips = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const samples = this.buffer.getChannelData(0);
      window.clips.push([
        this.buffer.duration,
        samples.some((x) => Math.abs(x) > 0.05),
      ]);
      return start.apply(this, args);
    };
  });
  await p.click("#speak");
  await p.waitForFunction(() => window.clips.length === 1);
  await p.context().setOffline(true);
  await p.fill("#rootWord", "laufen");
  await p.click("#rootTitle");
  await p.click("#rootSpeak");
  await p.waitForFunction(() => window.clips.length === 2);
  const clips = await p.evaluate(() => window.clips);
  console.log(clips);
  assert.ok(clips.every(([duration, audible]) => duration > 0.15 && audible));
} finally {
  await browser.close();
}
