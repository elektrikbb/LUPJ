import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage();
  p.setDefaultTimeout(9000);
  await p.route("https://m.dict.cc/**", (r) =>
    r.fulfill({ body: "Dictionary test" }),
  );
  await p.goto(process.env.APP_URL ?? "http://localhost:5173");
  await p.waitForSelector(".ink i");
  await p.selectOption("#lang", "de");
  const mark = await p.locator(".ink i").nth(9).boundingBox();
  await p.mouse.click(mark.x + 3, mark.y + 5);
  await p.waitForSelector("#definition iframe");
  for (const [width, height] of [
    [1366, 768],
    [1280, 720],
    [390, 844],
    [360, 740],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(400);
    const sizes = await p.evaluate(() => {
      const a = document.querySelector("aside");
      return {
        overflow: a.scrollHeight - a.clientHeight,
        wide: a.scrollWidth - a.clientWidth,
        visible: ["#levels", "#meaning", "#save"].every(
          (s) =>
            document.querySelector(s).getBoundingClientRect().bottom <=
            innerHeight,
        ),
      };
    });
    console.log(width, sizes);
    assert.ok(sizes.visible && !sizes.wide);
    if (width > 800) assert.equal(sizes.overflow, 0);
  }
  await p.click("#expandLookup");
  await p.click("#examples summary");
  await p.click("#wordTypes summary");
  assert.ok(
    await p
      .locator("#save")
      .evaluate(
        (el) =>
          el.getBoundingClientRect().top >= 0 &&
          el.getBoundingClientRect().bottom <= innerHeight,
      ),
  );
} finally {
  await b.close();
}
