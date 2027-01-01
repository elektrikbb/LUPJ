import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(9000);
  p.on("pageerror", console.error);
  await p.goto(process.env.APP_URL ?? "http://localhost:5173");
  await p.waitForSelector(".ink i");
  const sheet = p.locator("#sheet"),
    spots = p.locator(".readingSpot");
  for (const y of [190, 750]) {
    await sheet.click({
      position: { x: 300, y },
      button: "right",
      modifiers: ["Control", "Shift"],
    });
  }
  assert.equal(await spots.count(), 2);
  assert.equal(await p.locator(".point").count(), 0);
  await spots.last().click();
  await p.keyboard.type("Return here");
  await p.click("#closebox");
  await p.click("#next");
  await p.waitForSelector("text=Una carta misteriosa");
  assert.equal(await spots.count(), 0);
  await p.reload();
  await p.waitForSelector("text=Una carta misteriosa");
  await p.click("#plus");
  await p.waitForFunction(
    () => document.querySelector("#sheet").offsetWidth === 792,
  );
  await p.click("#listMarks");
  assert.equal(
    await p.locator(".markrow input").last().inputValue(),
    "Return here",
  );
  await p.locator(".spotJump").last().click();
  await p.waitForSelector(".readingSpot:focus");
  const rect = await sheet.boundingBox(),
    pos = await spots.last().boundingBox();
  assert.ok(Math.abs(pos.x + 10 - rect.x - 330) < 2);
  assert.ok(Math.abs(pos.y + 19 - rect.y - 825) < 2);
  assert.ok(pos.y > 100 && pos.y < 660);
  await spots.last().click();
  await p.locator(".markrow").last().getByText("Remove").click();
  assert.equal(await spots.count(), 1);
  console.log("Position and navigation passed");
} finally {
  await browser.close();
}
