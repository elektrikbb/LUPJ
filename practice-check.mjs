import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(8000);
  await p.goto(process.env.APP_URL ?? "http://localhost:5173");
  await p.waitForSelector(".ink i");
  await p.click("#vocab");
  p.setDefaultTimeout(120000);
  p.on("pageerror", console.error);
  p.on("console", (m) => console.log(m.text().slice(0, 250)));
  p.on("requestfailed", (r) => console.log(r.url().slice(0, 110), r.failure()));
  await p.click("#importTerms summary");
  await p.fill(
    "#importTerms textarea",
    "Gutenmorgen morning\nEntschuldigung sorry",
  );
  await p.click("#importTerms button");
  await p.waitForSelector("text=Imported 2 German words", { timeout: 5000 });
  await p.click("#closebox");
  await p.click("#practice");
  await p.selectOption("#skill", "1");
  await p.click("#nextCard");
  assert.equal(await p.textContent("#promptTerm"), "entschuldigung");
  await p.evaluate(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.reference ??= this.buffer;
      return start.apply(this, args);
    };
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext();
      await ctx.resume();
      const out = ctx.createMediaStreamDestination();
      const src = ctx.createBufferSource();
      src.buffer = window.reference;
      src.connect(out);
      src.start(ctx.currentTime + 0.25);
      window.mic = out.stream;
      return out.stream;
    };
  });
  await p.click("#listen");
  await p.waitForFunction(() => window.reference !== undefined);
  await p.click("#record");
  await p.waitForSelector("#record.live");
  await p.waitForTimeout(2300);
  await p.click("#record");
  await p.waitForFunction(
    () => document.querySelector("#record").textContent === "Retry",
  );
  console.log(await p.innerText("#feedback"));
  assert.match(await p.innerText("#feedback"), /Word match/);
  assert.equal(
    await p.evaluate(() => window.mic.getAudioTracks()[0].readyState),
    "ended",
  );
  await p.click("#replay");
  await p.click("#exitPractice");
  let downloads = 0;
  p.on("request", (r) => {
    if (r.url().includes("/whisper/")) downloads++;
  });
  await p.click("#practice");
  await p.click("#record");
  await p.waitForSelector("#record.live");
  await p.waitForFunction(
    () => document.querySelector("#record").textContent === "Retry",
  );
  assert.match(await p.innerText("#feedback"), /Try again/);
  assert.equal(downloads, 0);
  await p.click("#record");
  await p.waitForSelector("#record.live");
  await p.click("#exitPractice");
  await p.waitForFunction(
    () => window.mic.getAudioTracks()[0].readyState === "ended",
  );
  await p.reload();
  await p.waitForSelector(".ink i");
  await p.click("#practice");
  await p.click("#nextCard");
  assert.match(await p.textContent("#history"), /1 \/ 1 word matches/);
} finally {
  await browser.close();
}
