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
  await p.click("#importTerms summary");
  await p.fill(
    "#importTerms textarea",
    "Haus, house\ngehen   to go\r\n\nHAUS duplicate\ninvalid",
  );
  await p.click("#importTerms button");
  await p.waitForSelector("text=Imported 2 German words · 2 skipped");
  await p.reload();
  await p.waitForSelector(".ink i");
  await p.selectOption("#lang", "de");
  await p.click("#vocab");
  const rows = await p.innerText("#body");
  assert.match(rows, /haus — house · 1/);
  assert.match(rows, /gehen — to go · 1/);
  console.log("Import passed");
} finally {
  await browser.close();
}
