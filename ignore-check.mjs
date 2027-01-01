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
  await p.setInputFiles("#file", process.argv[2] || "test/joins.pdf");
  await p.waitForSelector("text=Haus-");
  await p.selectOption("#lang", "de");
  const mark = (i) => p.locator(".ink i").nth(i);
  const hover = async (i) => {
    const box = await mark(i).boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  };
  const click = async (i, ctrl = false) => {
    await hover(i);
    if (ctrl) await p.keyboard.down("Control");
    await p.mouse.down();
    await p.mouse.up();
    if (ctrl) await p.keyboard.up("Control");
  };
  const save = async (value, level) => {
    await p.fill("#meaning", value);
    await p.locator("#levels button").nth(level).click();
    await p.click("#save");
    await p.waitForSelector('#save:has-text("Saved")');
  };
  await click(2);
  await save("house", 1);
  await p.click("#ignorePage");
  await p.waitForSelector("#restorePage");
  await p.reload();
  await p.waitForSelector("text=Haus-");
  await p.waitForSelector(".ink i");
  const transparent = async (i) =>
    mark(i).evaluate((el) => el.style.background === "transparent");
  assert.ok(await transparent(2));
  for (const i of [0, 5]) {
    assert.ok(!(await transparent(i)));
    await hover(i);
    assert.equal(await p.innerText(".glossMeaning"), "house");
  }
  assert.ok(!(await transparent(1)));
  await hover(2);
  assert.ok(await p.isHidden("#gloss"));
  await click(2);
  await p.waitForSelector("#restorePage");
  assert.ok(await p.isHidden("#lookup"));
  await p.click("#next");
  await p.waitForFunction(
    () =>
      document.querySelectorAll(".ink i")[2]?.style.background !==
      "transparent",
  );
  await hover(2);
  assert.equal(await p.innerText(".glossMeaning"), "house");
  await p.click("#prev");
  await p.waitForFunction(
    () =>
      document.querySelectorAll(".ink i")[2]?.style.background ===
      "transparent",
  );
  await click(2);
  await p.click("#restorePage");
  await p.waitForSelector("#meaning");
  assert.equal(await p.inputValue("#meaning"), "house");
  assert.ok(!(await transparent(2)));
  console.log("Occurrence-only ignore passed");
} finally {
  await b.close();
}
