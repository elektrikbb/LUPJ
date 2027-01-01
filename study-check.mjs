import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(8000);
  p.on("pageerror", console.error);
  await p.goto(process.env.APP_URL ?? "http://localhost:5173");
  await p.waitForFunction(() =>
    document.querySelector("#stats").textContent.includes("defined"),
  );
  const stats = () => p.innerText("#stats");
  const original = await stats();
  const box = async (i) => {
    const b = await p.locator(".ink i").nth(i).boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  const base = await box(10);
  await p.mouse.click(...base);
  const root = await p.innerText("#word");
  await p.mouse.click(...(await box(8)));
  const form = await p.innerText("#word");
  await p.fill("#meaning", "test translation");
  await p.fill("#rootWord", root);
  await p.click("#save");
  await p.waitForSelector('#save:has-text("Saved")');
  await p.mouse.move(...base);
  assert.equal(await p.innerText(".glossForm"), form);
  assert.equal(await p.innerText(".glossDefinition"), "test translation");
  const updated = await stats();
  console.log(original, updated, root, form);
  assert.notEqual(updated, original);
  await p.click("#family button");
  assert.equal(await p.inputValue("#meaning"), "");
  await p.click("#bookmark");
  await p.click("#listMarks");
  await p.fill(".markrow input", "First reading");
  await p.click("#closebox");
  await p.click("#next");
  await p.waitForSelector("text=Una carta misteriosa");
  await p.reload();
  await p.waitForSelector("text=Una carta misteriosa");
  await p.click("#listMarks");
  assert.equal(await p.inputValue(".markrow input"), "First reading");
  await p.click(".markrow button");
  await p.waitForSelector("text=El pueblo junto al mar");
  await p.mouse.move(...base);
  await p.waitForSelector("#gloss");
  assert.ok((await p.innerText("#gloss")).includes(form));
  await p.click("#library");
  assert.ok((await p.innerText(".bookrow")).includes(updated));
  console.log("Root, book totals, bookmark checks passed");
} finally {
  await browser.close();
}
