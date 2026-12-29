import { execFileSync } from "node:child_process";
const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const html = git("show", ":index.html");
const refs = [...html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g)];
if (!refs.some(([, file]) => file.endsWith(".js")))
  throw Error("Missing entry script");
for (const [, file] of refs) git("cat-file", "-e", ":" + file);
