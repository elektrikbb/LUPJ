import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage();
  p.on("pageerror", console.error);
  p.setDefaultTimeout(7000);
  await p.route("https://m.dict.cc/**", (r) => r.fulfill({ body: "test" }));
  await p.goto(process.env.APP_URL ?? "http://localhost:5173");
  await p.waitForSelector(".ink i");
  await p.setInputFiles("#file", process.argv[2] || "test/references.pdf");
  await p.waitForSelector("text=Wort");
  await p.selectOption("#lang", "de");
  const marks = p.locator(".ink i");
  for (const [i, expected] of ["wort", "haus", "b2b", "co2"].entries()) {
    const box = await marks.nth(i).boundingBox();
    await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    assert.equal(await p.textContent("#word"), expected);
  }
  console.log("Reference checks passed");
} finally {
  await b.close();
}
