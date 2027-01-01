import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(5000);
  p.on("pageerror", console.error);
  await p.route("https://m.dict.cc/**", (r) => r.fulfill({ body: "test" }));
  await p.goto(process.env.APP_URL ?? "http://localhost:5173");
  await p.waitForSelector(".ink i");
  const mark = await p.locator('.ink i[data-level="3"]').first().boundingBox();
  await p.mouse.move(mark.x + 3, mark.y + 5);
  assert.match(await p.innerText("#gloss"), /village/);
  const right = { button: "right", modifiers: ["Control"] };
  await p.locator("#sheet").click({ ...right, position: { x: 360, y: 300 } });
  await p.fill("form input", "Haus");
  await p.click("form button");
  assert.equal(await p.inputValue("#lang"), "de");
  await p.fill("#meaning", "house");
  await p.fill("#note", "das Haus");
  await p.click("#save");
  await p.waitForSelector('#save:has-text("Saved")');
  await p.click("#next");
  await p.waitForSelector("text=Una carta misteriosa");
  assert.equal(await p.locator(".point").count(), 0);
  await p.click("#prev");
  await p.waitForSelector(".point");
  await p.reload();
  await p.waitForSelector(".point");
  await p.click("#plus");
  await p.waitForFunction(
    () => document.querySelector("#sheet").offsetWidth === 792,
  );
  const point = p.locator(".point");
  const box = await point.boundingBox();
  const page = await p.locator("#sheet").boundingBox();
  assert.ok(Math.abs(box.y + box.height / 2 - page.y - 330) < 2);
  await point.hover();
  assert.equal(await p.innerText(".glossTerm"), "Haus");
  assert.equal(await p.innerText(".glossMeaning"), "house");
  assert.equal(await p.innerText(".glossNote"), "das Haus");
  await point.click();
  assert.equal(await p.inputValue("#meaning"), "house");
  assert.equal(
    await p.getAttribute("#definition iframe", "src"),
    "https://m.dict.cc/?s=Haus",
  );
  await point.click(right);
  await p.click("text=Remove point");
  await p.waitForSelector(".point", { state: "detached" });
  console.log("Hover, point, zoom, persistence, lookup and removal passed");
} finally {
  await browser.close();
}
