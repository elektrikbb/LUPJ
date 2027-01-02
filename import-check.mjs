import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(8000);
  await p.goto(process.env.APP_URL ?? "http://localhost:5173");
  await p.waitForSelector(".ink i");
  await p.click("#vocab");
  await p.click("#importTerms summary");
  await p.fill(
    "#importTerms textarea",
    "Haus, house\ngehen   to go\r\n\nHAUS duplicate\ninvalid",
  );
  await p.click("#importTerms button");
  await p.click("text=Apply import");
  await p.waitForSelector("text=Imported 2 German words · 2 skipped");
  await p.reload();
  await p.waitForSelector(".ink i");
  await p.selectOption("#lang", "de");
  await p.click("#vocab");
  const rows = await p.innerText("#body");
  assert.match(rows, /haus — house · 1/);
  assert.match(rows, /gehen — to go · 1/);
  await p.route("https://m.dict.cc/**", (r) => r.fulfill({ body: "test" }));
  await p.click('#body button:has-text("haus —")');
  await p.check("#capital");
  await p.fill("#rootWord", "wohnen");
  await p.fill("#note", "Keep this note");
  await p.locator("#levels button").nth(4).click();
  await p.click("#wordTypes > summary");
  await p.locator("#wordTypes details summary").first().click();
  await p.check('#wordTypes input[value="Nomen"]');
  await p.click("#save");
  await p.waitForSelector('#save:has-text("Saved")');
  await p.click("#vocab");
  async function exported() {
    const downloaded = p.waitForEvent("download");
    await p.click("text=Export vocabulary");
    return JSON.parse(await readFile(await (await downloaded).path(), "utf8"));
  }
  const before = await exported();
  assert.equal(before["de:haus"].status, 4);
  assert.equal(before["de:haus"].root, "wohnen");
  await p.click("#importTerms summary");
  await p.fill(
    "#importTerms textarea",
    "HAUS home\ngehen walk\nHaus dwelling\nTür door",
  );
  await p.click("#importTerms button.primary");
  assert.equal(await p.locator("#translationReview fieldset").count(), 2);
  assert.deepEqual(await exported(), before);
  await p.click("text=Back to paste");
  await p.click("#importTerms button.primary");
  await p
    .locator("#translationReview label")
    .filter({ hasText: "dwelling" })
    .filter({ hasNotText: "Combine" })
    .click();
  await p.click("text=Apply import");
  await p.waitForSelector("text=1 updated");
  await p.click("#closebox");
  assert.equal(await p.inputValue("#meaning"), "dwelling");
  await p.reload();
  await p.waitForSelector(".ink i");
  await p.click("#vocab");
  const after = await exported();
  assert.deepEqual(after["de:haus"], {
    ...before["de:haus"],
    translation: "dwelling",
  });
  assert.deepEqual(after["de:gehen"], before["de:gehen"]);
  assert.equal(after["de:tür"].status, 1);
  await p.click("#importTerms summary");
  await p.fill(
    "#importTerms textarea",
    "sie she\nSie they\nsie she\nHaus home",
  );
  await p.click("#importTerms button.primary");
  for (const label of await p
    .locator("#translationReview label")
    .filter({ hasText: "Combine" })
    .all())
    await label.click();
  await p.click("text=Apply import");
  await p.waitForSelector("text=Imported 1 German word · 1 updated");
  const combined = await exported();
  assert.equal(combined["de:sie"].translation, "she / they");
  assert.deepEqual(combined["de:haus"], {
    ...after["de:haus"],
    translation: "dwelling / home",
  });
  await p.click("#importTerms summary");
  await p.fill("#importTerms textarea", "sie they\nsie you");
  await p.click("#importTerms button.primary");
  await p
    .locator("#translationReview label")
    .filter({ hasText: "Combine" })
    .click();
  await p.click("text=Apply import");
  await p.waitForSelector("text=Imported 0 German words · 1 updated");
  assert.equal((await exported())["de:sie"].translation, "she / they / you");
  console.log("Import and metadata preservation passed");
} finally {
  await browser.close();
}
