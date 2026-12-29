import { chromium } from "playwright";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const p = await b.newPage();
p.on("pageerror", console.log);
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text());
});
await p.goto(process.env.APP_URL ?? "http://localhost:5173");
await p.waitForSelector(".textLayer span");
await p.screenshot({ path: "/tmp/view.png" });
await p.waitForSelector(".ink i");
console.log(await p.innerText("#context"));
p.setDefaultTimeout(15000);
await p.mouse.click(317, 606);
await p.waitForFunction(
  () =>
    document.querySelector("#word").textContent === "pequeño" &&
    document.querySelector("#dictcc").href.endsWith("peque%C3%B1o") &&
    document.querySelector(".picked")?.dataset.level === "0",
);
await p.waitForTimeout(120);
console.log(await p.innerText("#word"));
await p.fill("#meaning", "small");
await p.click("#save");
await p.click("#plus");
await p.waitForFunction(
  () => document.querySelector("#sheet").offsetWidth === 792,
);
await p.setInputFiles("#file", "public/Costa.pdf");
await p.waitForFunction(
  () => document.querySelector("#filename").textContent === "Costa.pdf",
);
await p.waitForTimeout(500);
await p.click("#next");
await p.waitForSelector("text=Una carta misteriosa");
await p.evaluate(() => localStorage.clear());
await p.reload();
await p.waitForSelector("text=Una carta misteriosa");
console.log(await p.innerText("#filename"), await p.inputValue("#num"));
await p.click("#vocab");
await p.waitForSelector("text=pequeño — small");
await b.close();
