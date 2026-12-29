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
  const click = async (index, ctrl = false) => {
    const box = await p.locator(".ink i").nth(index).boundingBox();
    if (ctrl) await p.keyboard.down("Control");
    await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    if (ctrl) await p.keyboard.up("Control");
  };
  await click(8);
  const first = await p.innerText("#word");
  await click(10);
  const second = await p.innerText("#word");
  await click(8, true);
  await click(10, true);
  const phrase = [second, first, second].join(" ");
  assert.equal(await p.innerText("#word"), phrase);
  assert.equal(await p.locator(".picked").count(), 2);
  await p.waitForSelector("#definition iframe");
  assert.equal(
    new URL(await p.getAttribute("#definition iframe", "src")).searchParams.get(
      "s",
    ),
    phrase,
  );
  await p.click("#save");
  await p.waitForSelector('#save:has-text("Saved")');
  await click(8);
  assert.equal(await p.innerText("#word"), first);
  await p.reload();
  await p.waitForSelector(".ink i");
  await p.click("#vocab");
  assert.ok((await p.innerText("dialog")).includes(phrase));
  console.log("Passed", phrase);
} finally {
  await browser.close();
}
