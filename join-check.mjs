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
  await click(0);
  await click(1, true);
  for (const [sep, value] of [
    [" ", "Haus tür"],
    ["-", "Haus-tür"],
    ["", "Haustür"],
  ]) {
    await p.selectOption("#joinControls select", { value: sep });
    assert.equal(await p.innerText("#word"), value);
    await p.waitForFunction(
      (v) =>
        document.querySelector("#definition iframe")?.src ===
        "https://m.dict.cc/?s=" + encodeURIComponent(v),
      value,
    );
  }
  await save("front door", 4);
  await p.reload();
  await p.waitForSelector(".ink i");
  for (const i of [0, 1]) {
    await hover(i);
    assert.equal(await p.innerText(".glossTerm"), "Haustür");
    assert.equal(await p.innerText(".glossMeaning"), "front door");
    assert.equal(await p.innerText(".glossStatus"), "Level 4");
    assert.equal(await mark(i).getAttribute("data-level"), "4");
  }
  await click(2);
  assert.equal(await p.inputValue("#meaning"), "house");
  await click(4, true);
  assert.ok(await p.isHidden("#joinControls"));
  await click(1);
  assert.equal(await p.innerText("#word"), "Haustür");
  await p.selectOption("#joinControls select", { value: " " });
  await save("two pieces", 3);
  await click(5);
  assert.equal(await p.innerText("#word"), "Haus");
  await p.click("#next");
  await p.waitForFunction(
    () => document.querySelector(".ink i")?.dataset.level === "1",
  );
  await click(0);
  assert.equal(await p.innerText("#word"), "Haus");
  await p.click("#prev");
  await p.waitForFunction(
    () => document.querySelector(".ink i")?.dataset.level === "3",
  );
  await click(0);
  await p.click("#joinControls button");
  await p.waitForFunction(
    () => document.querySelector(".ink i")?.dataset.level === "1",
  );
  console.log(
    "Joined forms, scoped colors, independent terms, dict.cc, persistence and unlink passed",
  );
} finally {
  await b.close();
}
