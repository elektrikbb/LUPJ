import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(10000);
  p.on("pageerror", console.error);
  await p.route("https://m.dict.cc/**", (r) => r.fulfill({ body: "test" }));
  await p.goto(process.env.APP_URL ?? "http://localhost:5173");
  await p.waitForSelector(".ink i");
  await p.selectOption("#lang", "de");
  async function pick(i) {
    const b = await p.locator(".ink i").nth(i).boundingBox();
    await p.mouse.click(b.x + 4, b.y + 5);
  }
  await pick(8);
  await p.fill("#meaning", "first form");
  await p.fill("#rootWord", "gehen");
  await p.click("#rootTitle");
  await p.fill("#rootMeaning", "to go");
  await p.fill("#rootNotes", "irregular");
  await p.fill("#rootExample", "Wir gehen.");
  await p.locator("#rootLevels button").nth(3).click();
  await p.click("#rootTypes > summary");
  await p.locator("#rootTypes details summary").first().click();
  await p.check('#rootTypes input[value="Verb"]');
  await p.click("#saveBoth");
  await p.waitForSelector('#save:has-text("Saved")');
  await p.reload();
  await p.waitForSelector(".ink i");
  await pick(10);
  await p.fill("#meaning", "second form");
  await p.fill("#rootWord", "gehen");
  assert.match(await p.innerText("#rootTitle"), /to go/);
  await p.click("#rootTitle");
  assert.equal(await p.inputValue("#rootMeaning"), "to go");
  assert.equal(await p.inputValue("#rootNotes"), "irregular");
  assert.equal(await p.inputValue("#rootExample"), "Wir gehen.");
  assert.equal(await p.innerText("#rootLevels .chosen"), "3");
  assert.ok(await p.isChecked('#rootTypes input[value="Verb"]'));
  await p.fill("#rootMeaning", "to walk");
  await p.click("#save");
  await p.waitForSelector('#save:has-text("Saved")');
  await pick(8);
  assert.equal(await p.inputValue("#meaning"), "first form");
  assert.equal(await p.inputValue("#rootMeaning"), "to walk");
  console.log("Shared root editing passed");
} finally {
  await browser.close();
}
