import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage();
  await p.route("https://m.dict.cc/**", (route) =>
    route.fulfill({ body: "Test lookup" }),
  );
  await p.goto(process.env.APP_URL ?? "http://localhost:5173");
  await p.waitForSelector(".ink i");
  await p.selectOption("#lang", "de");
  p.setDefaultTimeout(6000);
  for (const raw of ["amanecer,", "sol."]) {
    const term = raw.slice(0, -1);
    await p.evaluate((raw) => {
      const node = [...document.querySelectorAll(".textLayer span")].find((s) =>
        s.textContent.includes(raw),
      ).firstChild;
      const start = node.data.indexOf(raw);
      getSelection().setBaseAndExtent(node, start, node, start + raw.length);
    }, raw);
    await p.waitForFunction(
      (term) => document.querySelector("#word").textContent === term,
      term,
    );
    assert.equal(await p.evaluate(() => getSelection().toString()), raw);
    await p.waitForFunction(
      (term) =>
        new URL(
          document.querySelector("#definition iframe")?.src || location.href,
        ).searchParams.get("s") === term,
      term,
    );
    await p.fill("#meaning", "a translation, intact.");
    await p.click("#save");
    await p.waitForSelector('#save:has-text("Saved")');
    const box = await p.evaluate((term) => {
      const node = [...document.querySelectorAll(".textLayer span")].find((s) =>
        s.textContent.includes(term),
      ).firstChild;
      const range = new Range();
      const start = node.data.indexOf(term);
      range.setStart(node, start);
      range.setEnd(node, start + term.length);
      return range.getBoundingClientRect().toJSON();
    }, raw);
    await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    assert.equal(await p.innerText("#word"), term);
    assert.equal(await p.inputValue("#meaning"), "a translation, intact.");
  }
  console.log("Punctuation passed");
} finally {
  await browser.close();
}
