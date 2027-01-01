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
  await p.waitForSelector("#definition iframe");
  await p.route("https://translate.googleapis.com/**", (route) => {
    const query = new URL(route.request().url()).searchParams;
    assert.equal(query.get("q"), "Haus");
    assert.equal(query.get("sl"), "de");
    assert.equal(query.get("tl"), "en");
    return route.fulfill({
      json: [
        [["House", "Haus", null, null, 10]],
        null,
        "de",
        null,
        null,
        null,
        null,
        [],
      ],
    });
  });
  await p.fill("#meaning", "My draft");
  await p.click('[data-provider="google"]');
  assert.equal(await p.innerText("#definition p"), "House");
  assert.equal(await p.inputValue("#meaning"), "My draft");
  await p.click("#definition button");
  assert.equal(await p.inputValue("#meaning"), "House");
  await p.reload();
  await p.waitForSelector(".ink i");
  await pick();
  assert.equal(await p.innerText("#definition p"), "House");
  await p.click('[data-provider="dictcc"]');
  await p.waitForSelector("#definition iframe");
  await p.uncheck("#automatic");
  await p.click('[data-provider="google"]');
  await p.waitForTimeout(420);
  assert.equal(await p.innerText("#definition"), "");
  console.log("Provider switching and persistence passed");
} finally {
  await browser.close();
}
