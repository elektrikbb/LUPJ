import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage();
  p.setDefaultTimeout(8000);
  p.on("pageerror", console.error);
  await p.goto(process.env.APP_URL ?? "http://localhost:5173");
  await p.waitForSelector(".ink i");
  await p.keyboard.press("Control+f");
  await p.fill("#query", "UNA CARTA");
  await p.waitForSelector(".matches .current");
  assert.equal(await p.inputValue("#num"), "2");
  await p.keyboard.press("Escape");
  await p.setInputFiles("#file", "test/joins.pdf");
  await p.waitForSelector("text=Haus-");
  await p.click("#findToggle");
  await p.fill("#query", "haus");
  await p.waitForSelector(".matches .current");
  assert.equal(await p.innerText("#findStatus"), "1 / 6");
  await p.press("#query", "Shift+Enter");
  await p.waitForSelector('#findStatus:text("6 / 6")');
  await p.waitForFunction(
    () =>
      document.querySelector("#num").value === "2" &&
      document.querySelector(".matches .current"),
  );
  await p.press("#query", "Enter");
  await p.waitForFunction(
    () =>
      document.querySelector("#num").value === "1" &&
      document.querySelector(".matches .current"),
  );
  await p.fill("#query", "aus");
  await p.check("#whole");
  await p.waitForSelector('#findStatus:text("No matches")');
  await p.fill("#query", "tür");
  await p.waitForSelector(".matches .current");
  await p.click("#plus");
  await p.waitForFunction(
    () =>
      document.querySelector("#sheet").offsetWidth === 792 &&
      document.querySelector(".matches .current"),
  );
  await p.click("#findClose");
  assert.equal(await p.locator(".matches").count(), 0);
  if (process.env.OCR) {
    await p.setInputFiles("#file", process.env.OCR);
    await p.waitForSelector("text=Das Haus ist klein.");
    await p.click("#findToggle");
    await p.fill("#query", "Haus");
    await p.waitForSelector(".current");
    const box = await p.locator(".current").first().boundingBox();
    await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    assert.equal(await p.innerText("#word"), "Haus");
  }
  console.log("Find passed");
} finally {
  await b.close();
}
