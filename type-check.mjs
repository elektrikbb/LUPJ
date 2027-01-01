import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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
  assert.equal(await p.innerText("#word"), "haus");
  await p.check("#capital");
  assert.equal(await p.innerText("#word"), "Haus");
  await p.click("#wordTypes > summary");
  const groups = p.locator("#wordTypes details");
  assert.equal(await groups.count(), 9);
  assert.equal(await p.locator("#wordTypes details[open]").count(), 0);
  for (const i of [0, 1]) await groups.nth(i).locator("summary").click();
  const adjective = groups
    .nth(1)
    .getByLabel("Substantiviertes Adjektiv", { exact: true });
  await adjective.check();
  assert.equal(await groups.nth(1).locator("small").innerText(), "1");
  await adjective.uncheck();
  for (const v of ["Nomen", "Grundform (Lemma)", "Neutrum (das)"])
    await p.check('#wordTypes input[value="' + v + '"]');
  await p
    .getByText("Kasus (grammatical case)", { exact: false })
    .first()
    .click();
  await p.check('#wordTypes input[value="Dativ"]');
  await groups.first().locator("summary").click();
  assert.equal(await groups.first().locator("small").innerText(), "2");
  assert.ok(await groups.nth(1).locator("fieldset").isVisible());
  await p.click("#save");
  await p.waitForSelector('#save:has-text("Saved")');
  await p.reload();
  await p.waitForSelector(".ink i");
  await pick();
  assert.equal(await p.locator("#wordTypes input:checked").count(), 4);
  assert.match(await p.innerText("#gloss"), /Neutrum/);
  const other = await p.locator(".ink i").nth(3).boundingBox();
  await p.mouse.click(other.x + 4, other.y + 4);
  await p.fill("#rootWord", "Haus");
  await p.click("#rootTitle");
  assert.ok(await p.isChecked("#rootCapital"));
  await p.uncheck("#rootCapital");
  assert.equal(await p.inputValue("#rootWord"), "haus");
  await p.check("#rootCapital");
  assert.ok(await p.isChecked('#rootTypes input[value="Dativ"]'));
  await p.click("#save");
  await p.waitForSelector('#save:has-text("Saved")');
  assert.match(await p.innerText("#family"), /Grundform/);
  await p.mouse.move(other.x + 4, other.y + 4);
  assert.match(await p.innerText("#gloss .glossSection"), /Grundform/);
  await p.click("#vocab");
  await p.fill("#body input", "Neutrum");
  await p.waitForSelector('#body button:has-text("Haus")');
  const download = p.waitForEvent("download");
  await p.click("text=Export vocabulary");
  const data = JSON.parse(
    await readFile(await (await download).path(), "utf8"),
  );
  assert.deepEqual(data["de:haus"].types, [
    "Nomen",
    "Grundform (Lemma)",
    "Neutrum (das)",
    "Dativ",
  ]);
  console.log("Word types passed");
} finally {
  await browser.close();
}
